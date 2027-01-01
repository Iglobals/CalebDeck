import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Logo } from '../../components/design-system/Logo';
import {
  LayoutDashboard,
  Gamepad2,
  ShoppingBag,
  Users,
  BarChart3,
  Settings,
  Search,
  Bell,
  Menu as MenuIcon,
  X as CloseIcon,
  LogOut,
  ArrowRight,
  ArrowLeft,
  Store,
  Shirt,
  Activity,
  Archive,
  Sun,
  Moon,
  ExternalLink,
  Lock,
  Printer,
  Loader2,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { NotificationPanel } from '../../components/NotificationPanel';
import {
  requestNotificationPermissionAndSaveToken,
  onForegroundMessage,
} from '../../../services/messaging';
import { subscribeToOpenIncidentCount } from '../../../services/monitoring';
import { BRAND_CONFIG } from '../../../config/brand';
import { PATH_TO_ARCHIVE_VAULT, printLegacyArchiveReport } from '../../../utils/archivePrint';
import { toast } from 'react-toastify';

interface AdminLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

const SEARCHABLE_ITEMS = [
  {
    label: 'Command Overview',
    keywords: ['dashboard', 'home', 'overview', 'kpi', 'ecosystem'],
    path: '/admin',
    category: 'Command',
  },
  {
    label: 'Analytics & Revenue',
    keywords: ['analytics', 'revenue', 'chart', 'report', 'fashion', 'historical'],
    path: '/admin/analytics',
    category: 'Command',
  },
  {
    label: 'Fashion Orders',
    keywords: ['fashion', 'orders', 'batch', 'fulfillment', 'delivery'],
    path: '/admin/fashion/orders',
    category: 'Active Products',
  },
  {
    label: 'Fashion Catalog',
    keywords: ['fashion', 'inventory', 'clothes', 'shoes', 'apparel', 'categories'],
    path: '/admin/fashion',
    category: 'Active Products',
  },
  {
    label: 'CalebDeck Business (Vendors & Listings)',
    keywords: ['business', 'vendor', 'campus brand', 'free listing', 'subscription', 'referrals', 'payments'],
    path: '/admin/business',
    category: 'Active Products',
  },
  {
    label: 'Caleb Life',
    keywords: ['campus', 'games', 'players', 'visits', 'testers', 'playtest', 'launch'],
    path: '/admin/caleb-life',
    category: 'Active Products',
  },
  {
    label: 'Business Model & Platform Config',
    keywords: ['settings', 'config', 'free listing', 'subscription', 'pause', 'plans', 'pricing', 'hostels', 'banners', 'audit'],
    path: '/admin/settings',
    category: 'Platform & Ops',
  },
  {
    label: 'i-CON Directory',
    keywords: ['users', 'students', 'icons', 'directory', 'wallet', 'accounts'],
    path: '/admin/directory',
    category: 'Platform & Ops',
  },
  {
    label: 'System Health & Incidents',
    keywords: ['health', 'monitoring', 'logs', 'errors', 'incidents', 'paystack'],
    path: '/admin/monitoring',
    category: 'Platform & Ops',
  },
  {
    label: 'Legacy Archive Vault',
    keywords: ['archive', 'historical', 'discontinued', 'legacy', 'vault'],
    path: '/admin/archive',
    category: 'Historical Archive',
  },
  {
    label: 'Order History & Receipts (Archive)',
    keywords: ['history', 'past', 'receipt', 'orders', 'archive'],
    path: '/admin/history',
    category: 'Historical Archive',
  },
  {
    label: 'Legacy Food Orders (Archive)',
    keywords: ['food', 'cafeteria', 'orders', 'legacy'],
    path: '/admin/orders',
    category: 'Historical Archive',
  },
  {
    label: 'Legacy Cafeteria Menu (Archive)',
    keywords: ['menu', 'food', 'combo', 'cafeteria', 'legacy'],
    path: '/admin/menu',
    category: 'Historical Archive',
  },
  {
    label: 'Legacy Campus Riders (Archive)',
    keywords: ['riders', 'payouts', 'delivery', 'legacy'],
    path: '/admin/riders',
    category: 'Historical Archive',
  },
  {
    label: 'Legacy Mart Orders & Inventory (Archive)',
    keywords: ['mart', 'groceries', 'inventory', 'legacy'],
    path: '/admin/mart/orders',
    category: 'Historical Archive',
  },
  {
    label: 'Legacy CalebNet Records (Archive)',
    keywords: ['calebnet', 'clubkonnect', 'airtime', 'data', 'legacy'],
    path: '/admin/calebnet',
    category: 'Historical Archive',
  },
  {
    label: 'Historical Campus Reviews (Archive)',
    keywords: ['reviews', 'ratings', 'feedback', 'legacy'],
    path: '/admin/reviews',
    category: 'Historical Archive',
  },
];

const ARCHIVE_PATHS = new Set([
  '/admin/orders',
  '/admin/batches',
  '/admin/riders',
  '/admin/menu',
  '/admin/reviews',
  '/admin/history',
  '/admin/mart/inventory',
  '/admin/mart/orders',
  '/admin/calebnet',
]);

const ROUTE_SUBTITLES: Record<string, string> = {
  '/admin': 'Live operational overview across CalebDeck Fashion, CalebDeck Business, and ecosystem activity.',
  '/admin/analytics': 'Performance metrics across active products and preserved historical Chapter I records.',
  '/admin/fashion/orders': 'Manage active CalebDeck Fashion batch orders, procurement stages, and customer fulfillment.',
  '/admin/fashion': 'Curate apparel, footwear, accessories, sizing, and category availability for CalebDeck Fashion.',
  '/admin/caleb-life': 'Manage testers, review player activity and control public access.',
  '/admin/business': 'Manage student brand onboarding, free-listing entitlements, product visibility, and payment records.',
  '/admin/settings': 'Configure CalebDeck Business commercial rules, Fashion schedules, campus hostels, and announcements.',
  '/admin/directory': 'Inspect registered i-CON user accounts, contact details, and wallet balances.',
  '/admin/monitoring': 'Monitor live platform health, payment webhook telemetry, and operational incidents.',
  '/admin/archive': 'Read-only access to preserved historical data from concluded Chapter I campus services.',
  '/admin/history': 'Historical order ledger and printable customer receipts across active and archived services.',
  '/admin/orders': 'Archived campus food delivery queue preserved for historical reference.',
  '/admin/menu': 'Archived cafeteria menu and combo definitions from Chapter I operations.',
  '/admin/riders': 'Historical campus rider directory, earnings records, and past payout ledger.',
  '/admin/mart/inventory': 'Archived CalebDeck Mart product catalog preserved in read-only mode.',
  '/admin/mart/orders': 'Archived CalebDeck Mart order records preserved for accounting and reference.',
  '/admin/calebnet': 'Archived CalebNet data & airtime transaction records and historical reconciliation.',
  '/admin/reviews': 'Verified student delivery reviews collected during Chapter I campus operations.',
  '/admin/batches': 'Archived campus food delivery window schedules.',
};

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  children,
  title,
  subtitle,
  actions,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [pushPermissionStatus, setPushPermissionStatus] = useState<string>('granted');
  const [enablingPush, setEnablingPush] = useState(false);
  const [showBlockedPushNotice, setShowBlockedPushNotice] = useState(false);
  const [openIncidentCount, setOpenIncidentCount] = useState(0);
  const [printingArchive, setPrintingArchive] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { adminTheme, toggleAdminTheme } = useTheme();
  const { user, logout } = useAuth();
  const searchRef = useRef<HTMLDivElement>(null);

  const isDark = adminTheme === 'dark';
  const isLegacySubpage = ARCHIVE_PATHS.has(location.pathname);

  const handlePrintCurrentArchive = async () => {
    const vaultKey = PATH_TO_ARCHIVE_VAULT[location.pathname];
    if (!vaultKey || printingArchive) return;
    setPrintingArchive(true);
    try {
      await printLegacyArchiveReport(vaultKey, {
        preparedBy: user?.fullName || user?.displayName || user?.email || 'Administrator',
      });
    } catch (err: any) {
      toast.error(err?.message || 'Unable to generate branded archive print report.');
    } finally {
      setPrintingArchive(false);
    }
  };

  const navGroups = [
    {
      label: 'Command',
      items: [
        {
          id: 'dashboard',
          path: '/admin',
          icon: <LayoutDashboard className="w-4 h-4" />,
          label: 'Overview',
        },
        {
          id: 'analytics',
          path: '/admin/analytics',
          icon: <BarChart3 className="w-4 h-4" />,
          label: 'Analytics',
        },
      ],
    },
    {
      label: 'Active Products',
      items: [
        {
          id: 'fashion-orders',
          path: '/admin/fashion/orders',
          icon: <ShoppingBag className="w-4 h-4" />,
          label: 'Fashion Orders',
        },
        {
          id: 'fashion-inventory',
          path: '/admin/fashion',
          icon: <Shirt className="w-4 h-4" />,
          label: 'Fashion Catalog',
        },
        {
          id: 'business',
          path: '/admin/business',
          icon: <Store className="w-4 h-4" />,
          label: 'CalebDeck Business',
        },
        {
          id: 'caleb-life',
          path: '/admin/caleb-life',
          icon: <Gamepad2 className="w-4 h-4" />,
          label: 'Caleb Life',
        },
      ],
    },
    {
      label: 'Platform & Ops',
      items: [
        {
          id: 'settings',
          path: '/admin/settings',
          icon: <Settings className="w-4 h-4" />,
          label: 'Business & Config',
        },
        {
          id: 'directory',
          path: '/admin/directory',
          icon: <Users className="w-4 h-4" />,
          label: 'i-CON Directory',
        },
        {
          id: 'monitoring',
          path: '/admin/monitoring',
          icon: <Activity className="w-4 h-4" />,
          label: 'System Health',
          badgeCount: openIncidentCount,
        },
      ],
    },
    {
      label: 'Historical Records',
      items: [
        {
          id: 'archive',
          path: '/admin/archive',
          icon: <Archive className="w-4 h-4" />,
          label: 'Legacy Archive',
          isArchiveGroup: true,
        },
      ],
    },
  ];

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if ('Notification' in window) {
      setPushPermissionStatus(Notification.permission);
    }

    const unsub = onForegroundMessage((payload) => {
      const notifTitle =
        payload.notification?.title || payload.data?.title || 'CalebDeck Notification';
      const body = payload.notification?.body || payload.data?.body || '';

      toast.info(
        <div className="flex flex-col gap-1">
          <p className="font-bold text-sm text-foreground">{notifTitle}</p>
          {body && <p className="text-xs text-muted-foreground">{body}</p>}
        </div>,
        { autoClose: 6000 }
      );

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(notifTitle, {
            body,
            icon: '/calebdeck-logo.jpeg',
            badge: '/calebdeck-logo.jpeg',
            data: payload.data,
          });
        } catch {
          // Ignore environments restricting Notification constructor
        }
      }
    });

    return () => unsub();
  }, [user]);

  useEffect(() => {
    const unsub = subscribeToOpenIncidentCount(setOpenIncidentCount);
    return () => unsub();
  }, []);

  const handleEnablePush = async () => {
    if (!user?.uid) return;
    setEnablingPush(true);
    try {
      const res = await requestNotificationPermissionAndSaveToken(user.uid, 'users');
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setPushPermissionStatus(Notification.permission);
      }
      if (res.success) {
        toast.success('Push notifications enabled!');
        setShowBlockedPushNotice(false);
      } else if (res.needsInstallToHomeScreen) {
        toast.info(
          'On iPhone, tap Share > "Add to Home Screen" first, then open CalebDeck from your Home Screen to enable notifications.',
          { autoClose: 9000 }
        );
      } else if (res.isBlocked || res.permission === 'denied') {
        setShowBlockedPushNotice(true);
        toast.error('Notifications are blocked in your browser or device settings.');
      } else {
        toast.warn(res.error || 'Could not enable push notifications.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Notification setup failed.');
    } finally {
      setEnablingPush(false);
    }
  };

  const searchResults = useMemo(() => {
    if (!globalSearch || globalSearch.trim().length < 2) return [];
    const q = globalSearch.trim().toLowerCase();
    return SEARCHABLE_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q))
    );
  }, [globalSearch]);

  const handleSearchSelect = (path: string) => {
    navigate(path);
    setGlobalSearch('');
    setSearchFocused(false);
  };

  const resolvedSubtitle =
    subtitle ||
    ROUTE_SUBTITLES[location.pathname] ||
    'Manage CalebDeck products, business configuration, and platform operations.';

  return (
    <div
      className={`h-[100dvh] w-full overflow-hidden font-sans flex flex-col lg:flex-row ${
        isDark ? 'bg-[#0E0B16] text-[#FAF8F4]' : 'bg-[#F6F5F2] text-[#110C1D]'
      }`}
    >
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Architectural Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 inset-y-0 left-0 z-50 w-64 h-[100dvh] shrink-0 flex flex-col border-r transition-transform duration-300 ease-in-out lg:transform-none print:hidden ${
          isDark ? 'bg-[#141020] border-white/10' : 'bg-white border-gray-200/90'
        } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div
          className={`px-5 pb-5 border-b flex items-center justify-between ${
            isDark ? 'border-white/10' : 'border-gray-100'
          }`}
          style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 1.25rem)' }}
        >
          <div>
            <Logo size="md" />
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <p
                className={`text-[11px] font-bold uppercase tracking-[0.16em] ${
                  isDark ? 'text-white/55' : 'text-gray-500'
                }`}
              >
                Admin Console
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Close navigation"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3.5 py-4 overflow-y-auto space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p
                className={`px-3 mb-1.5 text-[10px] font-black uppercase tracking-[0.2em] ${
                  isDark ? 'text-white/38' : 'text-gray-400'
                }`}
              >
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive =
                    location.pathname === item.path ||
                    (item.id === 'archive' && isLegacySubpage);

                  return (
                    <Link
                      key={item.id}
                      to={item.path}
                      onClick={() => setSidebarOpen(false)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                        isActive
                          ? 'bg-[#7C3AED] text-white shadow-md shadow-[#7C3AED]/25'
                          : isDark
                            ? 'text-white/75 hover:text-white hover:bg-white/[0.06]'
                            : 'text-gray-700 hover:text-gray-950 hover:bg-gray-100/80'
                      }`}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                      {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                        <span className="ml-auto min-w-[18px] rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-black text-white">
                          {item.badgeCount}
                        </span>
                      )}
                      {item.isArchiveGroup && !isActive && (
                        <span
                          className={`ml-auto text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                            isDark
                              ? 'bg-white/10 text-white/55'
                              : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          Vault
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div
          className={`px-4 pt-4 border-t space-y-3 ${
            isDark ? 'border-white/10' : 'border-gray-100'
          }`}
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)' }}
        >
          <div className="flex items-center gap-2.5">
            <img
              src="/calebdeck-logo.jpeg"
              alt="CalebDeck"
              className="w-9 h-9 rounded-full object-cover border border-[#7C3AED]/60 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-xs truncate">
                {user?.fullName || user?.displayName || 'Administrator'}
              </p>
              <p
                className={`text-[11px] truncate ${
                  isDark ? 'text-white/50' : 'text-gray-500'
                }`}
              >
                {user?.email || 'admin@calebdeck.com'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={toggleAdminTheme}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-colors ${
                isDark
                  ? 'border-white/10 text-white/75 hover:bg-white/[0.06]'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => logout().then(() => navigate('/admin/login'))}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-colors ${
                isDark
                  ? 'border-white/10 text-red-300 hover:bg-red-500/10'
                  : 'border-gray-200 text-red-600 hover:bg-red-50'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          <p
            className={`text-[10px] text-center font-medium ${
              isDark ? 'text-white/35' : 'text-gray-400'
            }`}
          >
            {BRAND_CONFIG.attribution}
          </p>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col h-[100dvh] overflow-y-auto overflow-x-hidden relative print:h-auto print:overflow-visible">
        {/* Top Header — explicit iOS PWA safe-area top inset so controls clear the iPhone notch & signal bar */}
        <header
          className={`lg:px-8 pb-3.5 sticky top-0 z-30 border-b backdrop-blur-xl print:hidden ${
            isDark
              ? 'bg-[#141020]/92 border-white/10'
              : 'bg-white/92 border-gray-200/90'
          }`}
          style={{
            paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.875rem)',
            paddingLeft: 'max(1rem, env(safe-area-inset-left, 0px))',
            paddingRight: 'max(1rem, env(safe-area-inset-right, 0px))',
          }}
        >
          <div className="flex items-center justify-between gap-3 max-w-7xl mx-auto">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Open menu"
            >
              <MenuIcon className="w-5 h-5" />
            </button>

            {/* Universal Admin Quick-Jump Search */}
            <div className="flex-1 min-w-0 max-w-xl relative" ref={searchRef}>
              <div className="relative">
                <Search
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${
                    isDark ? 'text-white/45' : 'text-gray-400'
                  }`}
                />
                <input
                  type="text"
                  placeholder="Jump to any admin page…"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  className={`w-full pl-10 pr-4 py-2 rounded-xl border outline-none transition-all text-xs sm:text-sm ${
                    isDark
                      ? 'border-white/10 bg-white/[0.05] text-white placeholder:text-white/40 focus:border-[#7C3AED]'
                      : 'border-gray-200 bg-gray-50/80 text-gray-900 placeholder:text-gray-400 focus:border-[#7C3AED]'
                  }`}
                />
              </div>

              {searchFocused && searchResults.length > 0 && (
                <div
                  className={`absolute top-full left-0 right-0 mt-2 rounded-2xl border overflow-hidden shadow-2xl z-50 max-h-80 overflow-y-auto ${
                    isDark
                      ? 'bg-[#181326] border-white/15'
                      : 'bg-white border-gray-200'
                  }`}
                >
                  {searchResults.map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => handleSearchSelect(item.path)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between group transition-colors ${
                        isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div>
                        <p className="font-bold text-xs sm:text-sm">{item.label}</p>
                        <p
                          className={`text-[10px] uppercase tracking-wider font-semibold mt-0.5 ${
                            isDark ? 'text-white/45' : 'text-gray-400'
                          }`}
                        >
                          {item.category} · {item.path}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#7C3AED] opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}

              {searchFocused && globalSearch.trim().length >= 2 && searchResults.length === 0 && (
                <div
                  className={`absolute top-full left-0 right-0 mt-2 rounded-2xl border shadow-xl z-50 px-4 py-5 text-center text-xs font-semibold ${
                    isDark
                      ? 'bg-[#181326] border-white/15 text-white/55'
                      : 'bg-white border-gray-200 text-gray-500'
                  }`}
                >
                  No matching admin sections for “{globalSearch}”
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <Link
                to="https://calebdeck.com/"
                target="_blank"
                rel="noopener noreferrer"
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  isDark
                    ? 'border-white/12 text-white/75 hover:text-white hover:bg-white/[0.06]'
                    : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <span>Live Site</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <NotificationPanel />
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main
          className="flex-1 w-full min-w-0 p-4 sm:p-6 lg:p-8"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1.5rem)' }}
        >
          <div className="w-full min-w-0 max-w-7xl mx-auto space-y-6">
            {pushPermissionStatus === 'default' && (
              <div className="bg-[#7C3AED] text-white py-2.5 px-4 rounded-2xl text-center text-xs sm:text-sm font-semibold flex flex-col sm:flex-row justify-between items-center gap-3 print:hidden">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 shrink-0" />
                  <span>Enable browser push alerts to receive live Fashion order &amp; platform notifications.</span>
                </div>
                <button
                  type="button"
                  onClick={handleEnablePush}
                  disabled={enablingPush}
                  className="bg-[#FCD34D] text-[#110C1D] font-bold px-3.5 py-1.5 rounded-full text-xs hover:bg-[#FDE047] disabled:opacity-50 transition-colors shrink-0"
                >
                  {enablingPush ? 'Enabling...' : 'Enable Alerts'}
                </button>
              </div>
            )}

            {showBlockedPushNotice && (
              <div className="bg-amber-600 text-white py-2.5 px-4 rounded-2xl text-xs sm:text-sm font-medium flex justify-between items-center gap-3 print:hidden">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 shrink-0" />
                  <span>
                    Push notifications are blocked in your browser/device settings. Allow notifications for CalebDeck to receive live alerts.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBlockedPushNotice(false)}
                  className="text-white hover:text-white/80 px-2 font-bold"
                  aria-label="Dismiss"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Automatic Historical Archive Safeguard Banner on Legacy Routes */}
            {isLegacySubpage && (
              <div
                className={`rounded-2xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden ${
                  isDark
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="text-xs sm:text-sm">
                    <p className="font-bold">
                      Historical Archive Record · Discontinued Chapter I Service
                    </p>
                    <p className="text-xs opacity-85 mt-0.5">
                      New customer transactions for this legacy service are disabled. Records are preserved for historical inspection, branded printing, and accounting.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={handlePrintCurrentArchive}
                    disabled={printingArchive}
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {printingArchive ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Printer className="w-3.5 h-3.5" />
                    )}
                    <span>{printingArchive ? 'Preparing...' : 'Print Branded Report'}</span>
                  </button>
                  <Link
                    to="/admin/archive"
                    className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Legacy Archive Vault</span>
                  </Link>
                </div>
              </div>
            )}

            {/* Page Title & Action Row */}
            <div className="flex min-w-0 flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1
                  className={`text-2xl lg:text-3xl font-black tracking-tight ${
                    isDark ? 'text-white' : 'text-gray-950'
                  }`}
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  {title}
                </h1>
                <p
                  className={`text-xs sm:text-sm mt-1 ${
                    isDark ? 'text-white/60' : 'text-gray-500'
                  }`}
                >
                  {resolvedSubtitle}
                </p>
              </div>
              {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2.5">{actions}</div>}
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
