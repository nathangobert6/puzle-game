const SAFE_STORAGE = Symbol.for('pulze.safeStorage');
const warnedFailures = new Set();
const safeStorageByBackend = new WeakMap();
let defaultSafeStorage;

function reportFailure(key, operation, error) {
  const warningKey = `${operation}:${key}`;
  if (warnedFailures.has(warningKey)) return;
  warnedFailures.add(warningKey);
  console.error(`PULZE could not ${operation} local data "${key}".`, error);
}

export function createSafeStorage(storage) {
  if (storage?.[SAFE_STORAGE]) return storage;
  if (storage === undefined && defaultSafeStorage) return defaultSafeStorage;
  if (
    storage &&
    (typeof storage === 'object' || typeof storage === 'function') &&
    safeStorageByBackend.has(storage)
  ) {
    return safeStorageByBackend.get(storage);
  }

  let backend = storage;
  const isDefault = backend === undefined;
  if (isDefault) {
    try {
      backend = globalThis.localStorage;
    } catch (error) {
      reportFailure('localStorage', 'access', error);
      backend = null;
    }
  }

  const fallbackValues = new Map();
  const safeStorage = Object.freeze({
    [SAFE_STORAGE]: true,
    getItem(key) {
      if (fallbackValues.has(key)) return fallbackValues.get(key);
      try {
        return backend?.getItem(key) ?? null;
      } catch (error) {
        reportFailure(key, 'read', error);
        return null;
      }
    },
    setItem(key, value) {
      const serialized = String(value);
      try {
        if (!backend) throw new Error('localStorage is unavailable.');
        backend.setItem(key, serialized);
        fallbackValues.delete(key);
        return true;
      } catch (error) {
        reportFailure(key, 'write', error);
        fallbackValues.set(key, serialized);
        return false;
      }
    },
    removeItem(key) {
      try {
        if (!backend) throw new Error('localStorage is unavailable.');
        backend.removeItem(key);
        fallbackValues.delete(key);
        return true;
      } catch (error) {
        reportFailure(key, 'remove', error);
        fallbackValues.set(key, null);
        return false;
      }
    },
  });
  if (isDefault) defaultSafeStorage = safeStorage;
  if (
    backend &&
    (typeof backend === 'object' || typeof backend === 'function')
  ) {
    safeStorageByBackend.set(backend, safeStorage);
  }
  return safeStorage;
}

export function withCheckedStorageWrites(storage, operation) {
  const safeStorage = createSafeStorage(storage);
  const previous = new Map();
  const checkedStorage = {
    [SAFE_STORAGE]: true,
    getItem: (key) => safeStorage.getItem(key),
    setItem(key, value) {
      if (!previous.has(key)) previous.set(key, safeStorage.getItem(key));
      if (!safeStorage.setItem(key, value)) {
        throw new Error(`Impossible d'enregistrer les données PULZE "${key}".`);
      }
      return true;
    },
  };
  try {
    return operation(checkedStorage);
  } catch (error) {
    for (const [key, value] of [...previous].reverse()) {
      const restored = value === null
        ? safeStorage.removeItem(key)
        : safeStorage.setItem(key, value);
      if (!restored) console.error(`PULZE could not restore local data "${key}".`);
    }
    throw error;
  }
}

export function preserveCorruptValue(storage, key, value, error) {
  const safeStorage = createSafeStorage(storage);
  const backupKey = `pulze.recovery.v1.${encodeURIComponent(key)}`;
  if (safeStorage.getItem(backupKey) === null) {
    safeStorage.setItem(backupKey, value);
  }
  reportFailure(key, 'validate', error);
}

export function loadValidatedJSON(storage, key, createDefault, validate) {
  const safeStorage = createSafeStorage(storage);
  const saved = safeStorage.getItem(key);
  if (saved === null) return createDefault();

  try {
    return validate(JSON.parse(saved));
  } catch (error) {
    preserveCorruptValue(safeStorage, key, saved, error);
    return createDefault();
  }
}

export function loadValidatedValue(storage, key, createDefault, validate) {
  const safeStorage = createSafeStorage(storage);
  const saved = safeStorage.getItem(key);
  if (saved === null) return createDefault();

  try {
    return validate(saved);
  } catch (error) {
    preserveCorruptValue(safeStorage, key, saved, error);
    return createDefault();
  }
}
