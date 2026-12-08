import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { Card } from '../../components/design-system/Card';
import { Button } from '../../components/design-system/Button';
import {
  Store,
  ArrowRight,
  ArrowLeft,
  MessageCircle,
  Lock,
  Loader2,
  TrendingUp,
  Users,
  Check,
  Truck,
  Sparkles,
  Gift,
} from 'lucide-react';
import { subscribeToPlatformSettings, PlatformSettings } from '../../../services/db';
import {
  isFreeCampaignCurrentlyOpen,
  normalizeBusinessCommercialConfig,
} from '../../../services/businessModel';
import SEO from '../../components/SEO';
import Footer from '../../components/Footer';
import { Logo } from '../../components/design-system/Logo';

export default function BusinessPage() {
  const { studentTheme } = useTheme();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isDark = studentTheme === 'dark';

  const [vendorName, setVendorName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryTag, setCategoryTag] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [plan, setPlan] = useState('');
  const [settings, setSettings] = useState<PlatformSettings | null>(null);

  const [accessCode, setAccessCode] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState('');

  const ONBOARDING_PHONE = '2348072550635';

  useEffect(() => {
    const unsub = subscribeToPlatformSettings(setSettings);
    return () => unsub();
  }, []);

  const commercialConfig = useMemo(
    () => normalizeBusinessCommercialConfig(settings?.businessCommercialConfig, settings),
    [settings]
  );

  const freeCampaignOpen = useMemo(
    () => isFreeCampaignCurrentlyOpen(commercialConfig),
    [commercialConfig]
  );

  const isPureFreeMode = freeCampaignOpen && !commercialConfig.subscriptionRequired;
  const activePlans = useMemo(() => {
    const enabled = commercialConfig.plans.filter((p) => p.isActive);
    return enabled.length > 0 ? enabled : commercialConfig.plans;
  }, [commercialConfig.plans]);

  useEffect(() => {
    if (isPureFreeMode) {
      setPlan(
        `${commercialConfig.campaignTitle} (FREE for ${commercialConfig.freeListingDurationMonths} months)`
      );
    } else if (activePlans.length > 0) {
      const first = activePlans[0];
      setPlan(
        `${first.name} (₦${first.priceNgn.toLocaleString()}/${first.durationDays >= 300 ? 'year' : 'month'})`
      );
    }
  }, [
    isPureFreeMode,
    commercialConfig.campaignTitle,
    commercialConfig.freeListingDurationMonths,
    activePlans,
  ]);

  useEffect(() => {
    const storedVendor = localStorage.getItem('calebdeck_vendor');
    if (storedVendor) {
      try {
        JSON.parse(storedVendor);
        navigate('/business/dashboard', { replace: true });
      } catch {
        localStorage.removeItem('calebdeck_vendor');
      }
    }
  }, [navigate]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName || !contactPhone) return;

    const offerLine = isPureFreeMode
      ? `Free ${commercialConfig.freeListingDurationMonths}-Month Listing Campaign (Subscriptions Paused)`
      : freeCampaignOpen
        ? `${plan} — starting with ${commercialConfig.freeListingDurationMonths}-Month Free Intro`
        : plan;

    const message = `*CalebDeck Business Application*

*Business Name:* ${vendorName}
*Category/Tags:* ${categoryTag || 'Not specified'}
*What we sell:* ${description || 'Not specified'}

*Contact Name:* ${contactName}
*Phone Number:* ${contactPhone}
*Selected Offer / Tier:* ${offerLine}

I would like to onboard my business to CalebDeck Business.`;

    window.open(
      `https://wa.me/${ONBOARDING_PHONE}?text=${encodeURIComponent(message)}`,
      '_blank'
    );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessCode) return;

    setIsAuthenticating(true);
    setAuthError('');

    try {
      const response = await fetch('/api/business/vendor-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: accessCode }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Authentication failed');
      }

      localStorage.setItem(
        'calebdeck_vendor',
        JSON.stringify({
          ...result.data.vendor,
          accessCode: accessCode.trim(),
        })
      );
      navigate('/business/dashboard');
    } catch (err: any) {
      setAuthError(err.message || 'Invalid access code. Please try again.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleChoosePlan = (planLabel: string) => {
    setPlan(planLabel);
    document.getElementById('apply-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300 relative">
      <SEO
        title="CalebDeck Business | Showcase Your Student Brand on Campus"
        description={
          freeCampaignOpen
            ? `List your student or independent brand FREE for ${commercialConfig.freeListingDurationMonths} months on CalebDeck Business. Reach shoppers across Fashion, sneakers, gadgets, campus services, and Caleb Life.`
            : 'List your student or independent brand on CalebDeck Business. Reach shoppers across CalebDeck Fashion and Caleb Life with direct WhatsApp leads and click tracking.'
        }
        canonical="https://calebdeck.com/business"
      />

      {/* Top Navigation */}
      <nav className="sticky top-0 bg-background/95 backdrop-blur-md z-50 border-b border-border transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
              aria-label="Back to CalebDeck"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <Link to="/">
              <Logo size="md" />
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="#vendor-login"
              className="text-xs sm:text-sm font-bold px-4 py-2 rounded-full border border-border hover:border-[#7C3AED] transition-colors"
            >
              Vendor Login
            </a>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-10 text-center">
        {freeCampaignOpen && (
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#7C3AED]/12 dark:bg-[#FCD34D]/15 text-[#7C3AED] dark:text-[#FCD34D] border border-[#7C3AED]/25 dark:border-[#FCD34D]/30 text-xs font-black uppercase tracking-[0.16em] mb-6">
            <Gift className="w-3.5 h-3.5" />
            <span>
              {commercialConfig.campaignTitle} ·{' '}
              {commercialConfig.subscriptionRequired ? 'Free Intro Offer' : 'Subscriptions Paused'}
            </span>
          </div>
        )}

        <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight mb-5 leading-[1.06]">
          {freeCampaignOpen ? (
            <>
              List your student brand on <span className="text-[#7C3AED] dark:text-primary">CalebDeck</span> —{' '}
              <span className="underline decoration-[#FCD34D] decoration-4 underline-offset-4">
                FREE for {commercialConfig.freeListingDurationMonths}{' '}
                {commercialConfig.freeListingDurationMonths === 1 ? 'month' : 'months'}.
              </span>
            </>
          ) : (
            <>
              List your business on <br className="hidden sm:block" />
              <span className="text-primary">CalebDeck.</span>
            </>
          )}
        </h1>

        <p className="text-base sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
          {freeCampaignOpen
            ? commercialConfig.campaignDescription
            : 'Put your products in front of real visitors across the CalebDeck ecosystem — from CalebDeck Fashion shoppers today to the audience arriving for Caleb Life. Direct WhatsApp enquiries and transparent click tracking included.'}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-14">
          <button
            type="button"
            onClick={() =>
              document.getElementById('apply-form')?.scrollIntoView({ behavior: 'smooth' })
            }
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full font-black text-sm bg-[#7C3AED] text-white hover:bg-[#6D28D9] shadow-lg shadow-[#7C3AED]/25 transition-all"
          >
            <span>
              {freeCampaignOpen
                ? `Start Free (${commercialConfig.freeListingDurationMonths} Months)`
                : 'Apply to List Your Brand'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <a
            href="#vendor-login"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-full font-bold text-sm bg-card border border-border hover:border-[#7C3AED] transition-colors"
          >
            <span>Existing Vendor Portal</span>
          </a>
        </div>

        <div className="grid sm:grid-cols-3 gap-5 text-left max-w-4xl mx-auto">
          <Card className="p-6 border-border bg-card shadow-sm squircle">
            <Users className="w-7 h-7 text-[#7C3AED] dark:text-primary mb-3.5" />
            <h3 className="font-bold text-base mb-1.5">Campus &amp; Platform Reach</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your products appear directly on CalebDeck where students shop Fashion and discover campus brands.
            </p>
          </Card>
          <Card className="p-6 border-border bg-card shadow-sm squircle">
            <MessageCircle className="w-7 h-7 text-[#7C3AED] dark:text-primary mb-3.5" />
            <h3 className="font-bold text-base mb-1.5">Direct WhatsApp Buyers</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Customers tap “Chat with Vendor” and land directly in your WhatsApp with the exact product details.
            </p>
          </Card>
          <Card className="p-6 border-border bg-card shadow-sm squircle">
            <TrendingUp className="w-7 h-7 text-[#7C3AED] dark:text-primary mb-3.5" />
            <h3 className="font-bold text-base mb-1.5">Transparent Click ROI</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your private Vendor Portal tracks every monthly product tap so you see real buyer demand.
            </p>
          </Card>
        </div>
      </section>

      {/* Commercial Offer / Plan Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        {isPureFreeMode ? (
          <div className="rounded-[2.25rem] overflow-hidden bg-[#120C22] text-white border border-[#7C3AED]/35 p-7 sm:p-12 shadow-2xl relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 right-0 w-80 h-80 rounded-full bg-[#7C3AED]/25 blur-3xl"
            />
            <div className="relative z-10 grid lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-[0.18em] bg-[#FCD34D] text-[#110C1D]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Vendor Subscriptions Currently Paused
                </span>
                <h2
                  className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight"
                  style={{ color: '#FFFFFF' }}
                >
                  {commercialConfig.campaignHeadline}
                </h2>
                <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-xl">
                  We’re making it effortless for student founders across fashion, sneakers, fragrances, gadgets, and campus services to build real visibility on CalebDeck — zero subscription fee required to get listed.
                </p>
                <div className="grid sm:grid-cols-2 gap-3 pt-2 text-sm">
                  {[
                    `${commercialConfig.freeListingDurationMonths} full months of free product listings`,
                    'Featured directly in Campus Brands & search',
                    'Direct WhatsApp customer enquiries (0% commission)',
                    'Private Vendor Portal with monthly click analytics',
                  ].map((feat) => (
                    <div key={feat} className="flex items-center gap-2.5 text-white/90">
                      <Check className="w-4 h-4 text-[#FCD34D] shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-3xl bg-white/[0.06] border border-white/15 p-6 sm:p-7 space-y-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-[#FCD34D]">
                        Founder Onboarding Offer
                      </p>
                      <div className="flex items-baseline gap-2.5 mt-1">
                        <span className="text-4xl sm:text-5xl font-black text-white">₦0</span>
                        <span className="text-sm text-white/70 font-semibold">
                          for {commercialConfig.freeListingDurationMonths}{' '}
                          {commercialConfig.freeListingDurationMonths === 1 ? 'month' : 'months'}
                        </span>
                      </div>
                    </div>
                    {activePlans[0] && (
                      <span className="text-xs text-white/45 line-through font-mono">
                        ₦{activePlans[0].priceNgn.toLocaleString()}/mo
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-white/70 leading-relaxed">
                    You manage your own customer orders and campus handoff directly over WhatsApp while CalebDeck drives discovery.
                  </p>

                  <Button
                    type="button"
                    onClick={() =>
                      handleChoosePlan(
                        `${commercialConfig.campaignTitle} (FREE for ${commercialConfig.freeListingDurationMonths} months)`
                      )
                    }
                    className="w-full py-4 rounded-2xl font-black text-sm bg-[#FCD34D] text-[#110C1D] hover:bg-[#FDE047] border-none"
                  >
                    Claim Free {commercialConfig.freeListingDurationMonths}-Month Listing{' '}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="text-center max-w-2xl mx-auto mb-8">
              <p className="text-xs font-black tracking-widest text-[#7C3AED] dark:text-primary uppercase mb-2">
                CalebDeck Business — Vendor Plans
              </p>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-3">
                Choose your listing plan
              </h2>
              <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                {freeCampaignOpen
                  ? `New vendors start with ${commercialConfig.freeListingDurationMonths} month(s) free before standard plan rates apply.`
                  : 'Put your business in front of the CalebDeck community with tracked WhatsApp buyer leads.'}
              </p>
            </div>

            <div
              className={`grid gap-6 ${
                activePlans.length >= 3 ? 'md:grid-cols-3' : 'sm:grid-cols-2 max-w-4xl mx-auto'
              }`}
            >
              {activePlans.map((p, idx) => {
                const isHighlighted = Boolean(p.badge) || idx === 1;
                const periodLabel =
                  p.durationDays >= 300
                    ? '/year'
                    : p.durationDays === 30
                      ? '/month'
                      : `/${p.durationDays} days`;
                const planLabel = `${p.name} (₦${p.priceNgn.toLocaleString()}${periodLabel})`;

                return (
                  <Card
                    key={p.id}
                    className={`p-6 sm:p-8 rounded-3xl border-2 flex flex-col relative ${
                      isHighlighted
                        ? 'border-primary shadow-lg shadow-primary/10 bg-card'
                        : isDark
                          ? 'bg-[#1A1A1A] border-[#333333]'
                          : 'bg-white border-gray-200'
                    }`}
                  >
                    {p.badge && (
                      <div className="absolute -top-3 left-6 px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-black flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> {p.badge}
                      </div>
                    )}

                    <div className="mb-6">
                      <h3 className="text-xl font-black mb-1">{p.name}</h3>
                      <p className="text-sm text-muted-foreground font-medium mb-4">
                        {p.description}
                      </p>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-black">
                          ₦{p.priceNgn.toLocaleString()}
                        </span>
                        <span className="text-sm text-muted-foreground font-bold">
                          {periodLabel}
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-2.5 mb-6 flex-1">
                      {p.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-sm">
                          <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    {p.deliverySupportNote && (
                      <div className="flex items-start gap-2 text-xs text-muted-foreground p-3 rounded-xl mb-6 bg-muted/50">
                        <Truck className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
                        <span>{p.deliverySupportNote}</span>
                      </div>
                    )}

                    <Button
                      type="button"
                      variant={isHighlighted ? 'primary' : 'secondary'}
                      onClick={() => handleChoosePlan(planLabel)}
                      className="w-full font-bold py-3.5"
                    >
                      Select {p.name} <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Onboarding & Vendor Portal Login Forms */}
      <section id="apply-form" className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 scroll-mt-24">
        <div className="grid md:grid-cols-2 gap-8 lg:gap-12 items-start">
          {/* Apply Form */}
          <Card
            className={`p-6 sm:p-8 rounded-3xl border-2 shadow-lg ${
              isDark ? 'bg-[#1A1A1A] border-[#333333]' : 'bg-white border-gray-100'
            }`}
          >
            <div className="flex items-center gap-3 mb-7">
              <div className="w-12 h-12 rounded-2xl bg-[#7C3AED]/12 text-[#7C3AED] dark:bg-primary/15 dark:text-primary flex items-center justify-center">
                <Store className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-black">
                  {isPureFreeMode ? 'List Your Products Free' : 'Get Started'}
                </h2>
                <p className="text-sm text-muted-foreground font-medium">
                  {isPureFreeMode
                    ? `${commercialConfig.freeListingDurationMonths} months free · No subscription payment required`
                    : 'Apply to list your business on CalebDeck'}
                </p>
              </div>
            </div>

            <form onSubmit={handleApply} className="space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1.5">Business Name</label>
                <input
                  type="text"
                  required
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  placeholder="e.g. ScentByKels, KicksByTobi"
                  className={`w-full px-4 py-3 rounded-xl border-2 outline-none transition-all ${
                    isDark
                      ? 'border-[#333333] bg-[#2A2A2A] focus:border-primary'
                      : 'border-gray-200 bg-gray-50 focus:border-[#7C3AED]'
                  }`}
                />
              </div>

              <div>
                <label className="block text-sm font-bold mb-1.5">Category</label>
                <input
                  type="text"
                  required
                  value={categoryTag}
                  onChange={(e) => setCategoryTag(e.target.value)}
                  placeholder="e.g. Fashion, Sneakers, Gadgets, Perfumes, Campus Services"
                  className={`w-full px-4 py-3 rounded-xl border-2 outline-none transition-all ${
                    isDark
                      ? 'border-[#333333] bg-[#2A2A2A] focus:border-primary'
                      : 'border-gray-200 bg-gray-50 focus:border-[#7C3AED]'
                  }`}
                />
              </div>

              <div>
                <label className="block text-sm font-bold mb-1.5">What do you offer?</label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell customers what you sell or the campus service you run..."
                  className={`w-full px-4 py-3 rounded-xl border-2 outline-none resize-none transition-all ${
                    isDark
                      ? 'border-[#333333] bg-[#2A2A2A] focus:border-primary'
                      : 'border-gray-200 bg-gray-50 focus:border-[#7C3AED]'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold mb-1.5">Founder Name</label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className={`w-full px-4 py-3 rounded-xl border-2 outline-none transition-all ${
                      isDark
                        ? 'border-[#333333] bg-[#2A2A2A] focus:border-primary'
                        : 'border-gray-200 bg-gray-50 focus:border-[#7C3AED]'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1.5">WhatsApp Number</label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="080..."
                    className={`w-full px-4 py-3 rounded-xl border-2 outline-none transition-all ${
                      isDark
                        ? 'border-[#333333] bg-[#2A2A2A] focus:border-primary'
                        : 'border-gray-200 bg-gray-50 focus:border-[#7C3AED]'
                    }`}
                  />
                </div>
              </div>

              {isPureFreeMode ? (
                <div className="rounded-xl p-3.5 bg-emerald-500/10 border border-emerald-500/25 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
                  <span>Selected Offer: {commercialConfig.campaignTitle}</span>
                  <span className="font-black uppercase">₦0 / {commercialConfig.freeListingDurationMonths} Mo</span>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-bold mb-1.5">Select Plan</label>
                  <select
                    value={plan}
                    onChange={(e) => setPlan(e.target.value)}
                    className={`w-full px-4 py-3 rounded-xl border-2 outline-none transition-all ${
                      isDark
                        ? 'border-[#333333] bg-[#2A2A2A] focus:border-primary'
                        : 'border-gray-200 bg-gray-50 focus:border-[#7C3AED]'
                    }`}
                  >
                    {activePlans.map((p) => {
                      const period = p.durationDays >= 300 ? 'year' : 'month';
                      const label = `${p.name} (₦${p.priceNgn.toLocaleString()}/${period})`;
                      return (
                        <option key={p.id} value={label}>
                          {p.name} — ₦{p.priceNgn.toLocaleString()}/{period}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-black py-4 mt-2 shadow-lg shadow-primary/20"
              >
                {isPureFreeMode ? 'Submit Free Listing Request' : 'Apply via WhatsApp'}{' '}
                <MessageCircle className="w-5 h-5 ml-2" />
              </Button>
            </form>
          </Card>

          {/* Vendor Login Form */}
          <Card
            id="vendor-login"
            className={`p-6 sm:p-8 rounded-3xl border-2 shadow-sm scroll-mt-24 ${
              isDark ? 'bg-[#222222] border-[#333333]' : 'bg-gray-50 border-gray-200'
            }`}
          >
            <div className="flex items-center gap-3 mb-7">
              <div className="w-12 h-12 rounded-2xl bg-muted border border-border flex items-center justify-center">
                <Lock className={`w-6 h-6 ${isDark ? 'text-[#FAF9F6]' : 'text-gray-900'}`} />
              </div>
              <div>
                <h2 className="text-2xl font-black">Vendor Portal</h2>
                <p className="text-sm text-muted-foreground font-medium">
                  Track product clicks &amp; listing status
                </p>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-sm font-bold mb-2">Access Code</label>
                <input
                  type="text"
                  required
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX"
                  className={`w-full px-4 py-4 text-center tracking-widest font-mono text-lg rounded-xl border-2 outline-none transition-all ${
                    isDark
                      ? 'border-[#333333] bg-[#1A1A1A] focus:border-primary'
                      : 'border-gray-200 bg-white focus:border-[#7C3AED]'
                  }`}
                />
              </div>

              {authError && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-500 text-sm font-bold text-center">
                  {authError}
                </div>
              )}

              <Button
                type="submit"
                variant="secondary"
                disabled={isAuthenticating || !accessCode}
                className={`w-full font-bold py-4 ${
                  isDark
                    ? 'bg-[#333333] text-white hover:bg-[#444444]'
                    : 'bg-gray-200 text-gray-900 hover:bg-gray-300'
                }`}
              >
                {isAuthenticating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> Authenticating...
                  </>
                ) : (
                  <>
                    Access Vendor Dashboard <ArrowRight className="w-5 h-5 ml-2" />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-8 pt-6 border-t border-border/50 text-center">
              <p className="text-sm text-muted-foreground">
                Lost your access code? Reach CalebDeck support on WhatsApp to regenerate it.
              </p>
            </div>
          </Card>
        </div>
      </section>

      <Footer />
    </div>
  );
}
