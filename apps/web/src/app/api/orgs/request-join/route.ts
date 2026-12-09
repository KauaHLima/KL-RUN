import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const bodySchema = z.object({
  orgId: z.string().uuid(),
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
    return NextResponse.json({ error: 'Selecione uma assessoria válida.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: org } = await admin
    .from('organizations')
    .select('id, name')
    .eq('id', parsed.data.orgId)
    .maybeSingle();

  if (!org) {
    return NextResponse.json({ error: 'Assessoria não encontrada.' }, { status: 404 });
  }

  const { data: existing } = await admin
    .from('memberships')
    .select('status')
    .eq('org_id', parsed.data.orgId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({
      ok: true,
      orgName: String(org.name),
      status: String(existing.status),
    });
  }

  // Usa status 'inactive' (permitido pelo CHECK existente em memberships) para representar solicitação pendente de aprovação
  const { error } = await admin.from('memberships').insert({
    org_id: parsed.data.orgId,
    user_id: user.id,
    role: 'athlete',
    status: 'inactive',
  });

  if (error) {
    return NextResponse.json(
      { error: `Não foi possível enviar a solicitação: ${error.message}` },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, orgName: String(org.name), status: 'inactive' });
}
