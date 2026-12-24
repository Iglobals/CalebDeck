import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
const origin = 'https://calebdeck-1f4bc.firebaseapp.com';
const helper = config.rewrites.find(r => r.source === '/__/auth/:path*');
const init = config.rewrites.find(r => r.source === '/__/firebase/init.json');
const spa = config.rewrites.find(r => r.destination === '/index.html');
assert.equal(helper.destination, origin + '/__/auth/:path*');
assert.equal(init.destination, origin + '/__/firebase/init.json');
assert.ok(config.rewrites.indexOf(helper) < config.rewrites.indexOf(spa));
assert.ok(config.rewrites.indexOf(init) < config.rewrites.indexOf(spa));
assert.ok(!config.redirects?.some(r => r.source.includes('/__/auth')));
const spaRegex = new RegExp('^' + spa.source + '$');
const appSecurity = config.headers.find(r => r.headers.some(h => h.key === 'X-Frame-Options' && h.value === 'DENY'));
const authSecurity = config.headers.find(r => r.source === '/__/auth/:path*');
const appSecurityRegex = new RegExp('^' + appSecurity.source + '$');
assert.ok(authSecurity.headers.some(h => h.key === 'X-Frame-Options' && h.value === 'SAMEORIGIN'));
assert.ok(authSecurity.headers.some(h => h.key === 'Cache-Control' && h.value.includes('no-store')));
assert.ok(authSecurity.headers.some(h => h.key === 'X-Robots-Tag' && h.value.includes('noindex')));
for (const path of ['/__/auth/handler', '/__/auth/iframe', '/__/auth/handler.js', '/__/auth/iframe.js', '/__/auth/experiments.js']) {
    assert.ok(!spaRegex.test(path), path + ' must bypass SPA fallback');
    assert.ok(!appSecurityRegex.test(path), path + ' must not get frame DENY');
    const sample = new URL(path + '?authType=signInViaPopup&providerId=google.com', 'https://calebdeck.com');
    const target = new URL(helper.destination.replace(':path*', sample.pathname.slice('/__/auth/'.length)));
    target.search = sample.search; // documented Vercel external rewrite query forwarding
    assert.equal(target.hostname, 'calebdeck-1f4bc.firebaseapp.com');
    assert.equal(target.pathname, sample.pathname);
    assert.equal(target.search, sample.search);
}
assert.ok(!spaRegex.test('/__/firebase/init.json'));
for (const path of ['/', '/admin/login', '/calebnet', '/rider/login', '/fashion/product/example']) {
    assert.ok(spaRegex.test(path));
    assert.ok(appSecurityRegex.test(path), path + ' must keep frame DENY');
}
assert.ok(!spaRegex.test('/api/auth/login'));
assert.ok(!spaRegex.test('/assets/index.js'));
assert.ok(appSecurityRegex.test('/__/authentic'));
console.log('Firebase auth proxy route configuration checks passed.');
