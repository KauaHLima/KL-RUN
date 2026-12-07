import { get, set } from 'idb-keyval';

const ALLOWED_CACHE_PREFIX = 'cadencia:week:';
const FORBIDDEN_PATTERN =
  /(anamnes|health|saude|feedback|injur|lesao|medic|consent|route_geojson|coord)/i;

export interface OfflineCacheStorage {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
}

const defaultStorage: OfflineCacheStorage = {
  get: (key) => get(key),
  set: (key, value) => set(key, value),
};

export interface CachedWeekPayload<T> {
  updatedAtIso: string;
  weekStartIso: string;
  items: T;
}

function containsForbiddenKey(value: unknown, depth = 0): boolean {
  if (depth > 5 || value === null || value === undefined) return false;
  if (Array.isArray(value)) {
    return value.some((item) => containsForbiddenKey(item, depth + 1));
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_PATTERN.test(k)) return true;
      if (containsForbiddenKey(v, depth + 1)) return true;
    }
  }
  return false;
}

export function assertSafeOfflineCacheEntry(key: string, payload: unknown): void {
  if (!key.startsWith(ALLOWED_CACHE_PREFIX)) {
    throw new Error('OFFLINE_CACHE_KEY_NOT_ALLOWED: Apenas a semana atual de treinos pode ir ao cache offline.');
  }
  if (FORBIDDEN_PATTERN.test(key) || containsForbiddenKey(payload)) {
    throw new Error('OFFLINE_CACHE_SENSITIVE_DATA_BLOCKED: Dados de saúde, anamnese ou feedback não podem ser cacheados offline.');
  }
}

export async function saveCurrentWeekOffline<T>(
  weekStartIso: string,
  items: T,
  storage: OfflineCacheStorage = defaultStorage,
): Promise<CachedWeekPayload<T>> {
  const key = `${ALLOWED_CACHE_PREFIX}${weekStartIso}`;
  const payload: CachedWeekPayload<T> = {
    updatedAtIso: new Date().toISOString(),
    weekStartIso,
    items,
  };
  assertSafeOfflineCacheEntry(key, payload);
  await storage.set(key, payload);
  return payload;
}

export async function readCurrentWeekOffline<T>(
  weekStartIso: string,
  storage: OfflineCacheStorage = defaultStorage,
): Promise<CachedWeekPayload<T> | null> {
  const key = `${ALLOWED_CACHE_PREFIX}${weekStartIso}`;
  const found = await storage.get<CachedWeekPayload<T>>(key);
  return found ?? null;
}
