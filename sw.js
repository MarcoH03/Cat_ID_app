// Service worker: makes the app open instantly and work offline.
// Bump VERSION whenever app files change so installed copies update.
const VERSION = 'v2';
// Other apps on the same github.io address share this storage: only touch what starts with this.
const PREFIX = 'anakin-';
const SHELL = PREFIX + VERSION;

const ASSETS = [
  './', 'manifest.webmanifest', 'css/app.css', 'fonts/shantell-sans.woff2',
  'js/app.js', 'js/store.js', 'js/db.js', 'js/dates.js', 'js/photos.js', 'js/doodles.js', 'js/cats.js', 'js/theme.js', 'js/ui.js', 'js/reminders.js', 'js/backup.js', 'js/cloud.js',
  'js/views/home.js', 'js/views/photos.js', 'js/views/addphotos.js', 'js/views/viewer.js', 'js/views/health.js', 'js/views/diary.js', 'js/views/todos.js', 'js/views/settings.js',
  'js/vendor/preact-htm.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  // `cache: 'reload'` skips the HTTP cache, so a new version never keeps old files.
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Files come from this version's cache as a set, never a mix of old and new ones. The network is
// only for what's missing.
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    const hit = await c.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(request);
    if (res.ok) c.put(request.mode === 'navigate' ? './' : request, res.clone());
    return res;
  })());
});
