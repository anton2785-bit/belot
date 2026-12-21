// App shell is cache-first; bump CACHE on every deploy. Other origins (fonts, Firebase) go to the network.
const CACHE = 'belot-v6';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/main.js', 'js/ui.js', 'js/motion.js', 'js/engine.js', 'js/bot.js',
  'js/store.js', 'js/sound.js', 'js/firebase-config.js', 'js/vendor/peerjs.min.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
