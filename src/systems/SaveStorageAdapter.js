/**
 * Crystal Frontier — Storage Adapter Layer (v1.0 LocalStorage + Cloud-Ready Contract)
 * Decouples SaveManager from window.localStorage so a future cloud adapter
 * (syncing conflicts via updatedAt, version, and clientId) can drop in without
 * changing any gameplay, progression, or reward code.
 */

export const STORAGE_ERROR_CODES = Object.freeze({
  UNAVAILABLE: 'STORAGE_UNAVAILABLE',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
  READ_FAILED: 'READ_FAILED',
  WRITE_FAILED: 'WRITE_FAILED',
  CORRUPT_SAVE: 'CORRUPT_SAVE',
});

function isQuotaError(err) {
  if (!err) return false;
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014
  );
}

/**
 * Resolves a browser-like Storage instance safely (handles private mode / SSR / tests).
 */
export function resolveRawStorage(explicitStorage = null) {
  if (explicitStorage && typeof explicitStorage.getItem === 'function') {
    return explicitStorage;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * In-memory adapter used for unit tests, restricted WebViews, or incognito sessions
 * where LocalStorage is unavailable or blocked.
 */
export class MemoryStorageAdapter {
  constructor(initialEntries = null) {
    this.kind = 'memory';
    this._map = new Map();
    if (initialEntries && typeof initialEntries === 'object') {
      for (const [key, value] of Object.entries(initialEntries)) {
        if (typeof value === 'string') {
          this._map.set(key, value);
        }
      }
    }
  }

  isAvailable() {
    return true;
  }

  getItem(key) {
    return this._map.has(key) ? this._map.get(key) : null;
  }

  setItem(key, value) {
    this._map.set(key, String(value));
    return { ok: true, errorCode: null };
  }

  removeItem(key) {
    this._map.delete(key);
    return { ok: true, errorCode: null };
  }

  getUsageBytes(keys = null) {
    let bytes = 0;
    const entries = keys
      ? keys.map((k) => [k, this._map.get(k) ?? ''])
      : Array.from(this._map.entries());
    for (const [k, v] of entries) {
      bytes += (k.length + v.length) * 2;
    }
    return bytes;
  }
}

/**
 * LocalStorage adapter for Crystal Frontier v1.0.
 * Wraps every browser storage call in defensive error handling so quota limits
 * or SecurityError exceptions never interrupt gameplay.
 */
export class LocalStorageAdapter {
  constructor(rawStorage = null) {
    this.kind = 'localStorage';
    this._storage = resolveRawStorage(rawStorage);
  }

  isAvailable() {
    return Boolean(this._storage);
  }

  getItem(key) {
    if (!this._storage) return null;
    try {
      return this._storage.getItem(key);
    } catch {
      return null;
    }
  }

  setItem(key, value) {
    if (!this._storage) {
      return { ok: false, errorCode: STORAGE_ERROR_CODES.UNAVAILABLE };
    }
    try {
      this._storage.setItem(key, String(value));
      return { ok: true, errorCode: null };
    } catch (err) {
      return {
        ok: false,
        errorCode: isQuotaError(err)
          ? STORAGE_ERROR_CODES.QUOTA_EXCEEDED
          : STORAGE_ERROR_CODES.WRITE_FAILED,
      };
    }
  }

  removeItem(key) {
    if (!this._storage) {
      return { ok: false, errorCode: STORAGE_ERROR_CODES.UNAVAILABLE };
    }
    try {
      this._storage.removeItem(key);
      return { ok: true, errorCode: null };
    } catch {
      return { ok: false, errorCode: STORAGE_ERROR_CODES.WRITE_FAILED };
    }
  }

  getUsageBytes(keys = null) {
    if (!this._storage) return 0;
    try {
      let bytes = 0;
      if (Array.isArray(keys)) {
        for (const k of keys) {
          const v = this._storage.getItem(k);
          if (typeof v === 'string') {
            bytes += (k.length + v.length) * 2;
          }
        }
        return bytes;
      }
      if (typeof this._storage.length === 'number' && typeof this._storage.key === 'function') {
        for (let i = 0; i < this._storage.length; i += 1) {
          const k = this._storage.key(i);
          if (!k) continue;
          const v = this._storage.getItem(k) ?? '';
          bytes += (k.length + v.length) * 2;
        }
      }
      return bytes;
    } catch {
      return 0;
    }
  }
}

/**
 * Normalizes either a raw Storage object (e.g. window.localStorage / mock in tests)
 * or an existing SaveStorageAdapter instance into a unified adapter interface.
 */
export function ensureStorageAdapter(storageOrAdapter = null) {
  if (
    storageOrAdapter &&
    typeof storageOrAdapter.isAvailable === 'function' &&
    typeof storageOrAdapter.setItem === 'function' &&
    typeof storageOrAdapter.getItem === 'function'
  ) {
    return storageOrAdapter;
  }
  if (storageOrAdapter && typeof storageOrAdapter.getItem === 'function') {
    return new LocalStorageAdapter(storageOrAdapter);
  }
  const browserAdapter = new LocalStorageAdapter(null);
  return browserAdapter.isAvailable() ? browserAdapter : new MemoryStorageAdapter();
}

/**
 * Validates that a future async cloud sync provider implements the required contract
 * without coupling Crystal Frontier v1.0 to any backend or SDK.
 *
 * Expected cloud provider methods:
 *   - async pull(): Promise<{ payload: object | null, updatedAt: string | null }>
 *   - async push(payload: object, meta: { version, updatedAt, clientId }): Promise<{ ok: boolean }>
 */
export function isValidCloudSyncProvider(provider) {
  return Boolean(
    provider &&
      typeof provider.pull === 'function' &&
      typeof provider.push === 'function'
  );
}
