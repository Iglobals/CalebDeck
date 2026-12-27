import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { Card } from '../../components/design-system/Card';
import {
  type AdminActivityEntry,
  type AllowedAdminEntry,
  addAllowedAdminEmail,
  fetchAdminActivityLogs,
  fetchAdminAllowlist,
  removeAllowedAdminEmail,
} from '../../../services/adminAuth';
import { useAuth } from '../../../context/AuthContext';

interface AdminAccessAuditTabProps {
  isDark: boolean;
}

const CATEGORY_FILTERS = [
  { id: 'ALL', label: 'All Activity' },
  { id: 'AUTH', label: 'Sign-Ins' },
  { id: 'ALLOWLIST', label: 'Allowlist' },
  { id: 'BUSINESS_MODEL', label: 'Business Model' },
  { id: 'SETTINGS', label: 'Settings' },
] as const;

function formatTimestamp(iso?: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-NG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getActionBadgeStyle(action: string, isDark: boolean): string {
  const upper = action.toUpperCase();
  if (upper.includes('DENIED') || upper.includes('REMOVED') || upper.includes('REVOKED')) {
    return isDark
      ? 'bg-red-500/15 text-red-300 border-red-500/30'
      : 'bg-red-50 text-red-700 border-red-200';
  }
  if (upper.includes('ADDED') || upper.includes('SUCCESS')) {
    return isDark
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (upper.includes('BUSINESS')) {
    return isDark
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-amber-50 text-amber-800 border-amber-200';
  }
  return isDark
    ? 'bg-[#7C3AED]/20 text-[#C4B5FD] border-[#7C3AED]/35'
    : 'bg-[#7C3AED]/10 text-[#6D28D9] border-[#7C3AED]/25';
}

export const AdminAccessAuditTab: React.FC<AdminAccessAuditTabProps> = ({ isDark }) => {
  const { user } = useAuth();
  const currentEmail = String(user?.email || '').trim().toLowerCase();

  const [admins, setAdmins] = useState<AllowedAdminEntry[]>([]);
  const [logs, setLogs] = useState<AdminActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [newEmail, setNewEmail] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [adding, setAdding] = useState(false);
  const [revokingEmail, setRevokingEmail] = useState<string | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [actorFilter, setActorFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [allowlistData, activityData] = await Promise.all([
        fetchAdminAllowlist(),
        fetchAdminActivityLogs(120),
      ]);
      setAdmins(allowlistData);
      setLogs(activityData);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load admin access & activity records.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      toast.error('Enter a valid Google email address.');
      return;
    }

    setAdding(true);
    try {
      await addAllowedAdminEmail(cleaned, newLabel.trim() || 'Admin');
      toast.success(`Added ${cleaned} to the Admin Allowlist.`);
      setNewEmail('');
      setNewLabel('');
      await loadData(true);
    } catch (err: any) {
      toast.error(err?.message || 'Could not add email to allowlist.');
    } finally {
      setAdding(false);
    }
  };

  const handleRevokeAdmin = async (email: string) => {
    setRevokingEmail(email);
    try {
      await removeAllowedAdminEmail(email);
      toast.success(`Revoked admin access for ${email}.`);
      setConfirmRevoke(null);
      await loadData(true);
    } catch (err: any) {
      toast.error(err?.message || 'Could not revoke admin access.');
    } finally {
      setRevokingEmail(null);
    }
  };

  const activeAdmins = useMemo(() => admins.filter((a) => a.status === 'ACTIVE'), [admins]);
  const revokedAdmins = useMemo(() => admins.filter((a) => a.status === 'REVOKED'), [admins]);

  const uniqueActors = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.actorEmail) set.add(l.actorEmail);
    });
    return Array.from(set).sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((entry) => {
      if (categoryFilter !== 'ALL' && entry.category !== categoryFilter) return false;
      if (actorFilter !== 'ALL' && entry.actorEmail !== actorFilter) return false;
      if (!q) return true;
      return (
        entry.summary.toLowerCase().includes(q) ||
        entry.actorEmail.toLowerCase().includes(q) ||
        (entry.actorName || '').toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        (entry.target || '').toLowerCase().includes(q)
      );
    });
  }, [logs, categoryFilter, actorFilter, searchQuery]);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#7C3AED]" />
        <p className={`text-xs font-bold uppercase tracking-widest ${isDark ? 'text-white/50' : 'text-gray-400'}`}>
          Loading admin access &amp; audit trail...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ─── SECTION 1: AUTHORIZED ADMIN ALLOWLIST ─── */}
      <Card
        className={`p-5 sm:p-6 border ${
          isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#7C3AED]" />
              <h2
                className="text-base sm:text-lg font-black"
                style={isDark ? { color: '#FFFFFF' } : undefined}
              >
                Allowed Admin Google Accounts
              </h2>
            </div>
            <p className={`text-xs mt-1 ${isDark ? 'text-white/55' : 'text-gray-500'}`}>
              Only Google accounts listed below can sign into the CalebDeck Admin Console. Every addition and revocation is permanently logged.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors self-start sm:self-auto cursor-pointer ${
              isDark
                ? 'border-white/12 text-white/80 hover:bg-white/[0.06]'
                : 'border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <RefreshCcw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Add Admin Email Form */}
        <form
          onSubmit={handleAddAdmin}
          className={`p-4 rounded-2xl border mb-5 grid grid-cols-1 md:grid-cols-12 gap-3 ${
            isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50/80 border-gray-200/80'
          }`}
        >
          <div className="md:col-span-5">
            <label
              className={`block text-[10px] font-black uppercase tracking-wider mb-1 ${
                isDark ? 'text-white/55' : 'text-gray-500'
              }`}
            >
              Google Email Address
            </label>
            <input
              type="email"
              required
              placeholder="teammate@gmail.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-colors ${
                isDark
                  ? 'bg-[#0E0B16] border-white/12 text-white placeholder:text-white/35 focus:border-[#7C3AED]'
                  : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-[#7C3AED]'
              }`}
            />
          </div>
          <div className="md:col-span-4">
            <label
              className={`block text-[10px] font-black uppercase tracking-wider mb-1 ${
                isDark ? 'text-white/55' : 'text-gray-500'
              }`}
            >
              Role / Note (Optional)
            </label>
            <input
              type="text"
              maxLength={60}
              placeholder="e.g. Fashion Operations Lead"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm outline-none transition-colors ${
                isDark
                  ? 'bg-[#0E0B16] border-white/12 text-white placeholder:text-white/35 focus:border-[#7C3AED]'
                  : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-[#7C3AED]'
              }`}
            />
          </div>
          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={adding}
              className="w-full py-2.5 px-4 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              <span>{adding ? 'Adding...' : 'Allow Admin'}</span>
            </button>
          </div>
        </form>

        {/* Active Allowed Admins List */}
        <div className="space-y-2.5">
          {activeAdmins.map((entry) => {
            const isSelf = entry.email === currentEmail;
            return (
              <div
                key={entry.email}
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isDark ? 'bg-white/[0.025] border-white/10' : 'bg-white border-gray-200/80'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-sm truncate">{entry.email}</p>
                    {entry.isBootstrap && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#7C3AED]/15 text-[#7C3AED] dark:text-[#C4B5FD] border border-[#7C3AED]/30">
                        <Lock className="w-2.5 h-2.5" />
                        Protected Founder
                      </span>
                    )}
                    {isSelf && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                        You
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        isDark ? 'bg-white/8 text-white/70' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {entry.label}
                    </span>
                  </div>
                  <p className={`text-[11px] ${isDark ? 'text-white/50' : 'text-gray-500'}`}>
                    Added by <span className="font-semibold">{entry.addedByEmail || 'system'}</span>
                    {entry.addedAt ? ` on ${formatTimestamp(entry.addedAt)}` : ''} · Last sign-in:{' '}
                    <span className="font-semibold">{formatTimestamp(entry.lastLoginAt)}</span>
                  </p>
                </div>

                {!entry.isBootstrap && !isSelf && (
                  <div className="shrink-0">
                    {confirmRevoke === entry.email ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRevokeAdmin(entry.email)}
                          disabled={revokingEmail === entry.email}
                          className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          {revokingEmail === entry.email ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <UserMinus className="w-3.5 h-3.5" />
                          )}
                          <span>Confirm Revoke</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRevoke(null)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            isDark ? 'border-white/15 text-white/70' : 'border-gray-200 text-gray-600'
                          }`}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRevoke(entry.email)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isDark
                            ? 'border-red-500/30 text-red-300 hover:bg-red-500/15'
                            : 'border-red-200 text-red-600 hover:bg-red-50'
                        }`}
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>Revoke</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {revokedAdmins.length > 0 && (
          <div className="mt-5 pt-4 border-t border-dashed border-gray-500/20">
            <p
              className={`text-[10px] font-black uppercase tracking-widest mb-2.5 ${
                isDark ? 'text-white/40' : 'text-gray-400'
              }`}
            >
              Previously Revoked Accounts ({revokedAdmins.length})
            </p>
            <div className="space-y-2">
              {revokedAdmins.map((entry) => (
                <div
                  key={entry.email}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    isDark
                      ? 'bg-white/[0.015] border-white/8 text-white/55'
                      : 'bg-gray-50 border-gray-200/60 text-gray-500'
                  }`}
                >
                  <div>
                    <span className="font-bold line-through">{entry.email}</span>
                    <span className="ml-2">
                      · Revoked by {entry.revokedByEmail || 'admin'} on {formatTimestamp(entry.revokedAt)}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-500">
                    Revoked
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* ─── SECTION 2: TAMPER-PROOF ADMIN ACTIVITY LOG ─── */}
      <Card
        className={`p-5 sm:p-6 border ${
          isDark ? 'bg-[#161124] border-white/10' : 'bg-white border-gray-200/90'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#7C3AED]" />
              <h2
                className="text-base sm:text-lg font-black"
                style={isDark ? { color: '#FFFFFF' } : undefined}
              >
                Admin Activity &amp; Accountability Log
              </h2>
            </div>
            <p className={`text-xs mt-1 ${isDark ? 'text-white/55' : 'text-gray-500'}`}>
              Immutable server-recorded audit trail of admin sign-ins, denied access attempts, allowlist edits, and platform settings changes.
            </p>
          </div>
          <span
            className={`text-[11px] font-bold px-3 py-1 rounded-full self-start sm:self-auto ${
              isDark ? 'bg-white/[0.06] text-white/70' : 'bg-gray-100 text-gray-600'
            }`}
          >
            {filteredLogs.length} of {logs.length} events
          </span>
        </div>

        {/* Filters */}
        <div className="flex flex-col lg:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search
              className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                isDark ? 'text-white/40' : 'text-gray-400'
              }`}
            />
            <input
              type="text"
              placeholder="Search by admin email, action, or summary..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs sm:text-sm outline-none ${
                isDark
                  ? 'bg-[#0E0B16] border-white/12 text-white placeholder:text-white/35 focus:border-[#7C3AED]'
                  : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-[#7C3AED]'
              }`}
            />
          </div>

          <select
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            aria-label="Filter by admin email"
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold outline-none ${
              isDark
                ? 'bg-[#0E0B16] border-white/12 text-white'
                : 'bg-white border-gray-200 text-gray-700'
            }`}
          >
            <option value="ALL">All Admins</option>
            {uniqueActors.map((email) => (
              <option key={email} value={email}>
                {email}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-[#7C3AED] text-white'
                  : isDark
                    ? 'bg-white/[0.05] text-white/70 hover:bg-white/[0.1]'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Log Timeline */}
        {filteredLogs.length === 0 ? (
          <div
            className={`py-12 text-center rounded-2xl border border-dashed ${
              isDark ? 'border-white/12 text-white/45' : 'border-gray-200 text-gray-400'
            }`}
          >
            <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-xs font-bold">No matching admin activity entries yet.</p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {filteredLogs.map((entry) => (
              <div
                key={entry.id}
                className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col gap-1.5 ${
                  isDark ? 'bg-white/[0.02] border-white/8' : 'bg-gray-50/70 border-gray-200/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${getActionBadgeStyle(
                        entry.action,
                        isDark
                      )}`}
                    >
                      {entry.action.includes('DENIED') ? (
                        <ShieldAlert className="w-3 h-3" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3" />
                      )}
                      {entry.action.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs font-bold">
                      {entry.actorName ? `${entry.actorName} (${entry.actorEmail})` : entry.actorEmail}
                    </span>
                  </div>
                  <span className={`text-[11px] font-medium ${isDark ? 'text-white/45' : 'text-gray-400'}`}>
                    {formatTimestamp(entry.createdAt)}
                  </span>
                </div>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-white/75' : 'text-gray-700'}`}>
                  {entry.summary}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
