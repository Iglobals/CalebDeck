// A hostname is an application boundary, never an authorization boundary.
export const ADMIN_HOST = 'admin.calebdeck.com';
export function isAdminHost(host = typeof window === 'undefined' ? '' : window.location.hostname): boolean {
  return host === ADMIN_HOST;
}
