/**
 * Capa de persistencia local-first para ATiempoEs.
 * Combina IndexedDB (redes GTFS, horarios 24h, favoritos, reportes y packs offline)
 * con localStorage para preferencias instantáneas en el arranque.
 */

const DB_NAME = 'ATiempoEsDB';
const DB_VERSION = 1;
const PREF_PREFIX = 'atiempoes_';

const STORES = [
  { name: 'networks', keyPath: 'id' },
  { name: 'schedules', keyPath: 'id' },
  { name: 'favorites', keyPath: 'id' },
  { name: 'reports', keyPath: 'id' },
  { name: 'offline_packs', keyPath: 'cityId' },
  { name: 'meta', keyPath: 'key' }
];

const memoryFallback = {
  prefs: new Map(),
  stores: new Map(STORES.map((s) => [s.name, new Map()]))
};

let dbPromise = null;
let usingMemoryFallback = false;

export function getPref(key, fallback = null) {
  try {
    if (typeof localStorage === 'undefined') {
      return memoryFallback.prefs.has(key) ? memoryFallback.prefs.get(key) : fallback;
    }
    const raw = localStorage.getItem(PREF_PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function setPref(key, value) {
  try {
    if (typeof localStorage === 'undefined') {
      memoryFallback.prefs.set(key, value);
      return;
    }
    localStorage.setItem(PREF_PREFIX + key, JSON.stringify(value));
  } catch {
    memoryFallback.prefs.set(key, value);
  }
}

export function removePref(key) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(PREF_PREFIX + key);
    }
  } catch {
    // ignore storage quota errors
  }
  memoryFallback.prefs.delete(key);
}

export function initDB() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      usingMemoryFallback = true;
      resolve(null);
      return;
    }

    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        for (const spec of STORES) {
          if (!db.objectStoreNames.contains(spec.name)) {
            db.createObjectStore(spec.name, { keyPath: spec.keyPath });
          }
        }
      };

      request.onsuccess = (event) => {
        const db = event.target.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };

      request.onerror = () => {
        usingMemoryFallback = true;
        resolve(null);
      };
    } catch {
      usingMemoryFallback = true;
      resolve(null);
    }
  });

  return dbPromise;
}

function getKeyProp(storeName) {
  const found = STORES.find((s) => s.name === storeName);
  return found ? found.keyPath : 'id';
}

async function idbGetAll(storeName) {
  const db = await initDB();
  if (!db || usingMemoryFallback) {
    return Array.from(memoryFallback.stores.get(storeName).values());
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbGet(storeName, key) {
  const db = await initDB();
  if (!db || usingMemoryFallback) {
    return memoryFallback.stores.get(storeName).get(key) || null;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(storeName, item) {
  const keyProp = getKeyProp(storeName);
  memoryFallback.stores.get(storeName).set(item[keyProp], item);

  const db = await initDB();
  if (!db || usingMemoryFallback) return item;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(item);
      tx.oncomplete = () => resolve(item);
      tx.onerror = () => resolve(item);
    } catch {
      resolve(item);
    }
  });
}

async function idbDelete(storeName, key) {
  memoryFallback.stores.get(storeName).delete(key);

  const db = await initDB();
  if (!db || usingMemoryFallback) return true;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbClear(storeName) {
  memoryFallback.stores.get(storeName).clear();

  const db = await initDB();
  if (!db || usingMemoryFallback) return true;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function saveNetworkToCache(city) {
  if (!city || !city.id) return null;
  return idbPut('networks', {
    ...city,
    cachedAt: Date.now()
  });
}

export async function getCachedNetwork(cityId) {
  return idbGet('networks', cityId);
}

export async function saveSchedulePack(cityId, pack) {
  return idbPut('schedules', {
    id: cityId,
    ...pack,
    savedAt: Date.now()
  });
}

export async function getSchedulePack(cityId) {
  return idbGet('schedules', cityId);
}

export async function getFavorites(cityId = null) {
  const all = await idbGetAll('favorites');
  if (!cityId) return all;
  return all.filter((item) => item.cityId === cityId);
}

export async function putFavorite(favorite) {
  return idbPut('favorites', {
    ...favorite,
    updatedAt: Date.now()
  });
}

export async function deleteFavorite(id) {
  return idbDelete('favorites', id);
}

export async function getReports(cityId = null) {
  const all = await idbGetAll('reports');
  const filtered = cityId ? all.filter((r) => r.cityId === cityId) : all;
  return filtered.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function putReport(report) {
  return idbPut('reports', report);
}

export async function getOfflinePacks() {
  return idbGetAll('offline_packs');
}

export async function getOfflinePack(cityId) {
  return idbGet('offline_packs', cityId);
}

export async function putOfflinePack(packMeta) {
  return idbPut('offline_packs', packMeta);
}

export async function deleteOfflinePack(cityId) {
  await idbDelete('schedules', cityId);
  return idbDelete('offline_packs', cityId);
}

export async function setMeta(key, value) {
  return idbPut('meta', { key, value, updatedAt: Date.now() });
}

export async function getMeta(key) {
  const record = await idbGet('meta', key);
  return record ? record.value : null;
}

export async function clearAllOfflineData() {
  await Promise.all([
    idbClear('networks'),
    idbClear('schedules'),
    idbClear('offline_packs'),
    idbClear('meta')
  ]);
}
