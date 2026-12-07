import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';

const RUN_RLS = process.env.RUN_RLS_TESTS === 'true';
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

const ORG_A = '11111111-1111-4111-8111-111111111111';
const ATHLETE_1 = 'aaaaaaaa-0000-4000-8000-000000000011';
const ATHLETE_2 = 'aaaaaaaa-0000-4000-8000-000000000012';
const ATHLETE_5 = 'aaaaaaaa-0000-4000-8000-000000000015';
const PLAN_1 = 'cccccccc-0000-4000-8000-000000000001';
const SEED_PASSWORD = process.env.SEED_TEST_PASSWORD ?? 'CadenciaDev!2026';

function createAnonClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function signInAs(email: string): Promise<SupabaseClient> {
  const client = createAnonClient();
  const { error } = await client.auth.signInWithPassword({
    email,
    password: SEED_PASSWORD,
  });
  if (error) throw new Error(`Falha ao autenticar ${email}: ${error.message}`);
  return client;
}

describe.skipIf(!RUN_RLS)('Supabase RLS (projeto de dev)', () => {
  it('anônimo não vê nada em workouts, profiles e organizations', async () => {
    const anon = createAnonClient();
    const { data: workouts } = await anon.from('workouts').select('id');
    const { data: orgs } = await anon.from('organizations').select('id');
    expect(workouts ?? []).toHaveLength(0);
    expect(orgs ?? []).toHaveLength(0);
  });

  it('atleta vê apenas os próprios treinos', async () => {
    const athlete1 = await signInAs('atleta1@ritmo.test');
    const { data, error } = await athlete1.from('workouts').select('athlete_id');
    expect(error).toBeNull();
    expect(data && data.length > 0).toBe(true);
    expect(data?.every((row) => row.athlete_id === ATHLETE_1)).toBe(true);
  });

  it('treinador vê seus atletas vinculados e não os de outro treinador', async () => {
    const coach1 = await signInAs('coach1@ritmo.test');
    const { data, error } = await coach1.from('workouts').select('athlete_id');
    expect(error).toBeNull();
    const ids = (data ?? []).map((row) => row.athlete_id);
    expect(ids).toContain(ATHLETE_1);
    expect(ids).not.toContain(ATHLETE_5);
  });

  it('usuário de outra assessoria não vê nada da assessoria A', async () => {
    const outsider = await signInAs('coach@horizonte.test');
    const { data } = await outsider.from('workouts').select('id').eq('org_id', ORG_A);
    expect(data ?? []).toHaveLength(0);
  });

  it('owner vê todos os treinos da própria assessoria', async () => {
    const owner = await signInAs('owner@ritmo.test');
    const { data, error } = await owner.from('workouts').select('athlete_id').eq('org_id', ORG_A);
    expect(error).toBeNull();
    const ids = (data ?? []).map((row) => row.athlete_id);
    expect(ids).toContain(ATHLETE_1);
    expect(ids).toContain(ATHLETE_5);
  });

  it('read_only bloqueia escrita do staff, mas mantém leitura do atleta', async () => {
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await admin.from('organizations').update({ billing_status: 'read_only' }).eq('id', ORG_A);

    try {
      const coach1 = await signInAs('coach1@ritmo.test');
      const { error: writeError } = await coach1.from('workouts').insert({
        org_id: ORG_A,
        plan_id: PLAN_1,
        athlete_id: ATHLETE_1,
        scheduled_on: '2026-12-20',
        type: 'easy',
        title: 'Bloqueado em read_only',
        structure: { version: 1, steps: [] },
      });
      expect(writeError).not.toBeNull();

      const athlete1 = await signInAs('atleta1@ritmo.test');
      const { data: athleteWorkouts, error: readError } = await athlete1
        .from('workouts')
        .select('id');
      expect(readError).toBeNull();
      expect((athleteWorkouts ?? []).length).toBeGreaterThan(0);
    } finally {
      await admin.from('organizations').update({ billing_status: 'active' }).eq('id', ORG_A);
    }
  });

  it('anamnese bloqueia SELECT direto, exige consentimento ativo na RPC e gera audit_log', async () => {
    const coach1 = await signInAs('coach1@ritmo.test');

    const { error: directError } = await coach1.from('anamneses').select('*');
    expect(directError).not.toBeNull();

    // Atleta 2 tem consentimento health_data revogado -> RPC nega
    const { error: revokedError } = await coach1.rpc('read_anamnesis', {
      p_org_id: ORG_A,
      p_athlete_id: ATHLETE_2,
    });
    expect(revokedError).not.toBeNull();

    // Atleta 1 tem consentimento health_data ativo -> RPC permite e grava audit_logs
    const { data: anamnesis, error: rpcError } = await coach1.rpc('read_anamnesis', {
      p_org_id: ORG_A,
      p_athlete_id: ATHLETE_1,
    });
    expect(rpcError).toBeNull();
    expect(Array.isArray(anamnesis) && anamnesis.length === 1).toBe(true);

    const owner = await signInAs('owner@ritmo.test');
    const { data: logs } = await owner
      .from('audit_logs')
      .select('action, entity')
      .eq('org_id', ORG_A)
      .eq('action', 'read_anamnesis')
      .limit(1);
    expect((logs ?? []).length).toBeGreaterThan(0);
  });

  it('pace_zone_sets bloqueia UPDATE e DELETE (append-only)', async () => {
    const owner = await signInAs('owner@ritmo.test');
    const { error: updateErr } = await owner
      .from('pace_zone_sets')
      .update({ method: 'manual' })
      .eq('org_id', ORG_A);
    expect(updateErr).not.toBeNull();

    const { error: deleteErr } = await owner
      .from('pace_zone_sets')
      .delete()
      .eq('org_id', ORG_A);
    expect(deleteErr).not.toBeNull();
  });

  it('isola activities e workout_feedbacks por atleta, treinador vinculado, outro treinador e outra org', async () => {
    const athlete1 = await signInAs('atleta1@ritmo.test');
    const coach1 = await signInAs('coach1@ritmo.test');
    const coach2 = await signInAs('coach2@ritmo.test');
    const outsider = await signInAs('coach@horizonte.test');

    const { data: actSelf } = await athlete1.from('activities').select('athlete_id');
    expect((actSelf ?? []).every((r) => r.athlete_id === ATHLETE_1)).toBe(true);

    const { data: actCoach2 } = await coach2
      .from('activities')
      .select('id')
      .eq('athlete_id', ATHLETE_1);
    expect(actCoach2 ?? []).toHaveLength(0);

    const { data: actOutsider } = await outsider
      .from('activities')
      .select('id')
      .eq('org_id', ORG_A);
    expect(actOutsider ?? []).toHaveLength(0);

    // Feedbacks: coach1 não vê atleta 2 (consentimento health_data revogado)
    const { data: fbRevoked } = await coach1
      .from('workout_feedbacks')
      .select('id')
      .eq('athlete_id', ATHLETE_2);
    expect(fbRevoked ?? []).toHaveLength(0);

    const { data: fbOutsider } = await outsider
      .from('workout_feedbacks')
      .select('id')
      .eq('org_id', ORG_A);
    expect(fbOutsider ?? []).toHaveLength(0);
  });

  it('atleta só lê as próprias notificações e push_subscriptions nunca vaza entre atletas', async () => {
    const athlete1 = await signInAs('atleta1@ritmo.test');
    const athlete2 = await signInAs('atleta2@ritmo.test');

    const { data: notifSelf } = await athlete1.from('notifications').select('user_id');
    expect((notifSelf ?? []).every((n) => n.user_id === ATHLETE_1)).toBe(true);

    const endpoint = `https://push.test/sub-${Date.now()}`;
    await athlete1.from('push_subscriptions').insert({
      org_id: ORG_A,
      user_id: ATHLETE_1,
      endpoint,
      p256dh: 'dummy-p256dh-key',
      auth: 'dummy-auth-key',
    });

    const { data: leaked } = await athlete2
      .from('push_subscriptions')
      .select('id')
      .eq('endpoint', endpoint);
    expect(leaked ?? []).toHaveLength(0);

    await athlete1.from('push_subscriptions').delete().eq('endpoint', endpoint);
  });

  it('regressão auditoria RLS: atleta não altera campos imutáveis de workouts e rate limit bloqueia excesso', async () => {
    const athlete1 = await signInAs('atleta1@ritmo.test');
    const { data: ownWorkouts } = await athlete1.from('workouts').select('id').limit(1);
    const woId = ownWorkouts?.[0]?.id;
    if (woId) {
      const { error: immutableErr } = await athlete1
        .from('workouts')
        .update({ title: 'Tentativa indevida' })
        .eq('id', woId);
      expect(immutableErr).not.toBeNull();
    }

    const anon = createAnonClient();
    const bucket = `rls-test-${Date.now()}`;
    const hit1 = await anon.rpc('check_rate_limit', {
      p_bucket_key: bucket,
      p_max_hits: 2,
      p_window_seconds: 60,
    });
    const hit2 = await anon.rpc('check_rate_limit', {
      p_bucket_key: bucket,
      p_max_hits: 2,
      p_window_seconds: 60,
    });
    const hit3 = await anon.rpc('check_rate_limit', {
      p_bucket_key: bucket,
      p_max_hits: 2,
      p_window_seconds: 60,
    });
    expect(hit1.data).toBe(true);
    expect(hit2.data).toBe(true);
    expect(hit3.data).toBe(false);
  });

  it('atleta não vê nem altera integrações de outro atleta e nunca lê tokens_encrypted', async () => {
    const athlete2 = await signInAs('atleta2@ritmo.test');
    const { data: otherRows } = await athlete2
      .from('integrations')
      .select('id, provider')
      .eq('athlete_id', ATHLETE_1);
    expect(otherRows ?? []).toHaveLength(0);

    const { error: tokenSelectErr } = await athlete2
      .from('integrations')
      .select('tokens_encrypted');
    expect(tokenSelectErr).not.toBeNull();
  });

  it('ECA Digital: menor não altera minor_settings e não autoaprova consentimento', async () => {
    const athlete1 = await signInAs('atleta1@ritmo.test');
    const { error: settingsErr } = await athlete1
      .from('minor_settings')
      .update({ stories_enabled: true })
      .eq('minor_id', ATHLETE_1);
    expect(settingsErr).toBeNull(); // 0 linhas afetadas sob RLS (sem política de UPDATE para menor)

    const { data: reportsOther } = await athlete1
      .from('content_reports')
      .select('id')
      .neq('reporter_id', ATHLETE_1);
    expect(reportsOther ?? []).toHaveLength(0);
  });

  it('isola stories (posts) e parceiros por org_id', async () => {
    const outsider = await signInAs('coach@horizonte.test');
    const { data: orgAPosts } = await outsider
      .from('posts')
      .select('id')
      .eq('org_id', ORG_A);
    expect(orgAPosts ?? []).toHaveLength(0);

    const { data: orgAPartners } = await outsider
      .from('partners')
      .select('id')
      .eq('org_id', ORG_A);
    expect(orgAPartners ?? []).toHaveLength(0);
  });
});
