import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { format, isToday, isYesterday } from 'date-fns';
import {
  ArrowRight,
  ArrowUpRight,
  Archive,
  CalendarClock,
  Gamepad2,
  Gift,
  Package,
  Settings,
  Shirt,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { Card } from '../../components/design-system/Card';
import { Badge } from '../../components/design-system/Badge';
import { Button } from '../../components/design-system/Button';
import { db } from '../../../services/firebase';
import {
  getRecentOrderHistory,
  subscribeToAllOrders,
  subscribeToPlatformSettings,
  PlatformSettings,
} from '../../../services/db';
import { subscribeToFashionItems, FashionItem } from '../../../services/fashion';
import {
  DEFAULT_FASHION_BATCH_CONFIG,
  formatArrivalDate,
  formatFashionCountdown,
  getFashionBatchState,
} from '../../../services/fashionBatch';
import {
  BusinessProduct,
  BusinessReferral,
  BusinessVendor,
  subscribeToAllReferrals,
  subscribeToBusinessProducts,
  subscribeToBusinessVendors,
} from '../../../services/business';
import {
  describeCommercialMode,
  evaluateVendorEntitlement,
  normalizeBusinessCommercialConfig,
} from '../../../services/businessModel';
import { resolveOrderVertical } from '../../../services/orderVertical';
import { PRODUCTS_CONFIG } from '../../../config/brand';
import { useTheme } from '../../../context/ThemeContext';

const ACTIVE_ORDER_STATUSES = new Set([
  'PAID',
  'ORDER_PLACED',
  'BATCH_ACTIVE',
  'BATCH_CLOSED',
  'CONSOLIDATED',
  'CONSOLIDATING',
  'PROCUREMENT',
  'PROCUREMENT_IN_PROGRESS',
  'ARRIVING_AT_CAMPUS',
  'READY_FOR_DELIVERY',
  'OUT_FOR_DELIVERY',
  'ON_THE_WAY',
  'DELIVERED',
]);

export default function AdminDashboard() {
  const { adminTheme } = useTheme();
  const isDark = adminTheme === 'dark';

  const [todayOrders, setTodayOrders] = useState<any[]>([]);
  const [recentHistory, setRecentHistory] = useState<any[]>([]);
  const [fashionItems, setFashionItems] = useState<FashionItem[]>([]);
  const [vendors, setVendors] = useState<BusinessVendor[]>([]);
  const [businessProducts, setBusinessProducts] = useState<BusinessProduct[]>([]);
  const [referrals, setReferrals] = useState<BusinessReferral[]>([]);
  const [userStats, setUserStats] = useState({ count: 0, totalWallet: 0 });
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let resolved = 0;
    const markReady = () => {
      resolved++;
      if (resolved >= 3) setLoading(false);
    };

    const unsubToday = subscribeToAllOrders((data) => {
      setTodayOrders(data);
      markReady();
    });
    const unsubFashion = subscribeToFashionItems((items) => {
      setFashionItems(items);
      markReady();
    });
    const unsubVendors = subscribeToBusinessVendors((list) => {
      setVendors(list);
      markReady();
    });
    const unsubBizProds = subscribeToBusinessProducts(setBusinessProducts);
    const unsubRefs = subscribeToAllReferrals(setReferrals);
    const unsubPlatform = subscribeToPlatformSettings(setPlatformSettings);

    const unsubUsers = onSnapshot(
      query(collection(db, 'users')),
      (snap) => {
        let walletSum = 0;
        snap.forEach((d) => {
          walletSum += Number(d.data()?.walletBalance || 0);
        });
        setUserStats({ count: snap.size, totalWallet: walletSum });
      },
      () => {}
    );

    getRecentOrderHistory(30, 200)
      .then((hist) => setRecentHistory(hist))
      .catch(() => setRecentHistory([]));

    return () => {
      unsubToday();
      unsubFashion();
      unsubVendors();
      unsubBizProds();
      unsubRefs();
      unsubPlatform();
      unsubUsers();
    };
  }, []);

  const parseDate = (d: any): Date | null => {
    if (!d) return null;
    if (typeof d.toDate === 'function') return d.toDate();
    if (typeof d.seconds === 'number') return new Date(d.seconds * 1000);
    const parsed = new Date(d);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const formatOrderTime = (d: any) => {
    const date = parseDate(d);
    if (!date) return '—';
    if (isToday(date)) return `Today, ${format(date, 'h:mm a')}`;
    if (isYesterday(date)) return `Yesterday, ${format(date, 'h:mm a')}`;
    return format(date, 'MMM d, h:mm a');
  };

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

  const batchState = useMemo(
    () =>
      getFashionBatchState(
        platformSettings?.fashionBatchConfig || DEFAULT_FASHION_BATCH_CONFIG
      ),
    [platformSettings?.fashionBatchConfig]
  );

  // Merge today's realtime orders + 30-day history strictly for active FASHION vertical
  const fashionOrders = useMemo(() => {
    const byId = new Map<string, any>();
    [...recentHistory, ...todayOrders].forEach((o) => {
      if (!o || resolveOrderVertical(o) !== 'FASHION') return;
      if (!ACTIVE_ORDER_STATUSES.has(String(o.status || '').toUpperCase())) return;
      byId.set(o.id || o.orderId, o);
    });
    return Array.from(byId.values()).sort((a, b) => {
      const da = parseDate(a.createdAt)?.getTime() || 0;
      const dbTime = parseDate(b.createdAt)?.getTime() || 0;
      return dbTime - da;
    });
  }, [recentHistory, todayOrders]);

  const pendingFashionOrders = useMemo(
    () => fashionOrders.filter((o) => o.status !== 'DELIVERED'),
    [fashionOrders]
  );

  const fashionRevenue30d = useMemo(
    () =>
      fashionOrders.reduce(
        (sum, o) => sum + Number(o.totalAmount ?? o.total ?? o.amount ?? 0),
        0
      ),
    [fashionOrders]
  );

  const inStockFashionCount = useMemo(
    () => fashionItems.filter((i) => i.inStock).length,
    [fashionItems]
  );

  const vendorEntitlements = useMemo(() => {
    const now = new Date();
    return vendors.map((v) => ({
      vendor: v,
      entitlement: evaluateVendorEntitlement(v, commercialConfig, now),
    }));
  }, [vendors, commercialConfig]);

  const activeVendorsCount = useMemo(
    () => vendorEntitlements.filter((v) => v.entitlement.isListingActive).length,
    [vendorEntitlements]
  );

  const activeVendorIdSet = useMemo(
    () =>
      new Set(
        vendorEntitlements
          .filter((v) => v.entitlement.isListingActive)
          .map((v) => v.vendor.id)
      ),
    [vendorEntitlements]
  );

  const liveBusinessProductsCount = useMemo(
    () =>
      businessProducts.filter((p) => p.inStock !== false && activeVendorIdSet.has(p.vendorId))
        .length,
    [businessProducts, activeVendorIdSet]
  );

  const thisMonthReferrals = useMemo(() => {
    const now = new Date();
    return referrals.filter((r) => {
      const d = parseDate(r.timestamp);
      return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }, [referrals]);

  const refsByVendor = useMemo(() => {
    const map = new Map<string, number>();
    thisMonthReferrals.forEach((r) => {
      map.set(r.vendorId, (map.get(r.vendorId) || 0) + 1);
    });
    return map;
  }, [thisMonthReferrals]);

  const isFashionStoreOpen =
    platformSettings?.isFashionAcceptingOrders !== false &&
    platformSettings?.isFashionComingSoon !== true;

  if (loading) {
    return (
      <AdminLayout title="Command Overview">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={`h-32 rounded-2xl border ${
                isDark ? 'bg-white/[0.04] border-white/10' : 'bg-white border-gray-200'
              }`}
            />
          ))}
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Command Overview"
      actions={
        <>
          <Link to="/admin/settings">
            <Button variant="outline" size="sm" className="text-xs font-bold">
              <Settings className="w-3.5 h-3.5 mr-1.5" />
              Business &amp; Platform Config
            </Button>
          </Link>
        </>
      }
    >
      {/* 1. Ecosystem Pillar Pulse Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pillar 01: CalebDeck Fashion */}
        <div
          className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/15 text-[#7C3AED] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
                <Shirt className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#7C3AED] dark:text-[#C4B5FD]">
                  01 · Active Storefront
                </p>
                <h2
                  className="text-base font-black"
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  {PRODUCTS_CONFIG.fashion.name}
                </h2>
              </div>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                isFashionStoreOpen
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
              }`}
            >
              {isFashionStoreOpen ? 'Store Open' : 'Store Paused'}
            </span>
          </div>

          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
              isDark ? 'bg-white/[0.04]' : 'bg-gray-50'
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold truncate">
              <CalendarClock className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#FCD34D] shrink-0" />
              {batchState.isOpen
                ? `Batch closes in ${formatFashionCountdown(batchState)}`
                : `Next batch opens ${batchState.nextOpenDate.toLocaleDateString('en-US', {
                    weekday: 'short',
                  })}`}
            </span>
            <span className="text-[11px] opacity-70 shrink-0">
              Arrives {formatArrivalDate(batchState.expectedArrivalDate)}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs font-bold pt-1">
            <Link
              to="/admin/fashion/orders"
              className="text-[#7C3AED] dark:text-[#C4B5FD] hover:underline inline-flex items-center gap-1"
            >
              Manage Orders ({pendingFashionOrders.length} active) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/admin/fashion"
              className={`hover:underline ${isDark ? 'text-white/65' : 'text-gray-600'}`}
            >
              Catalog ({inStockFashionCount})
            </Link>
          </div>
        </div>

        {/* Pillar 02: CalebDeck Business */}
        <div
          className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
            isDark
              ? 'bg-[#161124] border-[#7C3AED]/30'
              : 'bg-white border-[#7C3AED]/25 shadow-xs'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FCD34D]/20 text-amber-700 dark:text-[#FCD34D] flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-700 dark:text-[#FCD34D]">
                  02 · Active Marketplace
                </p>
                <h2
                  className="text-base font-black"
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  {PRODUCTS_CONFIG.business.name}
                </h2>
              </div>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                !commercialConfig.subscriptionRequired
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-[#7C3AED]/15 text-[#7C3AED] dark:text-[#C4B5FD]'
              }`}
            >
              {!commercialConfig.subscriptionRequired ? 'Free Campaign' : 'Paid Plans'}
            </span>
          </div>

          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
              isDark ? 'bg-white/[0.04]' : 'bg-amber-50/70'
            }`}
          >
            <span className="flex items-center gap-1.5 font-bold truncate">
              <Gift className="w-3.5 h-3.5 text-amber-600 dark:text-[#FCD34D] shrink-0" />
              {commercialMode.shortLabel}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs font-bold pt-1">
            <Link
              to="/admin/business"
              className="text-[#7C3AED] dark:text-[#FCD34D] hover:underline inline-flex items-center gap-1"
            >
              Manage Vendors ({activeVendorsCount}/{vendors.length}) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/admin/settings"
              className={`hover:underline ${isDark ? 'text-white/65' : 'text-gray-600'}`}
            >
              Edit Rules
            </Link>
          </div>
        </div>

        {/* Pillar 03: Caleb Life (Pre-Release Visibility — Never Presented as Live) */}
        <div
          className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
            isDark ? 'bg-[#120E1D] border-white/10' : 'bg-gray-50/90 border-gray-200/90'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Gamepad2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">
                  03 · Upcoming Product
                </p>
                <h2
                  className="text-base font-black"
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  {PRODUCTS_CONFIG.gaming.name}
                </h2>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/10 border border-current/15 text-gray-600 dark:text-white/75">
              In Development
            </span>
          </div>

          <p className={`text-xs leading-relaxed ${isDark ? 'text-white/60' : 'text-gray-600'}`}>
            Pre-release social gaming world currently in active development. Public preview tab is live at{' '}
            <code className="font-mono text-[11px]">/caleb-life</code> and clearly marked non-playable.
          </p>

          <div className="flex items-center justify-between text-xs font-bold pt-1">
            <Link
              to="/caleb-life"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:underline text-emerald-600 dark:text-emerald-400"
            >
              View Public Teaser <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <span className={`text-[11px] font-medium ${isDark ? 'text-white/40' : 'text-gray-400'}`}>
              Not Yet Launched
            </span>
          </div>
        </div>
      </div>

      {/* 2. Key Operational Metrics (Real Live Data Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card
          className={`p-5 border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                isDark ? 'text-white/55' : 'text-gray-500'
              }`}
            >
              Fashion Orders (30d)
            </span>
            <ShoppingBag className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <p className="text-3xl font-black tracking-tight">{fashionOrders.length}</p>
          <p className={`text-xs mt-1.5 ${isDark ? 'text-white/55' : 'text-gray-500'}`}>
            ₦{fashionRevenue30d.toLocaleString()} gross · {pendingFashionOrders.length} in pipeline
          </p>
        </Card>

        <Card
          className={`p-5 border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                isDark ? 'text-white/55' : 'text-gray-500'
              }`}
            >
              Business Vendors
            </span>
            <Store className="w-4 h-4 text-[#FCD34D]" />
          </div>
          <p className="text-3xl font-black tracking-tight">
            {activeVendorsCount}
            <span className="text-base font-bold opacity-50"> / {vendors.length}</span>
          </p>
          <p className={`text-xs mt-1.5 ${isDark ? 'text-white/55' : 'text-gray-500'}`}>
            {liveBusinessProductsCount} live listings ({businessProducts.length} total catalog)
          </p>
        </Card>

        <Card
          className={`p-5 border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                isDark ? 'text-white/55' : 'text-gray-500'
              }`}
            >
              Vendor Buyer Taps
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-black tracking-tight">{thisMonthReferrals.length}</p>
          <p className={`text-xs mt-1.5 ${isDark ? 'text-white/55' : 'text-gray-500'}`}>
            WhatsApp leads this month ({referrals.length} all-time)
          </p>
        </Card>

        <Card
          className={`p-5 border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                isDark ? 'text-white/55' : 'text-gray-500'
              }`}
            >
              i-CON Accounts
            </span>
            <Users className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <p className="text-3xl font-black tracking-tight">
            {userStats.count.toLocaleString()}
          </p>
          <p className={`text-xs mt-1.5 ${isDark ? 'text-white/55' : 'text-gray-500'}`}>
            ₦{Math.round(userStats.totalWallet).toLocaleString()} aggregate wallet balances
          </p>
        </Card>
      </div>

      {/* 3. Two-Column Operational Workbenches */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Recent Fashion Orders Workbench */}
        <Card
          className={`lg:col-span-7 p-0 overflow-hidden border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <div
            className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
              isDark ? 'border-white/10' : 'border-gray-100'
            }`}
          >
            <div>
              <h2
                className="text-base font-black"
                style={isDark ? { color: '#FFFFFF' } : undefined}
              >
                Recent Fashion Orders
              </h2>
              <p className={`text-xs ${isDark ? 'text-white/55' : 'text-gray-500'}`}>
                Latest CalebDeck Fashion orders across the 30-day fulfillment window
              </p>
            </div>
            <Link
              to="/admin/fashion/orders"
              className="text-xs font-bold text-[#7C3AED] dark:text-[#C4B5FD] hover:underline shrink-0"
            >
              Open Fulfillment →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr
                  className={`border-b text-[10px] font-black uppercase tracking-[0.16em] ${
                    isDark
                      ? 'border-white/10 text-white/45 bg-white/[0.02]'
                      : 'border-gray-100 text-gray-400 bg-gray-50/60'
                  }`}
                >
                  <th className="py-3 px-5">Order</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Placed</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-white/10' : 'divide-gray-100'}`}>
                {fashionOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className={`py-12 px-6 text-center text-xs font-medium ${
                        isDark ? 'text-white/45' : 'text-gray-400'
                      }`}
                    >
                      <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      No CalebDeck Fashion orders recorded in the last 30 days.
                    </td>
                  </tr>
                ) : (
                  fashionOrders.slice(0, 8).map((order) => {
                    const count = (order.items || []).reduce(
                      (sum: number, it: any) => sum + (Number(it.quantity) || 1),
                      0
                    );
                    const amount = Number(order.totalAmount ?? order.total ?? 0);
                    return (
                      <tr
                        key={order.id || order.orderId}
                        className={isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-gray-50/80'}
                      >
                        <td className="py-3.5 px-5 font-mono text-xs font-bold">
                          {order.orderId || order.id?.slice(0, 8)}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-xs truncate max-w-[140px]">
                          {order.fullName || order.studentName || 'Customer'}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          {count} pc{count === 1 ? '' : 's'}
                        </td>
                        <td className="py-3.5 px-4 font-black text-xs">
                          ₦{amount.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge
                            variant={
                              order.status === 'DELIVERED'
                                ? 'green'
                                : order.status === 'READY_FOR_DELIVERY' ||
                                    order.status === 'OUT_FOR_DELIVERY'
                                  ? 'purple'
                                  : 'gold'
                            }
                            className="text-[9px] uppercase font-black tracking-wider px-2 py-0.5"
                          >
                            {String(order.status || 'PAID')
                              .toLowerCase()
                              .replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td
                          className={`py-3.5 px-5 text-right text-[11px] whitespace-nowrap ${
                            isDark ? 'text-white/50' : 'text-gray-500'
                          }`}
                        >
                          {formatOrderTime(order.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Right: CalebDeck Business Commercial & Vendor Pulse */}
        <Card
          className={`lg:col-span-5 p-0 overflow-hidden border ${
            isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
          }`}
        >
          <div
            className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
              isDark ? 'border-white/10' : 'border-gray-100'
            }`}
          >
            <div>
              <h2
                className="text-base font-black"
                style={isDark ? { color: '#FFFFFF' } : undefined}
              >
                Business Vendor Pulse
              </h2>
              <p className={`text-xs ${isDark ? 'text-white/55' : 'text-gray-500'}`}>
                Entitlement status &amp; monthly WhatsApp referral performance
              </p>
            </div>
            <Link
              to="/admin/business"
              className="text-xs font-bold text-[#7C3AED] dark:text-[#FCD34D] hover:underline shrink-0"
            >
              All Vendors →
            </Link>
          </div>

          <div className="p-4 space-y-3">
            {vendorEntitlements.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Store className="w-8 h-8 mx-auto opacity-30" />
                <p className={`text-xs font-medium ${isDark ? 'text-white/50' : 'text-gray-500'}`}>
                  No student vendors onboarded yet.
                </p>
                <Link to="/admin/business">
                  <Button size="sm" variant="primary" className="mt-2 text-xs">
                    Onboard First Vendor
                  </Button>
                </Link>
              </div>
            ) : (
              vendorEntitlements.slice(0, 6).map(({ vendor, entitlement }) => {
                const taps = refsByVendor.get(vendor.id) || 0;
                return (
                  <div
                    key={vendor.id}
                    className={`rounded-xl border px-3.5 py-3 flex items-center justify-between gap-3 ${
                      isDark
                        ? 'bg-white/[0.03] border-white/10'
                        : 'bg-gray-50/70 border-gray-200/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-xs sm:text-sm truncate">{vendor.businessName}</p>
                      <p
                        className={`text-[11px] truncate ${
                          isDark ? 'text-white/50' : 'text-gray-500'
                        }`}
                      >
                        {vendor.category || 'Campus Brand'} · {taps} tap{taps === 1 ? '' : 's'} this mo
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shrink-0 ${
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
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* 4. Preserved Historical Archive Vault Callout */}
      <div
        className={`rounded-2xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200/90'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isDark ? 'bg-white/[0.06] text-white/70' : 'bg-gray-100 text-gray-600'
            }`}
          >
            <Archive className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold">Chapter I Historical Archive Vault</p>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-white/55' : 'text-gray-500'}`}>
              Food Delivery, CalebDeck Mart, and CalebNet records remain intact and inspectable in read-only mode for audits, customer support, and accounting.
            </p>
          </div>
        </div>

        <Link
          to="/admin/archive"
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-colors shrink-0 self-start sm:self-auto ${
            isDark
              ? 'border-white/15 hover:bg-white/[0.07] text-white'
              : 'border-gray-200 hover:bg-gray-50 text-gray-800'
          }`}
        >
          <span>Open Archive Vault</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </AdminLayout>
  );
}
