const CACHE_NAME = 'nizamy-cache-v8';
const QURAN_CACHE = 'nizamy-quran-data-v2';
const AUDIO_CACHE = 'nizamy-audio-cache-v2';
const ASSET_CACHE = 'nizamy-external-assets-v2';

const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/images/android-chrome-512x512.png?v=6',
];

const getLocalDateYYYYMMDD = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const parseReminderMinutes = (value) => {
  if (typeof value !== 'string') return 6 * 60;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 6 * 60;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return 6 * 60;
  return h * 60 + m;
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache))
  );
});

self.addEventListener('activate', (event) => {
  const cacheWhitelist = [CACHE_NAME, QURAN_CACHE, AUDIO_CACHE, ASSET_CACHE];
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((name) => {
            if (!cacheWhitelist.includes(name)) return caches.delete(name);
            return null;
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

const readIdbKey = (store, key) =>
  new Promise((resolve) => {
    try {
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });

const checkHafalanInBackground = () =>
  new Promise((resolve) => {
    let db;
    const openReq = indexedDB.open('keyval-store');
    openReq.onerror = () => resolve();
    openReq.onsuccess = async (e) => {
      try {
        db = e.target.result;
        if (!db.objectStoreNames.contains('keyval')) return resolve();

        const tx = db.transaction(['keyval'], 'readonly');
        const store = tx.objectStore('keyval');
        const users = await readIdbKey(store, 'nizamy_hafalan_users');
        if (!Array.isArray(users) || users.length === 0) return resolve();

        const now = new Date();
        const today = getLocalDateYYYYMMDD(now);
        const nowMinutes = now.getHours() * 60 + now.getMinutes();
        const quietMs = 7 * 24 * 60 * 60 * 1000;
        let totalDue = 0;

        for (const user of users) {
          const userData = await readIdbKey(store, `nizamy_hafalan_data_${user.id}`);
          const profile = userData && userData.profile;
          if (!profile) continue;
          if (profile.reminderEnabled !== true) continue;

          if (profile.reminderDismissedAt) {
            const dismissed = typeof profile.reminderDismissedAt === 'number'
              ? profile.reminderDismissedAt
              : Date.parse(profile.reminderDismissedAt);
            if (!Number.isNaN(dismissed) && now.getTime() - dismissed < quietMs) continue;
          }

          if (nowMinutes < parseReminderMinutes(profile.reminderTime)) continue;

          if (Array.isArray(userData.items)) {
            totalDue += userData.items.filter((item) => item.nextReviewDate <= today).length;
          }
        }

        if (totalDue > 0) {
          await self.registration.showNotification('Waktunya Murajaah', {
            body: `Ada ${totalDue} hafalan yang perlu diulang hari ini.`,
            icon: '/images/logo_nizamy.png?v=6',
            badge: '/images/logo_nizamy.png?v=6',
            tag: 'nizamy-reminder',
            renotify: true,
            data: { url: '/hafalan/' },
          });

          const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
          for (const client of windowClients) {
            client.postMessage({ type: 'REMINDER_SENT', date: today });
          }
        }
      } catch (err) {
        console.debug('Background sync skipped:', err);
      } finally {
        if (db) db.close();
        resolve();
      }
    };
  });

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'hafalan-reminder-sync') {
    event.waitUntil(checkHafalanInBackground());
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // 1. Quran & Tafsir text APIs: Cache First
  if (
    url.hostname.includes('api.alquran.cloud') ||
    url.hostname.includes('api.quran.com') ||
    url.hostname.includes('equran.id')
  ) {
    event.respondWith(
      caches.open(QURAN_CACHE).then((cache) =>
        cache.match(req).then(
          (cached) =>
            cached ||
            fetch(req).then((res) => {
              if (res.ok) cache.put(req, res.clone());
              return res;
            })
        )
      )
    );
    return;
  }

  // 2. Audio CDNs: Cache First
  if (
    url.hostname.includes('everyayah.com') ||
    url.hostname.includes('audio.qurancdn.com')
  ) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then((cache) =>
        cache.match(req).then(
          (cached) =>
            cached ||
            fetch(req).then((res) => {
              if (res.ok) cache.put(req, res.clone());
              return res;
            })
        )
      )
    );
    return;
  }

  // 3. Google Fonts
  if (
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com')
  ) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const network = fetch(req)
            .then((res) => {
              if (res.ok) cache.put(req, res.clone());
              return res;
            })
            .catch(() => cached);
          return cached || network;
        })
      )
    );
    return;
  }

  // 4. First-party API requests: Network First
  if (url.pathname.includes('/api/') || url.pathname.endsWith('.php')) {
    event.respondWith(fetch(req));
    return;
  }

  // 5. Navigation (HTML): Network First with /index.html SPA fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        return (await caches.match(req)) || (await caches.match('/index.html'));
      })
    );
    return;
  }

  // 6. Same-origin static assets: Stale-While-Revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
      return null;
    })
  );
});
