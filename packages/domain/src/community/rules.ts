import { formatPaceSecPerKm } from '../shared/units';

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;

export function computeStoryExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + STORY_TTL_MS);
}

export function isStoryActive(expiresAtIso: string, now: Date): boolean {
  const ts = Date.parse(expiresAtIso);
  if (!Number.isFinite(ts)) return false;
  return ts > now.getTime();
}

export function canViewStories(input: {
  isMinor: boolean;
  storiesEnabled: boolean;
}): boolean {
  if (!input.isMinor) return true;
  return input.storiesEnabled;
}

export function canViewCouponsOrPartners(input: { isMinor: boolean }): boolean {
  // RN-08: menores nunca acessam cupons ou parceiros
  return !input.isMinor;
}

export function canShareExternalSticker(input: {
  isMinor: boolean;
  shareExternal: boolean;
}): boolean {
  if (!input.isMinor) return true;
  return input.shareExternal;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDurationHms(durationS: number): string {
  const h = Math.floor(durationS / 3600);
  const m = Math.floor((durationS % 3600) / 60);
  const s = durationS % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface SafeStickerInput {
  readonly orgName: string;
  readonly distanceM: number;
  readonly durationS: number;
  readonly paceSecPerKm: number;
  readonly dateLabel: string;
}

/**
 * Gera sticker SVG seguro para Instagram (RF-21): apenas distância, tempo, ritmo e marca.
 * Nunca inclui mapa, coordenadas, endereço, FC ou qualquer dado de saúde.
 */
export function buildSafeStickerSvg(input: SafeStickerInput): string {
  const distKm = `${(input.distanceM / 1000).toFixed(2).replace('.', ',')} km`;
  const duration = formatDurationHms(input.durationS);
  const pace = formatPaceSecPerKm(input.paceSecPerKm);
  const org = escapeXml(input.orgName.slice(0, 40));
  const date = escapeXml(input.dateLabel.slice(0, 20));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420" viewBox="0 0 720 420">
  <rect width="720" height="420" rx="28" fill="#101820" />
  <rect x="32" y="32" width="12" height="356" rx="6" fill="#D4F24A" />
  <text x="68" y="84" fill="#D4F24A" font-family="sans-serif" font-size="22" font-weight="700">${org}</text>
  <text x="68" y="114" fill="#A5B4C2" font-family="sans-serif" font-size="16">${date}</text>
  <text x="68" y="210" fill="#F4F6F3" font-family="sans-serif" font-size="72" font-weight="700">${distKm}</text>
  <text x="68" y="280" fill="#F4F6F3" font-family="sans-serif" font-size="36" font-weight="600">${duration}   •   ${pace}</text>
  <text x="68" y="366" fill="#A5B4C2" font-family="sans-serif" font-size="15">Cadência</text>
</svg>`;
}
