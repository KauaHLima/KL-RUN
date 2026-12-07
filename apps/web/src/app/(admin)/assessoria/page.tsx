import messages from '@/messages/pt-BR.json';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { OwnerOrgPanel } from '@/modules/organizations/ui/owner-org-panel';

export default async function AdminOrgPage() {
  let orgId: string | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      const { data: membership } = await supabase
        .from('memberships')
        .select('org_id')
        .eq('user_id', userData.user.id)
        .eq('role', 'owner')
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();
      orgId = membership?.org_id ?? null;
    }
  } catch {
    orgId = null;
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">
        {messages.pages.adminOrg.title}
      </h1>
      <OwnerOrgPanel initialOrgId={orgId} />
    </main>
  );
}
