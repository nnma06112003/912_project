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
  it('defines unique cake styles with valid recommended backgrounds', () => {
    const ids = CAKE_STYLES.map((c) => c.id);
    expect(new Set(ids).size).toBe(CAKE_STYLES.length);
    expect(CAKE_STYLES).toHaveLength(4);
    expect(isCakeStyleId(DEFAULT_CAKE_STYLE)).toBe(true);

    for (const cake of CAKE_STYLES) {
      expect(isBackgroundStyleId(cake.recommendedBackground)).toBe(true);
      expect(getCakeStyleById(cake.id)).toEqual(cake);
    }
  });

  it('defines unique background styles with valid lighting intensities', () => {
    const ids = BACKGROUND_STYLES.map((b) => b.id);
    expect(new Set(ids).size).toBe(BACKGROUND_STYLES.length);
    expect(BACKGROUND_STYLES.length).toBeGreaterThanOrEqual(5);
    expect(isBackgroundStyleId(DEFAULT_BACKGROUND_STYLE)).toBe(true);

    for (const bg of BACKGROUND_STYLES) {
      expect(bg.lighting.ambientIntensity[1]).toBeGreaterThan(bg.lighting.ambientIntensity[0]);
      expect(bg.lighting.keyIntensity[1]).toBeGreaterThan(bg.lighting.keyIntensity[0]);
      expect(bg.lighting.rimIntensity[1]).toBeGreaterThan(bg.lighting.rimIntensity[0]);
      expect(getBackgroundStyleById(bg.id)).toEqual(bg);
    }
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
