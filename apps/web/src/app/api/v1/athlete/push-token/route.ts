import { NextResponse } from 'next/server';
import { expoPushTokenRequestSchema } from '@cadencia/contracts';
import { isAppError } from '@/lib/errors';
import { authenticateApiRequest } from '@/lib/supabase/bearer';
import { savePushSubscription } from '@/modules/notifications/service';

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (!auth) return NextResponse.json({ ok: false, code: 'UNAUTHORIZED' }, { status: 401 });

  const raw = await request.json().catch(() => null);
  const parsed = expoPushTokenRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, code: 'VALIDATION_ERROR' }, { status: 400 });
  }

  try {
    await savePushSubscription({
      endpoint: parsed.data.expoPushToken,
      p256dh: 'expo-native',
      auth: 'expo-native',
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json({ ok: false, code: error.code, message: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ ok: false, code: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
