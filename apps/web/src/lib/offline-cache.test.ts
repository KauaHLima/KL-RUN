import { describe, expect, it } from 'vitest';
import {
  assertSafeOfflineCacheEntry,
  readCurrentWeekOffline,
  saveCurrentWeekOffline,
  type OfflineCacheStorage,
} from './offline-cache';

function createMemoryStorage(): OfflineCacheStorage {
  const map = new Map<string, unknown>();
  return {
    async get<T>(key: string) {
      return map.get(key) as T | undefined;
    },
    async set(key: string, value: unknown) {
      map.set(key, value);
    },
  };
}

describe('offline-cache LGPD guard', () => {
  it('persists and reads current-week workouts safely', async () => {
    const storage = createMemoryStorage();
    await saveCurrentWeekOffline(
      '2026-12-07',
      [{ id: 'w-1', title: 'Rodagem Z2', scheduledOn: '2026-12-07', status: 'planned' }],
      storage,
    );

    const cached = await readCurrentWeekOffline<Array<{ id: string }>>('2026-12-07', storage);
    expect(cached?.weekStartIso).toBe('2026-12-07');
    expect(cached?.items).toHaveLength(1);
  });

  it('rejects non-week keys and any payload containing anamnesis, health or feedback', async () => {
    const storage = createMemoryStorage();

    expect(() => assertSafeOfflineCacheEntry('anamnesis:123', {})).toThrow(
      /OFFLINE_CACHE_KEY_NOT_ALLOWED/,
    );

    await expect(
      saveCurrentWeekOffline(
        '2026-12-07',
        [{ id: 'w-1', anamnesis: { injury: 'joelho' } }],
        storage,
      ),
    ).rejects.toThrow(/OFFLINE_CACHE_SENSITIVE_DATA_BLOCKED/);

    await expect(
      saveCurrentWeekOffline(
        '2026-12-07',
        [{ id: 'w-1', workout_feedbacks: [{ feeling: 4 }] }],
        storage,
      ),
    ).rejects.toThrow(/OFFLINE_CACHE_SENSITIVE_DATA_BLOCKED/);

    await expect(
      saveCurrentWeekOffline(
        '2026-12-07',
        [{ id: 'w-1', healthAndHabits: 'restrito' }],
        storage,
      ),
    ).rejects.toThrow(/OFFLINE_CACHE_SENSITIVE_DATA_BLOCKED/);
  });
});
