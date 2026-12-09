import React, { useEffect, useMemo, useState } from 'react';
import { ICA_CLIENT_ID } from '../../../services/icaPayments';
import { useNavigate } from 'react-router';
import { doc, onSnapshot } from 'firebase/firestore';
import { useTheme } from '../../../context/ThemeContext';
import { Card } from '../../components/design-system/Card';
import { Button } from '../../components/design-system/Button';
import { ImageWithFallback } from '../../components/figma/ImageWithFallback';
import {
  LogOut,
  Store,
  CalendarDays,
  TrendingUp,
  Package,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Gift,
} from 'lucide-react';
import { db } from '../../../services/firebase';
import { subscribeToPlatformSettings, PlatformSettings } from '../../../services/db';
import {
  BusinessVendor,
  BusinessProduct,
  subscribeToBusinessProducts,
} from '../../../services/business';
import {
  evaluateVendorEntitlement,
  normalizeBusinessCommercialConfig,
  resolvePlanForVendor,
} from '../../../services/businessModel';
import { Logo } from '../../components/design-system/Logo';

export default function VendorDashboard() {
  const { studentTheme } = useTheme();
  const navigate = useNavigate();
  const isDark = studentTheme === 'dark';

  const [storedSession, setStoredSession] = useState<any>(null);
  const [vendor, setVendor] = useState<BusinessVendor | null>(null);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [products, setProducts] = useState<BusinessProduct[]>([]);
  const [referralCount, setReferralCount] = useState(0);
  const [productReferrals, setProductReferrals] = useState<Record<string, number>>({});

  useEffect(() => {
    const raw = localStorage.getItem('calebdeck_vendor');
    if (!raw) {
      navigate('/business');
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      setStoredSession(parsed);
      setVendor(parsed);
    } catch {
      localStorage.removeItem('calebdeck_vendor');
      navigate('/business');
    }
  }, [navigate]);

  useEffect(() => {
    const unsub = subscribeToPlatformSettings(setSettings);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!storedSession?.id) return;

    const unsubVendor = onSnapshot(doc(db, 'business_vendors', storedSession.id), (snap) => {
      if (snap.exists()) {
        setVendor({ id: snap.id, ...snap.data() } as BusinessVendor);
      }
    });

    const unsubProducts = subscribeToBusinessProducts((allProducts) => {
      setProducts(allProducts.filter((p) => p.vendorId === storedSession.id));
    });

    const fetchReferrals = async () => {
      try {
        const res = await fetch(`/api/business/get-vendor-referrals`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vendorId: storedSession.id }),
        });
        if (res.ok) {
          const data = await res.json();
          setReferralCount(data.count ?? 0);
          setProductReferrals(data.productCounts ?? {});
        }
      } catch (e) {
        console.error('[VendorDashboard] Failed to fetch referrals:', e);
      }
    };
    fetchReferrals();

    return () => {
      unsubVendor();
      unsubProducts();
    };
  }, [storedSession?.id]);

  const handleLogout = () => {
    localStorage.removeItem('calebdeck_vendor');
    navigate('/business');
  };

  const commercialConfig = useMemo(
    () => normalizeBusinessCommercialConfig(settings?.businessCommercialConfig, settings),
    [settings]
  );

  const activePlans = useMemo(() => {
    const enabled = commercialConfig.plans.filter((p) => p.isActive);
    return enabled.length > 0 ? enabled : commercialConfig.plans;
  }, [commercialConfig.plans]);

  const [renewPlanId, setRenewPlanId] = useState('basic');
  const [renewing, setRenewing] = useState(false);
  const [claimingFree, setClaimingFree] = useState(false);

  useEffect(() => {
    if (activePlans.length > 0 && !activePlans.some((p) => p.id === renewPlanId)) {
      setRenewPlanId(activePlans[0].id);
    }
  }, [activePlans, renewPlanId]);

  const PAYSTACK_PUBLIC_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || '';

  const handleClaimFreeCampaign = async () => {
    if (!vendor) return;
    const code = storedSession?.accessCode || vendor.accessCode;
    if (!code) {
      alert('Please sign out and log back in with your access code to activate your free listing period.');
      return;
    }
    setClaimingFree(true);
    try {
      const res = await fetch('/api/business/activate-free-listing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorDocId: vendor.id,
          accessCode: code,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Could not activate free listing');
    } catch (e: any) {
      alert(e.message || 'Could not activate free listing.');
    } finally {
      setClaimingFree(false);
    }
  };

  const handleRenew = () => {
    if (!vendor || !PAYSTACK_PUBLIC_KEY) return;
    setRenewing(true);

    const selectedPlan = resolvePlanForVendor(renewPlanId, commercialConfig);
    const amount = selectedPlan.priceNgn * 100;

    const handler = (window as any).PaystackPop?.setup({
      key: PAYSTACK_PUBLIC_KEY,
      email: vendor.contactEmail || `${vendor.id}@vendor.calebdeck.com`,
      amount,
      currency: 'NGN',
      ref: `CBDK-RENEW-${vendor.id.slice(0, 8)}-${Date.now()}`,
      metadata: {
        client_id: ICA_CLIENT_ID,
        custom_fields: [
          { display_name: 'Business Name', variable_name: 'business_name', value: vendor.businessName },
          { display_name: 'Plan', variable_name: 'plan', value: selectedPlan.name },
          { display_name: 'Type', variable_name: 'type', value: 'VENDOR_RENEWAL' },
        ],
      },
      callback: async (response: { reference: string }) => {
        try {
          const res = await fetch('/api/business/renew-subscription', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              vendorDocId: vendor.id,
              reference: response.reference,
              plan: selectedPlan.id,
            }),
          });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error);
        } catch (e: any) {
          alert(e.message || 'Renewal failed. Contact support.');
        } finally {
          setRenewing(false);
        }
      },
      onClose: () => setRenewing(false),
    });

    if (handler) {
      handler.openIframe();
    } else {
      const script = document.createElement('script');
      script.src = 'https://js.paystack.co/v2/inline.js';
      script.onload = () => handleRenew();
      document.head.appendChild(script);
      setRenewing(false);
    }
  };

  if (!vendor) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-6xl mx-auto space-y-6 animate-pulse">
          <div className="h-16 bg-muted rounded-xl w-full" />
          <div className="h-32 bg-muted rounded-2xl w-full" />
          <div className="grid md:grid-cols-3 gap-6">
            <div className="h-32 bg-muted rounded-2xl" />
            <div className="h-32 bg-muted rounded-2xl" />
            <div className="h-32 bg-muted rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  const entitlement = evaluateVendorEntitlement(vendor, commercialConfig);
  const isActive = entitlement.isListingActive;

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300 pb-20">
      <nav className="sticky top-0 bg-background/95 backdrop-blur-md z-50 border-b border-border transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <div className="h-4 w-px bg-border" />
            <span className="font-bold text-sm text-[#7C3AED] dark:text-primary">Vendor Portal</span>
          </div>
          <Button
            variant="ghost"
            onClick={handleLogout}
            className="text-muted-foreground hover:text-red-500 text-sm"
          >
            <LogOut className="w-4 h-4 mr-2" /> Sign Out
          </Button>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        <div>
          <h1 className="text-3xl font-black mb-1.5">{vendor.businessName}</h1>
          <p className="text-muted-foreground text-sm flex items-center gap-2">
            <Store className="w-4 h-4" /> Vendor ID:{' '}
            <span className="font-mono text-foreground">{vendor.vendorId || vendor.id}</span>
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Entitlement / Listing Status Card */}
          <Card
            className={`p-6 border-2 shadow-sm ${
              isActive
                ? isDark
                  ? 'border-[#333333]'
                  : 'border-gray-200'
                : 'border-red-500/50 bg-red-500/5'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-muted-foreground font-bold text-xs uppercase tracking-wider">
                <CalendarDays className="w-4 h-4" /> Listing Access
              </div>
              <div
                className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-red-500/15 text-red-600 dark:text-red-400'
                }`}
              >
                {isActive ? 'Live' : entitlement.badgeLabel}
              </div>
            </div>

            <h2 className="text-xl font-black mb-1">{entitlement.sourceLabel}</h2>

            {isActive ? (
              <div className="mt-3 space-y-1.5">
                <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    {entitlement.daysRemaining} day{entitlement.daysRemaining === 1 ? '' : 's'} remaining
                    {entitlement.effectiveEndDate
                      ? ` · Thru ${entitlement.effectiveEndDate.toLocaleDateString('en-NG', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}`
                      : ''}
                  </span>
                </p>
                {entitlement.status !== 'ACTIVE_PAID' && vendor.subscriptionPlan && (
                  <p className="text-[11px] text-muted-foreground">
                    Historical plan on file: {vendor.subscriptionPlan}
                  </p>
                )}
              </div>
            ) : entitlement.status === 'SUSPENDED' ? (
              <p className="text-sm text-red-500 font-bold flex items-center gap-1.5 mt-4">
                <AlertCircle className="w-4 h-4 shrink-0" />
                Account paused by CalebDeck Admin. Contact support for assistance.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-red-500 font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  Listing period ended. Products hidden from storefront.
                </p>

                {entitlement.canClaimFreeCampaign ? (
                  <button
                    type="button"
                    onClick={handleClaimFreeCampaign}
                    disabled={claimingFree}
                    className="w-full py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-black text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    {claimingFree ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Activating...
                      </>
                    ) : (
                      <>
                        <Gift className="w-4 h-4" /> Claim Free {commercialConfig.freeListingDurationMonths}-Month Listing
                      </>
                    )}
                  </button>
                ) : commercialConfig.subscriptionRequired ? (
                  <div className="pt-3 border-t border-border space-y-2">
                    <select
                      value={renewPlanId}
                      onChange={(e) => setRenewPlanId(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background font-bold"
                    >
                      {activePlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — ₦{p.priceNgn.toLocaleString()}/
                          {p.durationDays >= 300 ? 'year' : 'month'}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleRenew}
                      disabled={renewing}
                      className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {renewing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Processing...
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-4 h-4" /> Renew Subscription
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Paid renewals are currently paused. Contact CalebDeck Admin on WhatsApp to extend your free listing period.
                  </p>
                )}
              </div>
            )}
          </Card>

          {/* Referrals Card */}
          <Card
            className={`p-6 border-2 shadow-sm ${
              isDark ? 'border-[#333333]' : 'border-gray-200'
            }`}
          >
            <div className="flex items-center gap-2 text-muted-foreground font-bold text-xs uppercase tracking-wider mb-4">
              <TrendingUp className="w-4 h-4 text-[#7C3AED] dark:text-primary" /> WhatsApp Buyer Taps
            </div>

            <div className="flex items-end gap-3 mb-1">
              <h2 className="text-4xl font-black text-[#7C3AED] dark:text-primary">
                {referralCount}
              </h2>
              <span className="text-sm text-muted-foreground mb-1 font-bold">this month</span>
            </div>

            <p className="text-sm text-muted-foreground mt-4">
              Shoppers who tapped “Chat with Vendor” on your CalebDeck products this month.
            </p>
          </Card>

          {/* Products Count */}
          <Card
            className={`p-6 border-2 shadow-sm ${
              isDark ? 'border-[#333333]' : 'border-gray-200'
            } sm:col-span-2 lg:col-span-1`}
          >
            <div className="flex items-center gap-2 text-muted-foreground font-bold text-xs uppercase tracking-wider mb-4">
              <Package className="w-4 h-4" /> Catalog Listings
            </div>

            <div className="flex items-end gap-3 mb-1">
              <h2 className="text-4xl font-black">{products.length}</h2>
              <span className="text-sm text-muted-foreground mb-1 font-bold">products</span>
            </div>

            <p className="text-sm text-muted-foreground mt-4">
              {isActive
                ? 'Visible across CalebDeck Campus Brands & search.'
                : 'Currently hidden until your listing period is active.'}
            </p>
          </Card>
        </div>

        {/* Products List */}
        <div>
          <h3 className="text-xl font-black mb-6 flex items-center gap-2">
            Your Listed Products{' '}
            <span className="px-2.5 py-0.5 bg-muted rounded-full text-xs text-muted-foreground">
              {products.length}
            </span>
          </h3>

          {!isActive && products.length > 0 && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-4 rounded-xl text-sm font-bold flex items-start gap-3 mb-6">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <p>
                Your listing access is currently inactive, so these products are hidden from public view. Your catalog and analytics history remain safely preserved.
              </p>
            </div>
          )}

          {products.length === 0 ? (
            <div className="text-center py-12 bg-muted/30 rounded-[2rem] border-2 border-dashed border-border">
              <Store className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <h3 className="text-lg font-bold">No products listed yet</h3>
              <p className="text-muted-foreground text-sm mt-2">
                Send your product photos and prices to CalebDeck Business support on WhatsApp to publish them here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {products.map((product) => (
                <Card
                  key={product.id}
                  className={`overflow-hidden flex flex-col border-border shadow-sm group ${
                    !product.inStock || !isActive ? 'opacity-60 grayscale-[0.5]' : ''
                  }`}
                >
                  <div
                    className={`relative h-48 flex items-center justify-center p-4 ${
                      isDark ? 'bg-[#222222]' : 'bg-gray-50'
                    }`}
                  >
                    <ImageWithFallback
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-contain drop-shadow-lg group-hover:scale-105 transition-transform duration-500"
                    />

                    {!product.inStock && (
                      <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex items-center justify-center">
                        <span className="px-3 py-1 bg-background rounded-full text-xs font-black uppercase tracking-wider shadow-sm border border-border">
                          Out of Stock
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col bg-card border-t border-border/50 relative">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">
                      {product.category}
                    </span>
                    <h4 className="font-bold text-sm mb-2 line-clamp-2">{product.name}</h4>
                    <div className="flex items-end justify-between mt-auto">
                      <p className="text-[#7C3AED] dark:text-primary font-black">
                        ₦{Number(product.price || 0).toLocaleString()}
                      </p>
                      <div className="flex flex-col items-end">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">
                          Taps
                        </span>
                        <span className="text-sm font-black">
                          {productReferrals[product.id] || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
