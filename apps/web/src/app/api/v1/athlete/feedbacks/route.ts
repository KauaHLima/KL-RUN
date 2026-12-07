import { NextResponse } from 'next/server';
import { workoutFeedbackRequestSchema } from '@cadencia/contracts';
import { isAppError } from '@/lib/errors';
import { authenticateApiRequest } from '@/lib/supabase/bearer';
import { submitWorkoutFeedback } from '@/modules/feedbacks/service';

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (!auth) return NextResponse.json({ ok: false, code: 'UNAUTHORIZED' }, { status: 401 });

  const raw = await request.json().catch(() => null);
  const parsed = workoutFeedbackRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, code: 'VALIDATION_ERROR' }, { status: 400 });
  }

  try {
    const data = await submitWorkoutFeedback(parsed.data);
    return NextResponse.json({ ok: true, data }, { status: 201 });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json({ ok: false, code: error.code, message: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ ok: false, code: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
