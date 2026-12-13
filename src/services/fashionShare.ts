import { logEvent } from 'firebase/analytics';
import { analytics } from './firebase';
import type { FashionItem } from './fashion';

export type FashionShareEvent =
  | 'fashion_share_opened'
  | 'fashion_share_artwork_generated'
  | 'fashion_share_link_copied'
  | 'fashion_share_image_downloaded'
  | 'fashion_native_share_initiated'
  | 'fashion_shared_page_opened';

export function getFashionSharePrice(item: FashionItem) {
  const variantPrices = Object.values(item.variationPricesByIndex || {})
    .map(Number)
    .filter((price) => Number.isFinite(price) && price > 0);
  const prices = [Number(item.price), ...variantPrices].filter((price) => Number.isFinite(price) && price > 0);
  const amount = prices.length ? Math.min(...prices) : 0;
  const hasPriceRange = variantPrices.some((price) => price !== amount);

  return {
    amount,
    label: `${hasPriceRange ? 'From ' : ''}₦${amount.toLocaleString('en-NG')}`,
  };
}

export function getFashionShareUrl(productId: string, source: 'customer' | 'admin' = 'customer') {
  const url = new URL(`/fashion/product/${encodeURIComponent(productId)}`, 'https://calebdeck.com');
  url.searchParams.set('utm_source', 'calebdeck_share');
  url.searchParams.set('utm_medium', source === 'admin' ? 'admin_product' : 'product');
  url.searchParams.set('utm_campaign', 'fashion');
  return url.toString();
}

export function getFashionCanonicalUrl(productId: string) {
  return new URL(`/fashion/product/${encodeURIComponent(productId)}`, 'https://calebdeck.com').toString();
}

export function trackFashionShareEvent(
  event: FashionShareEvent,
  item: FashionItem,
  source: 'customer' | 'admin' = 'customer'
) {
  try {
    logEvent(analytics, event, {
      product_id: item.id,
      product_category: item.category || 'uncategorized',
      source,
    });
  } catch {
    // Sharing remains available when analytics is blocked or unavailable.
  }
}
