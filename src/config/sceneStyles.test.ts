import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_STYLES,
  CAKE_STYLES,
  DEFAULT_BACKGROUND_STYLE,
  DEFAULT_CAKE_STYLE,
  getBackgroundStyleById,
  getCakeStyleById,
  isBackgroundStyleId,
  isCakeStyleId,
} from './sceneStyles';

describe('sceneStyles', () => {
  it('keeps only Floral Buttercream and Midnight Whale cake styles', () => {
    const ids = CAKE_STYLES.map((c) => c.id);
    expect(ids).toEqual(['floral-buttercream', 'midnight-whale']);
    expect(isCakeStyleId(DEFAULT_CAKE_STYLE)).toBe(true);

    for (const removedId of ['classic-strawberry', 'ocean-whale']) {
      expect(isCakeStyleId(removedId)).toBe(false);
    }

    for (const cake of CAKE_STYLES) {
      expect(isBackgroundStyleId(cake.recommendedBackground)).toBe(true);
      expect(getCakeStyleById(cake.id)).toEqual(cake);
    }
  });

  it('keeps only Wildflower Meadow and Coral Reef background styles', () => {
    const ids = BACKGROUND_STYLES.map((b) => b.id);
    expect(ids).toEqual(['wildflower-meadow', 'coral-reef']);
    expect(isBackgroundStyleId(DEFAULT_BACKGROUND_STYLE)).toBe(true);

    for (const removedId of [
      'velvet-plum',
      'deep-ocean',
      'starlight-cosmos',
      'botanical-sage',
      'warm-candlelight',
      'blush-daylight',
    ]) {
      expect(isBackgroundStyleId(removedId)).toBe(false);
    }

    for (const bg of BACKGROUND_STYLES) {
      expect(bg.lighting.ambientIntensity[1]).toBeGreaterThan(bg.lighting.ambientIntensity[0]);
      expect(bg.lighting.keyIntensity[1]).toBeGreaterThan(bg.lighting.keyIntensity[0]);
      expect(bg.lighting.rimIntensity[1]).toBeGreaterThan(bg.lighting.rimIntensity[0]);
      if (bg.fogRange) {
        expect(bg.fogColor).toBeTruthy();
        expect(bg.fogRange[1]).toBeGreaterThan(bg.fogRange[0]);
      }
      expect(getBackgroundStyleById(bg.id)).toEqual(bg);
    }

    expect(getBackgroundStyleById('wildflower-meadow').fogColor).toBeUndefined();
    expect(getBackgroundStyleById('wildflower-meadow').fogRange).toBeUndefined();
    expect(getBackgroundStyleById('coral-reef').fogRange).toBeDefined();
  });

  it('rejects unknown style IDs and falls back cleanly', () => {
    expect(isCakeStyleId('unknown-cake')).toBe(false);
    expect(isCakeStyleId(null)).toBe(false);
    expect(isBackgroundStyleId('unknown-bg')).toBe(false);
    expect(isBackgroundStyleId(123)).toBe(false);

    expect(getCakeStyleById('invalid' as never)).toEqual(CAKE_STYLES[0]);
    expect(getBackgroundStyleById('invalid' as never)).toEqual(BACKGROUND_STYLES[0]);
  });
});
