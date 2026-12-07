import { describe, expect, it } from 'vitest';
import {
  REEF_BASE_Y,
  REEF_OUTER_RADIUS,
  REEF_TABLETOP_RADIUS,
  WATER_SURFACE_Y,
  generateCoralReefLayout,
  getReefHeight,
  getReefSandFactor,
} from './coralReefLayout';

describe('coralReefLayout', () => {
  it('keeps the central seabed flat below all cake tabletops and below camera orbit paths', () => {
    for (const [x, z] of [
      [0, 0],
      [1.4, -1.6],
      [-2.5, 2.2],
      [REEF_TABLETOP_RADIUS - 0.05, 0],
    ]) {
      expect(getReefHeight(x, z)).toBe(REEF_BASE_Y);
      expect(getReefSandFactor(x, z)).toBe(1);
    }

    // Inner reef shelves (r <= 10) stay safely below camera orbit heights (y >= 0.8)
    for (let x = -9; x <= 9; x += 2) {
      for (let z = -9; z <= 9; z += 2) {
        if (Math.hypot(x, z) <= 10) {
          expect(getReefHeight(x, z)).toBeLessThan(0.35);
        }
      }
    }

    expect(WATER_SURFACE_Y).toBeGreaterThan(2.5);
  });

  it('keeps a sandy canyon channel flanked by coral reef shelves', () => {
    expect(getReefSandFactor(0, -10)).toBeGreaterThan(0.65);
    expect(getReefSandFactor(6.5, -10)).toBeLessThan(0.35);
    expect(getReefSandFactor(-6.5, -10)).toBeLessThan(0.35);
  });

  it('generates deterministic coral colonies, seagrass, and fish outside the cake tabletop', () => {
    const a = generateCoralReefLayout(77);
    const b = generateCoralReefLayout(77);

    expect(a.staghorn.length).toBe(430);
    expect(a.cauliflower.length).toBe(460);
    expect(a.acropora.length).toBe(520);
    expect(a.vase.length).toBe(140);
    expect(a.seagrass.length).toBeGreaterThan(650);
    expect(a.seagrass.length).toBe(b.seagrass.length);
    expect(a.fish.length).toBe(48);
    expect(a.cauliflower[0]).toEqual(b.cauliflower[0]);

    for (const item of [...a.staghorn, ...a.cauliflower, ...a.acropora, ...a.vase, ...a.seagrass]) {
      const r = Math.hypot(item.x, item.z);
      expect(r).toBeGreaterThanOrEqual(REEF_TABLETOP_RADIUS);
      expect(r).toBeLessThanOrEqual(REEF_OUTER_RADIUS);
    }
  });
});
