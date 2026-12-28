import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import middleware from '../middleware.js';
import { pages, origin } from '../server/public-pages.js';

const read = name => readFileSync(name,'utf8');
const config = JSON.parse(read('vercel.json'));
const dest = path => {
  for (const rule of config.rewrites.filter(r => !r.has && r.source.startsWith('/('))) {
    const pattern = new RegExp('^' + rule.source + '$','i');
    if (pattern.test(path)) return path.replace(pattern, rule.destination);
  }
  return '/404.html';
};
const remote = process.argv[2];
const files = ['/robots.txt','/sitemap.xml','/llms.txt','/manifest.json','/admin.webmanifest'];
const invoke = (path, accept, method='GET', host=origin) =>
  middleware(new Request(host+path,{method,headers:{accept}}));

async function get(path, accept='*/*', status=200) {
  const label = path+' '+accept;
  let response;
  if (remote) {
    response = await fetch(new URL(path,remote), {headers:{accept},signal:AbortSignal.timeout(20000)});
  } else {
    response = invoke(path,accept);
    if (!response) {
      const file = files.includes(path) ? path : dest(path);
      const headers = {};
      for (const rule of config.headers.filter(r => !r.has && r.source.startsWith('/('))) {
        if (new RegExp('^'+rule.source+'$').test(path))
          for (const {key,value} of rule.headers) headers[key]=value;
      }
      if (file.endsWith('.html')) headers['Content-Type']='text/html';
      response = new Response(read('dist'+file),{status:file==='/404.html'?404:200,headers});
    }
  }
  assert.equal(response.status,status,label);
  if (accept!=='*/*') {
    assert.equal(response.headers.get('content-type')?.split(';')[0],accept,label);
    if (status===200 || accept==='text/markdown') assert.match(response.headers.get('vary')||'',/\baccept\b/i,label);
  }
  return response.text();
}

const [robots,xml,guide,manifest,admin] = await Promise.all(files.map(p=>get(p)));
assert.match(robots,/Sitemap: https:\/\/calebdeck.com\/sitemap.xml/);
assert.equal(JSON.parse(manifest).start_url,'/');
assert.equal(JSON.parse(admin).start_url,'/admin');
assert.match(guide,/^# CalebDeck\n\n> /);
assert.match(guide,/## When to use this/i);
assert.match(guide,/Accept: text\/markdown/);
assert.match(xml,/xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9"/);
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
assert.deepEqual(urls.sort(),Object.keys(pages).map(p=>origin+p).sort());
for(const [,href] of guide.matchAll(/\]\((https:[^)]+)\)/g))
  assert.ok(urls.includes(href)||href===origin+'/sitemap.xml',href);

for(const path of Object.keys(pages)){
  const html = await get(path,'text/html');
  const md = await get(path,'text/markdown');
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]||'';
  const copy = main.split('<nav')[0].replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
  assert.ok(copy.length>=500,path+' '+copy.length);
  assert.equal((main.match(/<h1\b/g)||[]).length,1);
  assert.match(main,/<h2\b/);
  assert.doesNotMatch(main,/<h[3-6]\b/);
  assert.ok(html.includes('rel="canonical" href="'+origin+path+'"'),path);
  assert.match(html,/<script type="module"[^>]*src="\/assets\//);
  assert.ok(md.startsWith('# '+pages[path][0]+'\n') && md.length>500,path);
  const schemas=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
  const orgs=schemas.filter(s=>s['@type']==='Organization');
  assert.equal(orgs.length,2);
  for (const org of orgs){
    assert.equal(org.address['@type'],'PostalAddress');
    assert.equal(org.address.addressCountry,'NG');
    assert.equal(org.contactPoint.telephone,'+2348072550635');
    assert.ok(org.contactPoint.contactType);
  }
  if(path==='/')for(const term of orgs.find(o=>o.name==='CalebDeck').knowsAbout)
    assert.ok(copy.toLowerCase().includes(term) && html.match(/<title>(.*?)<\/title>/)[1].toLowerCase().includes(term));
  console.log(path,copy.length,'characters, HTML and Markdown OK');
}
for(const path of ['/some-path-that-does-not-exist','/business/unlisted/path']){
  assert.match(await get(path,'text/markdown',404),/^# Page not found\n\n.{20,}llms\.txt/);
  assert.match(await get(path,'text/html',404),/Page not found/i);
}
for(const path of ['/profile','/wallet','/admin/login','/admin/mart/orders','/fashion/product/abc','/business/activate/a','/rider/batch/b','/calebnet/status/a','/plate-builder/a']){
  assert.equal(dest(path),'/index.html',path);
  assert.equal(invoke(path,'text/markdown'),undefined);
}
for(const path of [...files,'/api/auth/login','/__/auth/handler','/assets/app.js'])
  assert.equal(invoke(path,'text/markdown'),undefined);
assert.equal(invoke('/','text/markdown','GET','https://admin.calebdeck.com'),undefined);
assert.equal(invoke('/','text/markdown','POST'),undefined);
assert.equal(invoke('/','text/markdown','HEAD').body,null);
for(const value of ['*/*','text/html,text/markdown;q=0.1','text/markdown;q=0'])
  assert.equal(invoke('/',value),undefined);
assert.equal(invoke('/fashion/','text/markdown, text/html;q=0.2').status,200);
console.log('Discovery files, error responses, routing and Accept preferences OK');
