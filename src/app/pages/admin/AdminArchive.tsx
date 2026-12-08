import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { collection, getCountFromServer } from 'firebase/firestore';
import {
  Archive,
  ArrowRight,
  Clock,
  FileText,
  Lock,
  ShoppingBag,
  Star,
  Users,
  UtensilsCrossed,
  Wifi,
} from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { Card } from '../../components/design-system/Card';
import { db } from '../../../services/firebase';
import { useTheme } from '../../../context/ThemeContext';

interface ArchiveCounts {
  orders?: number;
  menuItems?: number;
  martItems?: number;
  calebnetOrders?: number;
  riders?: number;
  reviews?: number;
}

export default function AdminArchive() {
  const { adminTheme } = useTheme();
  const isDark = adminTheme === 'dark';
  const [counts, setCounts] = useState<ArchiveCounts>({});

  useEffect(() => {
    let mounted = true;
    const loadCounts = async () => {
      const pairs: Array<[keyof ArchiveCounts, string]> = [
        ['orders', 'orders'],
        ['menuItems', 'menu_items'],
        ['martItems', 'mart_items'],
        ['calebnetOrders', 'calebnet_orders'],
        ['riders', 'riders'],
        ['reviews', 'reviews'],
      ];

      const next: ArchiveCounts = {};
      await Promise.all(
        pairs.map(async ([key, col]) => {
          try {
            const snap = await getCountFromServer(collection(db, col));
            next[key] = snap.data().count;
          } catch {
            // Leave count undefined if unavailable
          }
        })
      );
      if (mounted) setCounts(next);
    };
    loadCounts();
    return () => {
      mounted = false;
    };
  }, []);

  const archiveModules = [
    {
      title: 'Order History & Printable Receipts',
      badge: 'Accounting & Support',
      countLabel: counts.orders !== undefined ? `${counts.orders.toLocaleString()} total orders` : 'Full ledger',
      description:
        'Search historical customer orders, inspect payment breakdowns, and export PDF receipts across past Food, Mart, and Fashion transactions.',
      path: '/admin/history',
      icon: <FileText className="w-5 h-5" />,
    },
    {
      title: 'Legacy CalebNet Transactions',
      badge: 'Discontinued · Read-Only',
      countLabel:
        counts.calebnetOrders !== undefined
          ? `${counts.calebnetOrders.toLocaleString()} transactions`
          : 'Transaction ledger',
      description:
        'Inspect historical data & airtime purchase logs, payment references, wallet debits, and past Clubkonnect reconciliation records.',
      path: '/admin/calebnet',
      icon: <Wifi className="w-5 h-5" />,
    },
    {
      title: 'Legacy Campus Riders & Payouts',
      badge: 'Historical Ops',
      countLabel:
        counts.riders !== undefined ? `${counts.riders.toLocaleString()} rider profiles` : 'Rider ledger',
      description:
        'Review historical campus rider profiles, weekly trip logs, bonus claims, and recorded payout settlements.',
      path: '/admin/riders',
      icon: <Users className="w-5 h-5" />,
    },
    {
      title: 'Legacy CalebDeck Mart Catalog',
      badge: 'Discontinued · Read-Only',
      countLabel:
        counts.martItems !== undefined ? `${counts.martItems.toLocaleString()} archived SKUs` : 'Archived SKUs',
      description:
        'View the retired CalebDeck Mart grocery and hostel-essentials catalog alongside historical Mart orders.',
      path: '/admin/mart/inventory',
      secondaryPath: '/admin/mart/orders',
      secondaryLabel: 'Mart Orders',
      icon: <ShoppingBag className="w-5 h-5" />,
    },
    {
      title: 'Legacy Cafeteria Menu & Combos',
      badge: 'Discontinued · Read-Only',
      countLabel:
        counts.menuItems !== undefined ? `${counts.menuItems.toLocaleString()} menu items` : 'Archived menu',
      description:
        'Reference historical cafeteria dishes, pricing, and combo pack configurations from Chapter I food delivery.',
      path: '/admin/menu',
      secondaryPath: '/admin/orders',
      secondaryLabel: 'Food Queue Snapshot',
      icon: <UtensilsCrossed className="w-5 h-5" />,
    },
    {
      title: 'Historical Campus Delivery Reviews',
      badge: 'Verified Feedback',
      countLabel:
        counts.reviews !== undefined ? `${counts.reviews.toLocaleString()} student reviews` : 'Student ratings',
      description:
        'Browse authentic student ratings and delivery comments collected during CalebDeck’s campus delivery chapter.',
      path: '/admin/reviews',
      secondaryPath: '/admin/batches',
      secondaryLabel: 'Legacy Batch Windows',
      icon: <Star className="w-5 h-5" />,
    },
  ];

  return (
    <AdminLayout
      title="Legacy Archive Vault"
      subtitle="Preserved historical records from CalebDeck's concluded Chapter I campus operations."
    >
      {/* Archive Integrity Guarantee Banner */}
      <div
        className={`rounded-2xl border p-5 flex items-start gap-4 ${
          isDark
            ? 'bg-[#161124] border-white/10 text-white/85'
            : 'bg-white border-gray-200/90 text-gray-800'
        }`}
      >
        <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1 text-xs sm:text-sm">
          <p className="font-black">Data Preservation &amp; Read-Only Safeguards Active</p>
          <p className={isDark ? 'text-white/60' : 'text-gray-600'}>
            CalebDeck Food Delivery, CalebDeck Mart, and CalebNet are permanently closed to new customer transactions (enforced via HTTP 410 backend guards). All underlying Firestore collections, receipts, and financial records remain untouched and accessible below.
          </p>
        </div>
      </div>

      {/* Archive Modules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {archiveModules.map((mod) => (
          <Card
            key={mod.title}
            className={`p-5 flex flex-col justify-between border transition-colors ${
              isDark
                ? 'bg-[#161124] border-white/10 hover:border-white/20'
                : 'bg-white border-gray-200/90 hover:border-gray-300'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    isDark ? 'bg-white/[0.06] text-white/80' : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {mod.icon}
                </div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                    isDark
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'bg-amber-50 text-amber-800 border border-amber-200/70'
                  }`}
                >
                  {mod.badge}
                </span>
              </div>

              <div>
                <h2
                  className="text-base font-black leading-snug"
                  style={isDark ? { color: '#FFFFFF' } : undefined}
                >
                  {mod.title}
                </h2>
                <p className="text-[11px] font-bold text-[#7C3AED] dark:text-[#FCD34D] mt-0.5">
                  {mod.countLabel}
                </p>
              </div>

              <p
                className={`text-xs leading-relaxed ${
                  isDark ? 'text-white/60' : 'text-gray-600'
                }`}
              >
                {mod.description}
              </p>
            </div>

            <div
              className={`mt-5 pt-3.5 border-t flex items-center justify-between gap-2 text-xs font-bold ${
                isDark ? 'border-white/10' : 'border-gray-100'
              }`}
            >
              <Link
                to={mod.path}
                className="inline-flex items-center gap-1.5 text-[#7C3AED] dark:text-[#C4B5FD] hover:underline"
              >
                <span>Inspect Records</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              {mod.secondaryPath && mod.secondaryLabel && (
                <Link
                  to={mod.secondaryPath}
                  className={`hover:underline ${
                    isDark ? 'text-white/55 hover:text-white' : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  {mod.secondaryLabel}
                </Link>
              )}
            </div>
          </Card>
        ))}
      </div>
    </AdminLayout>
  );
}
