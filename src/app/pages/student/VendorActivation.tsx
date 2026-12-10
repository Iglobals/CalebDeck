import React, { useEffect, useMemo, useState } from 'react';
import { ICA_CLIENT_ID } from '../../../services/icaPayments';
import { useParams, useNavigate } from 'react-router';
import { useTheme } from '../../../context/ThemeContext';
import { Card } from '../../components/design-system/Card';
import { Button } from '../../components/design-system/Button';
import { Logo } from '../../components/design-system/Logo';
import {
  CheckCircle2,
  Loader2,
  Copy,
  AlertCircle,
  CreditCard,
  Store,
  Shield,
  Gift,
} from 'lucide-react';
import SEO from '../../components/SEO';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../../../services/firebase';
import { subscribeToPlatformSettings, PlatformSettings } from '../../../services/db';
import {
  isFreeCampaignCurrentlyOpen,
  normalizeBusinessCommercialConfig,
  resolvePlanForVendor,
} from '../../../services/businessModel';

const PAYSTACK_PUBLIC_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || '';

interface VendorInfo {
  docId: string;
  businessName: string;
  subscriptionPlan: string;
  contactEmail?: string;
  contactName: string;
  status: string;
  activationToken: string;
}

export default function VendorActivation() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { studentTheme } = useTheme();
  const isDark = studentTheme === 'dark';

  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [vendor, setVendor] = useState<VendorInfo | null>(null);
  const [error, setError] = useState('');
  const [activating, setActivating] = useState(false);
  const [activationResult, setActivationResult] = useState<{
    accessCode: string;
    businessName: string;
    freeListingEndDate?: string;
    monthsGranted?: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const unsub = subscribeToPlatformSettings(setSettings);
    return () => unsub();
  }, []);

  const commercialConfig = useMemo(
    () => normalizeBusinessCommercialConfig(settings?.businessCommercialConfig, settings),
    [settings]
  );

  const freeCampaignOpen = useMemo(
    () =>
      isFreeCampaignCurrentlyOpen(commercialConfig) &&
      commercialConfig.allowSelfServiceActivation,
    [commercialConfig]
  );

  useEffect(() => {
    if (!token) {
      setError('Invalid activation link');
      setLoading(false);
      return;
    }

    const lookupVendor = async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'business_vendors'),
            where('activationToken', '==', token),
            limit(1)
          )
        );
        if (snap.empty) {
          setError('This activation link is invalid or has already been used.');
          setLoading(false);
          return;
        }
        const docSnap = snap.docs[0];
        const data = docSnap.data();

        if (data.status === 'ACTIVE' && data.accessCode) {
          setError('This vendor account is already activated. Use your access code to log in.');
          setLoading(false);
          return;
        }

        setVendor({
          docId: docSnap.id,
          businessName: data.businessName,
          subscriptionPlan: data.subscriptionPlan || 'Basic Plan',
          contactEmail: data.contactEmail || '',
          contactName: data.contactName || '',
          status: data.status || 'PENDING_PAYMENT',
          activationToken: token,
        });
      } catch (e) {
        console.error('[VendorActivation] lookup error:', e);
        setError('Failed to load activation details. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    lookupVendor();
  }, [token]);

  const resolvedPlan = useMemo(
    () => resolvePlanForVendor(vendor?.subscriptionPlan, commercialConfig),
    [vendor?.subscriptionPlan, commercialConfig]
  );

  const handleFreeActivate = async () => {
    if (!vendor) return;
    setActivating(true);
    setError('');
    try {
      const res = await fetch('/api/business/activate-free-listing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activationToken: vendor.activationToken }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Free activation failed');

      setActivationResult({
        accessCode: result.accessCode,
        businessName: result.businessName,
        freeListingEndDate: result.freeListingEndDate,
        monthsGranted: result.monthsGranted,
      });
    } catch (e: any) {
      setError(e.message || 'Could not activate free listing. Please try again.');
    } finally {
      setActivating(false);
    }
  };

  const handlePay = () => {
    if (!vendor || !PAYSTACK_PUBLIC_KEY) return;
    setActivating(true);

    const amount = resolvedPlan.priceNgn * 100;

    const handler = (window as any).PaystackPop?.setup({
      key: PAYSTACK_PUBLIC_KEY,
      email: vendor.contactEmail || `${vendor.docId}@vendor.calebdeck.com`,
      amount,
      currency: 'NGN',
      ref: `CBDK-BIZ-${vendor.docId.slice(0, 8)}-${Date.now()}`,
      metadata: {
        client_id: ICA_CLIENT_ID,
        custom_fields: [
          {
            display_name: 'Business Name',
            variable_name: 'business_name',
            value: vendor.businessName,
          },
          { display_name: 'Plan', variable_name: 'plan', value: resolvedPlan.name },
          { display_name: 'Type', variable_name: 'type', value: 'VENDOR_SUBSCRIPTION' },
        ],
      },
      callback: async (response: { reference: string }) => {
        try {
          const res = await fetch('/api/business/activate-subscription', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              activationToken: vendor.activationToken,
              reference: response.reference,
              planId: resolvedPlan.id,
            }),
          });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error || 'Activation failed');

          setActivationResult({
            accessCode: result.accessCode,
            businessName: result.businessName,
          });
        } catch (e: any) {
          setError(
            e.message ||
              'Payment succeeded but activation failed. Contact support with your payment reference.'
          );
        } finally {
          setActivating(false);
        }
      },
      onClose: () => {
        setActivating(false);
      },
    });

    if (handler) {
      handler.openIframe();
    } else {
      const script = document.createElement('script');
      script.src = 'https://js.paystack.co/v2/inline.js';
      script.onload = () => handlePay();
      document.head.appendChild(script);
      setActivating(false);
    }
  };

  const handleCopy = () => {
    if (!activationResult?.accessCode) return;
    navigator.clipboard.writeText(activationResult.accessCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6">
        <Card className="max-w-md w-full p-8 text-center space-y-4 border-red-500/20">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
          <h1 className="text-xl font-black">Activation Notice</h1>
          <p className="text-muted-foreground text-sm">{error}</p>
          <Button variant="primary" onClick={() => navigate('/business')} className="mt-4">
            Go to CalebDeck Business
          </Button>
        </Card>
      </div>
    );
  }

  if (activationResult) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6">
        <SEO title="Vendor Activated — CalebDeck Business" />
        <Card className="max-w-md w-full p-8 text-center space-y-6 border-emerald-500/25">
          <div className="w-20 h-20 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-black">Your Brand is Live!</h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            <strong>{activationResult.businessName}</strong> is now activated on CalebDeck Business
            {activationResult.monthsGranted
              ? ` with ${activationResult.monthsGranted} months of complimentary product visibility`
              : ''}
            . Save your access code below to open your Vendor Portal anytime.
          </p>

          <div className="bg-muted rounded-2xl p-6 border-2 border-border space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Your Access Code
            </p>
            <code className="text-2xl sm:text-3xl font-mono font-black tracking-widest block">
              {activationResult.accessCode}
            </code>
            <Button variant="secondary" onClick={handleCopy} className="w-full mt-2">
              <Copy className="w-4 h-4 mr-2" /> {copied ? 'Copied!' : 'Copy Access Code'}
            </Button>
          </div>

          {activationResult.freeListingEndDate && (
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Free listing active through{' '}
              {new Date(activationResult.freeListingEndDate).toLocaleDateString('en-NG', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          )}

          <Button
            variant="primary"
            onClick={() => {
              localStorage.setItem(
                'calebdeck_vendor',
                JSON.stringify({
                  id: vendor?.docId,
                  businessName: activationResult.businessName,
                  accessCode: activationResult.accessCode,
                  status: 'ACTIVE',
                })
              );
              navigate('/business/dashboard');
            }}
            className="w-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white"
          >
            Open Vendor Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  if (!vendor) return null;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6">
      <SEO title="Activate Your Brand — CalebDeck Business" />

      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Logo size="md" />
          <h1 className="text-2xl font-black mt-6">
            {freeCampaignOpen ? 'Activate Your Free Listing' : 'Activate Your Subscription'}
          </h1>
          <p className="text-muted-foreground text-sm mt-2">
            {freeCampaignOpen
              ? `Generate your vendor access code — free for ${commercialConfig.freeListingDurationMonths} months`
              : 'Complete payment to receive your vendor access code'}
          </p>
        </div>

        <Card
          className={`p-6 border-2 space-y-5 ${
            isDark ? 'border-[#333333]' : 'border-gray-200'
          }`}
        >
          <div className="flex items-center gap-3 pb-4 border-b border-border">
            <div className="w-12 h-12 rounded-xl bg-[#7C3AED]/12 flex items-center justify-center">
              <Store className="w-6 h-6 text-[#7C3AED] dark:text-primary" />
            </div>
            <div>
              <h2 className="font-black text-lg">{vendor.businessName}</h2>
              <p className="text-sm text-muted-foreground">{vendor.contactName}</p>
            </div>
          </div>

          {freeCampaignOpen ? (
            <>
              <div className="rounded-xl p-4 border-2 border-emerald-500/25 bg-emerald-500/10">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      {commercialConfig.campaignTitle}
                    </p>
                    <p className="text-2xl font-black mt-1">
                      ₦0{' '}
                      <span className="text-sm font-bold text-muted-foreground">
                        / {commercialConfig.freeListingDurationMonths} months
                      </span>
                    </p>
                  </div>
                  <Gift className="w-8 h-8 text-emerald-500" />
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <p className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                  Included in your free campaign grant:
                </p>
                {[
                  'Products showcased directly on CalebDeck',
                  'Direct "Chat with Vendor" WhatsApp buyer link',
                  'Monthly product click analytics in Vendor Portal',
                  `${commercialConfig.freeListingDurationMonths} full months of campus & digital visibility`,
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <Button
                variant="primary"
                onClick={handleFreeActivate}
                disabled={activating}
                className="w-full py-4 text-base font-black bg-[#7C3AED] hover:bg-[#6D28D9] text-white"
              >
                {activating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> Activating Free Listing...
                  </>
                ) : (
                  <>Activate Free {commercialConfig.freeListingDurationMonths}-Month Listing</>
                )}
              </Button>
            </>
          ) : (
            <>
              <div
                className={`rounded-xl p-4 border-2 ${
                  isDark ? 'border-primary/20 bg-primary/5' : 'border-amber-200 bg-amber-50'
                }`}
              >
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      {resolvedPlan.name}
                    </p>
                    <p className="text-2xl font-black mt-1">
                      ₦{resolvedPlan.priceNgn.toLocaleString()}
                      <span className="text-sm font-bold text-muted-foreground">
                        /{resolvedPlan.durationDays >= 300 ? 'year' : 'month'}
                      </span>
                    </p>
                  </div>
                  <CreditCard className="w-8 h-8 text-primary opacity-60" />
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <p className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                  What you get:
                </p>
                {resolvedPlan.features.map((item) => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <Button
                variant="primary"
                onClick={handlePay}
                disabled={activating}
                className="w-full py-4 text-base font-black bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {activating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> Processing...
                  </>
                ) : (
                  <>Pay ₦{resolvedPlan.priceNgn.toLocaleString()} with Paystack</>
                )}
              </Button>

              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Shield className="w-3.5 h-3.5" />
                <span>Secured by Paystack. Payment goes directly to CalebDeck.</span>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
