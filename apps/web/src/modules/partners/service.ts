import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface PartnerItem {
  id: string;
  name: string;
  category: string;
  couponCode: string;
  partnerUrl: string | null;
  description: string | null;
}

export interface ProfessionalItem {
  id: string;
  name: string;
  specialty: string;
  contactUrl: string | null;
  city: string | null;
}

/**
 * RN-06 e RN-08: leitura isolada por org_id apenas para adultos (RLS).
 * Nenhum dado do atleta é enviado a parceiros ou profissionais.
 */
export async function listPartnersAndProfessionals(): Promise<{
  partners: PartnerItem[];
  professionals: ProfessionalItem[];
}> {
  const supabase = await createSupabaseServerClient();
  const [{ data: partners }, { data: professionals }] = await Promise.all([
    supabase
      .from('partners')
      .select('id, name, category, coupon_code, partner_url, description')
      .eq('active', true)
      .order('name', { ascending: true }),
    supabase
      .from('professionals')
      .select('id, name, specialty, contact_url, city')
      .eq('active', true)
      .order('name', { ascending: true }),
  ]);

  return {
    partners: (partners ?? []).map((p) => ({
      id: String(p.id),
      name: String(p.name),
      category: String(p.category),
      couponCode: String(p.coupon_code),
      partnerUrl: p.partner_url ? String(p.partner_url) : null,
      description: p.description ? String(p.description) : null,
    })),
    professionals: (professionals ?? []).map((p) => ({
      id: String(p.id),
      name: String(p.name),
      specialty: String(p.specialty),
      contactUrl: p.contact_url ? String(p.contact_url) : null,
      city: p.city ? String(p.city) : null,
    })),
  };
}

async function getOwnerOrgId() {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: m } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('role', 'owner')
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();
  if (!m) throw new ForbiddenError('Apenas o owner pode gerenciar parceiros e diretório.');
  return { supabase, orgId: String(m.org_id) };
}

export async function createPartner(input: {
  name: string;
  category: string;
  couponCode: string;
  partnerUrl?: string | null;
  description?: string | null;
}) {
  const { supabase, orgId } = await getOwnerOrgId();
  const { error } = await supabase.from('partners').insert({
    org_id: orgId,
    name: input.name.trim(),
    category: input.category.trim(),
    coupon_code: input.couponCode.trim().toUpperCase(),
    partner_url: input.partnerUrl || null,
    description: input.description?.trim() || null,
  });
  if (error) throw new ValidationError('Não foi possível cadastrar o parceiro.');
}

export async function createProfessional(input: {
  name: string;
  specialty: string;
  contactUrl?: string | null;
  city?: string | null;
}) {
  const { supabase, orgId } = await getOwnerOrgId();
  const { error } = await supabase.from('professionals').insert({
    org_id: orgId,
    name: input.name.trim(),
    specialty: input.specialty.trim(),
    contact_url: input.contactUrl || null,
    city: input.city?.trim() || null,
  });
  if (error) throw new ValidationError('Não foi possível cadastrar o profissional.');
}
