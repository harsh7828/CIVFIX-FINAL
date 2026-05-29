/**
 * CIVFIX Service Worker
 * ======================
 * Provides offline-first PWA capabilities:
 *   - Cache API responses for offline viewing
 *   - Precache critical assets
 *   - Background sync for offline complaint submissions
 *   - Low-bandwidth optimization
 */

const CACHE_NAME = 'civiq-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
];

// ─── Install ────────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Cache preload partial:', err.message);
      });
    })
  );
  self.skipWaiting();
});

// ─── Activate ───────────────────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// ─── Fetch (Cache-First for API, Network-First for pages) ───────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // API calls — network-first, fallback to cache
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Images from Cloudinary / uploads — cache-first
  if (
    request.destination === 'image' ||
    url.hostname.includes('cloudinary.com')
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Google Fonts — cache-first
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Default: network-first
  event.respondWith(networkFirst(request));
});

// ─── Background Sync ────────────────────────────────────────────────────────
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-offline-complaints') {
    event.waitUntil(syncOfflineComplaints());
  }
});

// ─── Push Notification ──────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;

  try {
    const payload = event.data.json();
    const options = {
      body: payload.message || 'CIVFIX update',
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png',
      vibrate: [200, 100, 200],
      data: payload,
      actions: payload.complaintId
        ? [{ action: 'view', title: 'View Complaint' }]
        : undefined,
    };

    event.waitUntil(
      self.registration.showNotification(
        payload.title || 'CIVFIX',
        options
      )
    );
  } catch {
    event.waitUntil(
      self.registration.showNotification('CIVFIX', {
        body: event.data.text(),
        icon: '/icons/icon-192x192.png',
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const complaintId = event.notification.data?.complaintId;
  if (complaintId) {
    event.waitUntil(
      clients.openWindow(`/complaint/${complaintId}`)
    );
  } else {
    event.waitUntil(clients.openWindow('/'));
  }
});

// ─── Strategies ─────────────────────────────────────────────────────────────

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response('Offline', { status: 503 });
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return caches.match(request).then((cached) => {
      return (
        cached ||
        new Response(JSON.stringify({ success: false, message: 'You are offline' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    });
  }
}

// ─── Offline Complaint Sync ──────────────────────────────────────────────────

async function syncOfflineComplaints() {
  try {
    const db = await openDB();
    const complaints = await getAllFromStore(db, 'offline-complaints');

    for (const complaint of complaints) {
      try {
        const response = await fetch('/api/complaints', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${complaint.token}`,
          },
          body: JSON.stringify(complaint.data),
        });

        if (response.ok) {
          await deleteFromStore(db, 'offline-complaints', complaint.id);
        }
      } catch {
        // Keep in queue for next sync
      }
    }
  } catch (err) {
    console.error('[SW] Offline sync failed:', err.message);
  }
}

// ─── IndexedDB Helpers ───────────────────────────────────────────────────────

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('civiq-offline', 1);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('offline-complaints')) {
        db.createObjectStore('offline-complaints', { keyPath: 'id' });
      }
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

function getAllFromStore(db, storeName) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

function deleteFromStore(db, storeName, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = (e) => reject(e.target.error);
  });
}