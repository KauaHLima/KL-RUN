import { describe, expect, it } from 'vitest';
import {
  buildSafeStickerSvg,
  canShareExternalSticker,
  canViewCouponsOrPartners,
  canViewStories,
  computeStoryExpiresAt,
  isStoryActive,
} from './rules';

describe('community, retention & minor protection rules', () => {
  it('expires stories strictly after 24 hours', () => {
    const created = new Date('2026-12-07T10:00:00Z');
    const expires = computeStoryExpiresAt(created);
    expect(expires.toISOString()).toBe('2026-12-08T10:00:00.000Z');

    expect(isStoryActive(expires.toISOString(), new Date('2026-12-08T09:59:59Z'))).toBe(true);
    expect(isStoryActive(expires.toISOString(), new Date('2026-12-08T10:00:00Z'))).toBe(false);
    expect(isStoryActive('invalid-date', created)).toBe(false);
  });

  it('enforces minor flags for stories, coupons and external sticker sharing', () => {
    expect(canViewStories({ isMinor: true, storiesEnabled: false })).toBe(false);
    expect(canViewStories({ isMinor: true, storiesEnabled: true })).toBe(true);
    expect(canViewStories({ isMinor: false, storiesEnabled: false })).toBe(true);

    expect(canViewCouponsOrPartners({ isMinor: true })).toBe(false);
    expect(canViewCouponsOrPartners({ isMinor: false })).toBe(true);

    expect(canShareExternalSticker({ isMinor: true, shareExternal: false })).toBe(false);
    expect(canShareExternalSticker({ isMinor: true, shareExternal: true })).toBe(true);
    expect(canShareExternalSticker({ isMinor: false, shareExternal: false })).toBe(true);
  });

  it('builds safe SVG sticker without map, address, coordinates or health data', () => {
    const svg = buildSafeStickerSvg({
      orgName: 'Assessoria Ritmo',
      distanceM: 10000,
      durationS: 2750,
      paceSecPerKm: 275,
      dateLabel: '07/12/2026',
    });

    expect(svg).toContain('10,00 km');
    expect(svg).toContain('45:50');
    expect(svg).toContain('04:35/km');
    expect(svg).toContain('Assessoria Ritmo');
    expect(svg.toLowerCase()).not.toContain('bpm');
    expect(svg.toLowerCase()).not.toContain('anamnese');
    expect(svg.toLowerCase()).not.toContain('latitude');
  });
});
