import assert from 'node:assert/strict';
import { isAdminLoginReady } from '../src/services/adminLoginState.ts';

const uid = 'allowlisted-admin';
const cachedStudent = { uid, role: 'STUDENT' };
const syncedAdmin = { uid, role: 'ADMIN' };
assert.equal(isAdminLoginReady(null, syncedAdmin, uid), false, 'cached role alone is insufficient');
assert.equal(isAdminLoginReady(uid, null, uid), false, 'profile still loading');
assert.equal(isAdminLoginReady(uid, cachedStudent, uid), false, 'server success before role sync');
assert.equal(isAdminLoginReady(uid, { uid }, uid), false, 'missing profile role');
assert.equal(isAdminLoginReady(uid, syncedAdmin, uid), true, 'enter after same-account profile sync');
assert.equal(isAdminLoginReady(uid, syncedAdmin, 'other'), false, 'account switch after verification');
assert.equal(isAdminLoginReady(uid, { uid: 'other', role: 'ADMIN' }, uid), false, 'stale different admin profile');
assert.equal(isAdminLoginReady(uid, syncedAdmin, undefined), false, 'signed-out session');
assert.equal(isAdminLoginReady(null, syncedAdmin, uid), false, 'denied or timed-out verification');
console.log('Admin login role synchronization regression checks passed.');
