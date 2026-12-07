import { describe, expect, it } from 'vitest';
import {
  MEADOW_BASE_Y,
  MEADOW_INNER_CLEAR_RADIUS,
  MEADOW_OUTER_RADIUS,
  MEADOW_TABLETOP_RADIUS,
  MEADOW_WIND_DIR,
  generateMeadowLayout,
  getLupineDriftMask,
  getMeadowHeight,
} from './wildflowerMeadowLayout';

describe('wildflowerMeadowLayout', () => {
  it('keeps the central clearing flat and safely below all cake tabletops', () => {
    for (const [x, z] of [
      [0, 0],
      [1.5, 1.2],
      [-2.4, 2.0],
      [MEADOW_TABLETOP_RADIUS - 0.05, 0],
    ]) {
      expect(getMeadowHeight(x, z)).toBe(MEADOW_BASE_Y);
    }

    // Outer hillside rises gradually above the central clearing
    expect(getMeadowHeight(16, -12)).toBeGreaterThan(MEADOW_BASE_Y + 0.8);
    expect(getMeadowHeight(-18, 10)).toBeGreaterThan(MEADOW_BASE_Y + 0.8);
  });

  it('has a unit-length prevailing wind vector', () => {
    const len = Math.hypot(MEADOW_WIND_DIR[0], MEADOW_WIND_DIR[1]);
    expect(len).toBeCloseTo(1, 3);
  });

  it('produces deterministic placements that respect cake clearances', () => {
    const a = generateMeadowLayout(42);
    const b = generateMeadowLayout(42);

    expect(a.grass.length).toBe(14500);
    expect(a.lupines.length).toBe(2400);
    expect(a.poppies.length).toBe(3800);
    expect(a.shrubs.length).toBe(640);
    expect(a.poppies[0]).toEqual(b.poppies[0]);

    for (const blade of a.grass) {
      const r = Math.hypot(blade.x, blade.z);
      expect(r).toBeGreaterThanOrEqual(MEADOW_INNER_CLEAR_RADIUS);
      expect(r).toBeLessThanOrEqual(MEADOW_OUTER_RADIUS);
      if (r < MEADOW_TABLETOP_RADIUS) {
        // Inner ring stays strictly below the lowest cake tabletop (y = -0.89)
        expect(blade.y + blade.scaleY).toBeLessThan(-0.92);
      }
    }

    for (const plant of [...a.lupines, ...a.poppies, ...a.shrubs]) {
      const r = Math.hypot(plant.x, plant.z);
      expect(r).toBeGreaterThanOrEqual(MEADOW_TABLETOP_RADIUS);
      expect(r).toBeLessThanOrEqual(MEADOW_OUTER_RADIUS);
    }
  });

  it('varies lupine drift mask across the meadow in [0, 1]', () => {
    const samples: number[] = [];
    for (let x = -15; x <= 15; x += 3) {
      for (let z = -15; z <= 15; z += 3) {
        const v = getLupineDriftMask(x, z);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
        samples.push(v);
      }
    }
    const min = Math.min(...samples);
    const max = Math.max(...samples);
    expect(max - min).toBeGreaterThan(0.35);
  });
});
