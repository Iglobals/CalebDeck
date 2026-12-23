import { getAuth } from 'firebase-admin/auth';
import type { VercelRequest } from '@vercel/node';
import { adminDb, ensureFirebaseAdmin } from './firebase-admin.js';
import { isEmailAllowedForAdmin, normalizeAdminEmail } from './admin-access.js';

export interface VerifiedAdminContext {
  uid: string;
  email: string;
  name?: string;
}

/**
 * Verifies that the request is from an authenticated, allowlisted admin user.
 *
 * Security guarantees:
 * 1. Validates Firebase ID token cryptographically with `checkRevoked = true`.
 * 2. Requires a verified email address.
 * 3. Requires `users/{uid}.role === 'ADMIN'` in Firestore.
 * 4. Requires the email to still be active in `admin_allowlist` or
 *    `ADMIN_BOOTSTRAP_EMAILS` — so revoked admins lose API access immediately.
 */
export async function verifyAdmin(req: VercelRequest): Promise<VerifiedAdminContext | null> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;

    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) return null;

    ensureFirebaseAdmin();
    const decodedToken = await getAuth().verifyIdToken(idToken, true);

    const email = normalizeAdminEmail(decodedToken.email);
    if (!email || decodedToken.email_verified !== true) {
      return null;
    }

    const db = adminDb();
    const userDoc = await db.collection('users').doc(decodedToken.uid).get();
    const role = String(userDoc.data()?.role || '').trim().toUpperCase();
    if (!userDoc.exists || role !== 'ADMIN') {
      return null;
    }

    const allowCheck = await isEmailAllowedForAdmin(db, email);
    if (!allowCheck.allowed) {
      return null;
    }

    return {
      uid: decodedToken.uid,
      email,
      name: decodedToken.name || userDoc.data()?.fullName || undefined,
    };
  } catch (error) {
    console.error('Admin auth verification failed:', error);
    return null;
  }
}
