// Run only with the local demo emulators. Bundle the actual Vercel handler
// and import it alongside the root Firebase Admin SDK used by the site.
import { build } from 'esbuild';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import assert from 'node:assert/strict';

const projectId = 'demo-caleb-life';
Object.assign(process.env, {
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8787',
  ADMIN_BOOTSTRAP_EMAILS: '',
});
const app = initializeApp({ projectId });
const auth = getAuth(app), db = getFirestore(app);
const file = new URL('./life-handler-' + randomUUID() + '.mjs', import.meta.url);
try {
  await build({ entryPoints: ['api/auth/[action].ts'], outfile: file.pathname,
    bundle: true, packages: 'external', format: 'esm', platform: 'node' });
  const { default: handler } = await import(file.href);
  const email = randomUUID() + '@example.org';
  const tester = await auth.createUser({ email, emailVerified: true });
  const uid = tester.uid;
  await auth.setCustomUserClaims(uid, { existing: true });
  const admin = await auth.createUser({ email: randomUUID() + '@example.org', emailVerified: true });
  const token = await auth.createCustomToken(admin.uid);
  const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, returnSecureToken: true }),
  });
  const { idToken } = await response.json();
  assert.ok(idToken);
  async function call(body, status, method = 'POST', signedIn = true, action = 'admin-life-tester') {
    const req = { method, body, query: { action },
      headers: signedIn ? { authorization: 'Bearer ' + idToken } : {} };
    const res = {
      setHeader(key, value) { if (key === 'Cache-Control') this.cache = value; },
      status(code) { this.code = code; return this; },
      json(data) { this.data = data; }, end() {},
    };
    await handler(req, res);
    assert.equal(res.cache, 'private, no-store');
    assert.equal(res.code, status);
    return res.data;
  }
  process.env.CALEB_LIFE_EDGE_PILOT = 'false';
  await call({}, 404, 'GET', false, 'life-pilot');
  process.env.CALEB_LIFE_EDGE_PILOT = 'true';
  assert.deepEqual(await call({}, 200, 'GET', false, 'life-pilot'), { project: projectId });
  await call({}, 403, 'POST', false, 'life-pilot');
  await call({}, 403, 'POST', true, 'life-pilot');
  console.log('PASS: the enabled room check only exposes the public project ID and grants no access');
  const grant = { email, uid, operation: 'grant', role: 'ADMIN' };
  await call(grant, 405, 'GET');
  await call(grant, 403, 'POST', false);
  await call(grant, 403);
  await db.doc('users/' + admin.uid).set({ role: 'ADMIN' });
  await call(grant, 403);
  await db.doc('admin_allowlist/' + admin.email).set({ status: 'ACTIVE' });
  await call({ ...grant, operation: 'launch' }, 400);
  await call({ ...grant, uid: admin.uid }, 409);
  await call({ ...grant, email: 'missing@example.org' }, 404);
  const lookup = { email, operation: 'lookup' };
  assert.deepEqual(await call(lookup, 200), { uid, approved: false, eligible: true });
  await auth.updateUser(uid, { emailVerified: false });
  await call(grant, 409);
  await auth.updateUser(uid, { emailVerified: true });
  assert.equal((await call(grant, 200)).approved, true);
  await call(grant, 200);
  assert.deepEqual((await auth.getUser(uid)).customClaims, { existing: true, calebLifePilot: true });
  await auth.updateUser(uid, { disabled: true });
  assert.equal((await call({ ...grant, operation: 'remove' }, 200)).approved, false);
  assert.deepEqual((await auth.getUser(uid)).customClaims, { existing: true });
  await call(grant, 409);
  const logs = await db.collection('admin_activity_logs').where('target', '==', uid).get();
  assert.equal(logs.size, 4);
  assert.ok(logs.docs.every(d => d.data().actorUid === admin.uid));
  await db.doc('admin_allowlist/' + admin.email).update({ status: 'REVOKED' });
  await call(lookup, 403);
  console.log('PASS: admin authorization, lookup, approval, rejection, claim preservation, removal and audit');
} finally {
  await deleteApp(app);
  await unlink(file).catch(() => {});
}
