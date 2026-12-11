const CACHE_NAME = 'sns-patrol-v2';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './data.js',
  './images/easy_01.webp',
  './images/easy_02.webp',
  './images/easy_03.webp',
  './images/normal_01.webp',
  './images/normal_02.webp',
  './images/normal_03.webp',
  './images/normal_04.webp',
  './images/normal_05.webp',
  './images/hard_01.webp',
  './images/hard_02.webp',
  './images/hard_04.webp',
  './images/hard_05.webp',
  './images/safe_01.webp',
  './images/safe_02.webp',
  './images/safe_03.webp',
  './images/safe_04.webp',
  './images/safe_05.webp',
  './images/safe_06.webp',
  './images/safe_07.webp',
  './images/safe_08.webp',
  './images/safe_09.webp',
  './images/safe_10.webp',
  './images/safe_11.webp',
  './images/safe_12.webp',
  './images/safe_13.webp',
  './images/safe_14.webp',
  './images/safe_15.webp'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(c => c.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(e.request, clone)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
