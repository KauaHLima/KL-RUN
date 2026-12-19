import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession } from '@/lib/auth/session';
import { syncAthleteKnowledge } from '@/lib/rag/indexer';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const syncRequestSchema = z.object({
  athleteId: z.string().uuid(),
});

async function canAccessAthleteInOrg(params: {
  orgId: string;
  userId: string;
  userRole: string;
  athleteId: string;
}): Promise<boolean> {
  if (params.userRole === 'athlete') {
    return params.userId === params.athleteId;
  }
  if (params.userRole === 'coach' || params.userRole === 'owner') {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from('memberships')
      .select('user_id')
      .eq('org_id', params.orgId)
      .eq('user_id', params.athleteId)
      .eq('status', 'active')
      .maybeSingle();
    return Boolean(data);
  }
  return false;
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }
  if (!session.membership) {
    return NextResponse.json({ error: 'Sem assessoria ativa.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Corpo JSON inválido.' }, { status: 400 });
  }

  const parsed = syncRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Identificador de atleta inválido.' }, { status: 400 });
  }

  const allowed = await canAccessAthleteInOrg({
    orgId: session.membership.orgId,
    userId: session.user.id,
    userRole: session.membership.role,
    athleteId: parsed.data.athleteId,
  });

  if (!allowed) {
    return NextResponse.json(
      { error: 'Sem permissão para sincronizar o histórico deste atleta.' },
      { status: 403 },
    );
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return NextResponse.json(
      { error: 'Serviço de IA temporariamente indisponível (chave não configurada).' },
      { status: 503 },
    );
  }

  try {
    const result = await syncAthleteKnowledge({
      athleteId: parsed.data.athleteId,
      orgId: session.membership.orgId,
      limit: 30,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json(
      { error: 'Não foi possível sincronizar o histórico vetorial agora.' },
      { status: 500 },
    );
  }
}
