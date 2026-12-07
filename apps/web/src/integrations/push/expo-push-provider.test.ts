import { describe, expect, it, vi } from 'vitest';
import { createExpoPushProvider, isExpoPushToken } from './expo-push-provider';

describe('ExpoPushProvider', () => {
  it('recognizes Expo push tokens and sends payload via Expo Push API', async () => {
    expect(isExpoPushToken('ExponentPushToken[abc123]')).toBe(true);
    expect(isExpoPushToken('https://fcm.googleapis.com/fcm/send/123')).toBe(false);

    const mockFetch = vi.fn(async () => new Response(JSON.stringify({ data: { status: 'ok' } }), { status: 200 }));
    const provider = createExpoPushProvider(mockFetch as unknown as typeof fetch);

    const res = await provider.send(
      { endpoint: 'ExponentPushToken[abc123]', p256dh: 'expo', auth: 'expo' },
      { title: 'Treino publicado', body: 'Confira sua planilha da semana', href: '/hoje' },
    );
    expect(res.delivered).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('ignores non-Expo endpoints safely', async () => {
    const mockFetch = vi.fn();
    const provider = createExpoPushProvider(mockFetch as unknown as typeof fetch);
    const res = await provider.send(
      { endpoint: 'https://web.push/endpoint', p256dh: 'k', auth: 'a' },
      { title: 'Teste', body: 'Corpo' },
    );
    expect(res.delivered).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
