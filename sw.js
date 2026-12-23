/* Keeps the app working with no signal. Bump V whenever a shell file changes. */
const V = 'tally-1.6';
const SHELL = ['./', 'index.html', 'css/style.css', 'fonts/archivo.woff2', 'js/data.js', 'js/calc.js', 'js/store.js', 'js/food.js', 'js/core.js', 'js/train.js', 'js/eat.js', 'js/coach.js', 'js/meals.js', 'js/mealplan.js', 'js/app.js', 'vendor/zxing.min.js', 'data/generic.csv', 'data/popular.csv', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })));
});
