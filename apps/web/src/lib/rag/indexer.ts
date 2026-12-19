import { GoogleGenAI } from '@google/genai';
import { calculatePaceSecPerKm, formatPaceSecPerKm } from '@/domain/shared/units';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export const GEMINI_EMBEDDING_MODEL = 'gemini-embedding-001';
export const GEMINI_CHAT_MODEL = 'gemini-2.5-flash';
export const EMBEDDING_DIMENSION = 768;

export type KnowledgeSourceType = 'workout' | 'coach_feedback' | 'pb_profile';

export interface KnowledgeChunkMetadata {
  date?: string | null;
  distance_m?: number | null;
  duration_s?: number | null;
  pace?: string | null;
  avg_hr?: number | null;
  rpe?: number | null;
  has_pain?: boolean;
  pain_notes?: string | null;
  label?: string;
}

interface FeedPostDbRow {
  id: string;
  org_id: string;
  athlete_id: string;
  caption: string | null;
  distance_m: number | null;
  duration_s: number | null;
  avg_hr: number | null;
  performed_at: string;
  steps: unknown[] | null;
  rpe: number | null;
  has_pain: boolean | null;
  pain_notes: string | null;
  coach_feedback: string | null;
  coach_feedback_at: string | null;
}

interface RawStepLeaf {
  kind?: string;
  distance_m?: number;
  duration_s?: number;
  zone?: number;
}

interface RawStepNode extends RawStepLeaf {
  times?: number;
  steps?: RawStepLeaf[];
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }
  return new GoogleGenAI({ apiKey });
}

export function vectorToPgLiteral(values: number[]): string {
  return `[${values.map((v) => (Number.isFinite(v) ? v : 0)).join(',')}]`;
}

export async function generateEmbedding(
  text: string,
  taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' = 'RETRIEVAL_DOCUMENT',
): Promise<number[]> {
  const ai = getGeminiClient();
  const response = await ai.models.embedContent({
    model: GEMINI_EMBEDDING_MODEL,
    contents: text,
    config: {
      outputDimensionality: EMBEDDING_DIMENSION,
      taskType,
    },
  });

  const values = response.embeddings?.[0]?.values;
  if (!values || values.length === 0) {
    throw new Error('Resposta de embedding vazia da Gemini API.');
  }
  return values;
}

function formatDatePtBr(iso: string): string {
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split('-');
  if (!y || !m || !d) return datePart;
  return `${d}/${m}/${y}`;
}

function formatDuration(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}h${String(m).padStart(2, '0')}m${String(s).padStart(2, '0')}s`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatStepMeasure(step: RawStepLeaf): string {
  if (step.distance_m && step.distance_m > 0) {
    if (step.distance_m >= 1000) {
      const km = step.distance_m / 1000;
      return `${Number.isInteger(km) ? km : km.toFixed(1)}km`;
    }
    return `${step.distance_m}m`;
  }
  if (step.duration_s && step.duration_s > 0) {
    const m = Math.floor(step.duration_s / 60);
    const s = step.duration_s % 60;
    return s === 0 ? `${m}min` : `${m}:${String(s).padStart(2, '0')}`;
  }
  return '';
}

function summarizeStepsText(rawSteps: unknown[] | null): string | null {
  if (!Array.isArray(rawSteps) || rawSteps.length === 0) return null;
  const steps = rawSteps as RawStepNode[];
  const parts: string[] = [];

  for (const step of steps) {
    if (step.kind === 'repeat' && Array.isArray(step.steps)) {
      const times = Math.max(1, Number(step.times ?? 1));
      const inner = step.steps
        .map((leaf) => {
          const measure = formatStepMeasure(leaf);
          const zone = leaf.zone ? `Z${leaf.zone}` : '';
          const kind = leaf.kind === 'recovery' ? 'rec' : '';
          return [measure, kind, zone].filter(Boolean).join(' ');
        })
        .filter(Boolean)
        .join(' + ');
      if (inner) parts.push(`${times}x (${inner})`);
    } else {
      const measure = formatStepMeasure(step);
      const zone = step.zone ? `Z${step.zone}` : '';
      const kind =
        step.kind === 'warmup'
          ? 'Aquecimento'
          : step.kind === 'cooldown'
            ? 'Desaquecimento'
            : step.kind === 'recovery'
              ? 'Recuperação'
              : '';
      const chunk = [kind, measure, zone].filter(Boolean).join(' ');
      if (chunk) parts.push(chunk);
    }
  }

  return parts.length > 0 ? parts.join(' | ') : null;
}

export function formatFeedPostToChunk(post: FeedPostDbRow): {
  content: string;
  metadata: KnowledgeChunkMetadata;
} {
  const dateIso = String(post.performed_at).slice(0, 10);
  const dateBr = formatDatePtBr(post.performed_at);
  const distanceM = Number(post.distance_m ?? 0);
  const durationS = Number(post.duration_s ?? 0);
  const distanceKm = (distanceM / 1000).toFixed(2);
  const paceSec = distanceM > 0 && durationS > 0 ? calculatePaceSecPerKm(distanceM, durationS) : null;
  const paceStr = paceSec ? formatPaceSecPerKm(paceSec) : null;
  const stepsSummary = summarizeStepsText(post.steps);
  const hasPain = Boolean(post.has_pain);
  const painNotes = post.pain_notes?.trim() || null;

  const lines: string[] = [
    `Treino realizado em ${dateBr} (${dateIso}).`,
    `Distância: ${distanceKm} km (${distanceM} m).`,
    `Duração: ${formatDuration(durationS)}.`,
  ];

  if (paceStr) lines.push(`Ritmo médio: ${paceStr}.`);
  if (post.avg_hr !== null && post.avg_hr !== undefined) {
    lines.push(`Frequência cardíaca média: ${Number(post.avg_hr)} bpm.`);
  }
  if (stepsSummary) lines.push(`Estrutura/etapas: ${stepsSummary}.`);
  if (post.rpe !== null && post.rpe !== undefined) {
    lines.push(`PSE (percepção subjetiva de esforço): ${Number(post.rpe)}/10.`);
  }
  if (post.caption?.trim()) {
    lines.push(`Relato do atleta: ${post.caption.trim()}`);
  }
  if (hasPain) {
    lines.push(
      painNotes
        ? `ALERTA DE DOR REPORTADO: Sim — ${painNotes}`
        : 'ALERTA DE DOR REPORTADO: Sim (sem descrição adicional).',
    );
  } else {
    lines.push('Relato de dor: Não.');
  }
  if (post.coach_feedback?.trim()) {
    lines.push(`Feedback do treinador: ${post.coach_feedback.trim()}`);
  }

  return {
    content: lines.join('\n'),
    metadata: {
      date: dateIso,
      distance_m: distanceM,
      duration_s: durationS,
      pace: paceStr,
      avg_hr: post.avg_hr !== null ? Number(post.avg_hr) : null,
      rpe: post.rpe !== null ? Number(post.rpe) : null,
      has_pain: hasPain,
      pain_notes: painNotes,
      label: `Treino ${dateBr} · ${distanceKm} km`,
    },
  };
}

export function formatCoachFeedbackToChunk(post: FeedPostDbRow): {
  content: string;
  metadata: KnowledgeChunkMetadata;
} | null {
  const feedback = post.coach_feedback?.trim();
  if (!feedback) return null;

  const dateIso = String(post.coach_feedback_at ?? post.performed_at).slice(0, 10);
  const workoutDateBr = formatDatePtBr(post.performed_at);
  const distanceKm = (Number(post.distance_m ?? 0) / 1000).toFixed(2);
  const hasPain = Boolean(post.has_pain);

  const lines: string[] = [
    `Feedback do treinador sobre o treino de ${workoutDateBr} (${distanceKm} km):`,
    feedback,
  ];
  if (hasPain && post.pain_notes?.trim()) {
    lines.push(`Contexto de dor no treino: ${post.pain_notes.trim()}`);
  }

  return {
    content: lines.join('\n'),
    metadata: {
      date: dateIso,
      distance_m: Number(post.distance_m ?? 0),
      rpe: post.rpe !== null ? Number(post.rpe) : null,
      has_pain: hasPain,
      pain_notes: post.pain_notes?.trim() || null,
      label: `Feedback ${workoutDateBr}`,
    },
  };
}

export async function upsertKnowledgeChunk(params: {
  orgId: string;
  athleteId: string;
  sourceType: KnowledgeSourceType;
  sourceId: string;
  content: string;
  metadata: KnowledgeChunkMetadata;
}): Promise<void> {
  const embedding = await generateEmbedding(params.content, 'RETRIEVAL_DOCUMENT');
  const admin = createSupabaseAdminClient();

  const { error } = await admin.from('athlete_knowledge_chunks').upsert(
    {
      org_id: params.orgId,
      athlete_id: params.athleteId,
      source_type: params.sourceType,
      source_id: params.sourceId,
      content: params.content,
      metadata: params.metadata,
      embedding: vectorToPgLiteral(embedding),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'athlete_id,source_type,source_id' },
  );

  if (error) {
    throw new Error(`Falha ao gravar chunk vetorial: ${error.message}`);
  }
}

export async function indexFeedPostById(params: {
  postId: string;
  orgId: string;
}): Promise<{ indexed: number }> {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return { indexed: 0 };
  }

  const admin = createSupabaseAdminClient();
  const { data: post, error } = await admin
    .from('feed_posts')
    .select(
      'id, org_id, athlete_id, caption, distance_m, duration_s, avg_hr, performed_at, steps, rpe, has_pain, pain_notes, coach_feedback, coach_feedback_at',
    )
    .eq('id', params.postId)
    .eq('org_id', params.orgId)
    .maybeSingle();

  if (error || !post) {
    return { indexed: 0 };
  }

  const row = post as FeedPostDbRow;
  let indexed = 0;

  const workoutChunk = formatFeedPostToChunk(row);
  await upsertKnowledgeChunk({
    orgId: row.org_id,
    athleteId: row.athlete_id,
    sourceType: 'workout',
    sourceId: row.id,
    content: workoutChunk.content,
    metadata: workoutChunk.metadata,
  });
  indexed += 1;

  const feedbackChunk = formatCoachFeedbackToChunk(row);
  if (feedbackChunk) {
    await upsertKnowledgeChunk({
      orgId: row.org_id,
      athleteId: row.athlete_id,
      sourceType: 'coach_feedback',
      sourceId: row.id,
      content: feedbackChunk.content,
      metadata: feedbackChunk.metadata,
    });
    indexed += 1;
  }

  return { indexed };
}

export async function indexAthletePbProfile(params: {
  athleteId: string;
  orgId: string;
}): Promise<{ indexed: boolean }> {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return { indexed: false };
  }

  const admin = createSupabaseAdminClient();
  const [{ data: records }, { data: goals }] = await Promise.all([
    admin
      .from('personal_records')
      .select('distance_key, duration_s, achieved_at, is_current')
      .eq('org_id', params.orgId)
      .eq('athlete_id', params.athleteId)
      .order('achieved_at', { ascending: false }),
    admin
      .from('goals')
      .select('name, race_date, distance_m, target_time_s')
      .eq('org_id', params.orgId)
      .eq('athlete_id', params.athleteId)
      .order('race_date', { ascending: true })
      .limit(5),
  ]);

  const pbRows = records ?? [];
  const goalRows = goals ?? [];
  if (pbRows.length === 0 && goalRows.length === 0) {
    return { indexed: false };
  }

  const distanceMap: Record<string, number> = {
    '5K': 5000,
    '10K': 10000,
    '21.1K': 21100,
    '42.2K': 42200,
  };

  const lines: string[] = ['Perfil de Recordes Pessoais (PBs) e Metas de Prova do Atleta:'];

  if (pbRows.length > 0) {
    const bestByDistance = new Map<string, { duration_s: number; achieved_at: string }>();
    for (const rec of pbRows) {
      const key = String(rec.distance_key);
      const dur = Number(rec.duration_s);
      const existing = bestByDistance.get(key);
      if (!existing || dur < existing.duration_s) {
        bestByDistance.set(key, { duration_s: dur, achieved_at: String(rec.achieved_at) });
      }
    }
    for (const [key, best] of bestByDistance.entries()) {
      const distM = distanceMap[key] ?? 0;
      const paceSec = distM > 0 ? calculatePaceSecPerKm(distM, best.duration_s) : null;
      const pace = paceSec !== null ? formatPaceSecPerKm(paceSec) : null;
      const achievedBr = formatDatePtBr(best.achieved_at);
      lines.push(
        `- PB ${key}: ${formatDuration(best.duration_s)}${pace ? ` (ritmo ${pace})` : ''} em ${achievedBr}.`,
      );
    }
  } else {
    lines.push('- Sem recordes pessoais registrados.');
  }

  if (goalRows.length > 0) {
    lines.push('Provas-alvo cadastradas:');
    for (const goal of goalRows) {
      const km = (Number(goal.distance_m ?? 0) / 1000).toFixed(1);
      const target =
        goal.target_time_s !== null && goal.target_time_s !== undefined
          ? ` — meta ${formatDuration(Number(goal.target_time_s))}`
          : '';
      lines.push(
        `- ${String(goal.name)} (${km} km) em ${formatDatePtBr(String(goal.race_date))}${target}.`,
      );
    }
  }

  await upsertKnowledgeChunk({
    orgId: params.orgId,
    athleteId: params.athleteId,
    sourceType: 'pb_profile',
    sourceId: 'profile_pbs',
    content: lines.join('\n'),
    metadata: {
      date: new Date().toISOString().slice(0, 10),
      has_pain: false,
      label: 'Perfil de PBs e Metas',
    },
  });

  return { indexed: true };
}

export async function syncAthleteKnowledge(params: {
  athleteId: string;
  orgId: string;
  limit?: number;
}): Promise<{
  workoutsIndexed: number;
  feedbacksIndexed: number;
  pbProfileIndexed: boolean;
  skipped: number;
}> {
  const admin = createSupabaseAdminClient();
  const limit = Math.max(1, Math.min(params.limit ?? 30, 50));

  const { data: posts, error } = await admin
    .from('feed_posts')
    .select(
      'id, org_id, athlete_id, caption, distance_m, duration_s, avg_hr, performed_at, steps, rpe, has_pain, pain_notes, coach_feedback, coach_feedback_at',
    )
    .eq('org_id', params.orgId)
    .eq('athlete_id', params.athleteId)
    .order('performed_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Erro ao carregar histórico de treinos: ${error.message}`);
  }

  let workoutsIndexed = 0;
  let feedbacksIndexed = 0;
  let skipped = 0;

  for (const raw of (posts ?? []) as FeedPostDbRow[]) {
    try {
      const workoutChunk = formatFeedPostToChunk(raw);
      await upsertKnowledgeChunk({
        orgId: raw.org_id,
        athleteId: raw.athlete_id,
        sourceType: 'workout',
        sourceId: raw.id,
        content: workoutChunk.content,
        metadata: workoutChunk.metadata,
      });
      workoutsIndexed += 1;

      const feedbackChunk = formatCoachFeedbackToChunk(raw);
      if (feedbackChunk) {
        await upsertKnowledgeChunk({
          orgId: raw.org_id,
          athleteId: raw.athlete_id,
          sourceType: 'coach_feedback',
          sourceId: raw.id,
          content: feedbackChunk.content,
          metadata: feedbackChunk.metadata,
        });
        feedbacksIndexed += 1;
      }
    } catch {
      skipped += 1;
    }
  }

  let pbProfileIndexed = false;
  try {
    const res = await indexAthletePbProfile({
      athleteId: params.athleteId,
      orgId: params.orgId,
    });
    pbProfileIndexed = res.indexed;
  } catch {
    pbProfileIndexed = false;
  }

  return { workoutsIndexed, feedbacksIndexed, pbProfileIndexed, skipped };
}

export function enqueueFeedPostIndex(params: { postId: string; orgId: string }): void {
  if (!process.env.GEMINI_API_KEY?.trim()) return;
  void indexFeedPostById(params).catch(() => {
    console.warn('[kloop-rag] Falha silenciosa na indexação assíncrona de feed_post.');
  });
}
