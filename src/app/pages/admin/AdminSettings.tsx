import React, { useState, useEffect, useMemo } from 'react';
import {
  Settings,
  ShieldAlert,
  Store,
  Clock,
  MessageSquare,
  Plus,
  Trash2,
  Edit3,
  ArrowUp,
  ArrowDown,
  Sparkles,
  X,
  Gift,
  Upload,
  Loader2,
  ChevronDown,
  Building2,
  MapPin,
  AlertTriangle,
  Search,
  Shirt,
  CreditCard,
  History,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { AdminLayout } from './AdminLayout';
import { Card } from '../../components/design-system/Card';
import { Button } from '../../components/design-system/Button';
import { Badge } from '../../components/design-system/Badge';
import {
  subscribeToPlatformSettings,
  updatePlatformSettings,
  subscribeToAllHostels,
  saveHostelConfig,
  toggleHostelStatus,
  removeOrArchiveHostel,
  Hostel,
  PlatformSettings,
  PromoSlide,
  DEFAULT_PROMO_SLIDES,
  FashionDeliveryConfig,
} from '../../../services/db';
import {
  HostelRuleType,
  slugifyHostelId,
  DAVID_HOSTEL_DEFAULT_MESSAGE,
  DAVID_HOSTEL_DEFAULT_CHECKBOX,
  DAVID_HOSTEL_DEFAULT_COLLECTION_INSTRUCTION,
  DAVID_HOSTEL_DEFAULT_PICKUP_POINT,
  FEMALE_HOSTEL_DEFAULT_MESSAGE,
  FEMALE_HOSTEL_DEFAULT_CHECKBOX,
} from '../../../services/hostels';
import {
  BusinessCommercialConfig,
  BusinessConfigAuditEntry,
  BusinessPlanOption,
  DEFAULT_BUSINESS_COMMERCIAL_CONFIG,
  describeCommercialMode,
  normalizeBusinessCommercialConfig,
} from '../../../services/businessModel';
import {
  fetchBusinessCommercialAuditApi,
  saveBusinessCommercialConfigApi,
} from '../../../services/business';
import { useTheme } from '../../../context/ThemeContext';
import {
  FashionBatchConfig,
  DEFAULT_FASHION_BATCH_CONFIG,
} from '../../../services/fashionBatch';
import { AdminAnnouncementsCard } from './AdminAnnouncementsCard';
import { AdminAccessAuditTab } from './AdminAccessAuditTab';
import { logAdminAction } from '../../../services/adminAuth';
import { uploadMediaToCloudinary } from '../../../services/cloudinary';
import { auth } from '../../../services/firebase';

type SettingsTab = 'business' | 'fashion' | 'hostels' | 'banners' | 'access';

const CLOSED_MESSAGES = {
  global: [
    'CalebDeck is temporarily paused while we make a quick operational update. Please check back shortly.',
    'We are doing a short system reset to keep orders moving smoothly. Please check back soon.',
    'CalebDeck is currently closed for maintenance. Thank you for your patience.',
  ],
  fashion: [
    'CalebDeck Fashion is currently closed. New collections are dropping soon!',
    'Fashion orders are temporarily paused while we prepare the next batch.',
    'Fashion is taking a quick break to restock styles.',
  ],
};

const GRADIENT_PRESETS = [
  { name: 'Violet Fashion', value: 'from-[#5B21B6] via-[#7C3AED] to-[#1E1038]' },
  { name: 'Amber Business', value: 'from-[#92400E] via-[#D97706] to-[#451A03]' },
  { name: 'Obsidian Caleb Life', value: 'from-[#110C1D] via-[#3B0764] to-[#090612]' },
  { name: 'Emerald Studio', value: 'from-[#047857] via-[#10B981] to-[#022c22]' },
  { name: 'Rose Editorial', value: 'from-[#BE123C] via-[#F43F5E] to-[#4C0519]' },
  { name: 'Dark Slate', value: 'from-[#1F2937] via-[#374151] to-[#111827]' },
];

export default function AdminSettings() {
  const { adminTheme } = useTheme();
  const isDark = adminTheme === 'dark';

  const [activeTab, setActiveTab] = useState<SettingsTab>('business');
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);

  // ── 1. Business Commercial Config State ──
  const [commercialDraft, setCommercialDraft] = useState<BusinessCommercialConfig>(
    DEFAULT_BUSINESS_COMMERCIAL_CONFIG
  );
  const [savedCommercial, setSavedCommercial] = useState<BusinessCommercialConfig>(
    DEFAULT_BUSINESS_COMMERCIAL_CONFIG
  );
  const [savingCommercial, setSavingCommercial] = useState(false);
  const [auditEntries, setAuditEntries] = useState<BusinessConfigAuditEntry[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  // ── 2. Fashion & Delivery State ──
  const [fashionOpenHour, setFashionOpenHour] = useState<string>('0');
  const [fashionCloseHour, setFashionCloseHour] = useState<string>('24');
  const [fashionMessage, setFashionMessage] = useState(CLOSED_MESSAGES.fashion[0]);
  const [fashionFees, setFashionFees] = useState({
    fashionDeliveryFee: 1500,
    fashionRatePerDelivery: 500,
  });
  const [fashionBatchConfig, setFashionBatchConfig] = useState<FashionBatchConfig>(
    DEFAULT_FASHION_BATCH_CONFIG
  );
  const [fashionDeliveryConfig, setFashionDeliveryConfig] = useState<FashionDeliveryConfig>({
    nonStudentDeliveryEnabled: false,
    pilotEnabled: false,
    zones: [],
  });
  const [savedFashionDeliveryConfig, setSavedFashionDeliveryConfig] =
    useState<FashionDeliveryConfig>({
      nonStudentDeliveryEnabled: false,
      pilotEnabled: false,
      zones: [],
    });
  const [fashionCoverageOpen, setFashionCoverageOpen] = useState(false);
  const [savingFashionDelivery, setSavingFashionDelivery] = useState(false);
  const [seedingFashionDelivery, setSeedingFashionDelivery] = useState(false);
  const [fashionDeliveryRequests, setFashionDeliveryRequests] = useState<any[]>([]);
  const [loadingFashionRequests, setLoadingFashionRequests] = useState(false);

  // ── 3. Hostels State ──
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [hostelSearchQuery, setHostelSearchQuery] = useState('');
  const [hostelFilterTab, setHostelFilterTab] = useState<'ALL' | 'ACTIVE' | 'DISABLED' | 'ACK'>(
    'ALL'
  );
  const [isHostelModalOpen, setIsHostelModalOpen] = useState(false);
  const [editingHostelId, setEditingHostelId] = useState<string | null>(null);
  const [savingHostel, setSavingHostel] = useState(false);
  const [hostelActionId, setHostelActionId] = useState<string | null>(null);
  const [hostelDraft, setHostelDraft] = useState<{
    id: string;
    name: string;
    isActive: boolean;
    gender: 'male' | 'female' | 'mixed';
    isPremiumDelivery: boolean;
    requiresAcknowledgement: boolean;
    ruleType: HostelRuleType;
    pickupPoint: string;
    acknowledgementTitle: string;
    acknowledgementMessage: string;
    acknowledgementCheckboxLabel: string;
    collectionInstruction: string;
  }>({
    id: '',
    name: '',
    isActive: true,
    gender: 'male',
    isPremiumDelivery: false,
    requiresAcknowledgement: false,
    ruleType: 'NONE',
    pickupPoint: 'Front of your hostel/reception',
    acknowledgementTitle: '',
    acknowledgementMessage: '',
    acknowledgementCheckboxLabel: '',
    collectionInstruction: 'Standard delivery to the front of the hostel/reception.',
  });

  // ── 4. Banners & Global System State ──
  const [globalMessage, setGlobalMessage] = useState(CLOSED_MESSAGES.global[0]);
  const [promoSlides, setPromoSlides] = useState<PromoSlide[]>([]);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [isAddingSlide, setIsAddingSlide] = useState(false);
  const [savingPromos, setSavingPromos] = useState(false);
  const [uploadingBannerImage, setUploadingBannerImage] = useState(false);
  const [bannerUploadProgress, setBannerUploadProgress] = useState(0);

  const createEmptySlide = (): PromoSlide => ({
    id: `slide-${Date.now()}`,
    badge: 'FEATURED',
    title: 'CalebDeck Fashion',
    tagline: 'Shop weekly streetwear & campus drops.',
    gradient: 'from-[#5B21B6] via-[#7C3AED] to-[#1E1038]',
    logoUrl: '/avaters/calebdeck-fashion-logo-transparent.png',
    destination: 'FASHION',
    link: '/fashion',
    buttonText: 'Shop Drops',
    isActive: true,
  });
  const [slideDraft, setSlideDraft] = useState<PromoSlide>(createEmptySlide());

  // Subscribe to Platform Settings
  useEffect(() => {
    const unsub = subscribeToPlatformSettings((data) => {
      setPlatformSettings(data);

      const normalizedBiz = normalizeBusinessCommercialConfig(
        data.businessCommercialConfig,
        data
      );
      setSavedCommercial(normalizedBiz);
      setCommercialDraft((prev) =>
        JSON.stringify(prev) === JSON.stringify(savedCommercial) ? normalizedBiz : normalizedBiz
      );

      if (data.fashionOpeningHour !== undefined)
        setFashionOpenHour(data.fashionOpeningHour.toString());
      if (data.fashionClosingHour !== undefined)
        setFashionCloseHour(data.fashionClosingHour.toString());
      setFashionMessage(data.fashionClosedMessage || CLOSED_MESSAGES.fashion[0]);
      setGlobalMessage(data.globalClosedMessage || CLOSED_MESSAGES.global[0]);
      setPromoSlides(data.promoSlides || DEFAULT_PROMO_SLIDES);

      if (data.fashionBatchConfig) setFashionBatchConfig(data.fashionBatchConfig);
      if (data.fashionDeliveryConfig) {
        setFashionDeliveryConfig(data.fashionDeliveryConfig);
        setSavedFashionDeliveryConfig(data.fashionDeliveryConfig);
      }

      setFashionFees({
        fashionDeliveryFee: Number(data.fashionDeliveryFee ?? 1500),
        fashionRatePerDelivery: Number(data.fashionRatePerDelivery ?? 500),
      });
    });
    return () => unsub();
  }, []);

  // Load Commercial Config Audit Trail
  const refreshAuditTrail = async () => {
    setLoadingAudit(true);
    try {
      const entries = await fetchBusinessCommercialAuditApi();
      setAuditEntries(entries);
    } finally {
      setLoadingAudit(false);
    }
  };

  useEffect(() => {
    void refreshAuditTrail();
  }, []);

  // Load Fashion Delivery Requests
  useEffect(() => {
    let cancelled = false;
    setLoadingFashionRequests(true);
    (async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token) return;
        const response = await fetch('/api/fashion-delivery?view=requests', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = response.ok ? await response.json() : null;
        if (!cancelled && data?.requests) setFashionDeliveryRequests(data.requests);
      } catch {
        // Non-blocking
      } finally {
        if (!cancelled) setLoadingFashionRequests(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [platformSettings?.fashionDeliveryConfig?.seedVersion]);

  // Subscribe to Hostels
  useEffect(() => {
    const unsubHostels = subscribeToAllHostels((list) => setHostels(list), false);
    return () => unsubHostels();
  }, []);

  // ── Business Commercial Model Handlers ──
  const draftMode = useMemo(() => describeCommercialMode(commercialDraft), [commercialDraft]);
  const commercialHasChanges =
    JSON.stringify(commercialDraft) !== JSON.stringify(savedCommercial);

  const handleSaveCommercialConfig = async (override?: BusinessCommercialConfig) => {
    const payload = override || commercialDraft;
    setSavingCommercial(true);
    try {
      const res = await saveBusinessCommercialConfigApi(payload);
      setCommercialDraft(res.config);
      setSavedCommercial(res.config);
      toast.success('CalebDeck Business commercial configuration saved and enforced.');
      void refreshAuditTrail();
    } catch (err: any) {
      toast.error(err?.message || 'Could not save commercial configuration.');
    } finally {
      setSavingCommercial(false);
    }
  };

  const handleApplyFreeListingCampaignPreset = () => {
    const next: BusinessCommercialConfig = {
      ...commercialDraft,
      subscriptionRequired: false,
      freeListingEnabled: true,
      freeListingDurationMonths: commercialDraft.freeListingDurationMonths || 3,
    };
    setCommercialDraft(next);
  };

  const handleRestorePaidSubscriptionsPreset = () => {
    if (
      !window.confirm(
        'Prepare to restore Paid Vendor Subscriptions? Note: Vendors who already have an unexpired paid plan or unexpired free-listing grant will keep access until their period ends. Click "Save Commercial Rules" after reviewing plan prices.'
      )
    ) {
      return;
    }
    setCommercialDraft({
      ...commercialDraft,
      subscriptionRequired: true,
      freeListingEnabled: false,
    });
  };

  const updatePlanField = (
    planIndex: number,
    patch: Partial<BusinessPlanOption>
  ) => {
    setCommercialDraft((prev) => ({
      ...prev,
      plans: prev.plans.map((p, idx) => (idx === planIndex ? { ...p, ...patch } : p)),
    }));
  };

  // ── Fashion Handlers ──
  const isAcceptingOrders = platformSettings?.isAcceptingOrders !== false;
  const isFashionAcceptingOrders = platformSettings?.isFashionAcceptingOrders !== false;
  const isFashionComingSoon = platformSettings?.isFashionComingSoon === true;

  const handleToggleFashion = async () => {
    if (
      !window.confirm(
        `Are you sure you want to ${isFashionAcceptingOrders ? 'PAUSE' : 'OPEN'} CalebDeck Fashion?`
      )
    )
      return;
    try {
      await updatePlatformSettings({
        isFashionAcceptingOrders: !isFashionAcceptingOrders,
        fashionClosedMessage: fashionMessage.trim() || CLOSED_MESSAGES.fashion[0],
      });
      void logAdminAction({
        action: 'FASHION_AVAILABILITY_UPDATED',
        category: 'SETTINGS',
        summary: isFashionAcceptingOrders
          ? 'Paused CalebDeck Fashion store orders.'
          : 'Opened CalebDeck Fashion store for orders.',
        target: 'settings/platform',
      });
      toast.success(
        isFashionAcceptingOrders ? 'CalebDeck Fashion paused.' : 'CalebDeck Fashion is open.'
      );
    } catch {
      toast.error('Failed to update Fashion availability.');
    }
  };

  const handleToggleFashionComingSoon = async () => {
    if (
      !window.confirm(
        `Are you sure you want to ${
          isFashionComingSoon ? 'REMOVE COMING SOON GATE' : 'SHOW COMING SOON GATE'
        } on CalebDeck Fashion?`
      )
    )
      return;
    await updatePlatformSettings({ isFashionComingSoon: !isFashionComingSoon });
    void logAdminAction({
      action: 'FASHION_GATE_UPDATED',
      category: 'SETTINGS',
      summary: isFashionComingSoon
        ? 'Removed Coming Soon gate on CalebDeck Fashion.'
        : 'Enabled Coming Soon gate on CalebDeck Fashion.',
      target: 'settings/platform',
    });
    toast.success('Fashion Coming Soon gate updated.');
  };

  const handleSaveFashionHoursAndFees = async () => {
    const fOpen = parseInt(fashionOpenHour, 10);
    const fClose = parseInt(fashionCloseHour, 10);
    if (isNaN(fOpen) || isNaN(fClose) || fOpen < 0 || fOpen > 23 || fClose < 0 || fClose > 24) {
      toast.error('Enter valid Fashion operating hours (0–24).');
      return;
    }
    try {
      await updatePlatformSettings({
        fashionOpeningHour: fOpen,
        fashionClosingHour: fClose,
        fashionClosedMessage: fashionMessage.trim() || CLOSED_MESSAGES.fashion[0],
        fashionDeliveryFee: Math.max(0, Number(fashionFees.fashionDeliveryFee) || 0),
        fashionRatePerDelivery: Math.max(0, Number(fashionFees.fashionRatePerDelivery) || 0),
      });
      void logAdminAction({
        action: 'FASHION_HOURS_FEES_UPDATED',
        category: 'SETTINGS',
        summary: `Updated Fashion operating hours (${fOpen}:00–${fClose}:00) and campus delivery fee (₦${Math.max(0, Number(fashionFees.fashionDeliveryFee) || 0).toLocaleString()}).`,
        target: 'settings/platform',
      });
      toast.success('Fashion hours, message, and campus delivery fee saved.');
    } catch {
      toast.error('Failed to save Fashion settings.');
    }
  };

  const handleUpdateFashionBatch = async () => {
    try {
      await updatePlatformSettings({ fashionBatchConfig });
      void logAdminAction({
        action: 'FASHION_BATCH_SCHEDULE_UPDATED',
        category: 'SETTINGS',
        summary: 'Updated weekly CalebDeck Fashion batch delivery schedule.',
        target: 'settings/platform',
      });
      toast.success('Weekly Fashion batch schedule saved.');
    } catch {
      toast.error('Failed to update Fashion batch schedule.');
    }
  };

  const callFashionDeliveryApi = async (body: any) => {
    const token = await auth.currentUser?.getIdToken();
    const response = await fetch('/api/fashion-delivery', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Fashion delivery settings could not be updated.');
    return data;
  };

  const handleSeedFashionDelivery = async () => {
    if (
      !window.confirm(
        'Seed initial Lagos Fashion delivery coverage zones? Delivery remains off until you enable it.'
      )
    )
      return;
    setSeedingFashionDelivery(true);
    try {
      const data = await callFashionDeliveryApi({ action: 'seed' });
      setFashionDeliveryConfig(data.config);
      setSavedFashionDeliveryConfig(data.config);
      setFashionCoverageOpen(true);
      toast.success('Initial Lagos delivery coverage seeded.');
    } catch (error: any) {
      toast.error(error.message || 'Could not seed Lagos delivery coverage.');
    } finally {
      setSeedingFashionDelivery(false);
    }
  };

  const handleSaveFashionDelivery = async () => {
    setSavingFashionDelivery(true);
    try {
      const data = await callFashionDeliveryApi({ action: 'save', config: fashionDeliveryConfig });
      setFashionDeliveryConfig(data.config);
      setSavedFashionDeliveryConfig(data.config);
      setFashionCoverageOpen(false);
      toast.success('Lagos Fashion delivery settings saved.');
    } catch (error: any) {
      toast.error(error.message || 'Could not save Fashion delivery settings.');
    } finally {
      setSavingFashionDelivery(false);
    }
  };

  const handleConfirmFashionRequest = async (request: any) => {
    const value = window.prompt(
      `Confirm delivery fee between ₦${Number(request.estimatedMinFee).toLocaleString()} and ₦${Number(
        request.estimatedMaxFee
      ).toLocaleString()}:`
    );
    if (value === null) return;
    try {
      await callFashionDeliveryApi({
        action: 'confirm-request',
        requestId: request.id,
        confirmedFee: Number(value),
      });
      setFashionDeliveryRequests((prev) => prev.filter((item) => item.id !== request.id));
      toast.success('Delivery fee confirmed for customer checkout.');
    } catch (error: any) {
      toast.error(error.message || 'Could not confirm delivery fee.');
    }
  };

  const updateFashionZone = (
    zoneIndex: number,
    patch: Partial<FashionDeliveryConfig['zones'][number]>
  ) => {
    setFashionDeliveryConfig((prev) => ({
      ...prev,
      zones: prev.zones.map((zone, index) => (index === zoneIndex ? { ...zone, ...patch } : zone)),
    }));
  };

  const fashionDeliveryHasChanges =
    JSON.stringify(fashionDeliveryConfig) !== JSON.stringify(savedFashionDeliveryConfig);

  // ── Hostel Handlers ──
  const syncHostelConfigsToPlatformSettings = async (updatedHostels: Hostel[]) => {
    try {
      const premiumIds = updatedHostels
        .filter((h) => h.isPremiumDelivery && !h.isArchived)
        .map((h) => h.id);
      const hostelConfigs = updatedHostels.map((h) => ({
        id: h.id,
        name: h.name,
        isActive: h.isActive,
        isArchived: Boolean(h.isArchived),
        gender: h.gender || 'mixed',
        isPremiumDelivery: Boolean(h.isPremiumDelivery),
        requiresAcknowledgement: Boolean(h.requiresAcknowledgement),
        ruleType: h.ruleType || (h.requiresAcknowledgement ? 'CUSTOM' : 'NONE'),
        pickupPoint: h.pickupPoint || 'Front of your hostel/reception',
        acknowledgementTitle: h.acknowledgementTitle || '',
        acknowledgementMessage: h.acknowledgementMessage || '',
        acknowledgementCheckboxLabel: h.acknowledgementCheckboxLabel || '',
        collectionInstruction: h.collectionInstruction || '',
      }));
      await updatePlatformSettings({
        hostelConfigs,
        ...(premiumIds.length > 0 ? { premiumHostels: premiumIds } : {}),
      });
    } catch (syncErr) {
      console.warn('Non-blocking platform settings hostel sync warning:', syncErr);
    }
  };

  const applyHostelRulePreset = (preset: HostelRuleType, currentName?: string) => {
    const label = (currentName ?? hostelDraft.name).trim() || 'this hostel';
    if (preset === 'DOWNSTAIRS_COLLECTION') {
      setHostelDraft((prev) => ({
        ...prev,
        requiresAcknowledgement: true,
        ruleType: 'DOWNSTAIRS_COLLECTION',
        pickupPoint: label.toLowerCase().includes('david')
          ? DAVID_HOSTEL_DEFAULT_PICKUP_POINT
          : `Downstairs at ${label} entrance`,
        acknowledgementTitle: `${label} Collection Requirement`,
        acknowledgementMessage: label.toLowerCase().includes('david')
          ? DAVID_HOSTEL_DEFAULT_MESSAGE
          : `Riders cannot enter ${label}. Please come downstairs to collect your order.`,
        acknowledgementCheckboxLabel: label.toLowerCase().includes('david')
          ? DAVID_HOSTEL_DEFAULT_CHECKBOX
          : `I understand and agree to come downstairs to collect my order at ${label}.`,
        collectionInstruction: label.toLowerCase().includes('david')
          ? DAVID_HOSTEL_DEFAULT_COLLECTION_INSTRUCTION
          : `Student must come downstairs to collect order at ${label}.`,
      }));
    } else if (preset === 'FEMALE_HOSTEL_PICKUP') {
      setHostelDraft((prev) => ({
        ...prev,
        requiresAcknowledgement: true,
        ruleType: 'FEMALE_HOSTEL_PICKUP',
        gender: 'female',
        isPremiumDelivery: true,
        pickupPoint:
          prev.pickupPoint === 'Front of your hostel/reception'
            ? 'Caleb Medicals'
            : prev.pickupPoint,
        acknowledgementTitle: 'Female Hostel Delivery Notice',
        acknowledgementMessage: FEMALE_HOSTEL_DEFAULT_MESSAGE,
        acknowledgementCheckboxLabel: FEMALE_HOSTEL_DEFAULT_CHECKBOX,
        collectionInstruction: `Student must meet delivery agent at the designated external pickup point for ${label}.`,
      }));
    } else if (preset === 'CUSTOM') {
      setHostelDraft((prev) => ({
        ...prev,
        requiresAcknowledgement: true,
        ruleType: 'CUSTOM',
        acknowledgementTitle: prev.acknowledgementTitle || `${label} Collection Notice`,
        acknowledgementMessage:
          prev.acknowledgementMessage ||
          `Delivery to ${label} requires collection at ${prev.pickupPoint || 'the designated pickup point'}.`,
        acknowledgementCheckboxLabel:
          prev.acknowledgementCheckboxLabel ||
          `I understand and agree to follow the collection instructions for ${label}.`,
      }));
    } else {
      setHostelDraft((prev) => ({
        ...prev,
        requiresAcknowledgement: false,
        ruleType: 'NONE',
        pickupPoint: 'Front of your hostel/reception',
        collectionInstruction: 'Standard delivery to the front of the hostel/reception.',
      }));
    }
  };

  const handleOpenAddHostel = () => {
    setEditingHostelId(null);
    setHostelDraft({
      id: '',
      name: '',
      isActive: true,
      gender: 'male',
      isPremiumDelivery: false,
      requiresAcknowledgement: false,
      ruleType: 'NONE',
      pickupPoint: 'Front of your hostel/reception',
      acknowledgementTitle: '',
      acknowledgementMessage: '',
      acknowledgementCheckboxLabel: '',
      collectionInstruction: 'Standard delivery to the front of the hostel/reception.',
    });
    setIsHostelModalOpen(true);
  };

  const handleOpenEditHostel = (hostel: Hostel) => {
    setEditingHostelId(hostel.id);
    setHostelDraft({
      id: hostel.id,
      name: hostel.name,
      isActive: hostel.isActive !== false,
      gender: hostel.gender || 'male',
      isPremiumDelivery: Boolean(hostel.isPremiumDelivery),
      requiresAcknowledgement: Boolean(hostel.requiresAcknowledgement),
      ruleType: hostel.ruleType || (hostel.requiresAcknowledgement ? 'CUSTOM' : 'NONE'),
      pickupPoint: hostel.pickupPoint || 'Front of your hostel/reception',
      acknowledgementTitle: hostel.acknowledgementTitle || `${hostel.name} Collection Notice`,
      acknowledgementMessage: hostel.acknowledgementMessage || '',
      acknowledgementCheckboxLabel: hostel.acknowledgementCheckboxLabel || '',
      collectionInstruction:
        hostel.collectionInstruction || 'Standard delivery to the front of the hostel/reception.',
    });
    setIsHostelModalOpen(true);
  };

  const handleSaveHostelDraft = async () => {
    const trimmedName = hostelDraft.name.trim();
    if (!trimmedName) {
      toast.error('Enter a hostel display name.');
      return;
    }
    const targetId = editingHostelId || hostelDraft.id.trim() || slugifyHostelId(trimmedName);
    if (!editingHostelId && hostels.some((h) => h.id === targetId && !h.isArchived)) {
      toast.error(`A hostel with ID "${targetId}" already exists.`);
      return;
    }
    if (hostelDraft.requiresAcknowledgement && !hostelDraft.acknowledgementMessage.trim()) {
      toast.error('Enter the acknowledgement message shown at checkout.');
      return;
    }

    setSavingHostel(true);
    try {
      const saved = await saveHostelConfig({
        id: targetId,
        name: trimmedName,
        isActive: hostelDraft.isActive,
        gender: hostelDraft.gender,
        isPremiumDelivery: hostelDraft.isPremiumDelivery,
        requiresAcknowledgement: hostelDraft.requiresAcknowledgement,
        ruleType: hostelDraft.requiresAcknowledgement ? hostelDraft.ruleType : 'NONE',
        pickupPoint: hostelDraft.pickupPoint.trim() || 'Front of your hostel/reception',
        acknowledgementTitle:
          hostelDraft.acknowledgementTitle.trim() || `${trimmedName} Collection Notice`,
        acknowledgementMessage: hostelDraft.acknowledgementMessage.trim(),
        acknowledgementCheckboxLabel:
          hostelDraft.acknowledgementCheckboxLabel.trim() ||
          `I agree to the collection instructions for ${trimmedName}.`,
        collectionInstruction:
          hostelDraft.collectionInstruction.trim() ||
          'Standard delivery to the front of the hostel/reception.',
      });

      const nextList = editingHostelId
        ? hostels.map((h) => (h.id === saved.id ? saved : h))
        : [...hostels.filter((h) => h.id !== saved.id), saved];
      setHostels(nextList);
      await syncHostelConfigsToPlatformSettings(nextList);

      toast.success(editingHostelId ? `${saved.name} updated.` : `${saved.name} added.`);
      setIsHostelModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Could not save hostel configuration.');
    } finally {
      setSavingHostel(false);
    }
  };

  const handleToggleHostelActive = async (hostel: Hostel) => {
    const nextActive = !hostel.isActive;
    setHostelActionId(hostel.id);
    try {
      await toggleHostelStatus(hostel.id, nextActive);
      const nextList = hostels.map((h) => (h.id === hostel.id ? { ...h, isActive: nextActive } : h));
      setHostels(nextList);
      await syncHostelConfigsToPlatformSettings(nextList);
      toast.success(nextActive ? `${hostel.name} enabled.` : `${hostel.name} disabled.`);
    } catch (err: any) {
      toast.error(err?.message || `Could not update ${hostel.name}.`);
    } finally {
      setHostelActionId(null);
    }
  };

  const handleRemoveHostel = async (hostel: Hostel) => {
    if (
      !window.confirm(
        `Remove "${hostel.name}"? If historical orders reference this hostel, it will be safely archived instead of deleted.`
      )
    )
      return;
    setHostelActionId(hostel.id);
    try {
      const result = await removeOrArchiveHostel(hostel.id, hostel.name);
      const nextList = hostels.filter((h) => h.id !== hostel.id);
      setHostels(nextList);
      await syncHostelConfigsToPlatformSettings(nextList);
      toast.info(
        result.mode === 'archived'
          ? result.reason || `${hostel.name} archived safely.`
          : `${hostel.name} removed.`
      );
    } catch (err: any) {
      toast.error(err?.message || `Could not remove ${hostel.name}.`);
    } finally {
      setHostelActionId(null);
    }
  };

  // ── Promo Banner & Global Gate Handlers ──
  const handleToggleGlobalMaintenance = async () => {
    if (
      !window.confirm(
        `Are you sure you want to ${
          isAcceptingOrders ? 'ENABLE MAINTENANCE PAUSE' : 'RESUME NORMAL OPERATIONS'
        } across CalebDeck?`
      )
    )
      return;
    await updatePlatformSettings({
      isAcceptingOrders: !isAcceptingOrders,
      globalClosedMessage: globalMessage.trim() || CLOSED_MESSAGES.global[0],
    });
    toast.success('Platform maintenance gate updated.');
  };

  const handleSavePromoSlidesToDB = async (slides: PromoSlide[]) => {
    setSavingPromos(true);
    try {
      await updatePlatformSettings({ promoSlides: slides });
      setPromoSlides(slides);
      toast.success('Promo carousel banners saved.');
    } catch {
      toast.error('Failed to save promo slides.');
    } finally {
      setSavingPromos(false);
    }
  };

  const handleBannerImageUpload = async (file?: File) => {
    if (!file) return;
    setUploadingBannerImage(true);
    setBannerUploadProgress(0);
    try {
      const result = await uploadMediaToCloudinary(file, setBannerUploadProgress, {
        overwrite: false,
      });
      setSlideDraft((prev) => ({ ...prev, bgImage: result.url }));
    } catch (error: any) {
      toast.error(error?.message || 'Banner image could not be uploaded.');
    } finally {
      setUploadingBannerImage(false);
    }
  };

  const filteredHostels = hostels.filter((hostel) => {
    const q = hostelSearchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      hostel.name.toLowerCase().includes(q) ||
      hostel.id.toLowerCase().includes(q) ||
      (hostel.pickupPoint && hostel.pickupPoint.toLowerCase().includes(q));
    if (!matchesSearch) return false;
    if (hostelFilterTab === 'ACTIVE') return hostel.isActive !== false;
    if (hostelFilterTab === 'DISABLED') return hostel.isActive === false;
    if (hostelFilterTab === 'ACK') return Boolean(hostel.requiresAcknowledgement);
    return true;
  });

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${
    isDark
      ? 'bg-white/[0.04] border-white/15 text-white focus:border-[#7C3AED]'
      : 'bg-white border-gray-200 text-gray-900 focus:border-[#7C3AED]'
  }`;

  const cardSurface = isDark
    ? 'bg-[#161124] border-white/10'
    : 'bg-white border-gray-200/90 shadow-xs';

  return (
    <AdminLayout title="Business & Platform Configuration">
      {/* Structured Workspace Tabs */}
      <div
        className={`flex items-center gap-1.5 p-1.5 rounded-2xl border overflow-x-auto ${
          isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200'
        }`}
      >
        {(
          [
            {
              id: 'business',
              label: 'CalebDeck Business Model',
              icon: <Store className="w-4 h-4" />,
            },
            {
              id: 'fashion',
              label: 'Fashion Store & Delivery',
              icon: <Shirt className="w-4 h-4" />,
            },
            {
              id: 'hostels',
              label: `Campus Hostels (${hostels.length})`,
              icon: <Building2 className="w-4 h-4" />,
            },
            {
              id: 'banners',
              label: 'Announcements & Banners',
              icon: <Sparkles className="w-4 h-4" />,
            },
            {
              id: 'access',
              label: 'Admin Access & Activity',
              icon: <ShieldCheck className="w-4 h-4" />,
            },
          ] as Array<{ id: SettingsTab; label: string; icon: React.ReactNode }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'bg-[#7C3AED] text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          TAB 5: ADMIN ACCESS (GOOGLE ALLOWLIST) & ACTIVITY AUDIT LOG
      ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 'access' && <AdminAccessAuditTab isDark={isDark} />}

      {/* ═══════════════════════════════════════════════════════════════
          TAB 1: CALEBDECK BUSINESS COMMERCIAL ENGINE & AUDIT TRAIL
      ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 'business' && (
        <div className="space-y-6">
          {/* Active Commercial Status & Quick Reversible Mode Switcher */}
          <Card className={`p-6 border ${cardSurface}`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-border/60">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#7C3AED] dark:text-[#FCD34D]">
                    Commercial Model Control
                  </span>
                  <Badge
                    variant={!commercialDraft.subscriptionRequired ? 'green' : 'purple'}
                    className="text-[10px] font-black uppercase"
                  >
                    {draftMode.shortLabel}
                  </Badge>
                  {commercialHasChanges && (
                    <Badge variant="gold" className="text-[10px] font-black uppercase">
                      Unsaved Changes
                    </Badge>
                  )}
                </div>
                <h2
                  className="text-xl font-black"
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  Vendor Free-Listing Campaign &amp; Reversible Subscriptions
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-3xl leading-relaxed">
                  {draftMode.summary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button
                  type="button"
                  variant={!commercialDraft.subscriptionRequired ? 'primary' : 'outline'}
                  size="sm"
                  onClick={handleApplyFreeListingCampaignPreset}
                  className={
                    !commercialDraft.subscriptionRequired
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold'
                      : 'text-xs font-bold'
                  }
                >
                  <Gift className="w-3.5 h-3.5 mr-1.5" />
                  Pause Subscriptions (Free Mode)
                </Button>

                <Button
                  type="button"
                  variant={commercialDraft.subscriptionRequired ? 'primary' : 'outline'}
                  size="sm"
                  onClick={handleRestorePaidSubscriptionsPreset}
                  className={
                    commercialDraft.subscriptionRequired
                      ? 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold'
                      : 'text-xs font-bold'
                  }
                >
                  <CreditCard className="w-3.5 h-3.5 mr-1.5" />
                  Restore Paid Subscriptions
                </Button>
              </div>
            </div>

            {/* Granular Commercial Rules */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 py-6">
              {/* Rule 1: Subscription Requirement */}
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider">
                    1. Subscription Requirement
                  </span>
                  <span
                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      commercialDraft.subscriptionRequired
                        ? 'bg-[#7C3AED]/20 text-[#7C3AED] dark:text-[#DDD6FE]'
                        : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {commercialDraft.subscriptionRequired ? 'Required' : 'Paused'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  When paused, vendors do not need a paid Paystack subscription to onboard or keep eligible free-campaign listings active.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setCommercialDraft((prev) => {
                      const nextReq = !prev.subscriptionRequired;
                      return {
                        ...prev,
                        subscriptionRequired: nextReq,
                        // Prevent both false automatically
                        freeListingEnabled: !nextReq ? true : prev.freeListingEnabled,
                      };
                    })
                  }
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors ${
                    commercialDraft.subscriptionRequired
                      ? 'border-[#7C3AED] bg-[#7C3AED]/15 text-[#7C3AED] dark:text-[#DDD6FE]'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {commercialDraft.subscriptionRequired
                    ? 'Paid Subscriptions Enforced (Click to Pause)'
                    : 'Subscriptions Currently Paused (Click to Require)'}
                </button>
              </div>

              {/* Rule 2: Free-Listing Campaign */}
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider">
                    2. Free-Listing Promotion
                  </span>
                  <span
                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      commercialDraft.freeListingEnabled
                        ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                        : 'bg-gray-500/20 text-muted-foreground'
                    }`}
                  >
                    {commercialDraft.freeListingEnabled ? 'Active' : 'Disabled'}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Grants new and eligible student vendors complimentary product visibility with tracked expiry dates.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setCommercialDraft((prev) => {
                      const nextFree = !prev.freeListingEnabled;
                      return {
                        ...prev,
                        freeListingEnabled: nextFree,
                        subscriptionRequired: !nextFree ? true : prev.subscriptionRequired,
                      };
                    })
                  }
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors ${
                    commercialDraft.freeListingEnabled
                      ? 'border-emerald-500 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'
                      : 'border-border text-muted-foreground'
                  }`}
                >
                  {commercialDraft.freeListingEnabled
                    ? 'Free-Listing Offer Enabled'
                    : 'Free-Listing Offer Off'}
                </button>
              </div>

              {/* Rule 3: Free-Listing Duration */}
              <div
                className={`rounded-2xl border p-4 space-y-3 ${
                  isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
                }`}
              >
                <span className="text-xs font-black uppercase tracking-wider block">
                  3. Free-Listing Duration (Months)
                </span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={commercialDraft.freeListingDurationMonths}
                  onChange={(e) =>
                    setCommercialDraft((prev) => ({
                      ...prev,
                      freeListingDurationMonths: Math.max(
                        1,
                        Math.min(24, Math.round(Number(e.target.value) || 1))
                      ),
                    }))
                  }
                  className={inputCls}
                />
                <div className="flex flex-wrap gap-1.5">
                  {[1, 3, 6, 12].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        setCommercialDraft((prev) => ({
                          ...prev,
                          freeListingDurationMonths: m,
                        }))
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        commercialDraft.freeListingDurationMonths === m
                          ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                          : 'border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {m} {m === 1 ? 'Month' : 'Months'}
                      {m === 3 ? ' (Default)' : ''}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Campaign Window & Public Messaging */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-border/60">
              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase tracking-wider">
                    Optional Campaign Date Window
                  </label>
                  {(commercialDraft.campaignStartDate || commercialDraft.campaignEndDate) && (
                    <button
                      type="button"
                      onClick={() =>
                        setCommercialDraft((prev) => ({
                          ...prev,
                          campaignStartDate: null,
                          campaignEndDate: null,
                        }))
                      }
                      className="text-[11px] font-bold text-red-500 hover:underline"
                    >
                      Clear Dates
                    </button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Leave blank to keep the free-listing campaign active immediately until you pause or restore subscriptions.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={commercialDraft.campaignStartDate || ''}
                      onChange={(e) =>
                        setCommercialDraft((prev) => ({
                          ...prev,
                          campaignStartDate: e.target.value || null,
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={commercialDraft.campaignEndDate || ''}
                      onChange={(e) =>
                        setCommercialDraft((prev) => ({
                          ...prev,
                          campaignEndDate: e.target.value || null,
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 pt-2 cursor-pointer text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={commercialDraft.allowSelfServiceActivation}
                    onChange={(e) =>
                      setCommercialDraft((prev) => ({
                        ...prev,
                        allowSelfServiceActivation: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 rounded accent-[#7C3AED]"
                  />
                  <span>Allow vendor activation links to self-activate free listings</span>
                </label>
              </div>

              <div className="lg:col-span-7 space-y-3">
                <label className="text-xs font-black uppercase tracking-wider block">
                  Public Campaign Messaging (Shown on /business)
                </label>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      Campaign Badge
                    </label>
                    <input
                      type="text"
                      value={commercialDraft.campaignTitle}
                      onChange={(e) =>
                        setCommercialDraft((prev) => ({
                          ...prev,
                          campaignTitle: e.target.value,
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      Offer Headline
                    </label>
                    <input
                      type="text"
                      value={commercialDraft.campaignHeadline}
                      onChange={(e) =>
                        setCommercialDraft((prev) => ({
                          ...prev,
                          campaignHeadline: e.target.value,
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                    Supporting Description
                  </label>
                  <textarea
                    rows={2}
                    value={commercialDraft.campaignDescription}
                    onChange={(e) =>
                      setCommercialDraft((prev) => ({
                        ...prev,
                        campaignDescription: e.target.value,
                      }))
                    }
                    className={`${inputCls} resize-none`}
                  />
                </div>
              </div>
            </div>

            {/* Subscription Plans & Pricing Table (Ready Whenever Subscriptions Resume) */}
            <div className="pt-6 mt-6 border-t border-border/60 space-y-4">
              <div>
                <h3
                  className="text-base font-black"
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  Subscription Plans, Pricing &amp; Durations
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Preserved and enforced server-side whenever paid subscriptions or renewals are active — no code changes needed to update prices.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {commercialDraft.plans.map((plan, idx) => (
                  <div
                    key={plan.id}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={plan.name}
                        onChange={(e) => updatePlanField(idx, { name: e.target.value })}
                        className="font-black text-sm bg-transparent border-b border-transparent focus:border-[#7C3AED] outline-none w-full"
                      />
                      <label className="flex items-center gap-1.5 text-[11px] font-bold shrink-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={plan.isActive}
                          onChange={(e) => updatePlanField(idx, { isActive: e.target.checked })}
                          className="accent-[#7C3AED]"
                        />
                        <span>Active</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                          Price (₦)
                        </label>
                        <input
                          type="number"
                          min={100}
                          value={plan.priceNgn}
                          onChange={(e) =>
                            updatePlanField(idx, { priceNgn: Number(e.target.value) })
                          }
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                          Duration (Days)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={730}
                          value={plan.durationDays}
                          onChange={(e) =>
                            updatePlanField(idx, { durationDays: Number(e.target.value) })
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                        Plan Summary
                      </label>
                      <input
                        type="text"
                        value={plan.description}
                        onChange={(e) => updatePlanField(idx, { description: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Save Bar */}
            <div className="pt-6 mt-6 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {savedCommercial.updatedByEmail
                  ? `Last saved by ${savedCommercial.updatedByEmail}${
                      savedCommercial.updatedAt
                        ? ` on ${new Date(savedCommercial.updatedAt).toLocaleString('en-NG')}`
                        : ''
                    }`
                  : 'Using safe default 3-month free-listing policy.'}
              </p>

              <div className="flex items-center gap-2.5">
                {commercialHasChanges && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setCommercialDraft(savedCommercial)}
                  >
                    Discard Draft
                  </Button>
                )}
                <Button
                  type="button"
                  variant="primary"
                  disabled={savingCommercial}
                  onClick={() => void handleSaveCommercialConfig()}
                  className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-black px-6"
                >
                  {savingCommercial ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" /> Validating &amp; Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 mr-2" /> Save Commercial Rules
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>

          {/* Commercial Configuration Audit Trail */}
          <Card className={`p-6 border ${cardSurface}`}>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-[#7C3AED] dark:text-[#FCD34D]" />
                <div>
                  <h3
                    className="text-base font-black"
                    style={isDark ? { color: '#FFFFFF' } : undefined}
                  >
                    Business Configuration Audit Trail
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Server-recorded log of who modified CalebDeck Business commercial rules and when.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refreshAuditTrail()}
                disabled={loadingAudit}
                className="text-xs"
              >
                {loadingAudit ? 'Refreshing...' : 'Refresh'}
              </Button>
            </div>

            {auditEntries.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center border border-dashed border-border rounded-xl">
                No manual commercial configuration changes recorded yet. Every save above will appear here with admin attribution.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {auditEntries.map((entry, idx) => (
                  <div
                    key={entry.id || idx}
                    className={`rounded-xl border p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50 border-gray-100'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-foreground">{entry.summary}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {entry.previousMode} → <span className="font-semibold">{entry.nextMode}</span>
                      </p>
                    </div>
                    <div className="text-left sm:text-right shrink-0 text-[11px] text-muted-foreground">
                      <p className="font-bold text-foreground">{entry.actorEmail}</p>
                      <p>
                        {entry.createdAt
                          ? new Date(entry.createdAt).toLocaleString('en-NG', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Just now'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          TAB 2: CALEBDECK FASHION STORE, WEEKLY BATCH & DELIVERY
      ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 'fashion' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Storefront Gate & Operating Hours */}
            <Card className={`p-6 border ${cardSurface} space-y-5`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2
                    className="text-lg font-black"
                    style={isDark ? { color: '#FFFFFF' } : undefined}
                  >
                    CalebDeck Fashion Storefront Gate
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Control store availability, operating hours, and campus flat delivery fees.
                  </p>
                </div>
                <Badge
                  variant={
                    isFashionAcceptingOrders && !isFashionComingSoon ? 'green' : 'amber'
                  }
                >
                  {!isFashionAcceptingOrders
                    ? 'Closed'
                    : isFashionComingSoon
                      ? 'Coming Soon Gate'
                      : 'Open'}
                </Badge>
              </div>

              <div className="flex gap-2.5">
                <Button
                  type="button"
                  variant={!isFashionAcceptingOrders ? 'primary' : 'danger'}
                  className="flex-1 text-xs font-bold"
                  onClick={handleToggleFashion}
                >
                  {!isFashionAcceptingOrders ? 'Open Fashion Store' : 'Pause Fashion Store'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 text-xs font-bold"
                  onClick={handleToggleFashionComingSoon}
                >
                  {isFashionComingSoon ? 'Remove Coming Soon' : 'Show Coming Soon'}
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Opening Hour (0–23)</label>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={fashionOpenHour}
                    onChange={(e) => setFashionOpenHour(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Closing Hour (1–24)</label>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={fashionCloseHour}
                    onChange={(e) => setFashionCloseHour(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Campus Delivery Fee (₦)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={fashionFees.fashionDeliveryFee}
                    onChange={(e) =>
                      setFashionFees({
                        ...fashionFees,
                        fashionDeliveryFee: Number(e.target.value),
                      })
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Delivery Agent Payout (₦)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={fashionFees.fashionRatePerDelivery}
                    onChange={(e) =>
                      setFashionFees({
                        ...fashionFees,
                        fashionRatePerDelivery: Number(e.target.value),
                      })
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold mb-1">
                  <MessageSquare className="w-3.5 h-3.5" /> Paused Storefront Notice
                </label>
                <textarea
                  rows={2}
                  value={fashionMessage}
                  onChange={(e) => setFashionMessage(e.target.value)}
                  className={`${inputCls} resize-none`}
                />
              </div>

              <Button
                type="button"
                variant="primary"
                onClick={handleSaveFashionHoursAndFees}
                className="w-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold"
              >
                Save Fashion Hours &amp; Campus Fees
              </Button>
            </Card>

            {/* Weekly Batch Cycle */}
            <Card className={`p-6 border ${cardSurface} space-y-5`}>
              <div>
                <h2
                  className="text-lg font-black"
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  Weekly Fashion Batch Schedule
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Configure the weekly order cutoff, arrival day, and customer delivery window.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Window Opens</label>
                  <select
                    value={fashionBatchConfig.orderWindowOpenDay}
                    onChange={(e) =>
                      setFashionBatchConfig({
                        ...fashionBatchConfig,
                        orderWindowOpenDay: Number(e.target.value),
                      })
                    }
                    className={inputCls}
                  >
                    <option value={1}>Monday</option>
                    <option value={2}>Tuesday</option>
                    <option value={3}>Wednesday</option>
                    <option value={4}>Thursday</option>
                    <option value={5}>Friday</option>
                    <option value={6}>Saturday</option>
                    <option value={7}>Sunday</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Window Closes</label>
                  <select
                    value={fashionBatchConfig.orderWindowCloseDay}
                    onChange={(e) =>
                      setFashionBatchConfig({
                        ...fashionBatchConfig,
                        orderWindowCloseDay: Number(e.target.value),
                      })
                    }
                    className={inputCls}
                  >
                    <option value={1}>Monday</option>
                    <option value={2}>Tuesday</option>
                    <option value={3}>Wednesday</option>
                    <option value={4}>Thursday</option>
                    <option value={5}>Friday</option>
                    <option value={6}>Saturday</option>
                    <option value={7}>Sunday</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Cutoff Hour (0–23)</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={fashionBatchConfig.orderWindowCloseHour}
                  onChange={(e) =>
                    setFashionBatchConfig({
                      ...fashionBatchConfig,
                      orderWindowCloseHour: Number(e.target.value),
                    })
                  }
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { key: 'arrivalDay', label: 'Arrival Day' },
                  { key: 'deliveryStartDay', label: 'Delivery Starts' },
                  { key: 'deliveryEndDay', label: 'Delivery Ends' },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block text-xs font-bold mb-1">{field.label}</label>
                    <select
                      value={(fashionBatchConfig as any)[field.key]}
                      onChange={(e) =>
                        setFashionBatchConfig({
                          ...fashionBatchConfig,
                          [field.key]: Number(e.target.value),
                        })
                      }
                      className={inputCls}
                    >
                      <option value={1}>Mon</option>
                      <option value={2}>Tue</option>
                      <option value={3}>Wed</option>
                      <option value={4}>Thu</option>
                      <option value={5}>Fri</option>
                      <option value={6}>Sat</option>
                      <option value={7}>Sun</option>
                    </select>
                  </div>
                ))}
              </div>

              <Button
                type="button"
                variant="primary"
                onClick={handleUpdateFashionBatch}
                className="w-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold"
              >
                Save Weekly Batch Cycle
              </Button>
            </Card>
          </div>

          {/* Lagos Non-Student Fashion Delivery Coverage */}
          <Card className={`p-6 border ${cardSurface}`}>
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
              <div>
                <h2
                  className="text-lg font-black"
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  Lagos Off-Campus Fashion Delivery Coverage
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Configure Lagos delivery zones and fee ranges for customers ordering outside campus.
                </p>
              </div>
              <Badge
                variant={
                  fashionDeliveryConfig.nonStudentDeliveryEnabled &&
                  fashionDeliveryConfig.pilotEnabled
                    ? 'green'
                    : 'gray'
                }
              >
                {fashionDeliveryConfig.nonStudentDeliveryEnabled &&
                fashionDeliveryConfig.pilotEnabled
                  ? 'Lagos Delivery Active'
                  : 'Lagos Delivery Off'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-5">
              <label
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-xs sm:text-sm font-bold cursor-pointer ${
                  isDark ? 'border-white/10' : 'border-gray-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={fashionDeliveryConfig.nonStudentDeliveryEnabled}
                  onChange={(e) =>
                    setFashionDeliveryConfig((prev) => ({
                      ...prev,
                      nonStudentDeliveryEnabled: e.target.checked,
                    }))
                  }
                  className="accent-[#7C3AED]"
                />
                Allow non-student Fashion delivery
              </label>

              <label
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-xs sm:text-sm font-bold cursor-pointer ${
                  isDark ? 'border-white/10' : 'border-gray-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={fashionDeliveryConfig.pilotEnabled}
                  onChange={(e) =>
                    setFashionDeliveryConfig((prev) => ({
                      ...prev,
                      pilotEnabled: e.target.checked,
                    }))
                  }
                  className="accent-[#7C3AED]"
                />
                Make Lagos delivery available at checkout
              </label>
            </div>

            {!fashionDeliveryConfig.seedVersion && (
              <Button
                variant="outline"
                onClick={handleSeedFashionDelivery}
                disabled={seedingFashionDelivery}
                className="mb-5 text-xs"
              >
                {seedingFashionDelivery
                  ? 'Seeding coverage...'
                  : 'Seed Initial Lagos Delivery Zones'}
              </Button>
            )}

            {(loadingFashionRequests || fashionDeliveryRequests.length > 0) && (
              <div
                className={`mb-5 rounded-2xl border p-4 ${
                  isDark
                    ? 'border-amber-500/30 bg-amber-500/10'
                    : 'border-amber-200 bg-amber-50'
                }`}
              >
                <h3 className="font-black text-xs uppercase tracking-wider mb-2">
                  Delivery Fee Requests Awaiting Review
                </h3>
                {loadingFashionRequests ? (
                  <p className="text-xs text-muted-foreground">Loading requests...</p>
                ) : (
                  fashionDeliveryRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-amber-500/20 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold">
                          {req.customerName} · {req.city} ({req.areaName})
                        </p>
                        <p className="text-muted-foreground">
                          Est. ₦{Number(req.estimatedMinFee).toLocaleString()}–₦
                          {Number(req.estimatedMaxFee).toLocaleString()} · {req.streetAddress}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleConfirmFashionRequest(req)}
                      >
                        Confirm Fee
                      </Button>
                    </div>
                  ))
                )}
              </div>
            )}

            <div className={`rounded-2xl border ${isDark ? 'border-white/10' : 'border-gray-200'}`}>
              <button
                type="button"
                onClick={() => setFashionCoverageOpen((o) => !o)}
                className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left"
              >
                <div>
                  <span className="block font-bold text-sm">Lagos Zones &amp; Area Fees</span>
                  <span className="block text-xs text-muted-foreground">
                    {fashionDeliveryConfig.zones.length} coverage zones configured
                  </span>
                </div>
                <ChevronDown
                  className={`w-5 h-5 transition-transform ${
                    fashionCoverageOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {fashionCoverageOpen && (
                <div className="space-y-4 border-t border-inherit p-4 max-h-[520px] overflow-y-auto">
                  {fashionDeliveryConfig.zones.map((zone, zoneIndex) => (
                    <div
                      key={zone.id}
                      className={`rounded-xl border p-4 space-y-2.5 ${
                        isDark ? 'border-white/10 bg-white/[0.02]' : 'border-gray-200 bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <input
                          value={zone.name}
                          onChange={(e) => updateFashionZone(zoneIndex, { name: e.target.value })}
                          className={inputCls}
                        />
                        <label className="flex items-center gap-1.5 text-xs font-bold shrink-0">
                          <input
                            type="checkbox"
                            checked={zone.enabled}
                            onChange={(e) =>
                              updateFashionZone(zoneIndex, { enabled: e.target.checked })
                            }
                          />
                          On
                        </label>
                      </div>

                      {zone.areas.map((area, areaIndex) => (
                        <div
                          key={area.id}
                          className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_110px_100px_100px_auto] gap-2 items-center"
                        >
                          <input
                            value={area.name}
                            onChange={(e) =>
                              setFashionDeliveryConfig((prev) => ({
                                ...prev,
                                zones: prev.zones.map((z, zi) =>
                                  zi !== zoneIndex
                                    ? z
                                    : {
                                        ...z,
                                        areas: z.areas.map((a, ai) =>
                                          ai === areaIndex ? { ...a, name: e.target.value } : a
                                        ),
                                      }
                                ),
                              }))
                            }
                            className={inputCls}
                          />
                          <select
                            value={area.pricingMode}
                            onChange={(e) =>
                              setFashionDeliveryConfig((prev) => ({
                                ...prev,
                                zones: prev.zones.map((z, zi) =>
                                  zi !== zoneIndex
                                    ? z
                                    : {
                                        ...z,
                                        areas: z.areas.map((a, ai) =>
                                          ai === areaIndex
                                            ? {
                                                ...a,
                                                pricingMode: e.target.value as 'FIXED' | 'RANGE',
                                              }
                                            : a
                                        ),
                                      }
                                ),
                              }))
                            }
                            className={inputCls}
                          >
                            <option value="FIXED">Fixed</option>
                            <option value="RANGE">Range</option>
                          </select>

                          {area.pricingMode === 'FIXED' ? (
                            <input
                              type="number"
                              min={1}
                              value={area.fixedFee || ''}
                              onChange={(e) =>
                                setFashionDeliveryConfig((prev) => ({
                                  ...prev,
                                  zones: prev.zones.map((z, zi) =>
                                    zi !== zoneIndex
                                      ? z
                                      : {
                                          ...z,
                                          areas: z.areas.map((a, ai) =>
                                            ai === areaIndex
                                              ? { ...a, fixedFee: Number(e.target.value) }
                                              : a
                                          ),
                                        }
                                  ),
                                }))
                              }
                              placeholder="Fee"
                              className={inputCls}
                            />
                          ) : (
                            <input
                              type="number"
                              min={1}
                              value={area.minFee || ''}
                              onChange={(e) =>
                                setFashionDeliveryConfig((prev) => ({
                                  ...prev,
                                  zones: prev.zones.map((z, zi) =>
                                    zi !== zoneIndex
                                      ? z
                                      : {
                                          ...z,
                                          areas: z.areas.map((a, ai) =>
                                            ai === areaIndex
                                              ? { ...a, minFee: Number(e.target.value) }
                                              : a
                                          ),
                                        }
                                  ),
                                }))
                              }
                              placeholder="Min"
                              className={inputCls}
                            />
                          )}

                          {area.pricingMode === 'RANGE' ? (
                            <input
                              type="number"
                              min={1}
                              value={area.maxFee || ''}
                              onChange={(e) =>
                                setFashionDeliveryConfig((prev) => ({
                                  ...prev,
                                  zones: prev.zones.map((z, zi) =>
                                    zi !== zoneIndex
                                      ? z
                                      : {
                                          ...z,
                                          areas: z.areas.map((a, ai) =>
                                            ai === areaIndex
                                              ? { ...a, maxFee: Number(e.target.value) }
                                              : a
                                          ),
                                        }
                                  ),
                                }))
                              }
                              placeholder="Max"
                              className={inputCls}
                            />
                          ) : (
                            <span className="hidden lg:block" />
                          )}

                          <label className="flex items-center gap-1.5 text-xs font-bold">
                            <input
                              type="checkbox"
                              checked={area.enabled}
                              onChange={(e) =>
                                setFashionDeliveryConfig((prev) => ({
                                  ...prev,
                                  zones: prev.zones.map((z, zi) =>
                                    zi !== zoneIndex
                                      ? z
                                      : {
                                          ...z,
                                          areas: z.areas.map((a, ai) =>
                                            ai === areaIndex
                                              ? { ...a, enabled: e.target.checked }
                                              : a
                                          ),
                                        }
                                  ),
                                }))
                              }
                            />
                            Active
                          </label>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {fashionDeliveryConfig.zones.length > 0 && (
              <Button
                type="button"
                variant="primary"
                onClick={handleSaveFashionDelivery}
                disabled={savingFashionDelivery || !fashionDeliveryHasChanges}
                className="w-full mt-5 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold"
              >
                {savingFashionDelivery
                  ? 'Saving Lagos Coverage...'
                  : fashionDeliveryHasChanges
                    ? 'Save Lagos Delivery Settings'
                    : 'Lagos Delivery Settings Saved'}
              </Button>
            )}
          </Card>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          TAB 3: CAMPUS HOSTELS & COLLECTION RULES
      ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 'hostels' && (
        <Card className={`p-6 border ${cardSurface} space-y-5`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2
                className="text-lg font-black"
                style={isDark ? { color: '#FFFFFF' } : undefined}
              >
                Campus Hostels &amp; Collection Rules
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Configure campus delivery halls, external pickup points, and mandatory student checkout acknowledgements.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleOpenAddHostel}
              className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold self-start sm:self-auto"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Add Campus Hostel
            </Button>
          </div>

          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={hostelSearchQuery}
                onChange={(e) => setHostelSearchQuery(e.target.value)}
                placeholder="Search hostel name, ID, or pickup point..."
                className={`${inputCls} pl-9`}
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs font-bold overflow-x-auto">
              {(
                [
                  { id: 'ALL', label: `All (${hostels.length})` },
                  {
                    id: 'ACTIVE',
                    label: `Active (${hostels.filter((h) => h.isActive !== false).length})`,
                  },
                  {
                    id: 'DISABLED',
                    label: `Disabled (${hostels.filter((h) => h.isActive === false).length})`,
                  },
                  {
                    id: 'ACK',
                    label: `Restricted (${
                      hostels.filter((h) => Boolean(h.requiresAcknowledgement)).length
                    })`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHostelFilterTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap border ${
                    hostelFilterTab === tab.id
                      ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                      : 'border-border text-muted-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[540px] overflow-y-auto pr-1">
            {filteredHostels.map((hostel) => {
              const isActive = hostel.isActive !== false;
              const isBusy = hostelActionId === hostel.id;
              return (
                <div
                  key={hostel.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                    isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
                  } ${!isActive ? 'opacity-70' : ''}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-black text-sm">{hostel.name}</h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted">
                          {hostel.id}
                        </span>
                      </div>
                      <Badge variant={isActive ? 'green' : 'gray'} className="text-[10px]">
                        {isActive ? 'Active' : 'Disabled'}
                      </Badge>
                    </div>

                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                      <span>{hostel.pickupPoint || 'Front of hostel'}</span>
                    </p>

                    {hostel.requiresAcknowledgement && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-300 font-semibold">
                        Checkout Acknowledgement Required
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-border/60">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleToggleHostelActive(hostel)}
                      className="text-xs"
                    >
                      {isActive ? 'Disable' : 'Enable'}
                    </Button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditHostel(hostel)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#7C3AED]/12 text-[#7C3AED] dark:text-[#DDD6FE] text-xs font-bold"
                      >
                        Edit Rules
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveHostel(hostel)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          TAB 4: ANNOUNCEMENTS, PROMO BANNERS & EMERGENCY GATE
      ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 'banners' && (
        <div className="space-y-6">
          <AdminAnnouncementsCard />

          {/* Promo Carousel Slides */}
          <Card className={`p-6 border ${cardSurface} space-y-5`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2
                  className="text-lg font-black"
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  Signed-In Home Promo Carousel
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Manage featured hero banners shown inside the signed-in i-CON app experience.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setSlideDraft(createEmptySlide());
                  setEditingSlideId(null);
                  setIsAddingSlide(true);
                }}
                className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4 mr-1.5" /> Add Promo Slide
              </Button>
            </div>

            {promoSlides.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center border border-dashed border-border rounded-xl">
                No custom promo banners saved — default Fashion, Business, and Caleb Life slides are active.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {promoSlides.map((slide, idx) => {
                  const isActive = slide.isActive !== false;
                  return (
                    <div
                      key={slide.id || idx}
                      className={`rounded-2xl border overflow-hidden flex flex-col justify-between ${
                        isDark ? 'border-white/10 bg-white/[0.02]' : 'border-gray-200 bg-white'
                      }`}
                    >
                      <div
                        className={`p-5 relative overflow-hidden bg-gradient-to-r ${
                          slide.gradient || 'from-[#5B21B6] to-[#7C3AED]'
                        } text-white min-h-[132px] flex flex-col justify-between`}
                      >
                        {slide.bgImage && (
                          <div
                            className="absolute inset-0 bg-cover bg-center opacity-30"
                            style={{ backgroundImage: `url(${slide.bgImage})` }}
                          />
                        )}
                        <div className="relative z-10 flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black uppercase">
                            {slide.badge || 'PROMO'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isActive ? 'bg-emerald-500 text-white' : 'bg-black/60 text-white/70'
                            }`}
                          >
                            {isActive ? 'Active' : 'Disabled'}
                          </span>
                        </div>
                        <div className="relative z-10 mt-2">
                          <h4
                            className="font-black text-base truncate text-white"
                            style={{ color: '#FFFFFF' }}
                          >
                            {slide.title}
                          </h4>
                          <p className="text-xs text-white/85 line-clamp-2 mt-0.5">
                            {slide.tagline}
                          </p>
                        </div>
                      </div>

                      <div className="p-3 flex items-center justify-between gap-2 border-t border-border/60">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const next = [...promoSlides];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              void handleSavePromoSlidesToDB(next);
                            }}
                            className="p-1.5 rounded-lg border border-border disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === promoSlides.length - 1}
                            onClick={() => {
                              const next = [...promoSlides];
                              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                              void handleSavePromoSlidesToDB(next);
                            }}
                            className="p-1.5 rounded-lg border border-border disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const updated = promoSlides.map((s) =>
                                s.id === slide.id ? { ...s, isActive: !isActive } : s
                              );
                              void handleSavePromoSlidesToDB(updated);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-border text-xs font-bold"
                          >
                            {isActive ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSlideDraft({ ...slide });
                              setEditingSlideId(slide.id);
                              setIsAddingSlide(true);
                            }}
                            className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-500/10"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Delete this promo banner?')) {
                                void handleSavePromoSlidesToDB(
                                  promoSlides.filter((s) => s.id !== slide.id)
                                );
                              }
                            }}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Global Emergency Maintenance Gate */}
          <Card className={`p-6 border ${cardSurface} space-y-4`}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h2
                    className="text-base font-black"
                    style={isDark ? { color: '#FFFFFF' } : undefined}
                  >
                    Emergency Platform Maintenance Gate
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Temporarily display a global maintenance notice across student routes during major upgrades.
                  </p>
                </div>
              </div>
              <Badge variant={isAcceptingOrders ? 'green' : 'amber'}>
                {isAcceptingOrders ? 'Platform Online' : 'Maintenance Active'}
              </Badge>
            </div>

            <textarea
              rows={2}
              value={globalMessage}
              onChange={(e) => setGlobalMessage(e.target.value)}
              className={`${inputCls} resize-none`}
            />

            <div className="flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  updatePlatformSettings({
                    globalClosedMessage: globalMessage.trim() || CLOSED_MESSAGES.global[0],
                  }).then(() => toast.success('Maintenance message saved.'))
                }
              >
                Save Message
              </Button>
              <Button
                type="button"
                variant={isAcceptingOrders ? 'danger' : 'primary'}
                size="sm"
                onClick={handleToggleGlobalMaintenance}
              >
                {isAcceptingOrders ? 'Activate Maintenance Mode' : 'Resume Platform'}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* PROMO SLIDE MODAL */}
      {isAddingSlide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div
            className={`w-full max-w-lg rounded-3xl p-6 shadow-2xl border max-h-[90vh] overflow-y-auto space-y-4 ${
              isDark ? 'bg-[#181326] border-white/15 text-white' : 'bg-white border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="text-lg font-black">
                {editingSlideId ? 'Edit Promo Banner' : 'New Promo Banner'}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddingSlide(false)}
                className="p-1.5 rounded-full hover:bg-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Badge</label>
                <input
                  value={slideDraft.badge}
                  onChange={(e) => setSlideDraft((p) => ({ ...p, badge: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Title *</label>
                <input
                  value={slideDraft.title}
                  onChange={(e) => setSlideDraft((p) => ({ ...p, title: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Tagline</label>
              <textarea
                rows={2}
                value={slideDraft.tagline}
                onChange={(e) => setSlideDraft((p) => ({ ...p, tagline: e.target.value }))}
                className={`${inputCls} resize-none`}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Destination</label>
                <select
                  value={slideDraft.destination || 'CUSTOM'}
                  onChange={(e) => {
                    const destination = e.target.value as PromoSlide['destination'];
                    const links: Record<string, string> = {
                      FASHION: '/fashion',
                      CAMPUS_BRAND: '/#campus-brand-section',
                    };
                    setSlideDraft((p) => ({
                      ...p,
                      destination,
                      link: links[destination || ''] || p.link,
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="FASHION">CalebDeck Fashion (/fashion)</option>
                  <option value="CAMPUS_BRAND">Campus Brands Section</option>
                  <option value="CUSTOM">Custom Path (e.g. /business or /caleb-life)</option>
                </select>
                {(slideDraft.destination || 'CUSTOM') === 'CUSTOM' && (
                  <input
                    value={slideDraft.link}
                    onChange={(e) => setSlideDraft((p) => ({ ...p, link: e.target.value }))}
                    placeholder="/business or /caleb-life"
                    className={`${inputCls} mt-2`}
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Button Text</label>
                <input
                  value={slideDraft.buttonText}
                  onChange={(e) => setSlideDraft((p) => ({ ...p, buttonText: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Gradient Theme</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {GRADIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => setSlideDraft((p) => ({ ...p, gradient: preset.value }))}
                    className={`p-2 rounded-xl border text-xs font-bold flex items-center justify-between ${
                      slideDraft.gradient === preset.value
                        ? 'border-[#7C3AED] bg-[#7C3AED]/15'
                        : 'border-border'
                    }`}
                  >
                    <span className="truncate">{preset.name}</span>
                    <span className={`w-3.5 h-3.5 rounded-full bg-gradient-to-r ${preset.value}`} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1.5">Background Image (Optional)</label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border px-4 py-3 text-xs font-bold hover:bg-muted">
                {uploadingBannerImage ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                {uploadingBannerImage
                  ? `Uploading ${bannerUploadProgress}%`
                  : slideDraft.bgImage
                    ? 'Replace Image'
                    : 'Upload Image'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingBannerImage}
                  onChange={(e) => void handleBannerImageUpload(e.target.files?.[0])}
                />
              </label>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-border">
              <Button variant="ghost" onClick={() => setIsAddingSlide(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={savingPromos}
                onClick={() => {
                  if (!slideDraft.title.trim()) {
                    toast.error('Enter a banner title.');
                    return;
                  }
                  const next = editingSlideId
                    ? promoSlides.map((s) => (s.id === editingSlideId ? slideDraft : s))
                    : [...promoSlides, slideDraft];
                  void handleSavePromoSlidesToDB(next);
                  setIsAddingSlide(false);
                  setEditingSlideId(null);
                }}
                className="bg-[#7C3AED] text-white font-bold"
              >
                {editingSlideId ? 'Save Banner' : 'Create Banner'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* HOSTEL MODAL */}
      {isHostelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
          <div
            className={`w-full max-w-xl rounded-3xl p-6 shadow-2xl border max-h-[90vh] overflow-y-auto space-y-4 ${
              isDark ? 'bg-[#181326] border-white/15 text-white' : 'bg-white border-gray-200'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="text-lg font-black">
                {editingHostelId ? `Edit ${hostelDraft.name}` : 'Add Campus Hostel'}
              </h3>
              <button
                type="button"
                onClick={() => setIsHostelModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Display Name *</label>
                <input
                  value={hostelDraft.name}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setHostelDraft((prev) => ({
                      ...prev,
                      name: nextName,
                      id: editingHostelId ? prev.id : slugifyHostelId(nextName),
                    }));
                  }}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Hostel ID</label>
                <input
                  value={hostelDraft.id || slugifyHostelId(hostelDraft.name)}
                  disabled={Boolean(editingHostelId)}
                  onChange={(e) =>
                    setHostelDraft((prev) => ({ ...prev, id: slugifyHostelId(e.target.value) }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Designated Pickup Point *</label>
              <input
                value={hostelDraft.pickupPoint}
                onChange={(e) =>
                  setHostelDraft((prev) => ({ ...prev, pickupPoint: e.target.value }))
                }
                className={inputCls}
              />
            </div>

            <div className="rounded-2xl border border-border p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Mandatory Checkout Acknowledgement
                </span>
                <button
                  type="button"
                  onClick={() =>
                    hostelDraft.requiresAcknowledgement
                      ? applyHostelRulePreset('NONE')
                      : applyHostelRulePreset('DOWNSTAIRS_COLLECTION')
                  }
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    hostelDraft.requiresAcknowledgement
                      ? 'bg-amber-500 text-black'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {hostelDraft.requiresAcknowledgement ? 'Required' : 'Not Required'}
                </button>
              </div>

              {hostelDraft.requiresAcknowledgement && (
                <div className="space-y-3 pt-2 border-t border-border">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['DOWNSTAIRS_COLLECTION', 'Downstairs Collection'],
                        ['FEMALE_HOSTEL_PICKUP', 'External Pickup'],
                        ['CUSTOM', 'Custom Rule'],
                      ] as const
                    ).map(([preset, label]) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => applyHostelRulePreset(preset)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          hostelDraft.ruleType === preset
                            ? 'border-amber-500 bg-amber-500/15'
                            : 'border-border'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <input
                    value={hostelDraft.acknowledgementTitle}
                    onChange={(e) =>
                      setHostelDraft((prev) => ({
                        ...prev,
                        acknowledgementTitle: e.target.value,
                      }))
                    }
                    placeholder="Notice Title"
                    className={inputCls}
                  />
                  <textarea
                    rows={2}
                    value={hostelDraft.acknowledgementMessage}
                    onChange={(e) =>
                      setHostelDraft((prev) => ({
                        ...prev,
                        acknowledgementMessage: e.target.value,
                      }))
                    }
                    placeholder="Checkout Restriction Message"
                    className={`${inputCls} resize-none`}
                  />
                  <input
                    value={hostelDraft.acknowledgementCheckboxLabel}
                    onChange={(e) =>
                      setHostelDraft((prev) => ({
                        ...prev,
                        acknowledgementCheckboxLabel: e.target.value,
                      }))
                    }
                    placeholder="Confirmation Checkbox Label"
                    className={inputCls}
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-border">
              <Button variant="ghost" onClick={() => setIsHostelModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={savingHostel}
                onClick={handleSaveHostelDraft}
                className="bg-[#7C3AED] text-white font-bold"
              >
                {savingHostel ? 'Saving...' : 'Save Hostel'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
