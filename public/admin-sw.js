/* No private HTML, API, auth helper, or user data is cached. */
self.addEventListener('notificationclick', event => {
  event.stopImmediatePropagation();
  event.notification.close();
  let destination = new URL('/admin', self.location.origin);
  try {
    const candidate = new URL(event.notification.data?.link || '/admin', self.location.origin);
    if (candidate.origin === self.location.origin && /^\/admin(?:\/|$)/.test(candidate.pathname)) destination = candidate;
  } catch { /* Default to dashboard. */ }
  event.waitUntil((async () => {
    const tabs = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = tabs.find(client => client.url === destination.href);
    if (existing) return existing.focus();
    return clients.openWindow(destination.href);
  })());
});
// Messaging is optional; even when its remote scripts are unavailable the worker installs.
try { importScripts('/firebase-messaging-sw.js'); } catch (error) {
  console.warn('Admin push unavailable:', error);
}
