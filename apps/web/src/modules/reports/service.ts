import { ForbiddenError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface ContentReportItem {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

export async function submitContentReport(input: {
  targetType: string;
  targetId: string;
  reason: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { data: m } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();
  if (!m) throw new ForbiddenError();

  const { error } = await supabase.from('content_reports').insert({
    org_id: m.org_id,
    reporter_id: authData.user.id,
    target_type: input.targetType,
    target_id: input.targetId,
    reason: input.reason.trim(),
  });
  if (error) throw new ValidationError('Não foi possível registrar a denúncia.');
  createLogger().info('moderation.report.created', { orgId: m.org_id });
}

export async function listOpenContentReports(): Promise<ContentReportItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data: rows } = await supabase
    .from('content_reports')
    .select('id, target_type, target_id, reason, status, created_at')
    .eq('status', 'open')
    .order('created_at', { ascending: false });

  return (rows ?? []).map((r) => ({
    id: String(r.id),
    targetType: String(r.target_type),
    targetId: String(r.target_id),
    reason: String(r.reason),
    status: r.status as ContentReportItem['status'],
    createdAt: String(r.created_at),
  }));
}

export async function resolveContentReport(input: {
  reportId: string;
  resolution: 'resolved' | 'dismissed';
}) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const { error } = await supabase
    .from('content_reports')
    .update({
      status: input.resolution,
      resolved_at: new Date().toISOString(),
      resolved_by: authData.user.id,
    })
    .eq('id', input.reportId);

  if (error) throw new ForbiddenError('Apenas o owner pode resolver denúncias.');
}
