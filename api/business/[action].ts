import type { VercelRequest, VercelResponse } from '@vercel/node';
import { FieldValue } from 'firebase-admin/firestore';
import axios from 'axios';
import { adminDb } from '../../server/firebase-admin.js';
import { verifyAdmin } from '../../server/verify-admin.js';
import { getRequestMeta, recordAdminActivity } from '../../server/admin-access.js';
import {
  addCalendarMonths,
  describeCommercialMode,
  diffCommercialConfigs,
  evaluateVendorEntitlement,
  isFreeCampaignCurrentlyOpen,
  normalizeBusinessCommercialConfig,
  parseFirestoreDate,
  resolvePlanForVendor,
  validateBusinessCommercialConfig,
  type BusinessCommercialConfig,
} from '../../src/services/businessModel.js';

const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://calebdeck.com';

function setCorsHeaders(res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function generateAccessCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 12; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code.match(/.{1,4}/g)?.join('-') || code;
}

async function verifyPaystackPayment(reference: string) {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) throw new Error('Paystack is not configured');
  const response = await axios.get(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${secretKey}` }, timeout: 15000 }
  );
  return response.data?.data;
}

async function loadCommercialConfig(
  db: FirebaseFirestore.Firestore
): Promise<BusinessCommercialConfig> {
  const snap = await db.collection('settings').doc('platform').get();
  const data = snap.exists ? snap.data() : null;
  return normalizeBusinessCommercialConfig(data?.businessCommercialConfig, data);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  const rawAction = req.query.action;
  const action = Array.isArray(rawAction) ? rawAction[0] : rawAction;
  // Lazily resolve Firestore so auth guards (e.g. 403 for non-admins) run
  // before Firebase Admin initialisation is required.
  let realDb: FirebaseFirestore.Firestore | null = null;
  const db = new Proxy({} as FirebaseFirestore.Firestore, {
    get(_target, prop) {
      if (!realDb) realDb = adminDb();
      const value = (realDb as any)[prop];
      return typeof value === 'function' ? value.bind(realDb) : value;
    },
  });

  // ═══════════════════════════════════════════════════════════════
  // ACTION: get-commercial-config — public read of active commercial rules
  // ═══════════════════════════════════════════════════════════════
  if (action === 'get-commercial-config') {
    if (req.method !== 'GET' && req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }
    try {
      const config = await loadCommercialConfig(db);
      return res.status(200).json({
        config,
        mode: describeCommercialMode(config),
      });
    } catch (error: any) {
      console.error('[business/get-commercial-config]', error);
      return res.status(500).json({ error: 'Failed to load commercial configuration' });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTION: update-commercial-config — Admin-only, validated + audited
  // ═══════════════════════════════════════════════════════════════
  if (action === 'update-commercial-config') {
    try {
      const adminUser = await verifyAdmin(req);
      if (!adminUser) {
        return res.status(403).json({ error: 'Unauthorized: Admin access required' });
      }

      const incoming = req.body?.config;
      const validation = validateBusinessCommercialConfig(incoming);
      if (!validation.valid) {
        return res.status(400).json({ error: validation.error });
      }

      const settingsRef = db.collection('settings').doc('platform');
      const prevSnap = await settingsRef.get();
      const prevData = prevSnap.exists ? prevSnap.data() : null;
      const prevConfig = normalizeBusinessCommercialConfig(
        prevData?.businessCommercialConfig,
        prevData
      );

      const nowIso = new Date().toISOString();
      const nextConfig: BusinessCommercialConfig = {
        ...validation.config,
        freePolicyActivatedAt:
          !validation.config.subscriptionRequired && validation.config.freeListingEnabled
            ? prevConfig.freePolicyActivatedAt && !prevConfig.subscriptionRequired
              ? prevConfig.freePolicyActivatedAt
              : nowIso
            : validation.config.freePolicyActivatedAt || prevConfig.freePolicyActivatedAt || null,
        updatedAt: nowIso,
        updatedByEmail: adminUser.email || 'admin',
        updatedByUid: adminUser.uid,
      };

      const basicPlan = nextConfig.plans.find((p) => p.id === 'basic');
      const premiumPlan = nextConfig.plans.find((p) => p.id === 'premium');

      const changes = diffCommercialConfigs(prevConfig, nextConfig);
      const prevMode = describeCommercialMode(prevConfig).shortLabel;
      const nextMode = describeCommercialMode(nextConfig).shortLabel;

      const batch = db.batch();
      batch.set(
        settingsRef,
        {
          businessCommercialConfig: nextConfig,
          ...(basicPlan ? { businessBasicPrice: basicPlan.priceNgn } : {}),
          ...(premiumPlan ? { businessPremiumPrice: premiumPlan.priceNgn } : {}),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      const auditRef = db.collection('business_config_audit').doc();
      batch.set(auditRef, {
        actorUid: adminUser.uid,
        actorEmail: adminUser.email || 'admin',
        summary: changes.join(' · '),
        changes,
        previousMode: prevMode,
        nextMode,
        createdAt: FieldValue.serverTimestamp(),
      });

      await batch.commit();

      await recordAdminActivity(db, {
        actorUid: adminUser.uid,
        actorEmail: adminUser.email || 'admin',
        actorName: adminUser.name || adminUser.email || 'Admin',
        action: 'BUSINESS_CONFIG_UPDATED',
        category: 'BUSINESS_MODEL',
        summary: `Updated CalebDeck Business model (${prevMode} → ${nextMode}): ${changes.join(' · ')}`,
        target: 'settings/platform',
        metadata: { previousMode: prevMode, nextMode, changes },
        ...getRequestMeta(req),
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        config: nextConfig,
        mode: describeCommercialMode(nextConfig),
        changes,
      });
    } catch (error: any) {
      console.error('[business/update-commercial-config]', error);
      return res.status(500).json({ error: error.message || 'Failed to save configuration' });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTION: get-commercial-audit — Admin-only audit trail reader
  // ═══════════════════════════════════════════════════════════════
  if (action === 'get-commercial-audit') {
    try {
      const adminUser = await verifyAdmin(req);
      if (!adminUser) {
        return res.status(403).json({ error: 'Unauthorized: Admin access required' });
      }

      const rawLimit = Math.min(100, Math.max(1, Number(req.body?.limit) || 25));
      const snap = await db
        .collection('business_config_audit')
        .orderBy('createdAt', 'desc')
        .limit(rawLimit)
        .get();

      const entries = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          actorUid: data.actorUid || '',
          actorEmail: data.actorEmail || 'admin',
          summary: data.summary || '',
          changes: Array.isArray(data.changes) ? data.changes : [],
          previousMode: data.previousMode || '',
          nextMode: data.nextMode || '',
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : null,
        };
      });

      return res.status(200).json({ entries });
    } catch (error: any) {
      console.error('[business/get-commercial-audit]', error);
      return res.status(500).json({ error: 'Failed to load configuration audit trail' });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTION: admin-grant-free-listing — Admin grants/extends free listing
  // Preserves all historical subscriptionStartDate / subscriptionEndDate!
  // ═══════════════════════════════════════════════════════════════
  if (action === 'admin-grant-free-listing') {
    try {
      const adminUser = await verifyAdmin(req);
      if (!adminUser) {
        return res.status(403).json({ error: 'Unauthorized: Admin access required' });
      }

      const { vendorDocId, months } = req.body || {};
      if (!vendorDocId || typeof vendorDocId !== 'string') {
        return res.status(400).json({ error: 'vendorDocId is required' });
      }

      const config = await loadCommercialConfig(db);
      const monthsToGrant = Math.max(
        1,
        Math.min(24, Math.round(Number(months) || config.freeListingDurationMonths || 3))
      );

      const vendorRef = db.collection('business_vendors').doc(vendorDocId);
      const vendorSnap = await vendorRef.get();
      if (!vendorSnap.exists) {
        return res.status(404).json({ error: 'Vendor not found' });
      }

      const vendorData = vendorSnap.data()!;
      const now = new Date();
      const currentFreeEnd = parseFirestoreDate(vendorData.freeListingEndDate);
      const anchor = currentFreeEnd && currentFreeEnd > now ? currentFreeEnd : now;
      const newFreeEnd = addCalendarMonths(anchor, monthsToGrant);
      const accessCode = vendorData.accessCode || generateAccessCode();

      await vendorRef.update({
        status: 'ACTIVE',
        isSuspended: false,
        accessCode,
        accessCodePlain: accessCode,
        entitlementType: 'FREE_CAMPAIGN',
        freeListingStartDate: vendorData.freeListingStartDate || now,
        freeListingEndDate: newFreeEnd,
        freeListingMonthsGranted: monthsToGrant,
        activatedAt: vendorData.activatedAt || FieldValue.serverTimestamp(),
        activationMethod: 'ADMIN_FREE_GRANT',
        updatedAt: FieldValue.serverTimestamp(),
      });

      await db.collection('vendor_subscription_payments').add({
        vendorId: vendorSnap.id,
        vendorBusinessName: vendorData.businessName || '',
        vendorDocId: vendorData.vendorId || '',
        plan: `${monthsToGrant}-Month Free Listing Grant`,
        amount: 0,
        paystackReference: null,
        paystackStatus: 'FREE_GRANT',
        freeListingStartDate: anchor,
        freeListingEndDate: newFreeEnd,
        freeListingMonths: monthsToGrant,
        grantedByEmail: adminUser.email || 'admin',
        type: 'ADMIN_FREE_GRANT',
        createdAt: FieldValue.serverTimestamp(),
      });

      return res.status(200).json({
        success: true,
        accessCode,
        freeListingEndDate: newFreeEnd.toISOString(),
        monthsGranted: monthsToGrant,
      });
    } catch (error: any) {
      console.error('[business/admin-grant-free-listing]', error);
      return res.status(500).json({ error: error.message || 'Failed to grant free listing' });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTION: activate-free-listing — Vendor self-activates free listing
  // Enforced server-side against current BusinessCommercialConfig!
  // ═══════════════════════════════════════════════════════════════
  if (action === 'activate-free-listing') {
    try {
      const { activationToken, vendorDocId, accessCode: existingAccessCode } = req.body || {};
      const config = await loadCommercialConfig(db);
      const now = new Date();

      if (!isFreeCampaignCurrentlyOpen(config, now)) {
        return res.status(403).json({
          error:
            'The free-listing promotion is not currently active. A paid vendor subscription is required.',
          code: 'FREE_CAMPAIGN_INACTIVE',
        });
      }

      if (!config.allowSelfServiceActivation && activationToken) {
        return res.status(403).json({
          error: 'Self-service free activation is currently disabled. Please contact CalebDeck Admin.',
        });
      }

      let vendorDoc: FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot | null =
        null;

      if (activationToken && typeof activationToken === 'string') {
        const snap = await db
          .collection('business_vendors')
          .where('activationToken', '==', activationToken.trim())
          .limit(1)
          .get();
        if (!snap.empty) vendorDoc = snap.docs[0];
      } else if (
        vendorDocId &&
        typeof vendorDocId === 'string' &&
        existingAccessCode &&
        typeof existingAccessCode === 'string'
      ) {
        // Logged-in legacy vendor claiming the free campaign from VendorDashboard
        if (config.subscriptionRequired) {
          return res.status(403).json({
            error:
              'Paid renewals are currently required for existing vendor accounts. Please choose a subscription plan.',
          });
        }
        const docSnap = await db.collection('business_vendors').doc(vendorDocId).get();
        if (docSnap.exists && docSnap.data()?.accessCode === existingAccessCode.trim()) {
          vendorDoc = docSnap;
        }
      }

      if (!vendorDoc || !vendorDoc.exists) {
        return res.status(404).json({ error: 'Invalid or expired vendor activation request.' });
      }

      const vendorData = vendorDoc.data()!;
      if (vendorData.isSuspended === true || vendorData.status === 'SUSPENDED') {
        return res.status(403).json({ error: 'This vendor account is currently suspended.' });
      }

      const existingFreeEnd = parseFirestoreDate(vendorData.freeListingEndDate);
      if (vendorData.status === 'ACTIVE' && vendorData.accessCode && existingFreeEnd) {
        if (existingFreeEnd > now) {
          return res.status(400).json({
            error: 'Your free listing period is already active. Log in with your access code.',
          });
        }
        return res.status(403).json({
          error:
            'Your complimentary free-listing period has already been used. Contact CalebDeck Admin or renew when subscriptions open.',
        });
      }

      const monthsGranted = config.freeListingDurationMonths;
      const freeEndDate = addCalendarMonths(now, monthsGranted);
      const accessCode = vendorData.accessCode || generateAccessCode();

      // Non-destructive update: preserves subscriptionPlan, subscriptionStartDate, subscriptionEndDate!
      await vendorDoc.ref.update({
        status: 'ACTIVE',
        accessCode,
        accessCodePlain: accessCode,
        entitlementType: 'FREE_CAMPAIGN',
        freeListingStartDate: now,
        freeListingEndDate: freeEndDate,
        freeListingMonthsGranted: monthsGranted,
        activatedAt: FieldValue.serverTimestamp(),
        activationMethod: 'FREE_CAMPAIGN',
        updatedAt: FieldValue.serverTimestamp(),
      });

      await db.collection('vendor_subscription_payments').add({
        vendorId: vendorDoc.id,
        vendorBusinessName: vendorData.businessName || '',
        vendorDocId: vendorData.vendorId || '',
        plan: `${config.campaignTitle} (${monthsGranted} Months Free)`,
        amount: 0,
        paystackReference: null,
        paystackStatus: 'FREE_CAMPAIGN',
        freeListingStartDate: now,
        freeListingEndDate: freeEndDate,
        freeListingMonths: monthsGranted,
        type: 'FREE_CAMPAIGN_ACTIVATION',
        createdAt: FieldValue.serverTimestamp(),
      });

      return res.status(200).json({
        success: true,
        accessCode,
        freeListingStartDate: now.toISOString(),
        freeListingEndDate: freeEndDate.toISOString(),
        monthsGranted,
        businessName: vendorData.businessName,
      });
    } catch (error: any) {
      console.error('[business/activate-free-listing]', error);
      return res.status(500).json({ error: error.message || 'Free activation failed' });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTION: vendor-auth — authenticate vendor via access code
  // ═══════════════════════════════════════════════════════════════
  if (action === 'vendor-auth') {
    try {
      const { code } = req.body || {};
      if (!code || typeof code !== 'string') {
        return res.status(400).json({ error: 'Access code is required' });
      }

      const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
      const ipString = Array.isArray(ip) ? ip[0] : ip;
      const attemptRef = db.collection('vendor_auth_attempts').doc(ipString.replace(/[:.]/g, '_'));
      const attemptDoc = await attemptRef.get();
      const now = new Date();
      const fifteenMinsAgo = new Date(now.getTime() - 15 * 60 * 1000);

      let attempts = 0;
      if (attemptDoc.exists) {
        const data = attemptDoc.data()!;
        if (data.lockedUntil && data.lockedUntil.toDate() > now) {
          const waitMins = Math.ceil((data.lockedUntil.toDate().getTime() - now.getTime()) / 60000);
          return res
            .status(429)
            .json({ error: `Too many attempts. Try again in ${waitMins} minutes.` });
        }
        const docLastAttempt = data.lastAttempt?.toDate() || new Date(0);
        if (docLastAttempt > fifteenMinsAgo) {
          attempts = data.attempts || 0;
        }
      }

      if (attempts >= 5) {
        const lockTime = new Date(now.getTime() + 15 * 60 * 1000);
        await attemptRef.set(
          {
            ip: ipString,
            attempts: attempts + 1,
            lastAttempt: FieldValue.serverTimestamp(),
            lockedUntil: lockTime,
          },
          { merge: true }
        );
        return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
      }

      const vendorsSnap = await db
        .collection('business_vendors')
        .where('accessCode', '==', code.trim())
        .limit(1)
        .get();

      if (vendorsSnap.empty) {
        await attemptRef.set(
          {
            ip: ipString,
            attempts: attempts + 1,
            lastAttempt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        return res
          .status(401)
          .json({ error: 'Invalid access code', remaining: 5 - (attempts + 1) });
      }

      if (attemptDoc.exists) await attemptRef.delete();

      const vendorDoc = vendorsSnap.docs[0];
      let vendorData = vendorDoc.data();
      const config = await loadCommercialConfig(db);

      // Stamp explicit tracked freeListingEndDate for legacy pre-campaign vendors if eligible,
      // preserving historical subscriptionStartDate / subscriptionEndDate untouched.
      const paidEnd = parseFirestoreDate(vendorData.subscriptionEndDate);
      const freeEnd = parseFirestoreDate(vendorData.freeListingEndDate);
      if (
        !freeEnd &&
        (!paidEnd || paidEnd <= now) &&
        vendorData.isSuspended !== true &&
        vendorData.status !== 'SUSPENDED' &&
        !config.subscriptionRequired &&
        isFreeCampaignCurrentlyOpen(config, now)
      ) {
        const policyStart = parseFirestoreDate(config.freePolicyActivatedAt) || now;
        const stampedFreeEnd = addCalendarMonths(policyStart, config.freeListingDurationMonths);
        if (stampedFreeEnd > now) {
          await vendorDoc.ref.update({
            entitlementType: 'FREE_CAMPAIGN',
            freeListingStartDate: policyStart,
            freeListingEndDate: stampedFreeEnd,
            freeListingMonthsGranted: config.freeListingDurationMonths,
            updatedAt: FieldValue.serverTimestamp(),
          });
          vendorData = {
            ...vendorData,
            entitlementType: 'FREE_CAMPAIGN',
            freeListingStartDate: policyStart,
            freeListingEndDate: stampedFreeEnd,
            freeListingMonthsGranted: config.freeListingDurationMonths,
          };
        }
      }

      const entitlement = evaluateVendorEntitlement(vendorData, config, now);

      return res.status(200).json({
        data: {
          vendor: {
            id: vendorDoc.id,
            vendorId: vendorData.vendorId,
            businessName: vendorData.businessName,
            contactEmail: vendorData.contactEmail || '',
            subscriptionEndDate: vendorData.subscriptionEndDate || null,
            subscriptionStartDate: vendorData.subscriptionStartDate || null,
            subscriptionPlan: vendorData.subscriptionPlan || '',
            entitlementType: vendorData.entitlementType || null,
            freeListingStartDate: vendorData.freeListingStartDate || null,
            freeListingEndDate: vendorData.freeListingEndDate || null,
            freeListingMonthsGranted: vendorData.freeListingMonthsGranted || null,
            category: vendorData.category,
            status: vendorData.status || 'ACTIVE',
            isSuspended: Boolean(vendorData.isSuspended),
          },
          entitlement,
          commercialConfig: config,
        },
      });
    } catch (error: any) {
      console.error('[business/vendor-auth]', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTION: get-vendor-referrals — server-side referral count
  // ═══════════════════════════════════════════════════════════════
  if (action === 'get-vendor-referrals') {
    try {
      const { vendorId } = req.body || {};
      if (!vendorId || typeof vendorId !== 'string') {
        return res.status(400).json({ error: 'vendorId is required' });
      }

      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const refsSnap = await db
        .collection('business_referrals')
        .where('vendorId', '==', vendorId)
        .get();

      const productCounts: Record<string, number> = {};
      let count = 0;
      refsSnap.docs.forEach((d) => {
        const data = d.data();
        const ts = data.timestamp?.toDate ? data.timestamp.toDate() : new Date(data.timestamp);
        if (ts >= startOfMonth) {
          count++;
          if (data.productId) {
            productCounts[data.productId] = (productCounts[data.productId] || 0) + 1;
          }
        }
      });

      return res.status(200).json({ count, productCounts });
    } catch (error: any) {
      console.error('[business/get-vendor-referrals]', error);
      return res.status(500).json({ error: 'Failed to fetch referrals' });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTION: activate-subscription — verify Paystack payment against
  // admin-configured BusinessCommercialConfig plans & activate vendor
  // ═══════════════════════════════════════════════════════════════
  if (action === 'activate-subscription') {
    try {
      const { activationToken, reference, planId } = req.body || {};
      if (!activationToken || !reference) {
        return res
          .status(400)
          .json({ error: 'activationToken and payment reference are required' });
      }

      const vendorsSnap = await db
        .collection('business_vendors')
        .where('activationToken', '==', activationToken)
        .limit(1)
        .get();

      if (vendorsSnap.empty) {
        return res.status(404).json({ error: 'Invalid or expired activation link' });
      }

      const vendorDoc = vendorsSnap.docs[0];
      const vendorData = vendorDoc.data();

      if (vendorData.status === 'ACTIVE' && vendorData.accessCode) {
        return res.status(400).json({ error: 'This vendor is already activated' });
      }

      const config = await loadCommercialConfig(db);
      const selectedPlan = resolvePlanForVendor(planId || vendorData.subscriptionPlan, config);

      const payment = await verifyPaystackPayment(reference);
      if (payment?.status !== 'success') {
        return res.status(400).json({ error: 'Payment was not successful' });
      }

      const expectedAmountKobo = selectedPlan.priceNgn * 100;
      const paidAmount = Number(payment.amount || 0);
      if (paidAmount < expectedAmountKobo * 0.99) {
        return res.status(400).json({
          error: `Payment amount does not match the ${selectedPlan.name} price (₦${selectedPlan.priceNgn.toLocaleString()})`,
        });
      }

      const now = new Date();
      const endDate = new Date(now.getTime() + selectedPlan.durationDays * 24 * 60 * 60 * 1000);
      const accessCode = vendorData.accessCode || generateAccessCode();

      await vendorDoc.ref.update({
        status: 'ACTIVE',
        isSuspended: false,
        accessCode,
        accessCodePlain: accessCode,
        entitlementType: 'PAID_SUBSCRIPTION',
        subscriptionPlan: selectedPlan.name,
        subscriptionStartDate: now,
        subscriptionEndDate: endDate,
        activatedAt: FieldValue.serverTimestamp(),
        activationMethod: 'PAYSTACK',
        updatedAt: FieldValue.serverTimestamp(),
      });

      await db.collection('vendor_subscription_payments').add({
        vendorId: vendorDoc.id,
        vendorBusinessName: vendorData.businessName,
        vendorDocId: vendorData.vendorId,
        plan: selectedPlan.name,
        amount: paidAmount / 100,
        paystackReference: reference,
        paystackStatus: payment.status,
        channel: payment.channel || null,
        paidAt: payment.paid_at || null,
        customerEmail: payment.customer?.email || null,
        subscriptionStartDate: now,
        subscriptionEndDate: endDate,
        type: 'ACTIVATION',
        createdAt: FieldValue.serverTimestamp(),
      });

      return res.status(200).json({
        success: true,
        accessCode,
        subscriptionEndDate: endDate.toISOString(),
        businessName: vendorData.businessName,
      });
    } catch (error: any) {
      console.error('[business/activate-subscription]', error);
      return res.status(500).json({ error: error.message || 'Activation failed' });
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // ACTION: renew-subscription — extend vendor access via Paystack
  // using admin-configured plan pricing & durations
  // ═══════════════════════════════════════════════════════════════
  if (action === 'renew-subscription') {
    try {
      const { vendorDocId, reference, plan } = req.body || {};
      if (!vendorDocId || !reference || !plan) {
        return res.status(400).json({ error: 'vendorDocId, reference, and plan are required' });
      }

      const vendorRef = db.collection('business_vendors').doc(vendorDocId);
      const vendorDoc = await vendorRef.get();
      if (!vendorDoc.exists) {
        return res.status(404).json({ error: 'Vendor not found' });
      }

      const vendorData = vendorDoc.data()!;
      const config = await loadCommercialConfig(db);
      const selectedPlan = resolvePlanForVendor(plan, config);

      const payment = await verifyPaystackPayment(reference);
      if (payment?.status !== 'success') {
        return res.status(400).json({ error: 'Payment was not successful' });
      }

      const expectedAmountKobo = selectedPlan.priceNgn * 100;
      const paidAmount = Number(payment.amount || 0);
      if (paidAmount < expectedAmountKobo * 0.99) {
        return res.status(400).json({
          error: `Payment amount does not match ${selectedPlan.name} (₦${selectedPlan.priceNgn.toLocaleString()})`,
        });
      }

      const now = new Date();
      const currentPaidEnd = parseFirestoreDate(vendorData.subscriptionEndDate);
      const currentFreeEnd = parseFirestoreDate(vendorData.freeListingEndDate);
      const latestActiveEnd = [currentPaidEnd, currentFreeEnd]
        .filter((d): d is Date => Boolean(d && d > now))
        .sort((a, b) => b.getTime() - a.getTime())[0];

      const startFrom = latestActiveEnd || now;
      const newEndDate = new Date(
        startFrom.getTime() + selectedPlan.durationDays * 24 * 60 * 60 * 1000
      );

      await vendorRef.update({
        status: 'ACTIVE',
        isSuspended: false,
        entitlementType: 'PAID_SUBSCRIPTION',
        subscriptionPlan: selectedPlan.name,
        subscriptionStartDate: vendorData.subscriptionStartDate || startFrom,
        subscriptionEndDate: newEndDate,
        renewedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      await db.collection('vendor_subscription_payments').add({
        vendorId: vendorDoc.id,
        vendorBusinessName: vendorData.businessName,
        vendorDocId: vendorData.vendorId,
        plan: selectedPlan.name,
        amount: paidAmount / 100,
        paystackReference: reference,
        paystackStatus: payment.status,
        channel: payment.channel || null,
        paidAt: payment.paid_at || null,
        customerEmail: payment.customer?.email || null,
        subscriptionStartDate: startFrom,
        subscriptionEndDate: newEndDate,
        type: 'RENEWAL',
        createdAt: FieldValue.serverTimestamp(),
      });

      return res.status(200).json({
        success: true,
        subscriptionEndDate: newEndDate.toISOString(),
        plan: selectedPlan.name,
      });
    } catch (error: any) {
      console.error('[business/renew-subscription]', error);
      return res.status(500).json({ error: error.message || 'Renewal failed' });
    }
  }

  return res.status(404).json({ error: 'Unknown action' });
}
