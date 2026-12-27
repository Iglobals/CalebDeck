interface AdminProfile {
  uid: string;
  role?: string;
}

/** Both successful server verification and the same live ADMIN profile are required. */
export function isAdminLoginReady(
  verifiedUid: string | null,
  profile: AdminProfile | null,
  activeUid?: string,
): boolean {
  return !!verifiedUid && verifiedUid === activeUid &&
    profile?.uid === verifiedUid && profile.role === 'ADMIN';
}

export type AdminGoogleFlow = 'popup' | 'redirect';
export const ADMIN_LOGIN_INTENT_KEY = 'calebdeck.admin-google-intent';
const INTENT_TTL_MS = 15 * 60 * 1000;

export interface AdminLoginIntent {
  flow: AdminGoogleFlow;
  startedAt: number;
}

/** The marker is only a UI recovery hint. It contains no account or credentials. */
export function readAdminLoginIntent(raw: string | null, now: number): AdminLoginIntent | null {
  try {
    const value = raw && JSON.parse(raw);
    if (!value || (value.flow !== 'popup' && value.flow !== 'redirect')) return null;
    if (!Number.isFinite(value.startedAt) || value.startedAt > now || now - value.startedAt > INTENT_TTL_MS) return null;
    return { flow: value.flow, startedAt: value.startedAt };
  } catch {
    return null;
  }
}

export function preferAdminRedirect(userAgent: string, maxTouchPoints: number, standalone: boolean): boolean {
  return standalone || /Android|iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
}

type ResumeDecision =
  | { action: 'verify'; uid: string }
  | { action: 'confirm'; uid: string }
  | { action: 'retry' }
  | { action: 'none' };

/** Only an SDK-returned UID can continue automatically after a fresh attempt.
 * A restored session with no result requires explicit user confirmation,
 * even if an intent exists. The server still decides admin access. */
export function decideAdminLoginResume(
  resultUid: string | undefined,
  currentUid: string | undefined,
  hasGoogleProvider: boolean,
  intent: AdminLoginIntent | null,
  restoredRole?: string,
): ResumeDecision {
  if (resultUid) return resultUid === currentUid
    ? { action: 'verify', uid: resultUid }
    : { action: 'retry' };
  if (currentUid && hasGoogleProvider && (intent || restoredRole !== 'ADMIN')) {
    return { action: 'confirm', uid: currentUid };
  }
  if (intent) return { action: 'retry' };
  return { action: 'none' };
}
