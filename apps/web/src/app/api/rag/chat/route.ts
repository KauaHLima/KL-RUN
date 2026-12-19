import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession } from '@/lib/auth/session';
import {
  GEMINI_CHAT_MODEL,
  generateEmbedding,
  getGeminiClient,
  vectorToPgLiteral,
  type KnowledgeChunkMetadata,
} from '@/lib/rag/indexer';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const chatRequestSchema = z.object({
  question: z.string().trim().min(2).max(1000),
  athleteId: z.string().uuid(),
  role: z.enum(['coach', 'athlete']),
});

interface MatchedChunkRow {
  id: string;
  source_type: string;
  source_id: string;
  content: string;
  metadata: KnowledgeChunkMetadata | null;
  similarity: number;
}

export interface CopilotSourceItem {
  id: string;
  sourceType: string;
  date: string | null;
  label: string;
  hasPain: boolean;
  similarity: number;
}

async function verifyAthleteAccess(params: {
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

function buildSystemInstruction(effectiveRole: 'coach' | 'athlete'): string {
  const audienceLine =
    effectiveRole === 'coach'
      ? 'Você está respondendo a um TREINADOR de corrida analisando os dados do atleta.'
      : 'Você está respondendo diretamente ao ATLETA sobre o próprio histórico de treinos. Sempre que sugerir ajustes de carga, reforce que a decisão final deve ser alinhada com o treinador.';

  return [
    'Você é o Copiloto Kloop, assistente técnico de inteligência esportiva para corrida de rua e atletismo.',
    audienceLine,
    '',
    'REGRAS INEGOCIÁVEIS:',
    '1. Responda sempre em português do Brasil, de forma direta, objetiva e técnica (usando terminologia real de corrida: volume, ritmo/pace, zonas, PSE, intervalados, rodagem, limiar, progressão de carga).',
    '2. BASE EXCLUSIVA NO CONTEXTO: responda EXCLUSIVAMENTE com base nos registros recuperados fornecidos abaixo. NUNCA invente, estime ou extrapole métricas, datas, ritmos, distâncias ou feedbacks que não estejam explicitamente nos registros.',
    '3. Se os registros recuperados não forem suficientes para responder à pergunta, diga claramente que não há registros suficientes no histórico sincronizado e sugira sincronizar o histórico ou registrar mais sessões.',
    '4. CITE DADOS REAIS: sempre fundamente a resposta citando datas (DD/MM/AAAA) e números reais (distância, ritmo, tempo, PSE, FC) presentes nos registros recuperados.',
    '5. GUARDRAIL DE SAÚDE (OBRIGATÓRIO): se houver qualquer relato de dor (has_pain ou observação de dor) nos registros consultados, destaque um alerta de dor objetivo com a data e o relato exato. NUNCA forneça diagnóstico médico, NUNCA identifique patologias ou lesões específicas e NUNCA prescreva medicamentos ou tratamentos clínicos. Recomende avaliação por médico do esporte ou fisioterapeuta caso a dor persista.',
    '6. Seja conciso: use parágrafos curtos ou tópicos objetivos, sem floreios motivacionais genéricos.',
  ].join('\n');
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

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Envie uma pergunta válida (2 a 1000 caracteres).' },
      { status: 400 },
    );
  }

  const { question, athleteId } = parsed.data;
  const userRole = session.membership.role;
  const effectiveRole: 'coach' | 'athlete' =
    userRole === 'coach' || userRole === 'owner' ? parsed.data.role : 'athlete';

  const allowed = await verifyAthleteAccess({
    orgId: session.membership.orgId,
    userId: session.user.id,
    userRole,
    athleteId,
  });

  if (!allowed) {
    return NextResponse.json(
      { error: 'Sem permissão para consultar o histórico deste atleta.' },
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
    const queryEmbedding = await generateEmbedding(question, 'RETRIEVAL_QUERY');
    const supabase = await createSupabaseServerClient();

    const { data: matched, error: rpcError } = await supabase.rpc('match_athlete_chunks', {
      query_embedding: vectorToPgLiteral(queryEmbedding),
      target_athlete_id: athleteId,
      target_org_id: session.membership.orgId,
      match_count: 8,
    });

    if (rpcError) {
      return NextResponse.json(
        { error: 'Não foi possível consultar a base vetorial deste atleta.' },
        { status: 500 },
      );
    }

    const chunks = (Array.isArray(matched) ? matched : []) as MatchedChunkRow[];

    if (chunks.length === 0) {
      return NextResponse.json({
        answer:
          'Ainda não há registros sincronizados suficientes no histórico deste atleta para responder com precisão. Clique em "Sincronizar histórico" para indexar os últimos treinos e recordes pessoais.',
        sources: [] as CopilotSourceItem[],
        hasPainAlert: false,
      });
    }

    const sources: CopilotSourceItem[] = chunks.map((chunk) => {
      const meta = chunk.metadata ?? {};
      const date = typeof meta.date === 'string' ? meta.date : null;
      const defaultLabel =
        chunk.source_type === 'pb_profile'
          ? 'PBs e Metas'
          : chunk.source_type === 'coach_feedback'
            ? `Feedback ${date ?? ''}`.trim()
            : `Treino ${date ?? ''}`.trim();

      return {
        id: chunk.id,
        sourceType: chunk.source_type,
        date,
        label: typeof meta.label === 'string' && meta.label.trim() ? meta.label : defaultLabel,
        hasPain: Boolean(meta.has_pain),
        similarity: Number(chunk.similarity ?? 0),
      };
    });

    const hasPainAlert = sources.some((s) => s.hasPain);

    const contextBlock = chunks
      .map((chunk, idx) => {
        const meta = chunk.metadata ?? {};
        const header = `[Registro ${idx + 1} | tipo=${chunk.source_type} | data=${meta.date ?? 'sem-data'} | dor=${meta.has_pain ? 'SIM' : 'NAO'}]`;
        return `${header}\n${chunk.content}`;
      })
      .join('\n\n---\n\n');

    const prompt = [
      'REGISTROS RECUPERADOS DO HISTÓRICO DO ATLETA:',
      contextBlock,
      '',
      `PERGUNTA: ${question}`,
    ].join('\n');

    const ai = getGeminiClient();
    const completion = await ai.models.generateContent({
      model: GEMINI_CHAT_MODEL,
      contents: prompt,
      config: {
        systemInstruction: buildSystemInstruction(effectiveRole),
        temperature: 0.2,
      },
    });

    const answer =
      completion.text?.trim() ||
      'Não foi possível gerar uma síntese com os dados recuperados. Tente reformular a pergunta.';

    return NextResponse.json({
      answer,
      sources,
      hasPainAlert,
    });
  } catch {
    return NextResponse.json(
      { error: 'Erro ao processar a consulta no Copiloto Kloop.' },
      { status: 500 },
    );
  }
}
