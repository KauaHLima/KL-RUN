'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, ImagePlus, Share2, X } from 'lucide-react';
import {
  copyStoryCardToClipboard,
  downloadStoryCard,
  renderStoryCardToCanvas,
  shareStoryCard,
  type StoryCardInput,
  type StoryCardOptions,
  type StoryInkColor,
  type StoryTemplate,
} from '@/lib/storyCardGenerator';

const TEMPLATE_OPTIONS: Array<{ id: StoryTemplate; label: string }> = [
  { id: 'sticker', label: 'Sem fundo (Sticker)' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'photo', label: 'Foto' },
  { id: 'minimal', label: 'Vertical' },
];

export function StoryShareModal({
  input,
  onClose,
}: {
  input: StoryCardInput | null;
  onClose: () => void;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const hasGps = Boolean(input?.routePoints && input.routePoints.length >= 2);
  const hasBlocks = Boolean(input?.stepsBars && input.stepsBars.length > 0);
  const hasRpe = Boolean(input && input.rpe !== null && input.rpe !== undefined);

  const [template, setTemplate] = React.useState<StoryTemplate>('editorial');
  const [inkColor, setInkColor] = React.useState<StoryInkColor>('light');
  const [showGps, setShowGps] = React.useState(true);
  const [showBlocks, setShowBlocks] = React.useState(true);
  const [showRpe, setShowRpe] = React.useState(true);
  const [customPhotoUrl, setCustomPhotoUrl] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<'share' | 'copy' | 'download' | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  // Reset defaults when opening for a new post
  React.useEffect(() => {
    if (!input) return;
    setTemplate(input.photoUrl ? 'photo' : 'editorial');
    setInkColor('light');
    setShowGps(true);
    setShowBlocks(true);
    setShowRpe(true);
    setFeedback(null);
    setCustomPhotoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, [input]);

  React.useEffect(() => {
    return () => {
      if (customPhotoUrl) URL.revokeObjectURL(customPhotoUrl);
    };
  }, [customPhotoUrl]);

  const options = React.useMemo<StoryCardOptions>(
    () => ({
      template,
      transparentBg: template === 'sticker',
      inkColor,
      showGps: hasGps && showGps,
      showBlocks: hasBlocks && showBlocks,
      showRpe: hasRpe && showRpe,
      customPhotoUrl,
    }),
    [template, inkColor, hasGps, showGps, hasBlocks, showBlocks, hasRpe, showRpe, customPhotoUrl],
  );

  React.useEffect(() => {
    if (!input || !canvasRef.current) return;
    let cancelled = false;
    void renderStoryCardToCanvas(canvasRef.current, input, options).catch(() => {
      if (!cancelled) setFeedback('Erro ao renderizar prévia.');
    });
    return () => {
      cancelled = true;
    };
  }, [input, options]);

  React.useEffect(() => {
    if (!input) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [input, onClose]);

  if (!input || typeof document === 'undefined') return null;

  function handleCustomPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customPhotoUrl) URL.revokeObjectURL(customPhotoUrl);
    setCustomPhotoUrl(URL.createObjectURL(file));
  }

  async function handleShare() {
    if (!input) return;
    setBusy('share');
    setFeedback(null);
    try {
      const result = await shareStoryCard(input, options);
      setFeedback(result === 'downloaded' ? 'PNG baixado!' : null);
    } finally {
      setBusy(null);
    }
  }

  async function handleCopy() {
    if (!input) return;
    setBusy('copy');
    setFeedback(null);
    try {
      const ok = await copyStoryCardToClipboard(input, options);
      setFeedback(
        ok
          ? 'Imagem copiada! Cole nos Stories.'
          : 'Seu navegador não suporta copiar imagem — use Baixar PNG.',
      );
    } catch {
      setFeedback('Não foi possível copiar — use Baixar PNG.');
    } finally {
      setBusy(null);
    }
  }

  async function handleDownload() {
    if (!input) return;
    setBusy('download');
    setFeedback(null);
    try {
      await downloadStoryCard(input, options);
      setFeedback('Arquivo kloop-treino.png baixado.');
    } finally {
      setBusy(null);
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compartilhar nos Stories"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-white/10 bg-[#09090B] text-white sm:rounded-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <div>
            <h2 className="font-display text-sm font-bold">Card para Stories (9:16)</h2>
            <p className="text-[11px] text-zinc-400">Escolha o template e personalize</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3.5 sm:space-y-4 sm:py-4">
          {/* Live Canvas preview */}
          <div className="flex min-h-[180px] items-center justify-center sm:min-h-[220px]">
            <div
              className={`overflow-hidden rounded-xl border border-white/15 shadow-2xl ${
                template === 'sticker' ? 'flex w-full items-center justify-center p-3 sm:p-4' : ''
              }`}
              style={
                template === 'sticker'
                  ? inkColor === 'dark'
                    ? {
                        backgroundColor: '#D4D4D8',
                        backgroundImage:
                          'linear-gradient(45deg, rgba(0,0,0,0.08) 25%, transparent 25%), linear-gradient(-45deg, rgba(0,0,0,0.08) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(0,0,0,0.08) 75%), linear-gradient(-45deg, transparent 75%, rgba(0,0,0,0.08) 75%)',
                        backgroundSize: '16px 16px',
                        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      }
                    : {
                        backgroundColor: '#141417',
                        backgroundImage:
                          'linear-gradient(45deg, rgba(255,255,255,0.07) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.07) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.07) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.07) 75%)',
                        backgroundSize: '16px 16px',
                        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      }
                  : undefined
              }
            >
              <canvas
                ref={canvasRef}
                className={
                  template === 'sticker'
                    ? 'block h-auto max-h-[36dvh] w-full max-w-[320px] object-contain sm:max-h-[42dvh] sm:max-w-[340px]'
                    : 'block aspect-[9/16] max-h-[38dvh] w-auto sm:max-h-[44dvh]'
                }
              />
            </div>
          </div>

          {/* Horizontal template selector */}
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {TEMPLATE_OPTIONS.map((opt) => {
              const active = template === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTemplate(opt.id);
                    if (opt.id === 'sticker') setInkColor('light');
                  }}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-white bg-white text-black'
                      : 'border-white/15 bg-white/[0.04] text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Quick controls */}
          <div className="flex flex-wrap items-center gap-2">
            {hasGps ? (
              <button
                type="button"
                onClick={() => setShowGps((v) => !v)}
                aria-pressed={showGps}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                  showGps
                    ? 'border-[#60A5FA]/60 bg-[#60A5FA]/15 text-[#60A5FA]'
                    : 'border-white/15 text-zinc-400'
                }`}
              >
                Traçado GPS
              </button>
            ) : null}

            {hasBlocks ? (
              <button
                type="button"
                onClick={() => setShowBlocks((v) => !v)}
                aria-pressed={showBlocks}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                  showBlocks
                    ? 'border-[#F97316]/60 bg-[#F97316]/15 text-[#F97316]'
                    : 'border-white/15 text-zinc-400'
                }`}
              >
                Blocos
              </button>
            ) : null}

            {hasRpe ? (
              <button
                type="button"
                onClick={() => setShowRpe((v) => !v)}
                aria-pressed={showRpe}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                  showRpe
                    ? 'border-white/50 bg-white/15 text-white'
                    : 'border-white/15 text-zinc-400'
                }`}
              >
                PSE
              </button>
            ) : null}

            {template === 'sticker' ? (
              <div className="ml-auto inline-flex rounded-md border border-white/15 p-0.5">
                {(['light', 'dark'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setInkColor(c)}
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      inkColor === c ? 'bg-white text-black' : 'text-zinc-400'
                    }`}
                  >
                    {c === 'light' ? 'Branco' : 'Preto'}
                  </button>
                ))}
              </div>
            ) : null}

            {template === 'photo' ? (
              <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/10">
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Trocar foto</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCustomPhotoChange}
                  className="sr-only"
                />
              </label>
            ) : null}
          </div>

          {feedback ? (
            <p className="flex items-center gap-1.5 text-xs text-zinc-300">
              <Check className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
              <span>{feedback}</span>
            </p>
          ) : null}
        </div>

        {/* Footer actions */}
        <div className="shrink-0 space-y-2 border-t border-white/[0.08] bg-[#09090B] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleShare()}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white text-xs font-bold text-black transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>{busy === 'share' ? 'Gerando PNG...' : 'Compartilhar'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleCopy()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{busy === 'copy' ? 'Copiando...' : 'Copiar imagem'}</span>
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleDownload()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/10 text-xs font-medium text-zinc-300 hover:bg-white/5 hover:text-white disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Baixar PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
