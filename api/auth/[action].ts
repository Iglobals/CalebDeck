import { lifeAdmin } from '../../server/life-admin.js';
import { manageLifeTester } from '../../server/life-tester.js';
import { pilotProfile } from '../../game-server/edge/profile.js';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ICAClient } from 'iglobals-auth-client';
import crypto from 'crypto';
import { adminDb, ensureFirebaseAdmin, readFirebaseAdminEnv } from '../../server/firebase-admin.js';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';
import { verifyAdmin } from '../../server/verify-admin.js';
import {
    ADMIN_ACTIVITY_LOGS_COLLECTION,
    ADMIN_ALLOWLIST_COLLECTION,
    type AdminActivityCategory,
    getBootstrapAdminEmails,
    getRequestMeta,
    isEmailAllowedForAdmin,
    isValidAdminEmail,
    normalizeAdminEmail,
    recordAdminActivity,
    syncBootstrapAllowlistDocs,
} from '../../server/admin-access.js';

// ─── Shared Utilities ───────────────────────────────────────────────

interface CookieOptions {
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: 'lax' | 'strict' | 'none';
    path?: string;
    maxAge?: number;
}

function serializeCookie(name: string, value: string, opts: CookieOptions = {}): string {
    let str = `${name}=${encodeURIComponent(value)}`;
    if (opts.path) str += `; Path=${opts.path}`;
    if (opts.httpOnly) str += '; HttpOnly';
    if (opts.secure) str += '; Secure';
    if (opts.sameSite) str += `; SameSite=${opts.sameSite.charAt(0).toUpperCase() + opts.sameSite.slice(1)}`;
    if (opts.maxAge !== undefined) str += `; Max-Age=${opts.maxAge}`;
    return str;
}

function parseCookies(cookieHeader: string): Record<string, string> {
    const cookies: Record<string, string> = {};
    if (!cookieHeader) return cookies;
    cookieHeader.split(';').forEach(pair => {
        const [key, ...rest] = pair.trim().split('=');
        if (key) cookies[key.trim()] = decodeURIComponent(rest.join('=').trim());
    });
    return cookies;
}

function getEnvConfig() {
    const isLocal = process.env.NODE_ENV === 'development' || !process.env.VERCEL_ENV;
    // Prefer the env var so .env controls it; fallback to sensible defaults
    const redirectUri = process.env.ICA_REDIRECT_URI?.trim()
        || (isLocal
            ? 'http://localhost:3000/api/auth/callback'
            : 'https://calebdeck.com/api/auth/callback');
    return { isLocal, redirectUri };
}

// ─── LOGIN Handler ──────────────────────────────────────────────────

async function handleLogin(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { isLocal, redirectUri } = getEnvConfig();

    if (!process.env.ICA_BASE_URL || !process.env.ICA_CLIENT_ID || !process.env.ICA_CLIENT_SECRET) {
        console.error("Missing ICA environment variables.");
        return res.status(500).json({ error: 'Auth configuration missing' });
    }

    const icaClient = new ICAClient({
        baseUrl: process.env.ICA_BASE_URL,
        clientId: process.env.ICA_CLIENT_ID,
        clientSecret: process.env.ICA_CLIENT_SECRET,
        redirectUri,
        scopes: ['openid', 'profile', 'email'],
    });

    const { codeVerifier, codeChallenge } = icaClient.generatePKCE();
    const state = crypto.randomUUID();

    // Capture the origin the user came from so the callback can redirect back
    const returnTo = typeof req.query.return_to === 'string' ? req.query.return_to : '';

    const isSecure = !isLocal;

    const cookieOptions: CookieOptions = {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 15,
    };

    const verifierCookie = serializeCookie('ica_code_verifier', codeVerifier, cookieOptions);
    const stateCookie = serializeCookie('ica_state', state, cookieOptions);
    // Store the return-to origin so the callback can redirect the user back
    const returnToCookie = serializeCookie('ica_return_to', returnTo, cookieOptions);

    const authUrl = icaClient.getAuthorizationUrl(state, codeChallenge);

    res.setHeader('Set-Cookie', [verifierCookie, stateCookie, returnToCookie]);
    res.redirect(302, authUrl);
}

// ─── CALLBACK Handler ───────────────────────────────────────────────

async function handleCallback(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const db = adminDb();
    ensureFirebaseAdmin();
    const auth = getAuth();

    // 1. Rate Limiting (Firestore-based by IP)
    const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
    if (ip !== 'unknown') {
        const cleanIp = Array.isArray(ip) ? ip[0] : ip.split(',')[0].trim();
        const rlRef = db.collection('rate_limits').doc(`ica_callback_${cleanIp}`);
        const rlDoc = await rlRef.get();
        const now = Date.now();

        if (rlDoc.exists) {
            const data = rlDoc.data()!;
            if (now - data.timestamp < 1000 * 60) {
                if (data.count >= 10) {
                    return res.status(429).json({ error: 'Too many requests. Please try again later.' });
                }
                await rlRef.update({ count: FieldValue.increment(1) });
            } else {
                await rlRef.set({ timestamp: now, count: 1 });
            }
        } else {
            await rlRef.set({ timestamp: now, count: 1 });
        }
    }

    const { isLocal, redirectUri } = getEnvConfig();

    const icaClient = new ICAClient({
        baseUrl: process.env.ICA_BASE_URL!,
        clientId: process.env.ICA_CLIENT_ID!,
        clientSecret: process.env.ICA_CLIENT_SECRET!,
        redirectUri,
        scopes: ['openid', 'profile', 'email'],
    });

    // 2. Read query params and cookies
    const { code, state, error, error_description } = req.query;

    if (error) {
        return res.redirect(302, `/?auth_error=${encodeURIComponent(String(error_description || error))}`);
    }

    if (!code || !state || typeof code !== 'string' || typeof state !== 'string') {
        return res.redirect(302, '/?auth_error=' + encodeURIComponent('Missing code or state parameter'));
    }

    const cookies = parseCookies(req.headers.cookie || '');
    const storedCodeVerifier = cookies['ica_code_verifier'];
    const storedState = cookies['ica_state'];

    // 3. Clear the cookies immediately
    const clearCookieOptions: CookieOptions = {
        httpOnly: true,
        secure: !isLocal,
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
    };
    const clearVerifierCookie = serializeCookie('ica_code_verifier', '', clearCookieOptions);
    const clearStateCookie = serializeCookie('ica_state', '', clearCookieOptions);

    let cookiesToSet = [clearVerifierCookie, clearStateCookie];

    const redirectWithError = (msg: string) => {
        if (cookiesToSet.length > 0) res.setHeader('Set-Cookie', cookiesToSet);
        return res.redirect(302, `/?auth_error=${encodeURIComponent(msg)}`);
    };

    // 4. Validate State (CSRF protection)
    if (!storedState || state !== storedState) {
        return redirectWithError('State mismatch. Please try logging in again.');
    }

    if (!storedCodeVerifier) {
        return redirectWithError('Missing code verifier. Please try logging in again.');
    }

    // 5. Exchange code for tokens
    const tokens = await icaClient.exchangeCode(code, storedCodeVerifier);

    // 6. Verify ID token and extract claims
    const claims = await icaClient.verifyToken(tokens.id_token);

    if (!claims.email_verified) {
        return redirectWithError('Email must be verified to sign in.');
    }

    if (!claims.email) {
        return redirectWithError('Email claim is missing from token.');
    }

    // 7. Firebase User Resolution
    let uid: string;

    try {
        const userRecord = await auth.getUserByEmail(claims.email);
        uid = userRecord.uid;

        // Keep icaSub in sync for existing users
        await db.collection('users').doc(uid).set({
            icaSub: claims.sub,
            ...(tokens.refresh_token ? { icaRefreshToken: tokens.refresh_token } : {})
        }, { merge: true });

    } catch (resolveError: any) {
        if (resolveError.code === 'auth/user-not-found') {
            // Create a new user
            const newUser = await auth.createUser({
                email: claims.email,
                emailVerified: true,
                displayName: claims.name || claims.given_name || '',
            });
            uid = newUser.uid;

            // Set default student role and icaSub
            await db.collection('users').doc(uid).set({
                role: 'STUDENT',
                email: claims.email,
                icaSub: claims.sub,
                walletBalance: 0,
                createdAt: FieldValue.serverTimestamp(),
                ...(tokens.refresh_token ? { icaRefreshToken: tokens.refresh_token } : {})
            }, { merge: true });
        } else {
            throw resolveError;
        }
    }

    // 8. Mint Custom Token
    const customToken = await auth.createCustomToken(uid);

    // 9. Set custom token as a short-lived (30s) non-httpOnly cookie
    const customTokenCookie = serializeCookie('ica_custom_token', customToken, {
        httpOnly: false,
        secure: !isLocal,
        sameSite: 'lax',
        path: '/',
        maxAge: 30,
    });

    cookiesToSet.push(customTokenCookie);

    // 10. Redirect to frontend — if the user came from localhost, send them back there
    const returnTo = cookies['ica_return_to'] || '';
    const clearReturnToCookie = serializeCookie('ica_return_to', '', clearCookieOptions);
    cookiesToSet.push(clearReturnToCookie);

    res.setHeader('Set-Cookie', cookiesToSet);

    let requested: URL | undefined;
    try { requested = new URL(returnTo); } catch { /* Default to home. */ }
    const destination = requested?.pathname === '/caleb-life' ? '/caleb-life' : '/';
    if (requested?.protocol === 'http:' && requested.hostname === 'localhost') {
        // Redirect back to local dev with the token as a query param
        // (cookie won't survive cross-origin, so pass it explicitly)
        const localUrl = new URL(destination, requested.origin);
        localUrl.searchParams.set('ica_token', customToken);
        return res.redirect(302, localUrl.toString());
    }

    res.redirect(302, destination);
}

// ─── LOGOUT Handler ─────────────────────────────────────────────────

async function handleLogout(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const db = adminDb();
    ensureFirebaseAdmin();
    const auth = getAuth();

    // 1. Get Firebase ID token from Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid authorization header' });
    }

    const idToken = authHeader.split('Bearer ')[1];

    let decodedToken;
    try {
        decodedToken = await auth.verifyIdToken(idToken);
    } catch (verifyErr) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }

    const uid = decodedToken.uid;

    // 2. Fetch the user's ICA refresh token from Firestore
    const userRef = db.collection('users').doc(uid);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
        return res.status(404).json({ error: 'User not found' });
    }

    const userData = userDoc.data();
    const refreshToken = userData?.icaRefreshToken;

    if (refreshToken) {
        try {
            const revokeUrl = `${process.env.ICA_BASE_URL}/api/auth/revoke`;
            const basicAuth = Buffer.from(`${process.env.ICA_CLIENT_ID}:${process.env.ICA_CLIENT_SECRET}`).toString('base64');

            const revokeRes = await fetch(revokeUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Authorization': `Basic ${basicAuth}`
                },
                body: new URLSearchParams({
                    token: refreshToken,
                    token_type_hint: 'refresh_token'
                }).toString()
            });

            if (!revokeRes.ok) {
                console.warn(`Failed to revoke token on ICA server: ${revokeRes.status} ${revokeRes.statusText}`);
            }
        } catch (err) {
            console.warn('Network error while revoking ICA token:', err);
        }

        // 3. Clear the refresh token from Firestore
        await userRef.update({
            icaRefreshToken: FieldValue.delete()
        });
    }

    return res.status(200).json({ success: true });
}

// ─── ADMIN GOOGLE AUTH, ALLOWLIST & AUDIT LOG Handlers ──────────────

const ALLOWED_CLIENT_LOG_CATEGORIES = new Set<AdminActivityCategory>([
    'SETTINGS',
    'CATALOG',
    'ORDERS',
    'BUSINESS_MODEL',
    'SYSTEM',
]);

async function handleAdminGoogleVerify(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    const idToken = authHeader.slice('Bearer '.length).trim();
    ensureFirebaseAdmin();
    const auth = getAuth();
    const db = adminDb();
    const reqMeta = getRequestMeta(req);

    let decoded;
    try {
        decoded = await auth.verifyIdToken(idToken, true);
    } catch {
        return res.status(401).json({ error: 'Invalid or expired Google session. Please sign in again.' });
    }

    const provider = String(decoded.firebase?.sign_in_provider || '');
    const email = normalizeAdminEmail(decoded.email);
    const displayName = String(decoded.name || email.split('@')[0] || 'Admin').trim();

    if (provider !== 'google.com' || !email || decoded.email_verified !== true) {
        await recordAdminActivity(db, {
            actorUid: decoded.uid,
            actorEmail: email || 'unknown',
            actorName: displayName,
            action: 'ADMIN_LOGIN_DENIED',
            category: 'AUTH',
            summary: `Rejected non-Google or unverified admin sign-in attempt (${provider || 'unknown provider'}).`,
            target: email || decoded.uid,
            metadata: { provider, emailVerified: decoded.email_verified === true },
            ...reqMeta,
        });
        return res.status(403).json({
            error: 'Access denied. Only verified Google accounts on the admin allowlist can sign in.',
        });
    }

    const allowCheck = await isEmailAllowedForAdmin(db, email);

    if (!allowCheck.allowed) {
        // Ensure a denied or revoked account never retains stale ADMIN privileges
        const userRef = db.collection('users').doc(decoded.uid);
        const userSnap = await userRef.get();
        if (userSnap.exists && String(userSnap.data()?.role || '').toUpperCase() === 'ADMIN') {
            await userRef.set(
                { role: 'STUDENT', updatedAt: FieldValue.serverTimestamp() },
                { merge: true }
            );
        }

        await recordAdminActivity(db, {
            actorUid: decoded.uid,
            actorEmail: email,
            actorName: displayName,
            action: 'ADMIN_LOGIN_DENIED',
            category: 'AUTH',
            summary: `Unauthorized Google account (${email}) attempted to sign into Admin Console.`,
            target: email,
            ...reqMeta,
        });

        return res.status(403).json({
            error: 'Access denied. This Google account is not authorized for CalebDeck Admin.',
        });
    }

    if (allowCheck.isBootstrap) {
        await syncBootstrapAllowlistDocs(db);
    }

    const nowIso = new Date().toISOString();

    await Promise.all([
        db.collection('users').doc(decoded.uid).set(
            {
                uid: decoded.uid,
                email,
                fullName: displayName,
                displayName,
                photoURL: decoded.picture || null,
                role: 'ADMIN',
                authProvider: 'google.com',
                lastAdminLoginAt: nowIso,
                updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
        ),
        db.collection(ADMIN_ALLOWLIST_COLLECTION).doc(email).set(
            {
                email,
                status: 'ACTIVE',
                uid: decoded.uid,
                displayName,
                photoURL: decoded.picture || null,
                lastLoginAt: nowIso,
                updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
        ),
    ]);

    await recordAdminActivity(db, {
        actorUid: decoded.uid,
        actorEmail: email,
        actorName: displayName,
        action: 'ADMIN_LOGIN_SUCCESS',
        category: 'AUTH',
        summary: `${displayName} (${email}) signed into Admin Console with Google.`,
        target: email,
        metadata: { isBootstrap: allowCheck.isBootstrap },
        ...reqMeta,
    });

    return res.status(200).json({
        authorized: true,
        uid: decoded.uid,
        email,
        name: displayName,
        isBootstrap: allowCheck.isBootstrap,
    });
}

async function handleAdminAllowlistList(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST' && req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const admin = await verifyAdmin(req);
    if (!admin) {
        return res.status(403).json({ error: 'Unauthorized: Admin access required' });
    }

    const db = adminDb();
    await syncBootstrapAllowlistDocs(db);

    const bootstrapSet = getBootstrapAdminEmails();
    const snap = await db.collection(ADMIN_ALLOWLIST_COLLECTION).get();

    const admins = snap.docs
        .map((doc) => {
            const d = doc.data() || {};
            const email = normalizeAdminEmail(d.email || doc.id);
            const isBootstrap = bootstrapSet.has(email);
            return {
                email,
                status: String(d.status || 'ACTIVE').toUpperCase() === 'REVOKED' && !isBootstrap ? 'REVOKED' : 'ACTIVE',
                label: d.label || (isBootstrap ? 'Founder / Primary Admin' : 'Admin'),
                isBootstrap,
                displayName: d.displayName || null,
                addedByEmail: d.addedByEmail || null,
                addedByName: d.addedByName || null,
                addedAt: d.addedAt || null,
                lastLoginAt: d.lastLoginAt || null,
                revokedByEmail: d.revokedByEmail || null,
                revokedAt: d.revokedAt || null,
            };
        })
        .sort((a, b) => {
            if (a.status !== b.status) return a.status === 'ACTIVE' ? -1 : 1;
            if (a.isBootstrap !== b.isBootstrap) return a.isBootstrap ? -1 : 1;
            return a.email.localeCompare(b.email);
        });

    return res.status(200).json({ admins });
}

async function handleAdminAllowlistAdd(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const admin = await verifyAdmin(req);
    if (!admin) {
        return res.status(403).json({ error: 'Unauthorized: Admin access required' });
    }

    const targetEmail = normalizeAdminEmail(req.body?.email);
    const label = String(req.body?.label || 'Admin').trim().slice(0, 60) || 'Admin';

    if (!isValidAdminEmail(targetEmail)) {
        return res.status(400).json({ error: 'Please enter a valid Google email address.' });
    }

    const db = adminDb();
    const ref = db.collection(ADMIN_ALLOWLIST_COLLECTION).doc(targetEmail);
    const existing = await ref.get();
    if (existing.exists && String(existing.data()?.status || '').toUpperCase() === 'ACTIVE') {
        return res.status(409).json({ error: 'This email is already on the active admin allowlist.' });
    }

    const nowIso = new Date().toISOString();
    const reqMeta = getRequestMeta(req);

    await ref.set(
        {
            email: targetEmail,
            status: 'ACTIVE',
            label,
            source: 'ADMIN_CONSOLE',
            addedByUid: admin.uid,
            addedByEmail: admin.email,
            addedByName: admin.name || admin.email,
            addedAt: nowIso,
            revokedByUid: FieldValue.delete(),
            revokedByEmail: FieldValue.delete(),
            revokedAt: FieldValue.delete(),
            updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
    );

    await recordAdminActivity(db, {
        actorUid: admin.uid,
        actorEmail: admin.email,
        actorName: admin.name || admin.email,
        action: 'ADMIN_ALLOWLIST_ADDED',
        category: 'ALLOWLIST',
        summary: `${admin.name || admin.email} added ${targetEmail} (${label}) to the Admin Allowlist.`,
        target: targetEmail,
        metadata: { label },
        ...reqMeta,
    });

    return res.status(200).json({ success: true, email: targetEmail, label, addedAt: nowIso });
}

async function handleAdminAllowlistRemove(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const admin = await verifyAdmin(req);
    if (!admin) {
        return res.status(403).json({ error: 'Unauthorized: Admin access required' });
    }

    const targetEmail = normalizeAdminEmail(req.body?.email);
    if (!isValidAdminEmail(targetEmail)) {
        return res.status(400).json({ error: 'Invalid email address.' });
    }

    if (getBootstrapAdminEmails().has(targetEmail)) {
        return res.status(400).json({
            error: 'Protected founder accounts configured via server environment cannot be removed here.',
        });
    }

    if (targetEmail === admin.email) {
        return res.status(400).json({ error: 'You cannot revoke your own active admin access.' });
    }

    const db = adminDb();
    ensureFirebaseAdmin();
    const auth = getAuth();
    const nowIso = new Date().toISOString();
    const reqMeta = getRequestMeta(req);

    await db.collection(ADMIN_ALLOWLIST_COLLECTION).doc(targetEmail).set(
        {
            email: targetEmail,
            status: 'REVOKED',
            revokedByUid: admin.uid,
            revokedByEmail: admin.email,
            revokedByName: admin.name || admin.email,
            revokedAt: nowIso,
            updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
    );

    // Immediately downgrade Firestore role and revoke refresh tokens for this email
    const matchingUsers = await db.collection('users').where('email', '==', targetEmail).get();
    await Promise.all(
        matchingUsers.docs.map(async (uDoc) => {
            await uDoc.ref.set(
                { role: 'STUDENT', updatedAt: FieldValue.serverTimestamp() },
                { merge: true }
            );
            try {
                await auth.revokeRefreshTokens(uDoc.id);
            } catch {
                // Ignore if Firebase Auth user doesn't exist
            }
        })
    );

    await recordAdminActivity(db, {
        actorUid: admin.uid,
        actorEmail: admin.email,
        actorName: admin.name || admin.email,
        action: 'ADMIN_ALLOWLIST_REMOVED',
        category: 'ALLOWLIST',
        summary: `${admin.name || admin.email} revoked Admin access for ${targetEmail}.`,
        target: targetEmail,
        metadata: { revokedUserDocs: matchingUsers.size },
        ...reqMeta,
    });

    return res.status(200).json({ success: true, email: targetEmail, revokedAt: nowIso });
}

async function handleAdminActivityLogs(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST' && req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const admin = await verifyAdmin(req);
    if (!admin) {
        return res.status(403).json({ error: 'Unauthorized: Admin access required' });
    }

    const db = adminDb();
    const rawLimit = Number(req.body?.limit || req.query.limit || 100);
    const limitCount = Math.min(Math.max(Number.isFinite(rawLimit) ? rawLimit : 100, 10), 200);

    const snap = await db
        .collection(ADMIN_ACTIVITY_LOGS_COLLECTION)
        .orderBy('createdAt', 'desc')
        .limit(limitCount)
        .get();

    const entries = snap.docs.map((doc) => {
        const d = doc.data() || {};
        return {
            id: doc.id,
            actorUid: d.actorUid || null,
            actorEmail: d.actorEmail || 'unknown',
            actorName: d.actorName || null,
            action: d.action || 'ADMIN_ACTION',
            category: d.category || 'SYSTEM',
            summary: d.summary || '',
            target: d.target || null,
            metadata: d.metadata || {},
            createdAt: d.createdAt || null,
        };
    });

    return res.status(200).json({ entries });
}

async function handleAdminActivityRecord(req: VercelRequest, res: VercelResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const admin = await verifyAdmin(req);
    if (!admin) {
        return res.status(403).json({ error: 'Unauthorized: Admin access required' });
    }

    const action = String(req.body?.action || '').trim();
    const summary = String(req.body?.summary || '').trim();
    const rawCategory = String(req.body?.category || 'SETTINGS').trim().toUpperCase() as AdminActivityCategory;
    const category: AdminActivityCategory = ALLOWED_CLIENT_LOG_CATEGORIES.has(rawCategory)
        ? rawCategory
        : 'SETTINGS';

    if (!action || !summary) {
        return res.status(400).json({ error: 'action and summary are required' });
    }

    const db = adminDb();
    const reqMeta = getRequestMeta(req);
    const id = await recordAdminActivity(db, {
        actorUid: admin.uid,
        actorEmail: admin.email,
        actorName: admin.name || admin.email,
        action,
        category,
        summary,
        target: req.body?.target ? String(req.body.target) : null,
        metadata: typeof req.body?.metadata === 'object' && req.body.metadata !== null ? req.body.metadata : {},
        ...reqMeta,
    });

    return res.status(200).json({ success: true, id });
}

// ─── Router ─────────────────────────────────────────────────────────

export default async function handler(req: VercelRequest, res: VercelResponse) {
    const action = Array.isArray(req.query.action) ? req.query.action[0] : req.query.action;

    try {
        if (action === 'admin-life-tester' || action === 'admin-life') {
            res.setHeader('Cache-Control', 'private, no-store');
            if (req.method !== 'POST') return res.status(405).end();
            const admin = await verifyAdmin(req);
            if (!admin) return res.status(403).json({ error: 'Admin access required.' });
            if (action === 'admin-life') {
                const data = await lifeAdmin(getAuth(), adminDb(), req.body);
                if (!data) return res.status(400).json({ error: 'Invalid Caleb Life view.' });
                return res.status(200).json(data);
            }
            const result = await manageLifeTester(getAuth(), req.body, async (operation: string, uid: string) => {
                await recordAdminActivity(adminDb(), {
                    actorUid: admin.uid, actorEmail: admin.email, actorName: admin.name,
                    category: 'SETTINGS', action: 'LIFE_TESTER_' + operation.toUpperCase(),
                    summary: 'Caleb Life tester access · ' + operation, target: uid, ...getRequestMeta(req),
                });
            });
            return res.status(result.status).json(result.data);
        }
        if (action === 'life-pilot') {
            res.setHeader('Cache-Control', 'private, no-store');
            if (process.env.CALEB_LIFE_EDGE_PILOT !== 'true') return res.status(404).end();
            // The public Firebase project ID is the only information used by
            // the credential-free room check. Never read a student profile here.
            if (req.method === 'GET') {
                try {
                    const project = ensureFirebaseAdmin().options.projectId || readFirebaseAdminEnv().projectId;
                    if (project) return res.status(200).json({ project });
                } catch { /* Report an unavailable bridge without exposing configuration. */ }
                return res.status(503).end();
            }
            if (req.method !== 'POST') return res.status(405).end();
            const token = req.headers.authorization?.match(/^Bearer (\S{1,8192})$/)?.[1];
            if (!token) return res.status(403).end();
            try {
                const db = adminDb();
                const result = await pilotProfile(getAuth(), db, token, req.body);
                return res.status(result.status).json(result.data ?? {});
            } catch {
                return res.status(503).end();
            }
        }
        if (action === 'login') return await handleLogin(req, res);
        if (action === 'callback') return await handleCallback(req, res);
        if (action === 'logout') return await handleLogout(req, res);
        if (action === 'admin-google-verify') return await handleAdminGoogleVerify(req, res);
        if (action === 'admin-allowlist-list') return await handleAdminAllowlistList(req, res);
        if (action === 'admin-allowlist-add') return await handleAdminAllowlistAdd(req, res);
        if (action === 'admin-allowlist-remove') return await handleAdminAllowlistRemove(req, res);
        if (action === 'admin-activity-logs') return await handleAdminActivityLogs(req, res);
        if (action === 'admin-activity-record') return await handleAdminActivityRecord(req, res);

        return res.status(404).json({ error: 'Auth route not found', action });
    } catch (err: any) {
        console.error(`[auth/${action}] Handler error:`, err);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
