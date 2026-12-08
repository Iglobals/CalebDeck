/**
 * CalebDeck Business — Isomorphic Commercial Configuration & Entitlement Engine
 *
 * Shared across frontend (React / Firestore listeners), backend (`api/business/[action].ts`),
 * and automated verification suites. Zero browser or Node-only dependencies.
 */

export interface BusinessPlanOption {
  id: string;
  name: string;
  priceNgn: number;
  durationDays: number;
  badge?: string;
  description: string;
  features: string[];
  deliverySupportNote?: string;
  isActive: boolean;
}

export interface BusinessCommercialConfig {
  /**
   * When false, paid subscriptions are paused and not required to list products
   * while freeListingEnabled is active. When true, paid subscriptions are enforced
   * after any granted free-listing period expires (or immediately if freeListingEnabled is false).
   */
  subscriptionRequired: boolean;
  /** Whether new and eligible vendors receive a free product-listing period. */
  freeListingEnabled: boolean;
  /** Duration of the free-listing grant in calendar months (default: 3). */
  freeListingDurationMonths: number;
  /** Public campaign badge/title shown across CalebDeck Business. */
  campaignTitle: string;
  /** Public headline communicated to student entrepreneurs. */
  campaignHeadline: string;
  /** Supporting message explaining the commercial offer. */
  campaignDescription: string;
  /** Optional campaign window start date ('YYYY-MM-DD' in WAT) or null if active immediately. */
  campaignStartDate: string | null;
  /** Optional campaign window end date ('YYYY-MM-DD' in WAT) or null if open until paused. */
  campaignEndDate: string | null;
  /** Whether approved activation links can self-activate free listings without Paystack. */
  allowSelfServiceActivation: boolean;
  /** Timestamp/ISO string marking when the current free-listing pause window took effect. */
  freePolicyActivatedAt?: any;
  /** Configurable subscription plans for seamless restoration of paid billing. */
  plans: BusinessPlanOption[];
  updatedAt?: any;
  updatedByEmail?: string;
  updatedByUid?: string;
}

export interface BusinessConfigAuditEntry {
  id?: string;
  actorUid: string;
  actorEmail: string;
  summary: string;
  changes: string[];
  previousMode: string;
  nextMode: string;
  createdAt: any;
}

export type VendorEntitlementStatus =
  | 'ACTIVE_PAID'
  | 'ACTIVE_FREE'
  | 'ACTIVE_PAUSED_GRACE'
  | 'PENDING_ACTIVATION'
  | 'EXPIRED'
  | 'SUSPENDED';

export interface VendorEntitlement {
  isListingActive: boolean;
  status: VendorEntitlementStatus;
  badgeLabel: string;
  sourceLabel: string;
  effectiveStartDate: Date | null;
  effectiveEndDate: Date | null;
  daysRemaining: number | null;
  paidSubscriptionEndDate: Date | null;
  freeListingEndDate: Date | null;
  hasHistoricalSubscription: boolean;
  canClaimFreeCampaign: boolean;
  requiresPaidRenewal: boolean;
}

export const DEFAULT_BUSINESS_PLANS: BusinessPlanOption[] = [
  {
    id: 'basic',
    name: 'Basic Plan',
    priceNgn: 2999,
    durationDays: 30,
    description: 'Get your student brand on CalebDeck and start reaching campus & digital traffic.',
    features: [
      'Brand profile & catalog on CalebDeck Business',
      'Featured product placements on CalebDeck',
      'Direct "Chat with Vendor" WhatsApp buyer routing',
      'Monthly product referral tap analytics',
    ],
    deliverySupportNote: 'You manage delivery of your own customer orders.',
    isActive: true,
  },
  {
    id: 'premium',
    name: 'Premium Plan',
    priceNgn: 4999,
    durationDays: 30,
    badge: 'Most Support',
    description: 'Everything in Basic — plus campus delivery coordination support.',
    features: [
      'Everything included in Basic Plan',
      'Priority campus showcase visibility',
      'Campus delivery coordination support',
      'Dedicated vendor onboarding assistance',
    ],
    deliverySupportNote: 'Once your item is on campus, CalebDeck helps coordinate campus delivery.',
    isActive: true,
  },
  {
    id: 'yearly',
    name: 'Yearly Plan',
    priceNgn: 24999,
    durationDays: 365,
    badge: 'Annual Value',
    description: '12 months of continuous CalebDeck Business visibility and referral tracking.',
    features: [
      'Full 12 months of uninterrupted product visibility',
      'Direct WhatsApp buyer leads & monthly click analytics',
      'Protected annual rate across academic sessions',
    ],
    deliverySupportNote: 'Annual visibility plan with direct WhatsApp lead routing.',
    isActive: true,
  },
];

export const DEFAULT_BUSINESS_COMMERCIAL_CONFIG: BusinessCommercialConfig = {
  subscriptionRequired: false,
  freeListingEnabled: true,
  freeListingDurationMonths: 3,
  campaignTitle: '3-Month Free Campus Listing',
  campaignHeadline: 'Product listings are FREE for 3 months.',
  campaignDescription:
    "Running a business as a student is already challenging. Finding customers shouldn't make it harder. List fashion, sneakers, gadgets, campus services, and more for free while vendor subscriptions are paused.",
  campaignStartDate: null,
  campaignEndDate: null,
  allowSelfServiceActivation: true,
  plans: DEFAULT_BUSINESS_PLANS,
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseFirestoreDate(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value.toDate === 'function') {
    const d = value.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }
  if (typeof value.seconds === 'number') {
    return new Date(value.seconds * 1000);
  }
  if (typeof value._seconds === 'number') {
    return new Date(value._seconds * 1000);
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function addCalendarMonths(baseDate: Date, months: number): Date {
  const safeMonths = Math.max(1, Math.min(24, Math.round(Number(months) || 3)));
  const result = new Date(baseDate.getTime());
  const targetMonthIndex = result.getMonth() + safeMonths;
  const targetYear = result.getFullYear() + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const originalDay = result.getDate();

  // Clamp to last valid day of target month (e.g. Nov 30 + 3 months -> Feb 28/29)
  const lastDayOfTargetMonth = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  result.setFullYear(targetYear, normalizedMonth, Math.min(originalDay, lastDayOfTargetMonth));
  return result;
}

export function normalizeBusinessCommercialConfig(
  raw?: Partial<BusinessCommercialConfig> | null,
  legacySettings?: { businessBasicPrice?: number; businessPremiumPrice?: number } | null
): BusinessCommercialConfig {
  const source = raw && typeof raw === 'object' ? raw : {};

  const subscriptionRequired =
    typeof source.subscriptionRequired === 'boolean'
      ? source.subscriptionRequired
      : DEFAULT_BUSINESS_COMMERCIAL_CONFIG.subscriptionRequired;

  const freeListingEnabled =
    typeof source.freeListingEnabled === 'boolean'
      ? source.freeListingEnabled
      : DEFAULT_BUSINESS_COMMERCIAL_CONFIG.freeListingEnabled;

  const rawMonths = Number(source.freeListingDurationMonths);
  const freeListingDurationMonths =
    Number.isFinite(rawMonths) && rawMonths >= 1 && rawMonths <= 24
      ? Math.round(rawMonths)
      : DEFAULT_BUSINESS_COMMERCIAL_CONFIG.freeListingDurationMonths;

  const campaignStartDate =
    typeof source.campaignStartDate === 'string' && ISO_DATE_RE.test(source.campaignStartDate.trim())
      ? source.campaignStartDate.trim()
      : null;

  const campaignEndDate =
    typeof source.campaignEndDate === 'string' && ISO_DATE_RE.test(source.campaignEndDate.trim())
      ? source.campaignEndDate.trim()
      : null;

  let plans: BusinessPlanOption[] = DEFAULT_BUSINESS_PLANS.map((p) => ({
    ...p,
    features: [...p.features],
  }));

  if (Array.isArray(source.plans) && source.plans.length > 0) {
    plans = source.plans
      .filter((p) => p && typeof p === 'object' && String(p.id || '').trim() && String(p.name || '').trim())
      .map((p) => {
        const fallback = DEFAULT_BUSINESS_PLANS.find((d) => d.id === p.id);
        const priceNgn = Number(p.priceNgn);
        const durationDays = Number(p.durationDays);
        return {
          id: String(p.id).trim(),
          name: String(p.name).trim(),
          priceNgn: Number.isFinite(priceNgn) && priceNgn > 0 ? Math.round(priceNgn) : fallback?.priceNgn || 2999,
          durationDays:
            Number.isFinite(durationDays) && durationDays >= 1 && durationDays <= 730
              ? Math.round(durationDays)
              : fallback?.durationDays || 30,
          badge: p.badge ? String(p.badge).trim() : fallback?.badge,
          description: String(p.description ?? fallback?.description ?? '').trim(),
          features:
            Array.isArray(p.features) && p.features.length > 0
              ? p.features.map((f) => String(f).trim()).filter(Boolean)
              : fallback?.features || [],
          deliverySupportNote:
            p.deliverySupportNote !== undefined
              ? String(p.deliverySupportNote).trim()
              : fallback?.deliverySupportNote,
          isActive: p.isActive !== false,
        };
      });
  } else if (legacySettings) {
    // Sync legacy price fields if commercial config object hasn't been customized yet
    plans = plans.map((p) => {
      if (p.id === 'basic' && Number(legacySettings.businessBasicPrice) > 0) {
        return { ...p, priceNgn: Math.round(Number(legacySettings.businessBasicPrice)) };
      }
      if (p.id === 'premium' && Number(legacySettings.businessPremiumPrice) > 0) {
        return { ...p, priceNgn: Math.round(Number(legacySettings.businessPremiumPrice)) };
      }
      return p;
    });
  }

  return {
    subscriptionRequired,
    freeListingEnabled,
    freeListingDurationMonths,
    campaignTitle:
      String(source.campaignTitle || '').trim() || DEFAULT_BUSINESS_COMMERCIAL_CONFIG.campaignTitle,
    campaignHeadline:
      String(source.campaignHeadline || '').trim() ||
      DEFAULT_BUSINESS_COMMERCIAL_CONFIG.campaignHeadline,
    campaignDescription:
      String(source.campaignDescription || '').trim() ||
      DEFAULT_BUSINESS_COMMERCIAL_CONFIG.campaignDescription,
    campaignStartDate,
    campaignEndDate,
    allowSelfServiceActivation:
      typeof source.allowSelfServiceActivation === 'boolean'
        ? source.allowSelfServiceActivation
        : true,
    freePolicyActivatedAt: source.freePolicyActivatedAt || null,
    plans,
    updatedAt: source.updatedAt || null,
    updatedByEmail: source.updatedByEmail,
    updatedByUid: source.updatedByUid,
  };
}

export function validateBusinessCommercialConfig(
  input: Partial<BusinessCommercialConfig>
): { valid: true; config: BusinessCommercialConfig } | { valid: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { valid: false, error: 'Invalid business configuration payload.' };
  }

  const subscriptionRequired = Boolean(input.subscriptionRequired);
  const freeListingEnabled = Boolean(input.freeListingEnabled);

  if (!subscriptionRequired && !freeListingEnabled) {
    return {
      valid: false,
      error:
        'Inconsistent commercial rules: you cannot pause paid subscriptions and disable free listings at the same time. Enable either the Free-Listing Promotion or the Paid Subscription Requirement.',
    };
  }

  const months = Number(input.freeListingDurationMonths);
  if (!Number.isInteger(months) || months < 1 || months > 24) {
    return {
      valid: false,
      error: 'Free-listing duration must be a whole number between 1 and 24 months.',
    };
  }

  const startStr =
    input.campaignStartDate && String(input.campaignStartDate).trim()
      ? String(input.campaignStartDate).trim()
      : null;
  const endStr =
    input.campaignEndDate && String(input.campaignEndDate).trim()
      ? String(input.campaignEndDate).trim()
      : null;

  if (startStr && !ISO_DATE_RE.test(startStr)) {
    return { valid: false, error: 'Campaign start date must be in YYYY-MM-DD format.' };
  }
  if (endStr && !ISO_DATE_RE.test(endStr)) {
    return { valid: false, error: 'Campaign end date must be in YYYY-MM-DD format.' };
  }
  if (startStr && endStr && startStr > endStr) {
    return {
      valid: false,
      error: 'Campaign end date cannot be earlier than the campaign start date.',
    };
  }

  const rawPlans = Array.isArray(input.plans) ? input.plans : DEFAULT_BUSINESS_PLANS;
  if (rawPlans.length === 0) {
    return { valid: false, error: 'At least one subscription plan definition must be preserved.' };
  }

  for (const plan of rawPlans) {
    if (!plan || !String(plan.id || '').trim() || !String(plan.name || '').trim()) {
      return { valid: false, error: 'Each subscription plan must have a valid ID and name.' };
    }
    const price = Number(plan.priceNgn);
    if (!Number.isFinite(price) || price < 100 || price > 10_000_000) {
      return {
        valid: false,
        error: `Plan "${plan.name}" price must be between ₦100 and ₦10,000,000.`,
      };
    }
    const days = Number(plan.durationDays);
    if (!Number.isInteger(days) || days < 1 || days > 730) {
      return {
        valid: false,
        error: `Plan "${plan.name}" duration must be between 1 and 730 days.`,
      };
    }
  }

  const normalized = normalizeBusinessCommercialConfig({
    ...input,
    subscriptionRequired,
    freeListingEnabled,
    freeListingDurationMonths: months,
    campaignStartDate: startStr,
    campaignEndDate: endStr,
    plans: rawPlans,
  });

  if (normalized.subscriptionRequired && !normalized.plans.some((p) => p.isActive)) {
    return {
      valid: false,
      error:
        'At least one subscription plan must be marked Active before enabling the Paid Subscription Requirement.',
    };
  }

  return { valid: true, config: normalized };
}

export function isFreeCampaignCurrentlyOpen(
  config: BusinessCommercialConfig,
  now: Date = new Date()
): boolean {
  if (!config.freeListingEnabled) return false;

  if (config.campaignStartDate && ISO_DATE_RE.test(config.campaignStartDate)) {
    const start = new Date(`${config.campaignStartDate}T00:00:00+01:00`);
    if (!Number.isNaN(start.getTime()) && now < start) return false;
  }

  if (config.campaignEndDate && ISO_DATE_RE.test(config.campaignEndDate)) {
    const end = new Date(`${config.campaignEndDate}T23:59:59.999+01:00`);
    if (!Number.isNaN(end.getTime()) && now > end) return false;
  }

  return true;
}

export function describeCommercialMode(
  config: BusinessCommercialConfig,
  now: Date = new Date()
): {
  modeKey: 'FREE_CAMPAIGN_ONLY' | 'HYBRID_FREE_TRIAL_THEN_PAID' | 'PAID_SUBSCRIPTIONS' | 'CAMPAIGN_SCHEDULED_OR_ENDED';
  shortLabel: string;
  summary: string;
} {
  const freeOpen = isFreeCampaignCurrentlyOpen(config, now);

  if (!config.subscriptionRequired && freeOpen) {
    return {
      modeKey: 'FREE_CAMPAIGN_ONLY',
      shortLabel: `Subscriptions Paused · ${config.freeListingDurationMonths}-Month Free Listings`,
      summary: `Vendor subscriptions are paused. New and eligible vendors receive ${config.freeListingDurationMonths} month${config.freeListingDurationMonths === 1 ? '' : 's'} of free product listings without payment.`,
    };
  }

  if (config.subscriptionRequired && freeOpen) {
    return {
      modeKey: 'HYBRID_FREE_TRIAL_THEN_PAID',
      shortLabel: `${config.freeListingDurationMonths}-Month Free Intro · Then Paid Subscription`,
      summary: `New vendors receive ${config.freeListingDurationMonths} month${config.freeListingDurationMonths === 1 ? '' : 's'} free on onboarding; expired listings require an active paid plan to renew.`,
    };
  }

  if (config.subscriptionRequired && !freeOpen) {
    return {
      modeKey: 'PAID_SUBSCRIPTIONS',
      shortLabel: 'Paid Subscriptions Active',
      summary:
        'Vendors require an active paid subscription plan to onboard or renew listings. Existing unexpired free or paid grants remain honored until their end date.',
    };
  }

  return {
    modeKey: 'CAMPAIGN_SCHEDULED_OR_ENDED',
    shortLabel: 'Free Campaign Outside Active Date Window',
    summary:
      'Subscriptions are paused, but the configured free-listing campaign dates are outside today’s window. Adjust campaign dates or restore paid subscriptions.',
  };
}

export function resolvePlanForVendor(
  planInput: string | undefined | null,
  config: BusinessCommercialConfig
): BusinessPlanOption {
  const raw = String(planInput || '').trim().toLowerCase();
  const activePlans = config.plans.filter((p) => p.isActive);
  const pool = activePlans.length > 0 ? activePlans : config.plans;

  const exact = pool.find(
    (p) => p.id.toLowerCase() === raw || p.name.toLowerCase() === raw || raw.includes(p.name.toLowerCase())
  );
  if (exact) return exact;

  if (raw.includes('year') || raw.includes('annual')) {
    return pool.find((p) => p.id === 'yearly' || p.durationDays >= 300) || pool[0];
  }
  if (raw.includes('premium')) {
    return pool.find((p) => p.id === 'premium') || pool[0];
  }
  return pool.find((p) => p.id === 'basic') || pool[0];
}

/**
 * Evaluates a vendor's live listing entitlement consistently across customer storefront,
 * vendor portal, admin dashboard, and backend APIs.
 *
 * Key Guarantees:
 * 1. Existing paid subscription records (`subscriptionStartDate`, `subscriptionEndDate`, `subscriptionPlan`)
 *    are NEVER deleted or ignored — any vendor with `subscriptionEndDate > now` remains active.
 * 2. Any vendor with an active `freeListingEndDate > now` remains active until that date, even if
 *    paid subscriptions are subsequently turned back on for new vendors.
 * 3. Once a vendor's `freeListingEndDate` (and any `subscriptionEndDate`) passes, their free period
 *    genuinely expires (`EXPIRED`).
 * 4. Legacy pre-campaign active vendors who don't yet have a `freeListingEndDate` stamped are
 *    protected from sudden removal while `subscriptionRequired === false` & the free campaign is open,
 *    bounded to `freeListingDurationMonths` from `freePolicyActivatedAt` (never infinite hardcoded free access).
 */
export function evaluateVendorEntitlement(
  vendor: Record<string, any> | null | undefined,
  config: BusinessCommercialConfig,
  now: Date = new Date()
): VendorEntitlement {
  const freeOpen = isFreeCampaignCurrentlyOpen(config, now);

  if (!vendor) {
    return {
      isListingActive: false,
      status: 'EXPIRED',
      badgeLabel: 'Inactive',
      sourceLabel: 'No vendor record',
      effectiveStartDate: null,
      effectiveEndDate: null,
      daysRemaining: null,
      paidSubscriptionEndDate: null,
      freeListingEndDate: null,
      hasHistoricalSubscription: false,
      canClaimFreeCampaign: false,
      requiresPaidRenewal: config.subscriptionRequired,
    };
  }

  const paidStart = parseFirestoreDate(vendor.subscriptionStartDate);
  const paidEnd = parseFirestoreDate(vendor.subscriptionEndDate);
  const freeStart = parseFirestoreDate(vendor.freeListingStartDate);
  const freeEnd = parseFirestoreDate(vendor.freeListingEndDate);
  const hasHistoricalSubscription = Boolean(paidEnd || vendor.subscriptionPlan);

  if (vendor.isSuspended === true || vendor.status === 'SUSPENDED') {
    return {
      isListingActive: false,
      status: 'SUSPENDED',
      badgeLabel: 'Suspended',
      sourceLabel: 'Paused by Admin',
      effectiveStartDate: freeStart || paidStart,
      effectiveEndDate: freeEnd || paidEnd,
      daysRemaining: 0,
      paidSubscriptionEndDate: paidEnd,
      freeListingEndDate: freeEnd,
      hasHistoricalSubscription,
      canClaimFreeCampaign: false,
      requiresPaidRenewal: false,
    };
  }

  const isPendingUnactivated =
    vendor.status === 'PENDING_PAYMENT' && !vendor.accessCode && !freeEnd;
  if (isPendingUnactivated) {
    return {
      isListingActive: false,
      status: 'PENDING_ACTIVATION',
      badgeLabel: freeOpen && !config.subscriptionRequired ? 'Ready for Free Activation' : 'Awaiting Activation',
      sourceLabel: freeOpen && !config.subscriptionRequired ? 'Eligible for Free Campaign' : 'Pending Subscription Payment',
      effectiveStartDate: null,
      effectiveEndDate: null,
      daysRemaining: null,
      paidSubscriptionEndDate: paidEnd,
      freeListingEndDate: freeEnd,
      hasHistoricalSubscription,
      canClaimFreeCampaign: freeOpen,
      requiresPaidRenewal: config.subscriptionRequired && !freeOpen,
    };
  }

  const paidIsActive = Boolean(paidEnd && paidEnd > now);
  const freeIsActive = Boolean(freeEnd && freeEnd > now);

  if (paidIsActive && (!freeIsActive || (paidEnd as Date) >= (freeEnd as Date))) {
    const end = paidEnd as Date;
    const days = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
    return {
      isListingActive: true,
      status: 'ACTIVE_PAID',
      badgeLabel: 'Paid Active',
      sourceLabel: vendor.subscriptionPlan ? `Paid · ${vendor.subscriptionPlan}` : 'Paid Subscription',
      effectiveStartDate: paidStart,
      effectiveEndDate: end,
      daysRemaining: days,
      paidSubscriptionEndDate: paidEnd,
      freeListingEndDate: freeEnd,
      hasHistoricalSubscription: true,
      canClaimFreeCampaign: false,
      requiresPaidRenewal: false,
    };
  }

  if (freeIsActive) {
    const end = freeEnd as Date;
    const days = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
    const monthsLabel = vendor.freeListingMonthsGranted || config.freeListingDurationMonths;
    return {
      isListingActive: true,
      status: 'ACTIVE_FREE',
      badgeLabel: `Free Listing (${days}d left)`,
      sourceLabel: `${monthsLabel}-Month Free Listing`,
      effectiveStartDate: freeStart,
      effectiveEndDate: end,
      daysRemaining: days,
      paidSubscriptionEndDate: paidEnd,
      freeListingEndDate: freeEnd,
      hasHistoricalSubscription,
      canClaimFreeCampaign: false,
      requiresPaidRenewal: false,
    };
  }

  // Legacy active vendor without a freeListingEndDate yet while subscriptions are paused & free campaign is open
  if (!freeEnd && !config.subscriptionRequired && freeOpen) {
    const policyAnchor =
      parseFirestoreDate(config.freePolicyActivatedAt) ||
      (config.campaignStartDate ? new Date(`${config.campaignStartDate}T00:00:00+01:00`) : null) ||
      now;
    const graceEnd = addCalendarMonths(policyAnchor, config.freeListingDurationMonths);
    if (graceEnd > now) {
      const days = Math.max(1, Math.ceil((graceEnd.getTime() - now.getTime()) / 86_400_000));
      return {
        isListingActive: true,
        status: 'ACTIVE_PAUSED_GRACE',
        badgeLabel: `Free Campaign (${days}d left)`,
        sourceLabel: `${config.freeListingDurationMonths}-Month Subscription Pause`,
        effectiveStartDate: policyAnchor,
        effectiveEndDate: graceEnd,
        daysRemaining: days,
        paidSubscriptionEndDate: paidEnd,
        freeListingEndDate: null,
        hasHistoricalSubscription,
        canClaimFreeCampaign: true,
        requiresPaidRenewal: false,
      };
    }
  }

  // Otherwise expired
  const mostRecentEnd =
    freeEnd && paidEnd ? (freeEnd > paidEnd ? freeEnd : paidEnd) : freeEnd || paidEnd;

  return {
    isListingActive: false,
    status: 'EXPIRED',
    badgeLabel: 'Expired',
    sourceLabel: freeEnd ? 'Free Listing Period Ended' : 'Subscription Expired',
    effectiveStartDate: freeStart || paidStart,
    effectiveEndDate: mostRecentEnd,
    daysRemaining: 0,
    paidSubscriptionEndDate: paidEnd,
    freeListingEndDate: freeEnd,
    hasHistoricalSubscription,
    canClaimFreeCampaign: !freeEnd && freeOpen && !config.subscriptionRequired,
    requiresPaidRenewal: config.subscriptionRequired || Boolean(freeEnd && freeEnd <= now),
  };
}

export function diffCommercialConfigs(
  prev: BusinessCommercialConfig,
  next: BusinessCommercialConfig
): string[] {
  const changes: string[] = [];
  if (prev.subscriptionRequired !== next.subscriptionRequired) {
    changes.push(
      next.subscriptionRequired
        ? 'Restored vendor paid subscription requirement'
        : 'Paused vendor paid subscription requirement'
    );
  }
  if (prev.freeListingEnabled !== next.freeListingEnabled) {
    changes.push(
      next.freeListingEnabled
        ? `Enabled free-listing promotion (${next.freeListingDurationMonths} months)`
        : 'Disabled free-listing promotion'
    );
  }
  if (prev.freeListingDurationMonths !== next.freeListingDurationMonths) {
    changes.push(
      `Updated free-listing duration from ${prev.freeListingDurationMonths} to ${next.freeListingDurationMonths} month(s)`
    );
  }
  if (prev.campaignStartDate !== next.campaignStartDate || prev.campaignEndDate !== next.campaignEndDate) {
    changes.push(
      `Updated campaign window (${next.campaignStartDate || 'immediate'} → ${next.campaignEndDate || 'open-ended'})`
    );
  }
  if (prev.campaignTitle !== next.campaignTitle || prev.campaignHeadline !== next.campaignHeadline) {
    changes.push(`Updated campaign messaging ("${next.campaignTitle}")`);
  }
  for (const nextPlan of next.plans) {
    const prevPlan = prev.plans.find((p) => p.id === nextPlan.id);
    if (!prevPlan) {
      changes.push(`Added plan "${nextPlan.name}" (₦${nextPlan.priceNgn.toLocaleString()} / ${nextPlan.durationDays}d)`);
    } else if (
      prevPlan.priceNgn !== nextPlan.priceNgn ||
      prevPlan.durationDays !== nextPlan.durationDays ||
      prevPlan.isActive !== nextPlan.isActive ||
      prevPlan.name !== nextPlan.name
    ) {
      changes.push(
        `Updated plan "${nextPlan.name}": ₦${nextPlan.priceNgn.toLocaleString()} / ${nextPlan.durationDays}d (${nextPlan.isActive ? 'active' : 'disabled'})`
      );
    }
  }
  return changes.length > 0 ? changes : ['Saved CalebDeck Business commercial configuration'];
}
