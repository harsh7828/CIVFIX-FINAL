/**
 * CIVFIX Offline Complaint Staging Utility
 * =========================================
 * Queues complaints when offline for later sync via Background Sync API.
 * Uses IndexedDB for persistent storage.
 */

const DB_NAME = 'civiq-offline';
const STORE_NAME = 'offline-complaints';
const DB_VERSION = 1;

// ─── Database Helpers ─────────────────────────────────────────────────────────

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function addToQueue(data) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record = {
      id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      token: localStorage.getItem('civiq_token'),
      data,
      createdAt: new Date().toISOString(),
      attempts: 0,
    };
    const request = store.add(record);
    request.onsuccess = () => resolve(record.id);
    request.onerror = () => reject(request.error);
  });
}

async function getQueueCount() {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(0);
  });
}

async function getQueue() {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => resolve([]);
  });
}

async function removeFromQueue(id) {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

async function clearQueue() {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

// ─── Online/Offline Detection ─────────────────────────────────────────────────

function isOnline() {
  return navigator.onLine;
}

// ─── Sync Registration ────────────────────────────────────────────────────────

async function registerBackgroundSync() {
  if (!('serviceWorker' in navigator) || !('SyncManager' in window)) {
    return false;
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.sync.register('sync-offline-complaints');
    return true;
  } catch {
    return false;
  }
}

// ─── Retry Queue ──────────────────────────────────────────────────────────────

async function retryQueue() {
  const queue = await getQueue();
  if (queue.length === 0) return { synced: 0, failed: 0, remaining: 0 };

  let synced = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      const response = await fetch('/api/complaints', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${item.token}`,
        },
        body: JSON.stringify(item.data),
      });

      if (response.ok) {
        await removeFromQueue(item.id);
        synced++;
      } else {
        failed++;
      }
    } catch {
      failed++;
    }
  }

  const remaining = await getQueueCount();
  return { synced, failed, remaining };
}

// ─── Register Service Worker ──────────────────────────────────────────────────

async function registerSW() {
  if (!('serviceWorker' in navigator)) {
    console.log('[PWA] Service Workers not supported');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    });
    console.log('[PWA] Service Worker registered:', registration.scope);
    return registration;
  } catch (err) {
    console.error('[PWA] Service Worker registration failed:', err.message);
    return null;
  }
}

export {
  openDB,
  addToQueue,
  getQueueCount,
  getQueue,
  removeFromQueue,
  clearQueue,
  isOnline,
  registerBackgroundSync,
  retryQueue,
  registerSW,
};