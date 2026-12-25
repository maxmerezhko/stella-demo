// Программа открывается и без интернета. При связи всегда берётся свежая версия файлов и кладётся в кэш,
// без связи — последняя сохранённая. Данные гостей (/api/) сюда не попадают.
'use strict';
const CACHE = 'hostel-v1';
const FILES = ['./', 'index.html', 'styles.css', 'i18n.js', 'app.js', 'staff.js', 'report.js', 'plan.js', 'clean.js', 'apt.js', 'home.js', 'night.js', 'pay.js', 'mrz.js', 'scan.js', 'eturista.js', 'cloud.js', 'icon.svg', 'icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all([...FILES, 'guest.html', 'guest.js'].map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin || new URL(r.url).pathname.startsWith('/api/')) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
