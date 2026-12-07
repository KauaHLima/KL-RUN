'use client';

import * as React from 'react';
import { buildSafeStickerSvg } from '@/domain/community/rules';
import { Button } from '@/components/ui/button';

export function StickerGenerator({
  orgName,
  distanceM,
  durationS,
  paceSecPerKm,
  dateLabel,
  allowed = true,
}: {
  orgName: string;
  distanceM: number;
  durationS: number;
  paceSecPerKm: number;
  dateLabel: string;
  allowed?: boolean;
}) {
  if (!allowed) {
    return null;
  }

  const svg = buildSafeStickerSvg({
    orgName,
    distanceM,
    durationS,
    paceSecPerKm,
    dateLabel,
  });

  function handleDownloadPng() {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 420;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `cadencia-sticker-${dateLabel.replaceAll('/', '-')}.png`;
        link.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  return (
    <section className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
      <div>
        <h2 className="text-base font-semibold">Sticker para Instagram</h2>
        <p className="text-xs text-muted-foreground">
          Gera imagem local apenas com distância, tempo, ritmo e marca — sem mapa, endereço ou dados de saúde.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={handleDownloadPng}>
          Baixar sticker PNG
        </Button>
      </div>
    </section>
  );
}
