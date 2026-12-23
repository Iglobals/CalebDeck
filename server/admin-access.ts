import type { VercelRequest } from '@vercel/node';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';

export const ADMIN_ALLOWLIST_COLLECTION = 'admin_allowlist';
export const ADMIN_ACTIVITY_LOGS_COLLECTION = 'admin_activity_logs';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AdminActivityCategory =
  | 'AUTH'
  | 'ALLOWLIST'
  | 'BUSINESS_MODEL'
  | 'SETTINGS'
  | 'CATALOG'
  | 'ORDERS'
  | 'SYSTEM';

export interface AdminActivityLogInput {
  actorUid?: string | null;
  actorEmail: string;
  actorName?: string | null;
  action: string;
  category: AdminActivityCategory;
  summary: string;
  target?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
  userAgent?: string | null;
}

export interface AllowedAdminRecord {
  email: string;
  status: 'ACTIVE' | 'REVOKED';
  label?: string;
  isBootstrap: boolean;
  addedByUid?: string | null;
  addedByEmail?: string | null;
  addedByName?: string | null;
  addedAt?: string | null;
  lastLoginAt?: string | null;
  revokedByEmail?: string | null;
  revokedAt?: string | null;
}

export function normalizeAdminEmail(email: unknown): string {
  return String(email || '').trim().toLowerCase();
}

export function isValidAdminEmail(email: string): boolean {
  const normalized = normalizeAdminEmail(email);
  return normalized.length >= 5 && normalized.length <= 254 && EMAIL_PATTERN.test(normalized);
}

/**
 * Reads bootstrap founder admin emails strictly from the server-only
 * `ADMIN_BOOTSTRAP_EMAILS` environment variable (comma, semicolon, or
 * whitespace separated). Zero emails are hardcoded in source code.
 */
export function getBootstrapAdminEmails(): Set<string> {
  const raw = String(process.env.ADMIN_BOOTSTRAP_EMAILS || '').trim();
  const set = new Set<string>();
  if (!raw) return set;

  for (const part of raw.split(/[\s,;]+/)) {
    const normalized = normalizeAdminEmail(part);
    if (isValidAdminEmail(normalized)) {
      set.add(normalized);
    }
  }
  return set;
}

export function getRequestMeta(req?: VercelRequest): { ip: string | null; userAgent: string | null } {
  if (!req) return { ip: null, userAgent: null };
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : req.socket?.remoteAddress || null;
  const ua = req.headers['user-agent'];
  return {
    ip: rawIp ? String(rawIp).trim().slice(0, 64) : null,
    userAgent: typeof ua === 'string' ? ua.trim().slice(0, 220) : null,
  };
}

export async function isEmailAllowedForAdmin(
  db: Firestore,
  email: unknown
): Promise<{ allowed: boolean; isBootstrap: boolean; record?: Record<string, any> }> {
  const normalized = normalizeAdminEmail(email);
  if (!isValidAdminEmail(normalized)) {
    return { allowed: false, isBootstrap: false };
  }

  const bootstrapSet = getBootstrapAdminEmails();
  const isBootstrap = bootstrapSet.has(normalized);
  if (isBootstrap) {
    const snap = await db.collection(ADMIN_ALLOWLIST_COLLECTION).doc(normalized).get();
    return { allowed: true, isBootstrap: true, record: snap.exists ? snap.data() : undefined };
  }

  const snap = await db.collection(ADMIN_ALLOWLIST_COLLECTION).doc(normalized).get();
  if (!snap.exists) {
    return { allowed: false, isBootstrap: false };
  }

  const data = snap.data() || {};
  const isActive = String(data.status || '').toUpperCase() === 'ACTIVE';
  return { allowed: isActive, isBootstrap: false, record: data };
}

/**
 * Ensures bootstrap founder accounts from `ADMIN_BOOTSTRAP_EMAILS` are
 * represented in `admin_allowlist` so the Admin Access console reflects them
 * accurately alongside dynamically added admins.
 */
export async function syncBootstrapAllowlistDocs(db: Firestore): Promise<void> {
  const bootstrapEmails = Array.from(getBootstrapAdminEmails());
  if (bootstrapEmails.length === 0) return;

  const nowIso = new Date().toISOString();
  await Promise.all(
    bootstrapEmails.map(async (email) => {
      const ref = db.collection(ADMIN_ALLOWLIST_COLLECTION).doc(email);
      const snap = await ref.get();
      if (!snap.exists) {
        await ref.set({
          email,
          status: 'ACTIVE',
          label: 'Founder / Primary Admin',
          source: 'ENV_BOOTSTRAP',
          addedByEmail: 'system-env',
          addedByName: 'Environment Configuration',
          addedAt: nowIso,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else if (snap.data()?.status !== 'ACTIVE') {
        await ref.set(
          {
            status: 'ACTIVE',
            source: 'ENV_BOOTSTRAP',
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    })
  );
}

/**
 * Writes an immutable audit record to `admin_activity_logs` (server-only
 * Firestore collection — clients cannot read, forge, or delete entries).
 */
export async function recordAdminActivity(
  db: Firestore,
  entry: AdminActivityLogInput
): Promise<string> {
  const docRef = db.collection(ADMIN_ACTIVITY_LOGS_COLLECTION).doc();
  const nowIso = new Date().toISOString();

  await docRef.set({
    id: docRef.id,
    actorUid: entry.actorUid || null,
    actorEmail: normalizeAdminEmail(entry.actorEmail) || 'unknown',
    actorName: entry.actorName ? String(entry.actorName).trim().slice(0, 120) : null,
    action: String(entry.action || 'ADMIN_ACTION').trim().toUpperCase().slice(0, 64),
    category: entry.category,
    summary: String(entry.summary || '').trim().slice(0, 400),
    target: entry.target ? String(entry.target).trim().slice(0, 200) : null,
    metadata: entry.metadata || {},
    ip: entry.ip || null,
    userAgent: entry.userAgent || null,
    createdAt: nowIso,
    serverTimestamp: FieldValue.serverTimestamp(),
  });

  return docRef.id;
}
