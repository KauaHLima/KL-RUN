'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Loader2, RefreshCw, Send, Sparkles, X } from 'lucide-react';

interface CopilotSource {
  id: string;
  sourceType: string;
  date: string | null;
  label: string;
  hasPain: boolean;
  similarity: number;
}

interface CopilotExchange {
  id: string;
  question: string;
  answer: string;
  sources: CopilotSource[];
  hasPainAlert: boolean;
}

export interface KloopCopilotDrawerProps {
  athleteId: string;
  athleteName?: string;
  role: 'coach' | 'athlete';
}

const QUICK_PROMPTS: Record<'coach' | 'athlete', readonly string[]> = {
  coach: [
    'Resumo de carga e dor dos últimos 14 dias',
    'Como foi a consistência nos treinos intervalados?',
    'Sugestão de ajuste para a próxima semana',
  ],
  athlete: [
    'Resumo da minha carga e relatos de dor nos últimos 14 dias',
    'Como foi minha consistência nos treinos intervalados?',
    'Quais pontos devo alinhar com meu treinador para a próxima semana?',
  ],
};

function formatSourceDate(iso: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function KloopCopilotDrawer({
  athleteId,
  athleteName,
  role,
}: KloopCopilotDrawerProps) {
  const [open, setOpen] = React.useState(false);
  const [question, setQuestion] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [syncMessage, setSyncMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [exchanges, setExchanges] = React.useState<CopilotExchange[]>([]);

  React.useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  async function handleSync() {
    setSyncing(true);
    setError(null);
    setSyncMessage(null);
    try {
      const res = await fetch('/api/rag/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ athleteId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        workoutsIndexed?: number;
        feedbacksIndexed?: number;
        pbProfileIndexed?: boolean;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'Não foi possível sincronizar o histórico.');
        return;
      }
      const workouts = data.workoutsIndexed ?? 0;
      const pbSuffix = data.pbProfileIndexed ? ' + PBs' : '';
      setSyncMessage(`${workouts} treino${workouts === 1 ? '' : 's'}${pbSuffix} sincronizados.`);
    } catch {
      setError('Falha de conexão ao sincronizar histórico.');
    } finally {
      setSyncing(false);
    }
  }

  async function submitQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);
    setQuestion('');

    try {
      const res = await fetch('/api/rag/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          athleteId,
          role,
        }),
      });

      const data = (await res.json()) as {
        answer?: string;
        sources?: CopilotSource[];
        hasPainAlert?: boolean;
        error?: string;
      };

      if (!res.ok || !data.answer) {
        setError(data.error ?? 'Não foi possível consultar o Copiloto Kloop.');
        return;
      }

      setExchanges((prev) => [
        {
          id: `${Date.now()}`,
          question: trimmed,
          answer: data.answer ?? '',
          sources: Array.isArray(data.sources) ? data.sources : [],
          hasPainAlert: Boolean(data.hasPainAlert),
        },
        ...prev,
      ]);
    } catch {
      setError('Falha de conexão ao consultar o Copiloto Kloop.');
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitQuestion(question);
  }

  const prompts = QUICK_PROMPTS[role];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-white/[0.14] bg-[#09090B] px-3 text-xs font-medium text-white transition-colors hover:border-white/30 hover:bg-white/[0.06]"
      >
        <Sparkles className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
        <span>Copiloto Kloop</span>
      </button>

      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[60] flex justify-end bg-black/70 backdrop-blur-[2px]"
              role="dialog"
              aria-modal="true"
              aria-label="Copiloto Kloop"
              onClick={(e) => {
                if (e.target === e.currentTarget) setOpen(false);
              }}
            >
              <aside className="flex h-[100dvh] w-full max-w-md flex-col overflow-hidden border-l border-white/[0.08] bg-[#09090B] text-white">
                {/* Cabeçalho */}
                <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.08] px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
                  <h2 className="text-sm font-semibold tracking-tight text-white">
                    Copiloto Kloop
                  </h2>
                </div>
                <p className="mt-0.5 truncate text-xs text-zinc-400">
                  {athleteName
                    ? `Análise baseada no histórico de ${athleteName}`
                    : 'Síntese técnica baseada nos treinos registrados'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar Copiloto Kloop"
                className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Barra de sincronização */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-2.5 text-xs sm:px-5">
              <span className="min-w-0 truncate tabular-nums text-zinc-400">
                {syncMessage ?? 'Base: últimos 30 treinos e PBs'}
              </span>
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing || loading}
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-zinc-200 transition-colors hover:text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{syncing ? 'Sincronizando…' : 'Sincronizar histórico'}</span>
              </button>
            </div>

            {/* Conteúdo rolável */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-white/[0.08]">
              {/* Chips de perguntas rápidas */}
              <div className="px-4 py-3.5 sm:px-5 sm:py-4">
                <p className="mb-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  Consultas rápidas
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {prompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={loading}
                      onClick={() => void submitQuestion(prompt)}
                      className="rounded-full border border-white/[0.1] px-3 py-1.5 text-left text-xs text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.05] hover:text-white disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              {error ? (
                <div className="px-5 py-3 text-xs text-rose-400" role="alert">
                  {error}
                </div>
              ) : null}

              {loading ? (
                <div className="flex items-center gap-2.5 px-5 py-6 text-xs text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin text-white" aria-hidden="true" />
                  <span>Consultando treinos e sintetizando resposta…</span>
                </div>
              ) : null}

              {exchanges.length === 0 && !loading ? (
                <div className="px-5 py-8 text-xs leading-relaxed text-zinc-500">
                  Faça uma pergunta sobre volume, ritmo, consistência, PSE ou relatos de dor. As
                  respostas usam exclusivamente os registros sincronizados deste atleta.
                </div>
              ) : null}

              {exchanges.map((item) => (
                <article key={item.id} className="space-y-3 px-5 py-4">
                  <p className="text-xs font-medium text-zinc-400">{item.question}</p>

                  {item.hasPainAlert ? (
                    <div className="flex items-start gap-2 border-l-2 border-amber-400/80 pl-3 text-xs text-amber-300">
                      <AlertTriangle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Há relato de dor nos registros consultados. Esta síntese é informativa e
                        não substitui avaliação médica ou fisioterapêutica.
                      </span>
                    </div>
                  ) : null}

                  <div className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-100 tabular-nums">
                    {item.answer}
                  </div>

                  {item.sources.length > 0 ? (
                    <div className="pt-2 border-t border-white/[0.06]">
                      <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                        Fontes consultadas ({item.sources.length})
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-400 tabular-nums">
                        {item.sources.map((src) => (
                          <span
                            key={src.id}
                            className={src.hasPain ? 'text-amber-300/90' : undefined}
                          >
                            {src.label}
                            {src.date && !src.label.includes('/')
                              ? ` · ${formatSourceDate(src.date)}`
                              : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>

            {/* Input de pergunta */}
            <form
              onSubmit={handleFormSubmit}
              className="flex shrink-0 items-center gap-2 border-t border-white/[0.08] bg-[#09090B] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Pergunte sobre treinos, ritmo, PSE ou dor…"
                maxLength={1000}
                disabled={loading}
                className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading || question.trim().length < 2}
                aria-label="Enviar pergunta"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-white text-[#09090B] transition-opacity hover:opacity-90 disabled:opacity-30"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          </aside>
        </div>,
            document.body,
          )
        : null}
    </>
  );
}
