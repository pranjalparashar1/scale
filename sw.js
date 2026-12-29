const BUILD = '__BUILD__';
const CACHE_PREFIX = 'scale-';
const CACHE_NAME = `${CACHE_PREFIX}${BUILD}`;
// The large food tables, fetched when first needed. They outlive builds; a new table gets a new number.
const DATA_CACHE = `${CACHE_PREFIX}data-3`;
const PRECACHE_URLS = [
  './',
  './index.html',
  `./styles.css?v=${BUILD}`,
  './scale-core.js',
  './food-core.js',
  './food-common.js',
  './food.js',
  './food-rows.js',
  './day-picker.js',
  './year-grid.js',
  './day-menu.js',
  './weight-wheel.js',
  './day-pop.js',
  './save-button.js',
  './goal-words.js',
  './constellation.js',
  './food-dial.js',
  './food-table.js',
  './own-meals.js',
  './food-typed.js',
  './food-scan.js',
  './food-ean.js',
  './photos.js',
  './lapse.js',
  './align.js',
  './outline.js',
  './level.js',
  './backup.js',
  './receipt.js',
  './burn.js',
  './walking.js',
  `./app.js?v=${BUILD}`,
  './dev-mode.js',
  './debug-log.js',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];
const PING_TIMEOUT_MS = 4000;

// All or nothing: if one file cannot be fetched the install is abandoned and the
// previous build, with its complete cache, keeps running.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const takeOver = caches.keys().then(async (keys) => {
    // Other apps share this origin (github.io), so only ever delete Scale's own caches
    const old = keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME && k !== DATA_CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    return old.length > 0;
  });
  event.waitUntil(takeOver);
  // Outside waitUntil: a navigation waits for activation, so awaiting one here would deadlock
  takeOver.then((isUpdate) => (isUpdate ? recoverStuckPages() : null)).catch(() => {});
});

// A healthy page answers the ping and reloads itself at a safe moment. A visible page
// that stays silent is frozen or predates the ping, so it is reloaded from here.
async function recoverStuckPages() {
  const pages = await self.clients.matchAll({ type: 'window' });
  await Promise.all(
    pages
      .filter((page) => page.visibilityState === 'visible')
      .map(async (page) => {
        if (await answersPing(page)) return;
        await page.navigate?.(page.url)?.catch(() => null);
      }),
  );
}

function answersPing(page) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const settle = (answered) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(answered);
    };
    const timer = setTimeout(() => settle(false), PING_TIMEOUT_MS);
    channel.port1.onmessage = () => settle(true);
    page.postMessage({ type: 'scale-ping' }, [channel.port2]);
  });
}

// Cache first: launches never wait on the network. New builds arrive through sw.js itself.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.open(new URL(request.url).pathname.includes('/food-data/') ? DATA_CACHE : CACHE_NAME).then(async (cache) => {
      const key = request.mode === 'navigate' ? './index.html' : request;
      const hit = await cache.match(key);
      if (hit) return hit;
      // Refill the cache if something else on this origin emptied it
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(key, response.clone()));
      return response;
    }),
  );
});
