// The app lived at this address until December 2026 and stays installed on some devices, served from their
// memory. This file takes the place of its service worker: it empties that memory, leaves, and reloads the page.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) await caches.delete(key);
  await self.registration.unregister();
  for (const page of await self.clients.matchAll({ type: 'window' })) {
    // With a # in the address, going to the same address would only scroll: the search part forces a real load.
    const url = new URL(page.url);
    if (url.hash) url.search = '?moved';
    await page.navigate(url.href).catch(() => {});
  }
})()));
