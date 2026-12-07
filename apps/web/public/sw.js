const CACHE_NAME = 'cadencia-shell-v3';
const SHELL_URLS = ['/', '/hoje', '/semana', '/progresso', '/manifest.webmanifest'];
const NEVER_CACHE_PATTERN = /(\/api\/|anamnese|anamnes|health|feedback|auth)/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (NEVER_CACHE_PATTERN.test(event.request.url)) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && event.request.url.startsWith(self.location.origin)) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request)),
  );
});

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : { title: 'Cadência', body: 'Nova atualização.' };
  event.waitUntil(
    self.registration.showNotification(data.title || 'Cadência', {
      body: data.body || '',
      icon: '/icons/icon-192.svg',
      data: { href: data.href || '/hoje' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.href) || '/hoje';
  event.waitUntil(self.clients.openWindow(target));
});
