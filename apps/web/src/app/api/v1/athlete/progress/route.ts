import { NextResponse } from 'next/server';
import { isAppError } from '@/lib/errors';
import { authenticateApiRequest } from '@/lib/supabase/bearer';
import { getAthleteProgressData } from '@/modules/progress/service';

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (!auth) return NextResponse.json({ ok: false, code: 'UNAUTHORIZED' }, { status: 401 });
  try {
    const data = await getAthleteProgressData();
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json({ ok: false, code: error.code, message: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ ok: false, code: 'INTERNAL_ERROR' }, { status: 500 });
  }
}
