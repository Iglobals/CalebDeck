import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  addDoc,
  serverTimestamp,
  deleteDoc,
  getDocs,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { perfTracker } from '../utils/perfTracker';
import {
  BusinessCommercialConfig,
  BusinessConfigAuditEntry,
  evaluateVendorEntitlement,
  normalizeBusinessCommercialConfig,
} from './businessModel';

export interface BusinessVendor {
  id: string;
  vendorId: string;
  businessName: string;
  description: string;
  category: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  subscriptionPlan: string;
  subscriptionStartDate?: any; // Preserved historical/active paid subscription start
  subscriptionEndDate?: any;   // Preserved historical/active paid subscription end
  entitlementType?: 'FREE_CAMPAIGN' | 'PAID_SUBSCRIPTION' | 'MANUAL_GRANT';
  freeListingStartDate?: any;  // Non-destructive free-listing campaign start
  freeListingEndDate?: any;    // Non-destructive free-listing campaign expiry
  freeListingMonthsGranted?: number;
  status?: 'PENDING_PAYMENT' | 'ACTIVE' | 'SUSPENDED';
  isSuspended?: boolean;
  activationToken?: string;
  activationMethod?: string;
  accessCode?: string;
  accessCodePlain?: string;
  imageUrl?: string;
  createdAt: any;
  updatedAt: any;
}

export interface BusinessProduct {
  id: string;
  productId: string;
  vendorId: string;
  vendorBusinessName: string;
  vendorPhone: string;
  name: string;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  inStock: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface BusinessReferral {
  id: string;
  vendorId: string;
  productId: string;
  productName: string;
  vendorBusinessName: string;
  userId?: string;
  timestamp: any;
}

export interface VendorSubscriptionPaymentRecord {
  id: string;
  vendorId: string;
  vendorBusinessName: string;
  vendorDocId?: string;
  plan: string;
  amount: number;
  paystackReference?: string | null;
  paystackStatus?: string | null;
  channel?: string | null;
  paidAt?: string | null;
  customerEmail?: string | null;
  subscriptionStartDate?: any;
  subscriptionEndDate?: any;
  freeListingStartDate?: any;
  freeListingEndDate?: any;
  freeListingMonths?: number;
  type: 'ACTIVATION' | 'RENEWAL' | 'FREE_CAMPAIGN_ACTIVATION' | 'ADMIN_FREE_GRANT';
  grantedByEmail?: string | null;
  createdAt: any;
}

// Subscribe to all vendors (Admin)
export const subscribeToBusinessVendors = (callback: (vendors: BusinessVendor[]) => void) => {
  const q = query(collection(db, 'business_vendors'), orderBy('createdAt', 'desc'));
  const t0 = performance.now();
  return onSnapshot(q, (snapshot) => {
    perfTracker.logQuery(
      'business_vendors (subscribeAll)',
      performance.now() - t0,
      'subscribeToBusinessVendors'
    );
    const vendors = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessVendor));
    callback(vendors);
  });
};

// Subscribe to all products (Admin & Vendor Portal)
export const subscribeToBusinessProducts = (callback: (products: BusinessProduct[]) => void) => {
  const q = query(collection(db, 'business_products'), orderBy('createdAt', 'desc'));
  const t0 = performance.now();
  return onSnapshot(q, (snapshot) => {
    perfTracker.logQuery(
      'business_products (subscribeAll)',
      performance.now() - t0,
      'subscribeToBusinessProducts'
    );
    const products = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessProduct));
    callback(products);
  });
};

// Subscribe to historical vendor subscription & free-activation ledger (Admin)
export const subscribeToVendorPaymentHistory = (
  callback: (records: VendorSubscriptionPaymentRecord[]) => void
) => {
  const q = query(
    collection(db, 'vendor_subscription_payments'),
    orderBy('createdAt', 'desc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs.map(
        (d) => ({ id: d.id, ...d.data() } as VendorSubscriptionPaymentRecord)
      );
      callback(records);
    },
    (err) => {
      console.error('subscribeToVendorPaymentHistory error:', err);
      callback([]);
    }
  );
};

// Subscribe to active products only (Customer-facing, respects both paid subscriptions & free-listing grants)
export const subscribeToActiveBusinessProducts = (
  callback: (products: BusinessProduct[]) => void
) => {
  const vendorsQ = query(collection(db, 'business_vendors'));
  const productsQ = query(collection(db, 'business_products'), orderBy('createdAt', 'desc'));
  const settingsRef = doc(db, 'settings', 'platform');

  let currentVendors: BusinessVendor[] = [];
  let currentProducts: BusinessProduct[] = [];
  let currentConfig: BusinessCommercialConfig = normalizeBusinessCommercialConfig(null);
  let vendorsLoaded = false;
  let productsLoaded = false;

  const updateActiveProducts = () => {
    if (!vendorsLoaded || !productsLoaded) return;

    const now = new Date();
    const activeVendorIds = new Set(
      currentVendors
        .filter((v) => evaluateVendorEntitlement(v, currentConfig, now).isListingActive)
        .map((v) => v.id)
    );

    const activeProducts = currentProducts.filter((p) => activeVendorIds.has(p.vendorId));
    callback(activeProducts);
  };

  const unsubSettings = onSnapshot(
    settingsRef,
    (snap) => {
      const raw = snap.exists() ? snap.data() : null;
      currentConfig = normalizeBusinessCommercialConfig(raw?.businessCommercialConfig, raw);
      updateActiveProducts();
    },
    () => {
      updateActiveProducts();
    }
  );

  const unsubVendors = onSnapshot(vendorsQ, (snapshot) => {
    currentVendors = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessVendor));
    vendorsLoaded = true;
    updateActiveProducts();
  });

  const unsubProducts = onSnapshot(productsQ, (snapshot) => {
    currentProducts = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessProduct));
    productsLoaded = true;
    updateActiveProducts();
  });

  return () => {
    unsubSettings();
    unsubVendors();
    unsubProducts();
  };
};

export const generateAccessCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 12; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code.match(/.{1,4}/g)?.join('-') || code;
};

export const getNextVendorId = async (): Promise<string> => {
  const t0 = performance.now();
  const snapshot = await getDocs(collection(db, 'business_vendors'));
  perfTracker.logQuery(
    'business_vendors (full scan for ID)',
    performance.now() - t0,
    'getNextVendorId'
  );
  let maxId = 0;
  snapshot.forEach((d) => {
    const data = d.data();
    if (data.vendorId && data.vendorId.startsWith('CBDK-V-')) {
      const num = parseInt(data.vendorId.split('-')[2], 10);
      if (num > maxId) maxId = num;
    }
  });
  const nextNum = maxId + 1;
  return `CBDK-V-${nextNum.toString().padStart(6, '0')}`;
};

export const getNextProductId = async (): Promise<string> => {
  const t0 = performance.now();
  const snapshot = await getDocs(collection(db, 'business_products'));
  perfTracker.logQuery(
    'business_products (full scan for ID)',
    performance.now() - t0,
    'getNextProductId'
  );
  let maxId = 0;
  snapshot.forEach((d) => {
    const data = d.data();
    if (data.productId && data.productId.startsWith('CBDK-P-')) {
      const num = parseInt(data.productId.split('-')[2], 10);
      if (num > maxId) maxId = num;
    }
  });
  const nextNum = maxId + 1;
  return `CBDK-P-${nextNum.toString().padStart(6, '0')}`;
};

export const addBusinessVendor = async (
  data: Omit<BusinessVendor, 'id' | 'createdAt' | 'updatedAt' | 'vendorId'>
) => {
  const vendorId = await getNextVendorId();
  return addDoc(collection(db, 'business_vendors'), {
    ...data,
    vendorId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const updateBusinessVendor = (id: string, data: Partial<BusinessVendor>) => {
  return updateDoc(doc(db, 'business_vendors', id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
};

export const deleteBusinessVendor = (id: string) => {
  return deleteDoc(doc(db, 'business_vendors', id));
};

export const addBusinessProduct = async (
  data: Omit<BusinessProduct, 'id' | 'createdAt' | 'updatedAt' | 'productId'>
) => {
  const productId = await getNextProductId();
  return addDoc(collection(db, 'business_products'), {
    ...data,
    productId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const updateBusinessProduct = (id: string, data: Partial<BusinessProduct>) => {
  return updateDoc(doc(db, 'business_products', id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
};

export const deleteBusinessProduct = (id: string) => {
  return deleteDoc(doc(db, 'business_products', id));
};

export const logReferralTap = async (
  vendorId: string,
  productId: string,
  productName: string,
  vendorBusinessName: string,
  userId?: string
) => {
  return addDoc(collection(db, 'business_referrals'), {
    vendorId,
    productId,
    productName,
    vendorBusinessName,
    userId: userId || null,
    timestamp: serverTimestamp(),
  });
};

export const subscribeToVendorReferrals = (
  vendorId: string,
  callback: (referrals: BusinessReferral[]) => void
) => {
  const q = query(collection(db, 'business_referrals'));
  return onSnapshot(q, (snapshot) => {
    const refs = snapshot.docs
      .map((d) => ({ id: d.id, ...d.data() } as BusinessReferral))
      .filter((ref) => ref.vendorId === vendorId);
    callback(refs);
  });
};

export const subscribeToAllReferrals = (callback: (referrals: BusinessReferral[]) => void) => {
  const q = query(collection(db, 'business_referrals'), orderBy('timestamp', 'desc'));
  return onSnapshot(q, (snapshot) => {
    const refs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessReferral));
    callback(refs);
  });
};

// ── Secure Admin Backend API Helpers for Commercial Config & Free Grants ──

export async function saveBusinessCommercialConfigApi(
  config: Partial<BusinessCommercialConfig>
): Promise<{ config: BusinessCommercialConfig; changes: string[] }> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Admin authentication required.');

  const response = await fetch('/api/business/update-commercial-config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ config }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Failed to save business commercial configuration.');
  }
  return data;
}

export async function fetchBusinessCommercialAuditApi(): Promise<BusinessConfigAuditEntry[]> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) return [];

  const response = await fetch('/api/business/get-commercial-audit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ limit: 30 }),
  });
  if (!response.ok) return [];
  const data = await response.json().catch(() => ({}));
  return Array.isArray(data.entries) ? data.entries : [];
}

export async function grantVendorFreeListingApi(params: {
  vendorDocId: string;
  months?: number;
}): Promise<{
  accessCode: string;
  freeListingEndDate: string;
  monthsGranted: number;
}> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Admin authentication required.');

  const response = await fetch('/api/business/admin-grant-free-listing', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Failed to grant free listing period.');
  }
  return data;
}
