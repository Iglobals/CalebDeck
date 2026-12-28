import { readFileSync, writeFileSync } from 'node:fs';
import { pages, origin } from '../server/public-pages.js';

const template = readFileSync('dist/index.html', 'utf8');
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const links = Object.keys(pages).map(path =>
  '<a href="' + path + '">' + escape(pages[path][0].split(' | ')[0]) + '</a>').join(' · ');

function render(path, [title, intro, ...sections]) {
  const url = origin + path;
  let content = '<h1>' + escape(title) + '</h1><p>' + escape(intro) + '</p>';
  for (let i = 0; i < sections.length; i += 2)
    content += '<h2>' + escape(sections[i]) + '</h2><p>' + escape(sections[i+1]) + '</p>';
  if (path === '/privacy' || path === '/terms') {
    // Both legal pages have a static main. Keep their full policy wording.
    const name = path === '/privacy' ? 'PrivacyPolicy' : 'TermsOfService';
    const source = readFileSync('src/app/pages/' + name + '.tsx','utf8');
    content = source.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1].replace(/ className="[^"]*"/g, '');
    if (/[{}]/.test(content)) throw Error('Expected static legal copy for ' + path);
  }
  if (['/contact','/support'].includes(path))
    content += '<p><a href="https://wa.me/2348072550635">Message CalebDeck on WhatsApp</a></p>';
  const main = '<main class="public-copy" style="max-width:760px;margin:40px auto;padding:24px;font:17px/1.6 system-ui">' +
    content + '<nav aria-label="Explore CalebDeck">' + links + '</nav></main>';
  const html = template.replace('<div id="root">', '<div id="root">' + main)
    .replace(/<title>.*?<\/title>/, '<title>' + escape(title) + '</title>')
    .replace(/(<link rel="canonical" href="|<meta property="og:url" content=")[^"]+"/g, '$1' + url + '"')
    .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]+"/g, '$1' + escape(title) + '"')
    .replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description")\s+content=")[^"]+"/g, '$1' + escape(intro) + '"');
  if (!html.includes(main)) throw Error('Missing root mount');
  writeFileSync('dist/' + (path === '/' ? 'index' : path.slice(1)) + '.html', html);
}
for (const [path,page] of Object.entries(pages)) render(path,page);
render('/404',['Page not found | CalebDeck','This page does not exist. Check the address or choose a link below.']);
