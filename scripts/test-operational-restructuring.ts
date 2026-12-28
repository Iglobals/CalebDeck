import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validateServiceAndSchedule } from '../server/order-guards.ts';
import calculateTotalHandler from '../api/calculate-total.ts';
import calebnetHandler from '../api/calebnet.ts';
import businessHandler from '../api/business/[action].ts';
import {
  BRAND_CONFIG,
  PRODUCTS_CONFIG,
  HISTORICAL_IMPACT_METRICS,
  VERIFIED_TESTIMONIALS,
} from '../src/config/brand.ts';
import {
  DEFAULT_BUSINESS_COMMERCIAL_CONFIG,
  addCalendarMonths,
  describeCommercialMode,
  evaluateVendorEntitlement,
  isFreeCampaignCurrentlyOpen,
  normalizeBusinessCommercialConfig,
  resolvePlanForVendor,
  validateBusinessCommercialConfig,
} from '../src/services/businessModel.ts';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null as any,
    headersSent: false,
    setHeader(k: string, v: string) {
      this.headers[k] = v;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      this.headersSent = true;
      return this;
    },
    end() {
      this.headersSent = true;
      return this;
    },
  };
}

function countTsFilesRecursive(dir: string): number {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) count += countTsFilesRecursive(full);
    else if (entry.isFile() && entry.name.endsWith('.ts')) count += 1;
  }
  return count;
}

async function run() {
  const repoRoot = process.cwd();

  console.log('1. Testing backend discontinuation guards (Food, Mart, CalebNet) & active Fashion...');
  const mockDb = {} as any;

  const foodGuard = await validateServiceAndSchedule(mockDb, { vertical: 'FOOD' });
  assert.equal(foodGuard.allowed, false);
  assert.equal(foodGuard.httpStatus, 410);
  assert.equal(foodGuard.code, 'FOOD_DISCONTINUED');

  const martGuard = await validateServiceAndSchedule(mockDb, { vertical: 'MART' });
  assert.equal(martGuard.allowed, false);
  assert.equal(martGuard.httpStatus, 410);
  assert.equal(martGuard.code, 'MART_DISCONTINUED');

  const fashionGuard = await validateServiceAndSchedule(mockDb, { vertical: 'FASHION' });
  assert.equal(fashionGuard.allowed, true);

  const calcFoodRes = createMockRes();
  await calculateTotalHandler(
    {
      method: 'POST',
      headers: {},
      socket: { remoteAddress: '127.0.0.1' },
      body: { orderType: 'FOOD', plates: [{ id: '1' }] },
    } as any,
    calcFoodRes as any
  );
  assert.equal(calcFoodRes.statusCode, 410);
  assert.equal(calcFoodRes.body?.error, 'FOOD_DISCONTINUED');

  const calcMartRes = createMockRes();
  await calculateTotalHandler(
    {
      method: 'POST',
      headers: {},
      socket: { remoteAddress: '127.0.0.1' },
      body: { orderType: 'MART', items: [{ id: '1' }] },
    } as any,
    calcMartRes as any
  );
  assert.equal(calcMartRes.statusCode, 410);
  assert.equal(calcMartRes.body?.error, 'MART_DISCONTINUED');

  const cnPurchaseRes = createMockRes();
  await calebnetHandler(
    { query: { path: 'purchase' }, url: '/api/calebnet/purchase', method: 'POST' } as any,
    cnPurchaseRes as any
  );
  assert.equal(cnPurchaseRes.statusCode, 410);
  assert.equal(cnPurchaseRes.body?.error, 'CALEBNET_DISCONTINUED');

  const cnVerifyRes = createMockRes();
  await calebnetHandler(
    { query: { path: 'verify-payment' }, url: '/api/calebnet/verify-payment', method: 'POST' } as any,
    cnVerifyRes as any
  );
  assert.equal(cnVerifyRes.statusCode, 410);
  assert.equal(cnVerifyRes.body?.error, 'CALEBNET_DISCONTINUED');
  console.log('   PASSED: Food, Mart & CalebNet blocked (410); Fashion remains allowed');

  console.log('2. Testing brand configuration, iGLOBALS Technology Inc. attribution & historical metrics...');
  assert.equal(BRAND_CONFIG.name, 'CalebDeck');
  assert.equal(BRAND_CONFIG.parentCompany, 'iGLOBALS Technology Inc.');
  assert.equal(BRAND_CONFIG.attribution, 'A product of iGLOBALS Technology Inc.');
  assert.equal(PRODUCTS_CONFIG.fashion.status, 'ACTIVE');
  assert.equal(PRODUCTS_CONFIG.fashion.path, '/fashion');
  assert.equal(PRODUCTS_CONFIG.business.status, 'ACTIVE');
  assert.equal(PRODUCTS_CONFIG.business.path, '/business');
  assert.equal(PRODUCTS_CONFIG.gaming.name, 'Caleb Life');
  assert.equal(PRODUCTS_CONFIG.gaming.status, 'COMING_SOON');
  assert.equal(PRODUCTS_CONFIG.gaming.path, '/caleb-life');
  assert.equal(HISTORICAL_IMPACT_METRICS.length, 2);
  assert.equal(HISTORICAL_IMPACT_METRICS[0].value, '1,000+');
  assert.equal(HISTORICAL_IMPACT_METRICS[1].value, '₦3M+');
  assert.ok(VERIFIED_TESTIMONIALS.length >= 3);

  const footerTsx = fs.readFileSync(
    path.join(repoRoot, 'src', 'app', 'components', 'Footer.tsx'),
    'utf8'
  );
  assert.ok(!footerTsx.includes('Built by'));
  assert.ok(footerTsx.includes('BRAND_CONFIG.attribution'));
  console.log('   PASSED: Attribution & brand architecture verified');

  console.log('3. Testing CalebDeck Business 3-month free-listing & reversible subscription engine...');
  const defaultCfg = normalizeBusinessCommercialConfig(null);
  assert.equal(defaultCfg.subscriptionRequired, false);
  assert.equal(defaultCfg.freeListingEnabled, true);
  assert.equal(defaultCfg.freeListingDurationMonths, 3);
  assert.equal(isFreeCampaignCurrentlyOpen(defaultCfg, new Date('2026-12-08T10:00:00Z')), true);
  assert.equal(describeCommercialMode(defaultCfg).modeKey, 'FREE_CAMPAIGN_ONLY');

  // Validation rejects contradictory state (both paused AND free disabled)
  const badBothOff = validateBusinessCommercialConfig({
    ...DEFAULT_BUSINESS_COMMERCIAL_CONFIG,
    subscriptionRequired: false,
    freeListingEnabled: false,
  });
  assert.equal(badBothOff.valid, false);

  // Validation rejects inverted campaign dates
  const badDates = validateBusinessCommercialConfig({
    ...DEFAULT_BUSINESS_COMMERCIAL_CONFIG,
    campaignStartDate: '2027-03-10',
    campaignEndDate: '2027-01-10',
  });
  assert.equal(badDates.valid, false);

  // Scenario A: New vendor granted 3-month free listing
  const now = new Date('2026-12-08T10:00:00Z');
  const threeMonthsLater = addCalendarMonths(now, 3);
  const freeVendor = {
    id: 'v-free-1',
    businessName: 'KicksByTobi',
    status: 'ACTIVE',
    accessCode: 'ABCD-EFGH-JKLM',
    entitlementType: 'FREE_CAMPAIGN',
    freeListingStartDate: now,
    freeListingEndDate: threeMonthsLater,
    freeListingMonthsGranted: 3,
  };
  const entFreeNow = evaluateVendorEntitlement(freeVendor, defaultCfg, now);
  assert.equal(entFreeNow.isListingActive, true);
  assert.equal(entFreeNow.status, 'ACTIVE_FREE');
  assert.ok((entFreeNow.daysRemaining || 0) >= 88);

  // Scenario B: Admin restores Paid Subscriptions 1 month later — existing unexpired free grant stays honored!
  const restoredPaidCfg = normalizeBusinessCommercialConfig({
    ...defaultCfg,
    subscriptionRequired: true,
    freeListingEnabled: false,
  });
  assert.equal(describeCommercialMode(restoredPaidCfg).modeKey, 'PAID_SUBSCRIPTIONS');

  const oneMonthLater = new Date('2027-01-08T10:00:00Z');
  const entFreeDuringPaidMode = evaluateVendorEntitlement(
    freeVendor,
    restoredPaidCfg,
    oneMonthLater
  );
  assert.equal(
    entFreeDuringPaidMode.isListingActive,
    true,
    'Unexpired free grant must remain honored even after paid subscriptions resume'
  );
  assert.equal(entFreeDuringPaidMode.status, 'ACTIVE_FREE');

  // Scenario C: After 3 months pass, free listing expires cleanly and requires paid renewal
  const afterThreeMonths = new Date('2027-03-09T10:00:00Z');
  const entExpiredUnderFreeMode = evaluateVendorEntitlement(freeVendor, defaultCfg, afterThreeMonths);
  assert.equal(entExpiredUnderFreeMode.isListingActive, false);
  assert.equal(entExpiredUnderFreeMode.status, 'EXPIRED');

  const entExpiredUnderPaidMode = evaluateVendorEntitlement(
    freeVendor,
    restoredPaidCfg,
    afterThreeMonths
  );
  assert.equal(entExpiredUnderPaidMode.isListingActive, false);
  assert.equal(entExpiredUnderPaidMode.requiresPaidRenewal, true);

  // Scenario D: Pending unactivated vendor adapts between free mode vs restored paid mode
  const pendingVendor = {
    id: 'v-pending-1',
    businessName: 'ScentByKels',
    status: 'PENDING_PAYMENT',
    accessCode: '',
  };
  const pendingFree = evaluateVendorEntitlement(pendingVendor, defaultCfg, now);
  assert.equal(pendingFree.canClaimFreeCampaign, true);
  assert.equal(pendingFree.requiresPaidRenewal, false);

  const pendingPaid = evaluateVendorEntitlement(pendingVendor, restoredPaidCfg, now);
  assert.equal(pendingPaid.canClaimFreeCampaign, false);
  assert.equal(pendingPaid.requiresPaidRenewal, true);

  // Scenario E: Historical paid subscription remains preserved and active
  const paidVendor = {
    id: 'v-paid-1',
    businessName: 'Isi Collection',
    status: 'ACTIVE',
    accessCode: 'WXYZ-2345-6789',
    subscriptionPlan: 'Premium Plan',
    subscriptionStartDate: new Date('2026-12-01T00:00:00Z'),
    subscriptionEndDate: new Date('2026-12-31T00:00:00Z'),
  };
  const paidEnt = evaluateVendorEntitlement(paidVendor, defaultCfg, now);
  assert.equal(paidEnt.isListingActive, true);
  assert.equal(paidEnt.status, 'ACTIVE_PAID');
  assert.equal(paidEnt.hasHistoricalSubscription, true);

  // Scenario F: Dynamic admin-configured plan resolution
  const customPlansCfg = normalizeBusinessCommercialConfig({
    ...restoredPaidCfg,
    plans: defaultCfg.plans.map((p) => (p.id === 'basic' ? { ...p, priceNgn: 3500 } : p)),
  });
  assert.equal(resolvePlanForVendor('Basic Plan', customPlansCfg).priceNgn, 3500);

  // Scenario G: Backend Admin API rejects unauthenticated config mutations with 403
  const unauthConfigRes = createMockRes();
  await businessHandler(
    {
      method: 'POST',
      headers: {},
      query: { action: 'update-commercial-config' },
      body: { config: defaultCfg },
    } as any,
    unauthConfigRes as any
  );
  assert.equal(unauthConfigRes.statusCode, 403);
  console.log('   PASSED: 3-month free-listing, reversibility, expiry & backend auth verified');

  console.log('4. Testing SEO metadata, JSON-LD validity, sitemap.xml, manifest & Vercel 12-function limit...');
  const indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('CalebDeck | Streetwear fashion, student businesses and social gaming'));
  assert.ok(indexHtml.includes('iGLOBALS Technology Inc.'));
  assert.ok(!indexHtml.includes('CalebDeck Mart'));
  assert.ok(!indexHtml.includes('student data plans'));

  const ldBlocks = [
    ...indexHtml.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/g),
  ];
  assert.ok(ldBlocks.length >= 4, 'Expected at least 4 JSON-LD blocks in index.html');
  for (const [, rawJson] of ldBlocks) {
    const parsed = JSON.parse(rawJson);
    assert.equal(parsed['@context'], 'https://schema.org');
    assert.ok(parsed['@type']);
  }

  const sitemap = fs.readFileSync(path.join(repoRoot, 'public', 'sitemap.xml'), 'utf8');
  assert.ok(sitemap.includes('<loc>https://calebdeck.com/</loc>'));
  assert.ok(sitemap.includes('<loc>https://calebdeck.com/fashion</loc>'));
  assert.ok(sitemap.includes('<loc>https://calebdeck.com/business</loc>'));
  assert.ok(sitemap.includes('<loc>https://calebdeck.com/caleb-life</loc>'));
  assert.ok(!sitemap.includes('/cafeteria'));
  assert.ok(!sitemap.includes('/mart'));
  assert.ok(!sitemap.includes('/calebnet'));

  const manifest = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'public', 'manifest.json'), 'utf8')
  );
  assert.equal(manifest.name, 'CalebDeck');
  assert.ok(manifest.description.includes('A product of iGLOBALS Technology Inc.'));

  const apiFnCount = countTsFilesRecursive(path.join(repoRoot, 'api'));
  assert.ok(
    apiFnCount <= 12,
    `Vercel Hobby limit exceeded: expected <= 12 serverless functions, found ${apiFnCount}`
  );
  console.log(`   PASSED: SEO, JSON-LD, manifest & Vercel function count (${apiFnCount}/12) valid`);

  console.log('\nALL BRAND EVOLUTION, BUSINESS MODEL & ADMIN ALIGNMENT TESTS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
