// Service Worker ligero para habilitar instalación PWA en Android, Windows y macOS
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Solo deja pasar red normalmente (necesario para Socket.IO y actualizaciones al instante)
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request));
});
