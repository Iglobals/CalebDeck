import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const config=JSON.parse(read('vercel.json'));
const admin=JSON.parse(read('public/admin.webmanifest'));
const customer=JSON.parse(read('public/manifest.json'));
assert.notEqual(admin.id, customer.id);
assert.equal(admin.start_url,'/admin'); assert.equal(admin.scope,'/'); assert.equal(admin.display,'standalone');
for (const icon of admin.icons) {
  const png=readFileSync(new URL('../public'+icon.src,import.meta.url));
  const [w,h]=icon.sizes.split('x').map(Number);
  assert.equal(png.readUInt32BE(16),w); assert.equal(png.readUInt32BE(20),h);
}
assert.match(read('admin.html'),/href="\/admin.webmanifest"/);
assert.match(read('index.html'),/href="\/manifest.json"/);
const rewrite=config.rewrites.find(x=>x.destination==='/admin.html');
const host=new RegExp('^'+rewrite.has[0].value+'$');
const match=new RegExp('^'+rewrite.source+'$');
for (const p of ['/','/admin','/admin/login','/admin/caleb-life','/admin/orders','/fashion/product/test']) assert.ok(match.test(p));
for (const p of ['/__/auth/handler','/__/auth/iframe.js','/__/firebase/init.json','/api/auth/login','/assets/index.js','/admin.webmanifest','/admin-icons/icon-192.png','/admin-sw.js','/firebase-messaging-sw.js']) assert.ok(!match.test(p),p);
assert.ok(host.test('admin.calebdeck.com')); assert.ok(!host.test('calebdeck.com')); assert.ok(!host.test('adminXcalebdeckXcom'));
assert.ok(config.rewrites.findIndex(r=>r.source==='/__/auth/:path*') < config.rewrites.indexOf(rewrite));
assert.ok(config.rewrites.indexOf(rewrite)<config.rewrites.findIndex(r=>r.destination==='/index.html'));
assert.match(read('src/admin-main.tsx'),/createAdminRoutes\(\)/);
assert.match(read('src/app/adminRoutes.tsx'),/element: <AdminRoleWrapper/);
assert.match(read('src/app/adminRoutes.tsx'),/legacy \? \[\{ path: "\/admin\/setup"/);
assert.match(read('src/app/adminRoutes.tsx'),/path: "caleb-life".*AdminCalebLife/);
assert.match(read('src/app/pages/admin/AdminDashboard.tsx'),/to="\/admin\/caleb-life"/);
assert.doesNotMatch(read('src/app/pages/admin/AdminDashboard.tsx'),/CalebLifeControl/);
assert.match(read('src/services/firebase.ts'),/isAdminHost\(\) \? "admin\.calebdeck\.com"/);
assert.match(read('src/services/messaging.ts'),/isAdminHost\(\) \? '\/admin-sw.js'/);
assert.doesNotMatch(read('public/admin-sw.js'),/caches\./);
assert.match(read('src/app/pages/student/LandingPage.tsx'),/VITE_ADMIN_PWA_CUTOVER === 'true'/);
if (existsSync(new URL('../dist',import.meta.url))) {
  assert.match(read('dist/admin.html'),/href="\/admin.webmanifest"/);
  assert.match(read('dist/index.html'),/href="\/manifest.json"/);
  for(const icon of admin.icons) assert.ok(existsSync(new URL('../dist'+icon.src,import.meta.url)));
}
console.log('Admin PWA manifest, assets, exact host routing, helper isolation and recovery checks passed.');
