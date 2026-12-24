/* Keeps the app working with no signal. Bump V whenever a shell file changes. */
const V = 'tally-2.9';
const SHELL = ['./', 'index.html', 'css/style.css', 'fonts/archivo.woff2', 'js/data.js', 'js/calc.js', 'js/store.js', 'js/food.js', 'js/core.js', 'js/demos.js', 'js/demo.js', 'js/train.js', 'js/eat.js', 'js/coach.js', 'js/snap.js', 'js/meals.js', 'js/mealplan.js', 'js/app.js', 'vendor/zxing.min.js', 'data/generic.csv', 'data/popular.csv', 'manifest.webmanifest', 'icons/icon-192.png'];
const DATA = 'tally-products';   // barcode lists already fetched: kept across versions so offline scanning survives an update
const PICS = 'tally-demos';   // exercise pictures already seen, kept the same way
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('tally-') && x !== V && x !== DATA && x !== PICS).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const name = u.pathname.includes('/data/uk/') ? DATA : u.pathname.includes('/demo/') ? PICS : V;
  e.respondWith(caches.open(name).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./#workout'))); });
self.addEventListener('push', e => e.waitUntil((async () => { let l = ''; try { l = await (await (await caches.open('note')).match('note')).text(); } catch (x) {} await self.registration.showNotification('Rest over', { body: l || 'Time for your next set.', tag: 'rest', renotify: true, icon: 'icons/icon-192.png' }); })()));
