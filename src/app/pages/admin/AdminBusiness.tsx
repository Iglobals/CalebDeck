import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router';
import { Timestamp } from 'firebase/firestore';
import {
  Search,
  Plus,
  Trash2,
  Pencil,
  Upload,
  X,
  Loader2,
  Store,
  TrendingUp,
  Key,
  Copy,
  MessageCircle,
  Package,
  EyeOff,
  CheckCircle2,
  Gift,
  Settings,
  CreditCard,
  PauseCircle,
  PlayCircle,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { AdminLayout } from './AdminLayout';
import { Card } from '../../components/design-system/Card';
import { Button } from '../../components/design-system/Button';
import { Badge } from '../../components/design-system/Badge';
import { useTheme } from '../../../context/ThemeContext';
import { ImageWithFallback } from '../../components/figma/ImageWithFallback';
import { removeBackgroundML } from '../../../utils/imageUtils';
import { subscribeToPlatformSettings, PlatformSettings } from '../../../services/db';
import {
  BusinessVendor,
  BusinessProduct,
  BusinessReferral,
  VendorSubscriptionPaymentRecord,
  subscribeToBusinessVendors,
  subscribeToBusinessProducts,
  subscribeToAllReferrals,
  subscribeToVendorPaymentHistory,
  addBusinessVendor,
  updateBusinessVendor,
  deleteBusinessVendor,
  addBusinessProduct,
  updateBusinessProduct,
  deleteBusinessProduct,
  generateAccessCode,
  grantVendorFreeListingApi,
} from '../../../services/business';
import {
  addCalendarMonths,
  describeCommercialMode,
  evaluateVendorEntitlement,
  isFreeCampaignCurrentlyOpen,
  normalizeBusinessCommercialConfig,
  parseFirestoreDate,
} from '../../../services/businessModel';

type TabKey = 'vendors' | 'products' | 'payments';
type VendorFilterKey = 'ALL' | 'ACTIVE_FREE' | 'ACTIVE_PAID' | 'PENDING' | 'EXPIRED' | 'SUSPENDED';

export default function AdminBusiness() {
  const { adminTheme } = useTheme();
  const isDark = adminTheme === 'dark';

  const [activeTab, setActiveTab] = useState<TabKey>('vendors');
  const [vendorFilter, setVendorFilter] = useState<VendorFilterKey>('ALL');

  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [vendors, setVendors] = useState<BusinessVendor[]>([]);
  const [products, setProducts] = useState<BusinessProduct[]>([]);
  const [referrals, setReferrals] = useState<BusinessReferral[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<VendorSubscriptionPaymentRecord[]>([]);

  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<BusinessVendor | null>(null);
  const [generatedCredential, setGeneratedCredential] = useState<{
    value: string;
    type: 'CODE' | 'LINK';
    businessName: string;
    phone?: string;
    expiryLabel?: string;
  } | null>(null);

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<BusinessProduct | null>(null);

  // Forms
  const [onboardingMode, setOnboardingMode] = useState<'INSTANT_FREE' | 'ACTIVATION_LINK'>(
    'INSTANT_FREE'
  );
  const [vendorForm, setVendorForm] = useState({
    businessName: '',
    description: '',
    category: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    subscriptionPlan: 'Basic Plan',
    freeMonths: 3,
    imageUrl: '',
  });

  const [productForm, setProductForm] = useState({
    vendorId: '',
    name: '',
    description: '',
    price: '',
    category: '',
    inStock: true,
    imageUrl: '',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [grantingId, setGrantingId] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubSettings = subscribeToPlatformSettings(setPlatformSettings);
    const unsubVendors = subscribeToBusinessVendors((v) => {
      setVendors(v);
      setLoading(false);
    });
    const unsubProducts = subscribeToBusinessProducts(setProducts);
    const unsubReferrals = subscribeToAllReferrals(setReferrals);
    const unsubPayments = subscribeToVendorPaymentHistory(setPaymentHistory);

    return () => {
      unsubSettings();
      unsubVendors();
      unsubProducts();
      unsubReferrals();
      unsubPayments();
    };
  }, []);

  const commercialConfig = useMemo(
    () =>
      normalizeBusinessCommercialConfig(
        platformSettings?.businessCommercialConfig,
        platformSettings
      ),
    [platformSettings]
  );

  const commercialMode = useMemo(
    () => describeCommercialMode(commercialConfig),
    [commercialConfig]
  );

  const freeCampaignOpen = useMemo(
    () => isFreeCampaignCurrentlyOpen(commercialConfig),
    [commercialConfig]
  );

  const thisMonthReferrals = useMemo(() => {
    const now = new Date();
    return referrals.filter((r) => {
      const refDate = parseFirestoreDate(r.timestamp);
      return (
        refDate &&
        refDate.getMonth() === now.getMonth() &&
        refDate.getFullYear() === now.getFullYear()
      );
    });
  }, [referrals]);

  const refsByVendor = useMemo(() => {
    const map = new Map<string, number>();
    thisMonthReferrals.forEach((r) => map.set(r.vendorId, (map.get(r.vendorId) || 0) + 1));
    return map;
  }, [thisMonthReferrals]);

  const prodsByVendor = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => map.set(p.vendorId, (map.get(p.vendorId) || 0) + 1));
    return map;
  }, [products]);

  const vendorsWithEntitlement = useMemo(() => {
    const now = new Date();
    return vendors.map((v) => ({
      vendor: v,
      entitlement: evaluateVendorEntitlement(v, commercialConfig, now),
    }));
  }, [vendors, commercialConfig]);

  const activeVendorIdSet = useMemo(
    () =>
      new Set(
        vendorsWithEntitlement
          .filter((item) => item.entitlement.isListingActive)
          .map((item) => item.vendor.id)
      ),
    [vendorsWithEntitlement]
  );

  const liveProductsCount = useMemo(
    () => products.filter((p) => p.inStock !== false && activeVendorIdSet.has(p.vendorId)).length,
    [products, activeVendorIdSet]
  );

  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vendorsWithEntitlement.filter(({ vendor, entitlement }) => {
      if (q) {
        const hit =
          vendor.businessName.toLowerCase().includes(q) ||
          (vendor.vendorId || '').toLowerCase().includes(q) ||
          (vendor.category || '').toLowerCase().includes(q) ||
          (vendor.contactName || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (vendorFilter === 'ACTIVE_FREE') {
        return (
          entitlement.status === 'ACTIVE_FREE' || entitlement.status === 'ACTIVE_PAUSED_GRACE'
        );
      }
      if (vendorFilter === 'ACTIVE_PAID') return entitlement.status === 'ACTIVE_PAID';
      if (vendorFilter === 'PENDING') return entitlement.status === 'PENDING_ACTIVATION';
      if (vendorFilter === 'EXPIRED') return entitlement.status === 'EXPIRED';
      if (vendorFilter === 'SUSPENDED') return entitlement.status === 'SUSPENDED';
      return true;
    });
  }, [vendorsWithEntitlement, searchQuery, vendorFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.vendorBusinessName || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return paymentHistory;
    return paymentHistory.filter(
      (rec) =>
        (rec.vendorBusinessName || '').toLowerCase().includes(q) ||
        (rec.plan || '').toLowerCase().includes(q) ||
        (rec.paystackReference || '').toLowerCase().includes(q)
    );
  }, [paymentHistory, searchQuery]);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'vendor' | 'product'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Please select an image smaller than 2 MB.');
      return;
    }

    setProcessingImage(true);
    try {
      const dataUrl = await removeBackgroundML(file);
      if (type === 'vendor') setVendorForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      else setProductForm((prev) => ({ ...prev, imageUrl: dataUrl }));
    } catch {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (type === 'vendor')
          setVendorForm((prev) => ({ ...prev, imageUrl: ev.target?.result as string }));
        else setProductForm((prev) => ({ ...prev, imageUrl: ev.target?.result as string }));
      };
      reader.readAsDataURL(file);
    } finally {
      setProcessingImage(false);
    }
  };

  const openVendorModal = (v?: BusinessVendor) => {
    if (v) {
      setVendorForm({
        businessName: v.businessName,
        description: v.description || '',
        category: v.category || '',
        contactName: v.contactName || '',
        contactPhone: v.contactPhone || '',
        contactEmail: v.contactEmail || '',
        subscriptionPlan: v.subscriptionPlan || 'Basic Plan',
        freeMonths: v.freeListingMonthsGranted || commercialConfig.freeListingDurationMonths,
        imageUrl: v.imageUrl || '',
      });
      setEditingVendor(v);
    } else {
      setOnboardingMode(
        freeCampaignOpen && !commercialConfig.subscriptionRequired
          ? 'INSTANT_FREE'
          : 'ACTIVATION_LINK'
      );
      setVendorForm({
        businessName: '',
        description: '',
        category: '',
        contactName: '',
        contactPhone: '',
        contactEmail: '',
        subscriptionPlan: commercialConfig.plans[0]?.name || 'Basic Plan',
        freeMonths: commercialConfig.freeListingDurationMonths,
        imageUrl: '',
      });
      setEditingVendor(null);
    }
    setGeneratedCredential(null);
    setIsVendorModalOpen(true);
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const baseData = {
        businessName: vendorForm.businessName.trim(),
        description: vendorForm.description.trim(),
        category: vendorForm.category.trim(),
        contactName: vendorForm.contactName.trim(),
        contactPhone: vendorForm.contactPhone.trim(),
        contactEmail: vendorForm.contactEmail.trim(),
        subscriptionPlan: vendorForm.subscriptionPlan,
        imageUrl: vendorForm.imageUrl,
      };

      if (editingVendor) {
        // Non-destructive metadata update — preserves subscription* and freeListing* dates!
        await updateBusinessVendor(editingVendor.id, baseData);
        toast.success(`Updated ${baseData.businessName}.`);
        setIsVendorModalOpen(false);
        setEditingVendor(null);
      } else if (onboardingMode === 'INSTANT_FREE') {
        const now = new Date();
        const months = Math.max(
          1,
          Math.min(24, Math.round(Number(vendorForm.freeMonths) || commercialConfig.freeListingDurationMonths))
        );
        const freeEnd = addCalendarMonths(now, months);
        const code = generateAccessCode();

        const createdRef = await addBusinessVendor({
          ...baseData,
          status: 'ACTIVE',
          isSuspended: false,
          accessCode: code,
          accessCodePlain: code,
          entitlementType: 'FREE_CAMPAIGN',
          freeListingStartDate: Timestamp.fromDate(now),
          freeListingEndDate: Timestamp.fromDate(freeEnd),
          freeListingMonthsGranted: months,
          activationMethod: 'ADMIN_INSTANT_FREE',
        } as any);

        // Also record in server audit trail silently via grant helper if desired
        void createdRef;

        setGeneratedCredential({
          value: code,
          type: 'CODE',
          businessName: baseData.businessName,
          phone: baseData.contactPhone,
          expiryLabel: freeEnd.toLocaleDateString('en-NG', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        });
        toast.success(`${baseData.businessName} onboarded with ${months}-month free listing!`);
      } else {
        const activationToken = crypto.randomUUID();
        await addBusinessVendor({
          ...baseData,
          accessCode: '',
          accessCodePlain: '',
          activationToken,
          status: 'PENDING_PAYMENT',
        } as any);

        setGeneratedCredential({
          value: `${window.location.origin}/business/activate/${activationToken}`,
          type: 'LINK',
          businessName: baseData.businessName,
          phone: baseData.contactPhone,
        });
        toast.success(`Activation link generated for ${baseData.businessName}.`);
      }
    } catch (err: any) {
      console.error('Error saving vendor', err);
      toast.error(err?.message || 'Failed to save vendor.');
    } finally {
      setSaving(false);
    }
  };

  const handleGrantFreeListing = async (vendor: BusinessVendor) => {
    const months = commercialConfig.freeListingDurationMonths;
    if (
      !window.confirm(
        `Grant or extend ${months} month(s) of FREE product listing for "${vendor.businessName}"? Existing subscription history will remain intact.`
      )
    ) {
      return;
    }

    setGrantingId(vendor.id);
    try {
      const res = await grantVendorFreeListingApi({
        vendorDocId: vendor.id,
        months,
      });
      toast.success(
        `Granted ${res.monthsGranted}-month free listing to ${vendor.businessName} (active until ${new Date(
          res.freeListingEndDate
        ).toLocaleDateString('en-NG')}).`
      );
      if (vendor.status === 'PENDING_PAYMENT' || !vendor.accessCode) {
        setGeneratedCredential({
          value: res.accessCode,
          type: 'CODE',
          businessName: vendor.businessName,
          phone: vendor.contactPhone,
          expiryLabel: new Date(res.freeListingEndDate).toLocaleDateString('en-NG', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        });
        setIsVendorModalOpen(true);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Could not grant free listing.');
    } finally {
      setGrantingId(null);
    }
  };

  const handleToggleSuspend = async (vendor: BusinessVendor) => {
    const nextSuspended = !vendor.isSuspended && vendor.status !== 'SUSPENDED';
    const promptMsg = nextSuspended
      ? `Pause "${vendor.businessName}"? Their products will be hidden from the storefront without deleting any records or subscription dates.`
      : `Resume "${vendor.businessName}" on CalebDeck Business?`;
    if (!window.confirm(promptMsg)) return;

    try {
      await updateBusinessVendor(vendor.id, {
        isSuspended: nextSuspended,
        status: nextSuspended ? 'SUSPENDED' : 'ACTIVE',
      });
      toast.success(
        nextSuspended
          ? `${vendor.businessName} paused.`
          : `${vendor.businessName} resumed.`
      );
    } catch {
      toast.error('Failed to update vendor status.');
    }
  };

  const handleRegenerateCode = async (vendor: BusinessVendor) => {
    if (
      !window.confirm(
        `Regenerate access code for "${vendor.businessName}"? Their previous code will stop working immediately.`
      )
    ) {
      return;
    }
    const newCode = generateAccessCode();
    await updateBusinessVendor(vendor.id, {
      accessCode: newCode,
      accessCodePlain: newCode,
    });
    setGeneratedCredential({
      value: newCode,
      type: 'CODE',
      businessName: vendor.businessName,
      phone: vendor.contactPhone,
    });
  };

  const openProductModal = (p?: BusinessProduct) => {
    if (p) {
      setProductForm({
        vendorId: p.vendorId,
        name: p.name,
        description: p.description,
        price: p.price.toString(),
        category: p.category,
        inStock: p.inStock,
        imageUrl: p.imageUrl || '',
      });
      setEditingProduct(p);
    } else {
      setProductForm({
        vendorId: '',
        name: '',
        description: '',
        price: '',
        category: '',
        inStock: true,
        imageUrl: '',
      });
      setEditingProduct(null);
    }
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForm.vendorId) {
      toast.error('Select a vendor for this product.');
      return;
    }

    setSaving(true);
    try {
      const vendor = vendors.find((v) => v.id === productForm.vendorId);
      const data = {
        vendorId: productForm.vendorId,
        vendorBusinessName: vendor?.businessName || '',
        vendorPhone: vendor?.contactPhone || '',
        name: productForm.name.trim(),
        description: productForm.description.trim(),
        price: Number(productForm.price),
        category: productForm.category.trim() || vendor?.category || 'General',
        imageUrl: productForm.imageUrl,
        inStock: productForm.inStock,
      };

      if (editingProduct) {
        await updateBusinessProduct(editingProduct.id, data);
        toast.success('Product updated.');
      } else {
        await addBusinessProduct(data);
        toast.success('Product added to vendor catalog.');
      }

      setIsProductModalOpen(false);
      setEditingProduct(null);
    } catch (err) {
      console.error('Error saving product', err);
      toast.error('Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const sendVendorWhatsApp = (v: BusinessVendor, entitlementLabel: string, endDate: Date | null) => {
    if (!v.contactPhone) {
      toast.warn('No WhatsApp number saved for this vendor.');
      return;
    }
    const cleanPhone = v.contactPhone.replace(/\D/g, '').replace(/^0/, '234');
    const dateNote = endDate
      ? ` (active through ${endDate.toLocaleDateString('en-NG')})`
      : '';
    const msg = `Hi ${v.contactName || v.businessName},\n\nQuick update from CalebDeck Business regarding *${v.businessName}* — current listing status: *${entitlementLabel}*${dateNote}. Let us know if you'd like to add or refresh any products in your catalog!`;
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const formatRecordDate = (val: any) => {
    const d = parseFirestoreDate(val);
    return d
      ? d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
      : '—';
  };

  return (
    <AdminLayout
      title="CalebDeck Business"
      actions={
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          <Link to="/admin/settings">
            <Button variant="outline" size="sm" className="text-xs font-bold">
              <Settings className="w-3.5 h-3.5 mr-1.5" />
              Commercial Rules
            </Button>
          </Link>
          {activeTab !== 'payments' && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => (activeTab === 'vendors' ? openVendorModal() : openProductModal())}
              className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              {activeTab === 'vendors' ? 'Onboard Vendor' : 'Add Product'}
            </Button>
          )}
        </div>
      }
    >
      {/* Active Commercial Policy Banner */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          !commercialConfig.subscriptionRequired
            ? isDark
              ? 'bg-emerald-500/10 border-emerald-500/30'
              : 'bg-emerald-50/80 border-emerald-200'
            : isDark
              ? 'bg-[#7C3AED]/12 border-[#7C3AED]/35'
              : 'bg-purple-50/80 border-purple-200'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              !commercialConfig.subscriptionRequired
                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                : 'bg-[#7C3AED]/20 text-[#7C3AED] dark:text-[#DDD6FE]'
            }`}
          >
            {!commercialConfig.subscriptionRequired ? (
              <Gift className="w-5 h-5" />
            ) : (
              <CreditCard className="w-5 h-5" />
            )}
          </div>
          <div className="text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-black">{commercialMode.shortLabel}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-black/10 dark:bg-white/10">
                Active Policy
              </span>
            </div>
            <p className={`text-xs mt-1 ${isDark ? 'text-white/70' : 'text-gray-600'}`}>
              {commercialMode.summary}
            </p>
          </div>
        </div>

        <Link
          to="/admin/settings"
          className="text-xs font-bold px-3.5 py-2 rounded-xl bg-black/10 dark:bg-white/10 hover:opacity-85 transition-opacity shrink-0 self-start md:self-auto"
        >
          Pause / Restore Subscriptions →
        </Link>
      </div>

      {/* Summary Strip */}
      <div className="grid min-w-0 grid-cols-2 lg:grid-cols-4 gap-4">
        <Card
          className={`p-4 border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
            Active Vendors
          </p>
          <p className="text-2xl font-black">
            {activeVendorIdSet.size}{' '}
            <span className="text-sm font-semibold text-muted-foreground">/ {vendors.length}</span>
          </p>
        </Card>

        <Card
          className={`p-4 border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
            Live Storefront Products
          </p>
          <p className="text-2xl font-black">
            {liveProductsCount}{' '}
            <span className="text-sm font-semibold text-muted-foreground">
              / {products.length}
            </span>
          </p>
        </Card>

        <Card
          className={`p-4 border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
            WhatsApp Taps (Month)
          </p>
          <p className="text-2xl font-black text-[#7C3AED] dark:text-[#FCD34D]">
            {thisMonthReferrals.length}
          </p>
        </Card>

        <Card
          className={`p-4 border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
            Payment &amp; Grant Records
          </p>
          <p className="text-2xl font-black">{paymentHistory.length}</p>
        </Card>
      </div>

      {/* Tabs & Search Toolbar */}
      <div className="flex min-w-0 flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
        <div
          className={`inline-flex min-w-0 max-w-full flex-wrap p-1 rounded-xl border self-start ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200'
          }`}
        >
          {(
            [
              { id: 'vendors', label: `Vendors (${vendors.length})` },
              { id: 'products', label: `Listings (${products.length})` },
              { id: 'payments', label: `History (${paymentHistory.length})` },
            ] as Array<{ id: TabKey; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                activeTab === t.id
                  ? 'bg-[#7C3AED] text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-0 w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder={
              activeTab === 'vendors'
                ? 'Search vendor, ID, or category...'
                : activeTab === 'products'
                  ? 'Search product or vendor...'
                  : 'Search payment ref or vendor...'
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-9 pr-4 py-2 rounded-xl border text-xs sm:text-sm outline-none ${
              isDark
                ? 'bg-[#161124] border-white/10 focus:border-[#7C3AED]'
                : 'bg-white border-gray-200 focus:border-[#7C3AED]'
            }`}
          />
        </div>
      </div>

      {/* TAB 1: VENDORS */}
      {activeTab === 'vendors' && (
        <div className="min-w-0 space-y-4">
          {/* Entitlement Filter Chips */}
          <div className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold">
            {(
              [
                { id: 'ALL', label: 'All Vendors' },
                { id: 'ACTIVE_FREE', label: 'Free Campaign' },
                { id: 'ACTIVE_PAID', label: 'Paid Active' },
                { id: 'PENDING', label: 'Pending Activation' },
                { id: 'EXPIRED', label: 'Expired' },
                { id: 'SUSPENDED', label: 'Paused' },
              ] as Array<{ id: VendorFilterKey; label: string }>
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setVendorFilter(chip.id)}
                className={`shrink-0 px-3 py-1.5 rounded-lg whitespace-nowrap border transition-colors ${
                  vendorFilter === chip.id
                    ? 'bg-[#7C3AED]/15 border-[#7C3AED] text-[#7C3AED] dark:text-[#DDD6FE]'
                    : isDark
                      ? 'border-white/10 text-white/60 hover:text-white'
                      : 'border-gray-200 text-gray-600 hover:text-gray-900 bg-white'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid min-w-0 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`h-52 rounded-2xl border animate-pulse ${
                    isDark ? 'bg-white/[0.04] border-white/10' : 'bg-white border-gray-200'
                  }`}
                />
              ))}
            </div>
          ) : filteredVendors.length === 0 ? (
            <Card
              className={`p-12 text-center border ${
                isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200'
              }`}
            >
              <Store className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-bold text-sm">No matching vendors found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Adjust your filter or onboard a new student vendor.
              </p>
            </Card>
          ) : (
            <div className="grid min-w-0 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredVendors.map(({ vendor, entitlement }) => {
                const refs = refsByVendor.get(vendor.id) || 0;
                const prodCount = prodsByVendor.get(vendor.id) || 0;
                const isGranting = grantingId === vendor.id;

                return (
                  <Card
                    key={vendor.id}
                    className={`min-w-0 max-w-full p-5 flex flex-col justify-between border transition-all ${
                      !entitlement.isListingActive
                        ? isDark
                          ? 'bg-[#161124]/80 border-red-500/25'
                          : 'bg-white border-red-200'
                        : isDark
                          ? 'bg-[#161124] border-white/10'
                          : 'bg-white border-gray-200/90'
                    }`}
                  >
                    <div>
                      <div className="flex min-w-0 flex-wrap justify-between items-start gap-2 mb-3.5">
                        <div className="flex flex-1 basis-32 items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-muted border border-border flex items-center justify-center overflow-hidden shrink-0">
                            {vendor.imageUrl ? (
                              <img
                                src={vendor.imageUrl}
                                alt={vendor.businessName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Store className="w-5 h-5 text-muted-foreground/60" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3
                              className="font-black text-base break-words"
                              style={isDark ? { color: '#FFFFFF' } : undefined}
                            >
                              {vendor.businessName}
                            </h3>
                            <p className="text-[11px] font-mono text-muted-foreground break-words">
                              {vendor.vendorId} · {vendor.category || 'General'}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shrink-0 max-w-full break-words ${
                            entitlement.isListingActive
                              ? entitlement.status === 'ACTIVE_PAID'
                                ? 'bg-[#7C3AED]/20 text-[#7C3AED] dark:text-[#DDD6FE]'
                                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : entitlement.status === 'PENDING_ACTIVATION'
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                                : 'bg-red-500/15 text-red-500'
                          }`}
                        >
                          {entitlement.badgeLabel}
                        </span>
                      </div>

                      {/* Entitlement & Preserved Historical Subscription Details */}
                      <div
                        className={`rounded-xl p-3 text-xs space-y-1 mb-3.5 border ${
                          isDark
                            ? 'bg-white/[0.03] border-white/10'
                            : 'bg-gray-50 border-gray-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground font-medium shrink-0">Entitlement</span>
                          <span className="min-w-0 font-bold text-right break-words">{entitlement.sourceLabel}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground font-medium shrink-0">Valid Thru</span>
                          <span className="min-w-0 font-semibold text-right break-words">
                            {entitlement.effectiveEndDate
                              ? formatRecordDate(entitlement.effectiveEndDate)
                              : 'Not activated'}
                          </span>
                        </div>
                        {entitlement.paidSubscriptionEndDate && (
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/50 text-[11px] text-muted-foreground">
                            <span className="shrink-0">Historical Sub</span>
                            <span className="min-w-0 text-right break-words">
                              {vendor.subscriptionPlan || 'Plan'} (
                              {formatRecordDate(entitlement.paidSubscriptionEndDate)})
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 mb-4 text-xs">
                        <div
                          className={`rounded-lg p-2 border text-center ${
                            isDark ? 'border-white/10' : 'border-gray-100'
                          }`}
                        >
                          <p className="text-muted-foreground text-[10px] font-bold uppercase">
                            Listings
                          </p>
                          <p className="font-black text-sm">{prodCount}</p>
                        </div>
                        <div
                          className={`rounded-lg p-2 border text-center ${
                            isDark ? 'border-white/10' : 'border-gray-100'
                          }`}
                        >
                          <p className="text-muted-foreground text-[10px] font-bold uppercase">
                            Month Taps
                          </p>
                          <p className="font-black text-sm text-[#7C3AED] dark:text-[#FCD34D]">
                            {refs}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`pt-3 border-t flex flex-wrap items-center justify-between gap-2 ${
                        isDark ? 'border-white/10' : 'border-gray-100'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isGranting}
                        onClick={() => handleGrantFreeListing(vendor)}
                        className="inline-flex shrink-0 items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
                        title={`Grant or extend ${commercialConfig.freeListingDurationMonths}-month free listing`}
                      >
                        {isGranting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Gift className="w-3.5 h-3.5" />
                        )}
                        <span>+{commercialConfig.freeListingDurationMonths}M Free</span>
                      </button>

                      <div className="ml-auto flex min-w-0 flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            sendVendorWhatsApp(
                              vendor,
                              entitlement.sourceLabel,
                              entitlement.effectiveEndDate
                            )
                          }
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                          title="Message vendor on WhatsApp"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleSuspend(vendor)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-amber-500 hover:bg-amber-500/10 transition-colors"
                          title={
                            entitlement.status === 'SUSPENDED'
                              ? 'Resume vendor visibility'
                              : 'Pause vendor visibility'
                          }
                        >
                          {entitlement.status === 'SUSPENDED' ? (
                            <PlayCircle className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <PauseCircle className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openVendorModal(vendor)}
                          className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-500/10 transition-colors"
                          title="Edit vendor details"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Permanently delete "${vendor.businessName}"? Tip: Use the Pause button instead if you want to hide listings while keeping historical records.`
                              )
                            ) {
                              deleteBusinessVendor(vendor.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                          title="Delete vendor"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PRODUCT LISTINGS */}
      {activeTab === 'products' && (
        <div>
          {filteredProducts.length === 0 ? (
            <Card
              className={`p-12 text-center border ${
                isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200'
              }`}
            >
              <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-bold text-sm">No product listings found</p>
            </Card>
          ) : (
            <div className="grid min-w-0 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filteredProducts.map((product) => {
                const vendorActive = activeVendorIdSet.has(product.vendorId);
                const hidden = !vendorActive || !product.inStock;

                return (
                  <Card
                    key={product.id}
                    className={`min-w-0 max-w-full overflow-hidden flex flex-col border shadow-xs ${
                      isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
                    } ${hidden ? 'opacity-65' : ''}`}
                  >
                    <div
                      className={`relative h-40 flex items-center justify-center p-4 ${
                        isDark ? 'bg-white/[0.03]' : 'bg-gray-50'
                      }`}
                    >
                      <ImageWithFallback
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-contain"
                      />
                      {!vendorActive ? (
                        <div className="absolute top-2 right-2 px-2 py-0.5 bg-red-500 text-white rounded-md text-[9px] font-black uppercase flex items-center gap-1">
                          <EyeOff className="w-3 h-3" /> Vendor Inactive
                        </div>
                      ) : !product.inStock ? (
                        <div className="absolute top-2 right-2 px-2 py-0.5 bg-amber-500 text-black rounded-md text-[9px] font-black uppercase">
                          Out of Stock
                        </div>
                      ) : (
                        <div className="absolute top-2 right-2 px-2 py-0.5 bg-emerald-500/90 text-white rounded-md text-[9px] font-black uppercase">
                          Live
                        </div>
                      )}
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col border-t border-border/50">
                      <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider mb-0.5 truncate">
                        {product.vendorBusinessName}
                      </span>
                      <h4 className="font-bold text-xs sm:text-sm mb-2 line-clamp-2 flex-1">
                        {product.name}
                      </h4>
                      <div className="flex flex-wrap items-center justify-between gap-1 mt-auto">
                        <p className="text-[#7C3AED] dark:text-[#FCD34D] font-black text-sm">
                          ₦{Number(product.price || 0).toLocaleString()}
                        </p>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openProductModal(product)}
                            className="p-1.5 text-blue-500 hover:bg-blue-500/10 rounded-lg"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete "${product.name}"?`)) {
                                deleteBusinessProduct(product.id);
                              }
                            }}
                            className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: HISTORICAL SUBSCRIPTION & FREE-GRANT LEDGER */}
      {activeTab === 'payments' && (
        <Card
          className={`min-w-0 max-w-full p-0 overflow-hidden border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <div
            className={`px-5 py-4 border-b flex items-center justify-between ${
              isDark ? 'border-white/10' : 'border-gray-100'
            }`}
          >
            <div>
              <h2
                className="text-base font-black"
                style={isDark ? { color: '#FFFFFF' } : undefined}
              >
                Subscription Payments &amp; Free-Listing Grants
              </h2>
              <p className="text-xs text-muted-foreground">
                Read-only financial &amp; entitlement audit ledger preserved across all commercial model changes.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr
                  className={`border-b text-[10px] font-black uppercase tracking-wider ${
                    isDark
                      ? 'border-white/10 text-white/45 bg-white/[0.02]'
                      : 'border-gray-100 text-gray-400 bg-gray-50/70'
                  }`}
                >
                  <th className="py-3 px-5">Vendor</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Plan / Offer</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Period End</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-5 text-right">Recorded</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-gray-100'}`}>
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-muted-foreground">
                      No vendor payment or free-listing grant records found yet.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((rec) => {
                    const isFree =
                      rec.type === 'FREE_CAMPAIGN_ACTIVATION' ||
                      rec.type === 'ADMIN_FREE_GRANT' ||
                      Number(rec.amount) === 0;
                    const endVal = rec.freeListingEndDate || rec.subscriptionEndDate;

                    return (
                      <tr
                        key={rec.id}
                        className={isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-gray-50/80'}
                      >
                        <td className="py-3.5 px-5 font-bold">
                          {rec.vendorBusinessName || rec.vendorDocId || rec.vendorId}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge
                            variant={isFree ? 'green' : 'purple'}
                            className="text-[9px] font-black uppercase"
                          >
                            {rec.type.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4">{rec.plan}</td>
                        <td className="py-3.5 px-4 font-black">
                          {isFree ? '₦0 (Free)' : `₦${Number(rec.amount || 0).toLocaleString()}`}
                        </td>
                        <td className="py-3.5 px-4">{formatRecordDate(endVal)}</td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-muted-foreground">
                          {rec.paystackReference || rec.grantedByEmail || 'Campaign'}
                        </td>
                        <td className="py-3.5 px-5 text-right text-xs text-muted-foreground whitespace-nowrap">
                          {formatRecordDate(rec.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* VENDOR ONBOARD / EDIT MODAL */}
      {isVendorModalOpen && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-[100] flex items-center justify-center p-4">
          <Card
            className={`w-full max-w-xl overflow-hidden shadow-2xl border ${
              isDark ? 'bg-[#181326] border-white/15' : 'bg-white border-gray-200'
            }`}
          >
            <div
              className={`px-5 py-4 border-b flex justify-between items-center ${
                isDark ? 'border-white/10' : 'border-gray-100'
              }`}
            >
              <h2
                className="text-lg font-black"
                style={isDark ? { color: '#FFFFFF' } : undefined}
              >
                {generatedCredential
                  ? 'Vendor Credentials Ready'
                  : editingVendor
                    ? `Edit ${editingVendor.businessName}`
                    : 'Onboard Student Vendor'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsVendorModalOpen(false);
                  setGeneratedCredential(null);
                }}
                className="p-1.5 hover:bg-muted rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 max-h-[82vh] overflow-y-auto">
              {generatedCredential ? (
                <div className="text-center py-6 space-y-4">
                  <div className="w-14 h-14 bg-emerald-500/20 text-emerald-500 rounded-2xl flex items-center justify-center mx-auto">
                    <Key className="w-7 h-7" />
                  </div>
                  <h3
                    className="text-xl font-black"
                    style={isDark ? { color: '#FFFFFF' } : undefined}
                  >
                    {generatedCredential.type === 'CODE'
                      ? `${generatedCredential.businessName} is Active!`
                      : 'Activation Link Created'}
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                    {generatedCredential.type === 'CODE'
                      ? `Share this Vendor Portal access code with ${generatedCredential.businessName}${
                          generatedCredential.expiryLabel
                            ? ` (free listing active through ${generatedCredential.expiryLabel})`
                            : ''
                        }.`
                      : freeCampaignOpen
                        ? 'Send this link to the vendor — they can self-activate their free listing and receive their access code in 1 tap.'
                        : 'Send this link to the vendor — their access code will be issued automatically after Paystack payment.'}
                  </p>

                  <div className="flex items-center justify-center gap-2.5 pt-2">
                    <code
                      className={`font-mono font-black bg-muted px-4 py-3.5 rounded-xl border border-border block overflow-hidden text-ellipsis ${
                        generatedCredential.type === 'LINK'
                          ? 'text-xs w-full max-w-xs'
                          : 'text-xl tracking-widest'
                      }`}
                    >
                      {generatedCredential.value}
                    </code>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        navigator.clipboard.writeText(generatedCredential.value);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="h-12 px-3.5 font-bold shrink-0"
                    >
                      {copied ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <Copy className="w-5 h-5" />
                      )}
                    </Button>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
                    {generatedCredential.phone && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          const phone = (generatedCredential.phone || '')
                            .replace(/\D/g, '')
                            .replace(/^0/, '234');
                          const msg =
                            generatedCredential.type === 'CODE'
                              ? `Welcome to CalebDeck Business! 🎉\n\n*${generatedCredential.businessName}* is now live on CalebDeck.\n\nYour Vendor Portal Access Code: *${generatedCredential.value}*\nPortal: ${window.location.origin}/business`
                              : `Welcome to CalebDeck Business!\n\nActivate *${generatedCredential.businessName}* using your onboarding link below:\n${generatedCredential.value}`;
                          window.open(
                            `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,
                            '_blank'
                          );
                        }}
                      >
                        <MessageCircle className="w-4 h-4 mr-2 text-emerald-500" />
                        Send via WhatsApp
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => {
                        setIsVendorModalOpen(false);
                        setGeneratedCredential(null);
                      }}
                      className="bg-[#7C3AED] text-white"
                    >
                      Done
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveVendor} className="space-y-4">
                  <div className="flex gap-4 items-end">
                    <div className="flex-1">
                      <label className="block text-xs font-bold mb-1.5">Brand Logo (Optional)</label>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        ref={fileInputRef}
                        onChange={(e) => handleImageUpload(e, 'vendor')}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={processingImage}
                      >
                        {processingImage ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        ) : (
                          <Upload className="w-4 h-4 mr-2" />
                        )}
                        {vendorForm.imageUrl ? 'Change Logo' : 'Upload Logo'}
                      </Button>
                    </div>
                    {vendorForm.imageUrl && (
                      <div className="w-14 h-14 rounded-xl bg-muted border border-border overflow-hidden shrink-0">
                        <img
                          src={vendorForm.imageUrl}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold mb-1">Business Name *</label>
                      <input
                        required
                        value={vendorForm.businessName}
                        onChange={(e) =>
                          setVendorForm({ ...vendorForm, businessName: e.target.value })
                        }
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${
                          isDark ? 'border-white/15 bg-white/[0.04]' : 'border-gray-200'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Category *</label>
                      <input
                        required
                        value={vendorForm.category}
                        onChange={(e) =>
                          setVendorForm({ ...vendorForm, category: e.target.value })
                        }
                        placeholder="Sneakers, Fashion, Gadgets..."
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${
                          isDark ? 'border-white/15 bg-white/[0.04]' : 'border-gray-200'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold mb-1">Founder Name *</label>
                      <input
                        required
                        value={vendorForm.contactName}
                        onChange={(e) =>
                          setVendorForm({ ...vendorForm, contactName: e.target.value })
                        }
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${
                          isDark ? 'border-white/15 bg-white/[0.04]' : 'border-gray-200'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">WhatsApp Number *</label>
                      <input
                        required
                        type="tel"
                        value={vendorForm.contactPhone}
                        onChange={(e) =>
                          setVendorForm({ ...vendorForm, contactPhone: e.target.value })
                        }
                        placeholder="080..."
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${
                          isDark ? 'border-white/15 bg-white/[0.04]' : 'border-gray-200'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1">Short Brand Bio</label>
                    <input
                      value={vendorForm.description}
                      onChange={(e) =>
                        setVendorForm({ ...vendorForm, description: e.target.value })
                      }
                      placeholder="What this student brand sells..."
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${
                        isDark ? 'border-white/15 bg-white/[0.04]' : 'border-gray-200'
                      }`}
                    />
                  </div>

                  {!editingVendor && (
                    <div
                      className={`rounded-2xl p-4 border space-y-3 ${
                        isDark
                          ? 'border-[#7C3AED]/30 bg-[#7C3AED]/10'
                          : 'border-purple-200 bg-purple-50/60'
                      }`}
                    >
                      <p className="text-xs font-black uppercase tracking-wider text-[#7C3AED] dark:text-[#DDD6FE]">
                        Commercial Onboarding Method
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setOnboardingMode('INSTANT_FREE')}
                          className={`p-3 rounded-xl border text-left text-xs transition-all ${
                            onboardingMode === 'INSTANT_FREE'
                              ? 'border-emerald-500 bg-emerald-500/15 font-bold'
                              : 'border-border opacity-75'
                          }`}
                        >
                          <p className="font-black text-emerald-600 dark:text-emerald-300">
                            Instant Free Listing (₦0)
                          </p>
                          <p className="text-[11px] opacity-80 mt-0.5">
                            Activate immediately &amp; generate access code
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setOnboardingMode('ACTIVATION_LINK')}
                          className={`p-3 rounded-xl border text-left text-xs transition-all ${
                            onboardingMode === 'ACTIVATION_LINK'
                              ? 'border-[#7C3AED] bg-[#7C3AED]/15 font-bold'
                              : 'border-border opacity-75'
                          }`}
                        >
                          <p className="font-black">Send Activation Link</p>
                          <p className="text-[11px] opacity-80 mt-0.5">
                            {freeCampaignOpen
                              ? 'Vendor self-activates free link'
                              : 'Vendor pays via Paystack link'}
                          </p>
                        </button>
                      </div>

                      {onboardingMode === 'INSTANT_FREE' ? (
                        <div>
                          <label className="block text-xs font-bold mb-1">
                            Free Listing Duration (Months)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={24}
                            value={vendorForm.freeMonths}
                            onChange={(e) =>
                              setVendorForm({
                                ...vendorForm,
                                freeMonths: Number(e.target.value),
                              })
                            }
                            className={`w-full px-3.5 py-2 rounded-xl border text-sm outline-none ${
                              isDark ? 'border-white/15 bg-black/30' : 'border-gray-200 bg-white'
                            }`}
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-bold mb-1">Reference Plan Tier</label>
                          <select
                            value={vendorForm.subscriptionPlan}
                            onChange={(e) =>
                              setVendorForm({ ...vendorForm, subscriptionPlan: e.target.value })
                            }
                            className={`w-full px-3.5 py-2 rounded-xl border text-sm outline-none ${
                              isDark ? 'border-white/15 bg-black/30' : 'border-gray-200 bg-white'
                            }`}
                          >
                            {commercialConfig.plans.map((p) => (
                              <option key={p.id} value={p.name}>
                                {p.name} (₦{p.priceNgn.toLocaleString()} / {p.durationDays}d)
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex justify-between items-center pt-4 border-t border-border">
                    {editingVendor ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleRegenerateCode(editingVendor)}
                        className="text-red-500 border-red-500/30 hover:bg-red-500/10 text-xs"
                      >
                        <Key className="w-3.5 h-3.5 mr-1.5" /> Reset Access Code
                      </Button>
                    ) : (
                      <div />
                    )}

                    <div className="flex gap-2.5">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setIsVendorModalOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={saving}
                        className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold"
                      >
                        {saving
                          ? 'Saving...'
                          : editingVendor
                            ? 'Save Changes'
                            : onboardingMode === 'INSTANT_FREE'
                              ? 'Activate Free Listing'
                              : 'Create Activation Link'}
                      </Button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* PRODUCT MODAL */}
      {isProductModalOpen && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-[100] flex items-center justify-center p-4">
          <Card
            className={`w-full max-w-xl overflow-hidden shadow-2xl border ${
              isDark ? 'bg-[#181326] border-white/15' : 'bg-white border-gray-200'
            }`}
          >
            <div
              className={`px-5 py-4 border-b flex justify-between items-center ${
                isDark ? 'border-white/10' : 'border-gray-100'
              }`}
            >
              <h2
                className="text-lg font-black"
                style={isDark ? { color: '#FFFFFF' } : undefined}
              >
                {editingProduct ? 'Edit Listing' : 'Add Vendor Listing'}
              </h2>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                className="p-1.5 hover:bg-muted rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveProduct}
              className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              {!editingProduct && (
                <div>
                  <label className="block text-xs font-bold mb-1">Select Vendor *</label>
                  <select
                    required
                    value={productForm.vendorId}
                    onChange={(e) =>
                      setProductForm({ ...productForm, vendorId: e.target.value })
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${
                      isDark ? 'border-white/15 bg-[#120E1D]' : 'border-gray-200'
                    }`}
                  >
                    <option value="">-- Choose Vendor --</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.businessName} ({v.vendorId})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-4 items-end">
                <div className="flex-1">
                  <label className="block text-xs font-bold mb-1.5">Product Photo *</label>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={(e) => handleImageUpload(e, 'product')}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={processingImage}
                  >
                    {processingImage ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Upload className="w-4 h-4 mr-2" />
                    )}
                    {productForm.imageUrl ? 'Change Photo' : 'Upload Photo'}
                  </Button>
                </div>
                {productForm.imageUrl && (
                  <div className="w-16 h-16 rounded-xl bg-muted border border-border flex items-center justify-center overflow-hidden shrink-0">
                    <img
                      src={productForm.imageUrl}
                      alt="Preview"
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold mb-1">Product Name *</label>
                  <input
                    required
                    value={productForm.name}
                    onChange={(e) =>
                      setProductForm({ ...productForm, name: e.target.value })
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${
                      isDark ? 'border-white/15 bg-white/[0.04]' : 'border-gray-200'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Display Price (₦) *</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={productForm.price}
                    onChange={(e) =>
                      setProductForm({ ...productForm, price: e.target.value })
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${
                      isDark ? 'border-white/15 bg-white/[0.04]' : 'border-gray-200'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Category</label>
                <input
                  value={productForm.category}
                  onChange={(e) =>
                    setProductForm({ ...productForm, category: e.target.value })
                  }
                  placeholder="Defaults to vendor's category if left blank"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none ${
                    isDark ? 'border-white/15 bg-white/[0.04]' : 'border-gray-200'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm({ ...productForm, description: e.target.value })
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none resize-none ${
                    isDark ? 'border-white/15 bg-white/[0.04]' : 'border-gray-200'
                  }`}
                />
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer text-sm font-bold">
                <input
                  type="checkbox"
                  checked={productForm.inStock}
                  onChange={(e) =>
                    setProductForm({ ...productForm, inStock: e.target.checked })
                  }
                  className="w-4 h-4 rounded accent-[#7C3AED]"
                />
                <span>In Stock &amp; Ready for Enquiries</span>
              </label>

              <div className="pt-4 border-t border-border flex justify-end gap-2.5">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsProductModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={saving || processingImage || !productForm.imageUrl}
                  className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold"
                >
                  {saving ? 'Saving...' : 'Save Listing'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </AdminLayout>
  );
}
