import { auth } from './firebase';

export interface AllowedAdminEntry {
  email: string;
  status: 'ACTIVE' | 'REVOKED';
  label: string;
  isBootstrap: boolean;
  displayName?: string | null;
  addedByEmail?: string | null;
  addedByName?: string | null;
  addedAt?: string | null;
  lastLoginAt?: string | null;
  revokedByEmail?: string | null;
  revokedAt?: string | null;
}

export interface AdminActivityEntry {
  id: string;
  actorUid?: string | null;
  actorEmail: string;
  actorName?: string | null;
  action: string;
  category: 'AUTH' | 'ALLOWLIST' | 'BUSINESS_MODEL' | 'SETTINGS' | 'CATALOG' | 'ORDERS' | 'SYSTEM';
  summary: string;
  target?: string | null;
  metadata?: Record<string, unknown>;
  createdAt?: string | null;
}

async function getAdminToken(forceRefresh = false): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('No active Google session found.');
  }
  return currentUser.getIdToken(forceRefresh);
}

async function postAdminAuth<T>(
  action: string,
  body: Record<string, unknown> = {},
  forceRefresh = false
): Promise<T> {
  const token = await getAdminToken(forceRefresh);
  const response = await fetch(`/api/auth/${action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`) as Error & {
      status?: number;
    };
    err.status = response.status;
    throw err;
  }
  return data as T;
}

/**
 * Verifies the currently signed-in Google user against the server-side
 * admin allowlist (`admin_allowlist` + server env `ADMIN_BOOTSTRAP_EMAILS`).
 */
export async function verifyAdminGoogleSession(): Promise<{
  authorized: boolean;
  uid: string;
  email: string;
  name: string;
  isBootstrap: boolean;
}> {
  return postAdminAuth('admin-google-verify', {}, true);
}

export async function fetchAdminAllowlist(): Promise<AllowedAdminEntry[]> {
  const res = await postAdminAuth<{ admins: AllowedAdminEntry[] }>('admin-allowlist-list');
  return res.admins || [];
}

export async function addAllowedAdminEmail(
  email: string,
  label?: string
): Promise<{ success: boolean; email: string; label: string; addedAt: string }> {
  return postAdminAuth('admin-allowlist-add', { email, label });
}

export async function removeAllowedAdminEmail(
  email: string
): Promise<{ success: boolean; email: string; revokedAt: string }> {
  return postAdminAuth('admin-allowlist-remove', { email });
}

export async function fetchAdminActivityLogs(limitCount = 120): Promise<AdminActivityEntry[]> {
  const res = await postAdminAuth<{ entries: AdminActivityEntry[] }>('admin-activity-logs', {
    limit: limitCount,
  });
  return res.entries || [];
}

/**
 * Records a tamper-proof server-attributed admin activity log entry.
 * Never throws so UI saves are never blocked by telemetry hiccups.
 */
export async function logAdminAction(payload: {
  action: string;
  category?: 'SETTINGS' | 'CATALOG' | 'ORDERS' | 'BUSINESS_MODEL' | 'SYSTEM';
  summary: string;
  target?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    if (!auth.currentUser) return;
    await postAdminAuth('admin-activity-record', payload);
  } catch {
    // Non-blocking audit call
  }
}

export interface LifeTester {
  uid: string;
  approved: boolean;
  eligible: boolean;
}

export function manageLifeTester(email: string, operation: 'lookup' | 'grant' | 'remove', uid?: string) {
  return postAdminAuth<LifeTester>('admin-life-tester', { email, operation, uid });
}

export type ApprovedTester = Omit<LifeTester, 'approved'> & { email: string; nickname?: string | null; lastAt?: number | null };
export interface LifePlayer {
  nickname: string;
  visits: number | null;
  lastAt: number | null;
  createdAt: number;
}
export interface LifeOverview {
  profiles: number;
  visits: number;
  weekly: number;
  monthly: number;
  daily: number[];
  today: number;
}

export const fetchLifeOverview = () =>
  postAdminAuth<LifeOverview>('admin-life', { view: 'overview' });
export const fetchLifePlayers = (cursor?: string) =>
  postAdminAuth<{ players: LifePlayer[]; next: string | null }>('admin-life', { view: 'players', cursor });
export const fetchLifeTesters = (cursor?: string) =>
  postAdminAuth<{ testers: ApprovedTester[]; next: string | null }>('admin-life', { view: 'testers', cursor });
