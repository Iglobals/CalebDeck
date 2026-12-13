import type { VercelRequest, VercelResponse } from '@vercel/node';
import { adminDb } from './firebase-admin.js';

const PUBLIC_ORIGIN = 'https://calebdeck.com';

function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character);
}

function plainText(value: unknown) {
  return String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function priceFor(item: Record<string, any>) {
  const variants = Object.values(item.variationPricesByIndex || {})
    .map(Number)
    .filter((price) => Number.isFinite(price) && price > 0);
  const values = [Number(item.price), ...variants].filter((price) => Number.isFinite(price) && price > 0);
  const amount = values.length ? Math.min(...values) : 0;
  const hasRange = variants.some((price) => price !== amount);
  return { amount, label: `${hasRange ? 'From ' : ''}₦${amount.toLocaleString('en-NG')}` };
}

function htmlPage(title: string, description: string, canonical: string, imageUrl = '', product?: Record<string, any>, robots = 'index,follow') {
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeCanonical = escapeHtml(canonical);
  const safeImage = escapeHtml(imageUrl);
  const price = product ? priceFor(product) : null;
  const availability = product?.inStock === true ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<meta name="description" content="${safeDescription}">
<meta name="robots" content="${escapeHtml(robots)}">
<link rel="canonical" href="${safeCanonical}">
<meta property="og:type" content="product">
<meta property="og:locale" content="en_NG">
<meta property="og:site_name" content="CalebDeck Fashion">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:url" content="${safeCanonical}">
${safeImage ? `<meta property="og:image" content="${safeImage}">\n<meta property="og:image:alt" content="${safeTitle}">` : ''}
${price && price.amount ? `<meta property="product:price:amount" content="${price.amount}">\n<meta property="product:price:currency" content="NGN">\n<meta property="product:availability" content="${availability}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">
<meta name="twitter:url" content="${safeCanonical}">
${safeImage ? `<meta name="twitter:image" content="${safeImage}">` : ''}
</head>
<body>
<main><h1>${safeTitle}</h1><p>${safeDescription}</p><a href="${safeCanonical}">View this product on CalebDeck Fashion</a></main>
<script>window.location.replace(${JSON.stringify(canonical)})</script>
</body>
</html>`;
}

export default async function fashionShareMetaHandler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).end();
  const id = String(req.query?.id || '').trim();
  if (!id || id.length > 150) return res.status(400).send('Product ID is required.');

  try {
    const snapshot = await adminDb().collection('fashion_inventory').doc(id).get();
    if (!snapshot.exists) {
      res.setHeader('X-Robots-Tag', 'noindex');
      return res.status(404).send(htmlPage('Product not found | CalebDeck Fashion', 'This product is no longer available.', `${PUBLIC_ORIGIN}/fashion/product/${encodeURIComponent(id)}`));
    }

    const item = snapshot.data() || {};
    const canonical = `${PUBLIC_ORIGIN}/fashion/product/${encodeURIComponent(id)}`;
    const title = `${plainText(item.name) || 'Fashion find'} | CalebDeck Fashion`;
    const price = priceFor(item);
    const availability = item.inStock === true ? 'In stock' : 'Currently unavailable';
    const productSummary = plainText(item.description).slice(0, 150);
    const description = `${productSummary ? `${productSummary} · ` : ''}${price.label} · ${availability} on CalebDeck Fashion.`;
    const imageCandidate = String(item.imageUrl || item.media?.find((media: any) => media.type === 'image' && media.isMain)?.url || item.media?.find((media: any) => media.type === 'image')?.url || '').trim();
    let imageUrl = '';
    try {
      const parsedImage = new URL(imageCandidate);
      if (parsedImage.protocol === 'https:') imageUrl = parsedImage.toString();
    } catch {
      imageUrl = '';
    }

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=600');
    res.setHeader('Vary', 'User-Agent');
    return res.status(200).send(htmlPage(title, description, canonical, imageUrl, item));
  } catch (error) {
    console.error('[Fashion share metadata]', error);
    return res.status(500).send('Product preview is temporarily unavailable.');
  }
}
