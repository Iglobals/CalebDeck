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
