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
  async function call(body, status, method = 'POST', signedIn = true, action = 'admin-life-tester', bearer = idToken) {
    const req = { method, body, query: { action },
      headers: signedIn ? { authorization: 'Bearer ' + bearer } : {} };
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
  const dashboard = (view, status = 200, cursor) => call({ view, cursor }, status, 'POST', true, 'admin-life');
  await call({ view: 'testers' }, 403, 'POST', false, 'admin-life');
  await dashboard('overview', 403);
  const grant = { email, uid, operation: 'grant', role: 'ADMIN' };
  await call(grant, 405, 'GET');
  await call(grant, 403, 'POST', false);
  await call(grant, 403);
  await db.doc('users/' + admin.uid).set({ role: 'ADMIN' });
  await call(grant, 403);
  await db.doc('admin_allowlist/' + admin.email).set({ status: 'ACTIVE' });
  await dashboard('invalid', 400);
  await dashboard('players', 400, 'other/path');
  assert.deepEqual((await dashboard('testers')).testers, []);
  const before = await dashboard('overview');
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
  assert.deepEqual((await dashboard('testers')).testers, [{ uid, email, eligible: true, nickname: null, lastAt: null }]);
  const ticket = await auth.createCustomToken(uid);
  const signIn = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: ticket, returnSecureToken: true }),
  });
  const { idToken: testerToken } = await signIn.json();
  assert.ok(testerToken);
  const visit = body => call(body, 200, 'POST', true, 'life-pilot', testerToken);
  await visit({ uid: admin.uid });
  await visit({ profile: { nickname: 'Kemi', bed: 3 } });
  await visit({});
  const [returning] = (await dashboard('testers')).testers;
  assert.equal(returning.nickname, 'Kemi');
  assert.ok(returning.lastAt > 0);
  const after = await dashboard('overview');
  assert.equal(after.profiles, before.profiles + 1);
  assert.equal(after.visits, before.visits + 1);
  assert.equal(after.daily[6], before.daily[6] + 1);
  assert.equal(after.weekly, before.weekly + 1);
  assert.equal(after.monthly, before.monthly + 1);
  const page = await dashboard('players');
  const player = page.players.find(p => p.nickname === 'Kemi');
  assert.equal(player.visits, 1);
  assert.ok(player.createdAt > 0 && player.lastAt > 0);
  assert.deepEqual(Object.keys(player).sort(), ['createdAt', 'lastAt', 'nickname', 'visits']);
  const batch = db.batch();
  for (let i = 0; i < 26; i++) batch.set(db.doc('calebLifeProfiles/t' + i), { nickname: 'Test' + i, bed: 1 });
  await batch.commit();
  const firstPage = await dashboard('players');
  assert.equal(firstPage.players.length, 25);
  assert.ok(firstPage.next);
  const secondPage = await dashboard('players', 200, firstPage.next);
  assert.equal(secondPage.players.length, 2);
  assert.equal(secondPage.next, null);
  console.log('PASS: verified admin access, real grants, setup, visit deduplication, daily activity and player pagination');
  await auth.updateUser(uid, { disabled: true });
  assert.equal((await call({ ...grant, operation: 'remove' }, 200)).approved, false);
  assert.deepEqual((await auth.getUser(uid)).customClaims, { existing: true });
  assert.deepEqual((await dashboard('testers')).testers, []);
  await call(grant, 409);
  const logs = await db.collection('admin_activity_logs').where('target', '==', uid).get();
  assert.equal(logs.size, 4);
  assert.ok(logs.docs.every(d => d.data().actorUid === admin.uid));
  await db.doc('admin_allowlist/' + admin.email).update({ status: 'REVOKED' });
  await call(lookup, 403);
  await dashboard('players', 403);
  console.log('PASS: admin authorization, lookup, approval, rejection, claim preservation, removal and audit');
} finally {
  await deleteApp(app);
  await unlink(file).catch(() => {});
}
