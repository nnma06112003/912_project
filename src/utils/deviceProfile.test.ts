import { describe, expect, it } from 'vitest';
import { computeOrbitBounds, computeResponsiveFov } from './deviceProfile';
import { generateCoralReefLayout } from '../scene/coralReefLayout';
import { generateMeadowLayout } from '../scene/wildflowerMeadowLayout';

describe('deviceProfile', () => {
  it('keeps base FOV on landscape and near-square viewports', () => {
    expect(computeResponsiveFov(16 / 9, 40)).toBe(40);
    expect(computeResponsiveFov(1.0, 40)).toBe(40);
    expect(computeResponsiveFov(0.95, 40)).toBe(40);
  });

  it('widens FOV cleanly on narrow portrait mobile viewports', () => {
    const portraitPhone = computeResponsiveFov(390 / 844, 40);
    expect(portraitPhone).toBeGreaterThan(55);
    expect(portraitPhone).toBeLessThanOrEqual(62);

    const ultraNarrow = computeResponsiveFov(0.3, 40);
    expect(ultraNarrow).toBe(62);
  });

  it('handles invalid aspect ratios safely', () => {
    expect(computeResponsiveFov(0, 40)).toBe(40);
    expect(computeResponsiveFov(-1, 40)).toBe(40);
    expect(computeResponsiveFov(Number.NaN, 40)).toBe(40);
  });

  it('expands orbit distance bounds for portrait screens', () => {
    const portrait = computeOrbitBounds(0.5);
    const landscape = computeOrbitBounds(1.7);

    expect(portrait.maxDistance).toBeGreaterThan(landscape.maxDistance);
    expect(portrait.minDistance).toBeGreaterThanOrEqual(landscape.minDistance);
    expect(portrait.targetY).toBeLessThan(landscape.targetY);
  });
});

describe('mobile layout density scaling', () => {
  it('scales coral reef instances proportionally for mobile while remaining deterministic', () => {
    const full = generateCoralReefLayout(20260912);
    const mobileA = generateCoralReefLayout(20260912, { densityScale: 0.55 });
    const mobileB = generateCoralReefLayout(20260912, { densityScale: 0.55 });

    expect(mobileA).toEqual(mobileB);
    expect(mobileA.staghorn.length).toBeLessThan(full.staghorn.length);
    expect(mobileA.acropora.length).toBeLessThan(full.acropora.length);
    expect(mobileA.fish.length).toBeLessThan(full.fish.length);
    expect(mobileA.staghorn.length).toBeGreaterThan(150);
  });

  it('scales meadow instances proportionally for mobile while remaining deterministic', () => {
    const full = generateMeadowLayout(9122026);
    const mobileA = generateMeadowLayout(9122026, { densityScale: 0.45 });
    const mobileB = generateMeadowLayout(9122026, { densityScale: 0.45 });

    expect(mobileA).toEqual(mobileB);
    expect(mobileA.grass.length).toBe(4500);
    expect(mobileA.grass.length).toBeLessThan(full.grass.length);
    expect(mobileA.poppies.length).toBeLessThan(full.poppies.length);
    expect(mobileA.shrubs.length).toBeLessThan(full.shrubs.length);
  });
});
