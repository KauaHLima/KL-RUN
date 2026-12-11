export interface StoryStepBar {
  weight: number;
  zone: number;
}

export type StoryTemplate = 'sticker' | 'editorial' | 'photo' | 'minimal';
export type StoryInkColor = 'light' | 'dark';

export interface StoryCardInput {
  athleteName: string;
  performedAt: string;
  caption?: string | null;
  photoUrl?: string | null;
  distanceM: number;
  durationS: number;
  paceLabel: string;
  rpe?: number | null;
  stepsBars?: StoryStepBar[];
  stepsSummary?: string | null;
  routePoints?: [number, number][] | null;
}

export interface StoryCardOptions {
  template: StoryTemplate;
  transparentBg?: boolean;
  inkColor?: StoryInkColor;
  showGps?: boolean;
  showBlocks?: boolean;
  showRpe?: boolean;
  customPhotoUrl?: string | null;
}

const WIDTH = 1080;
const HEIGHT = 1920;
const PAD_X = 80;
const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

const ZONE_COLORS: Record<number, string> = {
  1: '#60A5FA',
  2: '#34D399',
  3: '#FBBF24',
  4: '#F97316',
  5: '#EF4444',
};

const ZONE_HEIGHTS: Record<number, number> = {
  1: 0.36,
  2: 0.52,
  3: 0.68,
  4: 0.86,
  5: 1,
};

function formatHms(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return h > 0
    ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatHmsFull(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDistanceKm(distanceM: number): string {
  return `${(distanceM / 1000).toFixed(2).replace('.', ',')} km`;
}

function formatDatePtBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1] ?? '';
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 1) {
      last = last.slice(0, -1);
    }
    if (lines.join(' ').length < text.trim().length) {
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
}

/**
 * Draws the KLOOP wordmark with stylized continuous double-oval track ("OO").
 */
function drawKloopLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  accentColor = '#60A5FA',
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `900 ${size}px ${SANS}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const klWidth = ctx.measureText('KL').width;
  ctx.fillText('KL', x, y);

  // Double-oval track mark ("OO")
  const trackX = x + klWidth + size * 0.06;
  const trackW = size * 1.42;
  const trackH = size * 0.72;
  const trackY = y + size * 0.14;
  const rOuter = trackH / 2;
  const strokeW = Math.max(3, size * 0.085);

  ctx.strokeStyle = color;
  ctx.lineWidth = strokeW;
  ctx.beginPath();
  ctx.roundRect(trackX, trackY, trackW, trackH, rOuter);
  ctx.stroke();

  // Inner parallel track lane
  const inset = strokeW * 1.65;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = Math.max(2, strokeW * 0.72);
  ctx.beginPath();
  ctx.roundRect(
    trackX + inset,
    trackY + inset,
    trackW - inset * 2,
    trackH - inset * 2,
    Math.max(4, (trackH - inset * 2) / 2),
  );
  ctx.stroke();

  // Diagonal crossover connector (infinity loop feel)
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.5, strokeW * 0.85);
  ctx.beginPath();
  ctx.moveTo(trackX + trackW * 0.38, trackY + trackH - inset * 0.5);
  ctx.lineTo(trackX + trackW * 0.62, trackY + inset * 0.5);
  ctx.stroke();

  // "P"
  ctx.fillStyle = color;
  ctx.fillText('P', trackX + trackW + size * 0.07, y);
  ctx.restore();
}

/**
 * Projects [lat, lng] points with cos(meanLat) correction and draws clean GPS route.
 */
export function drawGpsRoute(
  ctx: CanvasRenderingContext2D,
  points: [number, number][],
  box: { x: number; y: number; width: number; height: number },
  style: {
    strokeColor: string;
    glowColor: string;
    lineWidth?: number;
    padding?: number;
  },
) {
  if (!points || points.length < 2) return;

  const meanLat = points.reduce((sum, p) => sum + p[0], 0) / points.length;
  const cosLat = Math.cos((meanLat * Math.PI) / 180) || 1;

  const projected = points.map(([lat, lng]) => ({
    x: lng * cosLat,
    y: -lat,
  }));

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of projected) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }

  const spanX = Math.max(maxX - minX, 1e-6);
  const spanY = Math.max(maxY - minY, 1e-6);
  const pad = style.padding ?? 28;
  const availW = Math.max(10, box.width - pad * 2);
  const availH = Math.max(10, box.height - pad * 2);
  const scale = Math.min(availW / spanX, availH / spanY);

  const drawnW = spanX * scale;
  const drawnH = spanY * scale;
  const offsetX = box.x + (box.width - drawnW) / 2;
  const offsetY = box.y + (box.height - drawnH) / 2;

  const mapped = projected.map((pt) => ({
    x: offsetX + (pt.x - minX) * scale,
    y: offsetY + (pt.y - minY) * scale,
  }));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = style.lineWidth ?? 7;
  ctx.strokeStyle = style.strokeColor;
  ctx.shadowColor = style.glowColor;
  ctx.shadowBlur = 16;

  ctx.beginPath();
  ctx.moveTo(mapped[0]!.x, mapped[0]!.y);
  for (let i = 1; i < mapped.length; i += 1) {
    ctx.lineTo(mapped[i]!.x, mapped[i]!.y);
  }
  ctx.stroke();

  // Start (blue #60A5FA) & End (orange #F97316) markers
  ctx.shadowBlur = 0;
  const start = mapped[0]!;
  const end = mapped[mapped.length - 1]!;
  const dotR = Math.max(7, (style.lineWidth ?? 7) * 1.15);

  ctx.fillStyle = '#60A5FA';
  ctx.beginPath();
  ctx.arc(start.x, start.y, dotR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.arc(end.x, end.y, dotR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrackBackdrop(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow = ctx.createRadialGradient(
    WIDTH * 0.5,
    HEIGHT * 0.36,
    60,
    WIDTH * 0.5,
    HEIGHT * 0.36,
    780,
  );
  glow.addColorStop(0, 'rgba(96, 165, 250, 0.14)');
  glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.06)');
  glow.addColorStop(1, 'rgba(9, 9, 11, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i += 1) {
    const r = 340 + i * 38;
    ctx.beginPath();
    ctx.roundRect(WIDTH / 2 - r, 380 - i * 24, r * 2, 520 + i * 48, 260 + i * 24);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPhotoCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = WIDTH / HEIGHT;
  let drawW = WIDTH;
  let drawH = HEIGHT;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > canvasRatio) {
    drawW = HEIGHT * imgRatio;
    offsetX = (WIDTH - drawW) / 2;
  } else {
    drawH = WIDTH / imgRatio;
    offsetY = (HEIGHT - drawH) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

  const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  grad.addColorStop(0, 'rgba(9, 9, 11, 0.55)');
  grad.addColorStop(0.28, 'rgba(9, 9, 11, 0.20)');
  grad.addColorStop(0.62, 'rgba(9, 9, 11, 0.45)');
  grad.addColorStop(0.84, 'rgba(9, 9, 11, 0.90)');
  grad.addColorStop(1, '#09090B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawBlocksChart(
  ctx: CanvasRenderingContext2D,
  bars: StoryStepBar[],
  box: { x: number; y: number; width: number; height: number },
  bgColor: string,
  summary?: string | null,
  summaryColor = '#A1A1AA',
) {
  if (bars.length === 0) return;
  ctx.save();
  if (bgColor !== 'transparent') {
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.width, box.height, 12);
    ctx.fill();
  }

  const totalW = bars.reduce((acc, b) => acc + b.weight, 0) || 1;
  const gap = 4;
  const pad = 6;
  const usableW = box.width - pad * 2 - Math.max(0, bars.length - 1) * gap;
  let barX = box.x + pad;
  for (const bar of bars) {
    const bw = Math.max(8, (bar.weight / totalW) * usableW);
    const bh = Math.round((box.height - pad * 2) * (ZONE_HEIGHTS[bar.zone] ?? 0.45));
    ctx.fillStyle = ZONE_COLORS[bar.zone] ?? '#60A5FA';
    ctx.beginPath();
    ctx.roundRect(barX, box.y + box.height - pad - bh, bw, bh, [4, 4, 0, 0]);
    ctx.fill();
    barX += bw + gap;
  }

  if (summary) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = summaryColor;
    ctx.font = `600 28px ${SANS}`;
    const line = wrapText(ctx, summary, box.width, 1)[0] ?? '';
    ctx.fillText(line, box.x, box.y + box.height + 14);
  }
  ctx.restore();
}

function drawTelemetryStrip(
  ctx: CanvasRenderingContext2D,
  input: StoryCardInput,
  topY: number,
  bottomY: number,
  inkPrimary: string,
  inkMuted: string,
  dividerColor: string,
) {
  const innerW = WIDTH - PAD_X * 2;
  ctx.save();
  ctx.strokeStyle = dividerColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, topY);
  ctx.lineTo(WIDTH - PAD_X, topY);
  ctx.moveTo(PAD_X, bottomY);
  ctx.lineTo(WIDTH - PAD_X, bottomY);
  ctx.stroke();

  const colW = innerW / 3;
  const metrics = [
    { label: 'DISTÂNCIA', value: formatDistanceKm(input.distanceM) },
    { label: 'TEMPO', value: formatHmsFull(input.durationS) },
    { label: 'RITMO', value: input.paceLabel },
  ];

  metrics.forEach((m, idx) => {
    const x = PAD_X + idx * colW;
    if (idx > 0) {
      ctx.strokeStyle = dividerColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, topY + 24);
      ctx.lineTo(x, bottomY - 24);
      ctx.stroke();
    }
    const padLeft = idx === 0 ? 0 : 28;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = inkMuted;
    ctx.font = `600 22px ${SANS}`;
    ctx.fillText(m.label, x + padLeft, topY + 30);

    ctx.fillStyle = inkPrimary;
    ctx.font = `800 50px ${SANS}`;
    ctx.fillText(m.value, x + padLeft, topY + 74);
  });
  ctx.restore();
}

export async function renderStoryCardToCanvas(
  canvas: HTMLCanvasElement,
  input: StoryCardInput,
  options: StoryCardOptions,
): Promise<void> {
  const template = options.template;
  const isTransparent = template === 'sticker' || Boolean(options.transparentBg);
  const ink: StoryInkColor = options.inkColor ?? 'light';
  const hasGps = Boolean(options.showGps !== false && input.routePoints && input.routePoints.length >= 2);
  const hasBlocks = Boolean(options.showBlocks !== false && input.stepsBars && input.stepsBars.length > 0);
  const hasRpe = Boolean(options.showRpe !== false && input.rpe !== null && input.rpe !== undefined);
  const innerW = WIDTH - PAD_X * 2;

  const targetHeight = isTransparent
    ? hasGps
      ? hasBlocks
        ? 980
        : 860
      : hasBlocks
        ? 520
        : 380
    : HEIGHT;

  canvas.width = WIDTH;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D não suportado neste navegador.');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // ── 1. STICKER (100% Transparent PNG, tightly cropped) ────────────────────
  if (isTransparent) {
    const fg = ink === 'dark' ? '#09090B' : '#FFFFFF';
    const muted = ink === 'dark' ? 'rgba(9,9,11,0.72)' : 'rgba(255,255,255,0.82)';
    const divider = ink === 'dark' ? 'rgba(9,9,11,0.22)' : 'rgba(255,255,255,0.28)';
    const shadow = ink === 'dark' ? 'rgba(255,255,255,0.32)' : 'rgba(0,0,0,0.45)';

    ctx.save();
    ctx.shadowColor = shadow;
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 2;

    const headerY = 44;
    drawKloopLogo(ctx, PAD_X, headerY, 42, fg, ink === 'dark' ? '#F97316' : '#60A5FA');

    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = muted;
    ctx.font = `600 28px ${SANS}`;
    const rightMeta = hasRpe
      ? `${formatDatePtBr(input.performedAt)}  ·  PSE ${input.rpe}/10`
      : formatDatePtBr(input.performedAt);
    ctx.fillText(rightMeta, WIDTH - PAD_X, headerY + 10);

    let telemetryTopY = 114;
    if (hasGps && input.routePoints) {
      drawGpsRoute(
        ctx,
        input.routePoints,
        { x: PAD_X, y: 108, width: innerW, height: 430 },
        { strokeColor: fg, glowColor: shadow, lineWidth: 8, padding: 22 },
      );
      telemetryTopY = 560;
    }

    const telemetryBottomY = telemetryTopY + 172;
    drawTelemetryStrip(ctx, input, telemetryTopY, telemetryBottomY, fg, muted, divider);

    let footerY = telemetryBottomY + 24;
    if (hasBlocks && input.stepsBars) {
      const chartY = telemetryBottomY + 22;
      drawBlocksChart(
        ctx,
        input.stepsBars,
        { x: PAD_X, y: chartY, width: innerW, height: 76 },
        ink === 'dark' ? 'rgba(9,9,11,0.08)' : 'rgba(255,255,255,0.10)',
        input.stepsSummary,
        muted,
      );
      footerY = chartY + (input.stepsSummary ? 132 : 96);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = muted;
    ctx.font = `600 26px ${SANS}`;
    ctx.fillText('@kloop.run', PAD_X, footerY);
    ctx.restore();
    return;
  }

  // ── 2. PHOTO FULL-BLEED ───────────────────────────────────────────────────
  if (template === 'photo') {
    const activePhotoUrl = options.customPhotoUrl || input.photoUrl;
    const img = activePhotoUrl ? await loadImage(activePhotoUrl) : null;
    if (img) {
      drawPhotoCover(ctx, img);
    } else {
      drawTrackBackdrop(ctx);
    }

    // Header
    drawKloopLogo(ctx, PAD_X, 96, 48, '#FFFFFF', '#60A5FA');
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#E4E4E7';
    ctx.font = `600 28px ${SANS}`;
    ctx.fillText(formatDatePtBr(input.performedAt), WIDTH - PAD_X, 110);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `600 30px ${SANS}`;
    ctx.fillText(
      hasRpe ? `${input.athleteName}  ·  PSE ${input.rpe}/10` : input.athleteName,
      PAD_X,
      166,
    );

    // Compact GPS route in upper-right if present
    if (hasGps && input.routePoints) {
      drawGpsRoute(
        ctx,
        input.routePoints,
        { x: WIDTH - PAD_X - 280, y: 180, width: 280, height: 260 },
        { strokeColor: '#FFFFFF', glowColor: 'rgba(96,165,250,0.45)', lineWidth: 6, padding: 18 },
      );
    }

    // Bottom stack
    let cursorY = 1495;
    if (hasBlocks && input.stepsBars) {
      const chartY = cursorY - (input.stepsSummary ? 142 : 104);
      drawBlocksChart(
        ctx,
        input.stepsBars,
        { x: PAD_X, y: chartY, width: innerW, height: 86 },
        'rgba(255,255,255,0.08)',
        input.stepsSummary,
        '#D4D4D8',
      );
      cursorY = chartY - 28;
    }

    if (input.caption && input.caption.trim()) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 42px ${SANS}`;
      const lines = wrapText(ctx, input.caption, innerW, 2);
      const startY = cursorY - lines.length * 54;
      lines.forEach((line, idx) => ctx.fillText(line, PAD_X, startY + idx * 54));
    }

    drawTelemetryStrip(ctx, input, 1525, 1715, '#FFFFFF', '#A1A1AA', 'rgba(255,255,255,0.16)');

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `500 28px ${SANS}`;
    ctx.fillText('@kloop.run', PAD_X, 1805);
    return;
  }

  // ── 3. MINIMAL (Coluna Vertical estilo NRC/Strava) ────────────────────────
  if (template === 'minimal') {
    drawTrackBackdrop(ctx);

    drawKloopLogo(ctx, PAD_X, 100, 48, '#FFFFFF', '#60A5FA');
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `500 28px ${SANS}`;
    ctx.fillText(formatDatePtBr(input.performedAt), WIDTH - PAD_X, 114);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `600 30px ${SANS}`;
    ctx.fillText(input.athleteName, PAD_X, 172);

    // Left column: stacked bold metrics
    const stack = [
      { label: 'DISTÂNCIA', value: formatDistanceKm(input.distanceM) },
      { label: 'RITMO MÉDIO', value: input.paceLabel },
      { label: 'TEMPO TOTAL', value: formatHms(input.durationS) },
    ];

    let y = 410;
    for (const item of stack) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#A1A1AA';
      ctx.font = `700 24px ${SANS}`;
      ctx.fillText(item.label, PAD_X, y);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 104px ${SANS}`;
      ctx.fillText(item.value, PAD_X, y + 36);
      y += 225;
    }

    if (hasRpe) {
      ctx.fillStyle = '#F97316';
      ctx.font = `700 30px ${SANS}`;
      ctx.fillText(`PSE ${input.rpe}/10`, PAD_X, y + 10);
    }

    // Right column: GPS route if available
    if (hasGps && input.routePoints) {
      drawGpsRoute(
        ctx,
        input.routePoints,
        { x: 560, y: 400, width: 440, height: 680 },
        { strokeColor: '#FFFFFF', glowColor: 'rgba(96,165,250,0.45)', lineWidth: 7, padding: 24 },
      );
    }

    // Lower blocks & caption
    if (hasBlocks && input.stepsBars) {
      drawBlocksChart(
        ctx,
        input.stepsBars,
        { x: PAD_X, y: 1360, width: innerW, height: 108 },
        'rgba(255,255,255,0.06)',
        input.stepsSummary,
        '#A1A1AA',
      );
    }

    if (input.caption && input.caption.trim()) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = `500 36px ${SANS}`;
      const lines = wrapText(ctx, input.caption, innerW, 2);
      lines.forEach((line, idx) => ctx.fillText(line, PAD_X, 1570 + idx * 48));
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD_X, 1755);
    ctx.lineTo(WIDTH - PAD_X, 1755);
    ctx.stroke();

    ctx.fillStyle = '#A1A1AA';
    ctx.font = `600 28px ${SANS}`;
    ctx.fillText('@kloop.run', PAD_X, 1795);
    return;
  }

  // ── 4. EDITORIAL (Dark Premium — Rich Center Hierarchy) ───────────────────
  drawTrackBackdrop(ctx);

  // Header
  drawKloopLogo(ctx, PAD_X, 96, 50, '#FFFFFF', '#60A5FA');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#A1A1AA';
  ctx.font = `500 30px ${SANS}`;
  ctx.fillText(formatDatePtBr(input.performedAt), WIDTH - PAD_X, 110);

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = `600 32px ${SANS}`;
  ctx.fillText(
    hasRpe ? `${input.athleteName}  ·  PSE ${input.rpe}/10` : input.athleteName,
    PAD_X,
    170,
  );

  // Center Hero (zero empty void!)
  if (hasGps && input.routePoints) {
    drawGpsRoute(
      ctx,
      input.routePoints,
      { x: PAD_X, y: 270, width: innerW, height: 610 },
      { strokeColor: '#FFFFFF', glowColor: 'rgba(96,165,250,0.50)', lineWidth: 8, padding: 36 },
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 132px ${SANS}`;
    ctx.fillText(formatDistanceKm(input.distanceM), WIDTH / 2, 920);
  } else {
    // Typographic Hero centered
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = `700 26px ${SANS}`;
    ctx.fillText('DISTÂNCIA TOTAL', PAD_X, 460);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 156px ${SANS}`;
    ctx.fillText(formatDistanceKm(input.distanceM), PAD_X, 500);

    ctx.fillStyle = '#60A5FA';
    ctx.font = `800 76px ${SANS}`;
    ctx.fillText(`${input.paceLabel}  ·  ${formatHms(input.durationS)}`, PAD_X, 700);
  }

  // Caption & Blocks between center and telemetry
  if (input.caption && input.caption.trim()) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `600 40px ${SANS}`;
    const lines = wrapText(ctx, input.caption, innerW, 2);
    const captionY = hasGps ? 1110 : 940;
    lines.forEach((line, idx) => ctx.fillText(line, PAD_X, captionY + idx * 52));
  }

  if (hasBlocks && input.stepsBars) {
    drawBlocksChart(
      ctx,
      input.stepsBars,
      { x: PAD_X, y: 1275, width: innerW, height: 118 },
      'rgba(255,255,255,0.06)',
      input.stepsSummary,
      '#D4D4D8',
    );
  }

  drawTelemetryStrip(ctx, input, 1520, 1715, '#FFFFFF', '#A1A1AA', 'rgba(255,255,255,0.14)');

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#A1A1AA';
  ctx.font = `500 28px ${SANS}`;
  ctx.fillText('@kloop.run', PAD_X, 1805);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.40)';
  ctx.font = `700 24px ${SANS}`;
  ctx.fillText('TREINO REGISTRADO', WIDTH - PAD_X, 1808);
}

export async function generateStoryCardBlob(
  input: StoryCardInput,
  options: StoryCardOptions = { template: 'editorial' },
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await renderStoryCardToCanvas(canvas, input, options);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Falha ao gerar imagem PNG.'));
    }, 'image/png');
  });
}

export async function shareStoryCard(
  input: StoryCardInput,
  options: StoryCardOptions,
): Promise<'shared' | 'downloaded'> {
  const blob = await generateStoryCardBlob(input, options);
  const file = new File([blob], 'kloop-treino.png', { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: 'Meu treino na KLOOP',
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  triggerBlobDownload(blob, 'kloop-treino.png');
  return 'downloaded';
}

export async function copyStoryCardToClipboard(
  input: StoryCardInput,
  options: StoryCardOptions,
): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  const blob = await generateStoryCardBlob(input, options);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  return true;
}

export async function downloadStoryCard(
  input: StoryCardInput,
  options: StoryCardOptions,
): Promise<void> {
  const blob = await generateStoryCardBlob(input, options);
  triggerBlobDownload(blob, 'kloop-treino.png');
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
