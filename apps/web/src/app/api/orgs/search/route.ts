import { NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();

  const admin = createSupabaseAdminClient();
  let query = admin
    .from('organizations')
    .select('id, name, slug')
    .order('name', { ascending: true })
    .limit(10);

  if (q.length > 0) {
    const safe = q.replace(/[%_,]/g, '');
    query = query.or(`name.ilike.%${safe}%,slug.ilike.%${safe}%`);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: 'Não foi possível buscar assessorias.' }, { status: 500 });
  }

  return NextResponse.json({
    organizations: (data ?? []).map((o) => ({
      id: String(o.id),
      name: String(o.name),
      slug: String(o.slug),
    })),
  });
}
