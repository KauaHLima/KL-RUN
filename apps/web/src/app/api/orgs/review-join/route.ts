import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const bodySchema = z.object({
  orgId: z.string().uuid(),
  athleteId: z.string().uuid(),
  decision: z.enum(['approve', 'decline']),
});

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 });
  }

  const { orgId, athleteId, decision } = parsed.data;

  const { data: staff } = await supabase
    .from('memberships')
    .select('role')
    .eq('org_id', orgId)
    .eq('user_id', user.id)
    .in('role', ['owner', 'coach'])
    .eq('status', 'active')
    .maybeSingle();

  if (!staff) {
    return NextResponse.json({ error: 'Sem permissão para aprovar solicitações.' }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();

  if (decision === 'decline') {
    await admin
      .from('memberships')
      .delete()
      .eq('org_id', orgId)
      .eq('user_id', athleteId)
      .eq('role', 'athlete')
      .eq('status', 'inactive');
    return NextResponse.json({ ok: true });
  }

  const { error: updateErr } = await admin
    .from('memberships')
    .update({ status: 'active' })
    .eq('org_id', orgId)
    .eq('user_id', athleteId)
    .eq('role', 'athlete');

  if (updateErr) {
    return NextResponse.json(
      { error: `Erro ao aprovar atleta: ${updateErr.message}` },
      { status: 500 },
    );
  }

  const { data: existingLink } = await admin
    .from('coach_athletes')
    .select('id')
    .eq('org_id', orgId)
    .eq('athlete_id', athleteId)
    .is('ended_at', null)
    .maybeSingle();

  if (!existingLink) {
    await admin.from('coach_athletes').insert({
      org_id: orgId,
      coach_id: user.id,
      athlete_id: athleteId,
    });
  }

  return NextResponse.json({ ok: true });
}
