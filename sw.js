const CACHE_NAME = 'nottaid-shell-v53';
const SHELL_ASSETS = [
  './',
  './styles.css?v=53',
  './app.js?v=53',
  './sfx.js?v=53',
  './sfx/notta-splash.mp3',
  './sfx/notta-tap.mp3',
  './sfx/notta-pill.mp3',
  './sfx/notta-open.mp3',
  './sfx/notta-close.mp3',
  './sfx/notta-success.mp3',
  './sfx/notta-notif.mp3',
  './catat.html',
  './mascot-kapibara.webp?v=52',
  './notta-wave.webp?v=52',
  './notta-finance.webp?v=52',
  './notta-market.webp?v=52',
  './notta-home.webp?v=52',
  './notta-love.webp?v=52',
  './logo-nottaid.png',
  './icon-192.png?v=52',
  './manifest.webmanifest',
  './manifest-catat.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.includes('/api/')) return;
  event.respondWith(
    fetch(event.request, { cache: 'no-cache' }).catch(() => caches.match(event.request))
  );
});

self.addEventListener('push', (event) => {
  let data = { title: 'Pembaruan baru', body: 'Ketuk untuk membuka ringkasan.', url: './', tag: 'nottaid' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    }
  } catch {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: data.tag || 'nottaid',
      renotify: true,
      data: { url: data.url || './' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || './', self.location.origin + self.location.pathname).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
