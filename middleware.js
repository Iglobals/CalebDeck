import config from './vercel.json' with {type:'json'};
const appPath = new RegExp('^' + config.rewrites.find(r => r.destination === '/index.html').source + '$', 'i');
import { markdown, origin, pages } from './server/public-pages.js';

function wantsMarkdown(accept) {
  let md = 0, html = 0;
  for (const item of accept.toLowerCase().split(',')) {
    const [type, ...params] = item.trim().split(/\s*;\s*/);
    const quality = params.find(p => p.startsWith('q='));
    const q = quality ? Number(quality.slice(2)) : 1;
    if (!(q > 0 && q <= 1)) continue;
    if (type === 'text/markdown') md = Math.max(md, q);
    if (type === 'text/html') html = Math.max(html, q);
  }
  return md > 0 && md >= html;
}

export default function middleware(request) {
  const url = new URL(request.url);
  if (url.hostname === 'admin.calebdeck.com' || !['GET','HEAD'].includes(request.method)
      || !wantsMarkdown(request.headers.get('accept') || '')) return;
  const path = url.pathname.replace(/\/$/, '') || '/';
  const found = Object.hasOwn(pages, path);
  if (!found && (/^\/(api|__|assets|admin-icons|showcase|avaters)(\/|$)/.test(path)
      || /^\/(?:robots\.txt|sitemap\.xml|llms\.txt|manifest\.json|admin\.webmanifest|admin-sw\.js|firebase-messaging-sw\.js|calebdeck-logo\.jpeg|(?:old-cafe-pic|new-cafe%20pic)\.jpeg|[^/]+\.html)$/.test(path) || appPath.test(path))) return;
  const body = found ? markdown(path) :
    '# Page not found\n\nThis CalebDeck page does not exist. Check the address or visit the [site guide](' + origin + '/llms.txt).\n';
  return new Response(request.method === 'HEAD' ? null : body, {
    status: found ? 200 : 404,
    headers: { 'Content-Type': 'text/markdown; charset=utf-8', Vary: 'Accept', 'Cache-Control': 'private, no-store' }
  });
}
