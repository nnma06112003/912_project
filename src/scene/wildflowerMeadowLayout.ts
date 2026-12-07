import * as THREE from 'three';

export const MEADOW_BASE_Y = -1.35;
export const MEADOW_INNER_CLEAR_RADIUS = 1.92;
export const MEADOW_TABLETOP_RADIUS = 3.65;
export const MEADOW_OUTER_RADIUS = 24.5;
export const MEADOW_TERRAIN_RADIUS = 28.0;

/** Normalized XZ direction of the prevailing meadow breeze. */
export const MEADOW_WIND_DIR: readonly [number, number] = [0.8816, 0.4719];

export interface GrassPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scaleXZ: number;
  scaleY: number;
  phase: number;
  color: [number, number, number];
}

export interface PlantPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  stemHeight: number;
  phase: number;
  color: [number, number, number];
}

export interface MeadowLayout {
  grass: GrassPlacement[];
  shrubs: PlantPlacement[];
  lupines: PlantPlacement[];
  poppies: PlantPlacement[];
}

export function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2D(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += valueNoise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

/**
 * Rolling hillside elevation around the central cake clearing.
 * Kept strictly flat at MEADOW_BASE_Y beneath all cake tabletops (r <= 3.65),
 * then rises organically outward so wildflowers frame the horizon 360 degrees.
 */
export function getMeadowHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= MEADOW_TABLETOP_RADIUS) {
    return MEADOW_BASE_Y;
  }

  const slopeT = smoothstep(MEADOW_TABLETOP_RADIUS, MEADOW_TERRAIN_RADIUS, r);
  const bowlLift = Math.pow(slopeT, 1.35) * 2.35;

  const hillMask = smoothstep(MEADOW_TABLETOP_RADIUS, 10.5, r);
  const rollingHills =
    (Math.sin(x * 0.21 + z * 0.14) * 0.34 +
      Math.cos(x * 0.13 - z * 0.24) * 0.28 +
      (fbm2D(x * 0.14 + 7.3, z * 0.14 - 4.1, 3) - 0.5) * 0.7) *
    hillMask;

  return MEADOW_BASE_Y + bowlLift + rollingHills;
}

/** Organic drift mask [0..1] controlling where purple lupine colonies cluster. */
export function getLupineDriftMask(x: number, z: number): number {
  // Elongated sweeping bands mimicking wildflower drifts across the hillside
  const bandNoise = fbm2D(x * 0.14 + 12.4, z * 0.25 - 6.8, 3);
  const wave = 0.5 + 0.5 * Math.sin(x * 0.22 + z * 0.46 + bandNoise * 3.1);
  return THREE.MathUtils.clamp(bandNoise * 0.68 + wave * 0.42, 0, 1);
}

/** Ground vertex color blending sunlit chartreuse, rich grass green, and mossy pockets. */
export function getMeadowGroundColor(x: number, z: number, out = new THREE.Color()): THREE.Color {
  const n1 = fbm2D(x * 0.19 + 3.1, z * 0.19 + 8.7, 3);
  const n2 = fbm2D(x * 0.45 - 5.2, z * 0.45 + 2.4, 2);
  const lupineTint = smoothstep(0.56, 0.85, getLupineDriftMask(x, z));

  const deepMoss = new THREE.Color('#345e1c');
  const lushGreen = new THREE.Color('#5a8f2f');
  const sunlitGreen = new THREE.Color('#86bb47');
  const lavenderShadow = new THREE.Color('#5c637a');

  out.copy(deepMoss).lerp(lushGreen, smoothstep(0.24, 0.62, n1));
  out.lerp(sunlitGreen, smoothstep(0.54, 0.88, n1 * 0.65 + n2 * 0.35) * 0.72);
  out.lerp(lavenderShadow, lupineTint * 0.16);
  return out;
}

function srgbToLinearArray(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

function pickPalette(rng: () => number, palette: readonly [number, number, number][]): [number, number, number] {
  return palette[Math.floor(rng() * palette.length)];
}

function sampleRingPoint(
  rng: () => number,
  minR: number,
  maxR: number,
  radialBias: number
): { x: number; z: number; r: number } {
  const u = Math.pow(rng(), radialBias);
  const r = minR + u * (maxR - minR);
  const angle = rng() * Math.PI * 2;
  return {
    x: Math.cos(angle) * r,
    z: Math.sin(angle) * r,
    r,
  };
}

export function generateMeadowLayout(seed = 9122026): MeadowLayout {
  const rng = createSeededRandom(seed);

  const grassPalette = [
    '#4f8326',
    '#629a32',
    '#74ae3d',
    '#88be4c',
    '#9bce5b',
    '#3f6d1e',
  ].map(srgbToLinearArray);

  const shrubPalette = [
    '#38661b',
    '#487a24',
    '#578e2d',
    '#6ba339',
  ].map(srgbToLinearArray);

  const lupinePalette = [
    '#7277d8',
    '#858ae3',
    '#999eed',
    '#6266c4',
    '#8c7ae0',
    '#a4a8f2',
  ].map(srgbToLinearArray);

  const orangePoppyPalette = [
    '#f97316',
    '#fb923c',
    '#ea580c',
    '#f59e0b',
    '#ff7b24',
  ].map(srgbToLinearArray);

  const yellowPoppyPalette = [
    '#facc15',
    '#fde047',
    '#eab308',
    '#fef08a',
  ].map(srgbToLinearArray);

  const whitePoppyPalette = [
    '#fffdf7',
    '#faf4e4',
    '#fef9c3',
    '#f6f1e1',
  ].map(srgbToLinearArray);

  const grass: GrassPlacement[] = [];
  const grassCount = 14500;
  for (let i = 0; i < grassCount; i++) {
    const { x, z, r } = sampleRingPoint(rng, MEADOW_INNER_CLEAR_RADIUS, MEADOW_OUTER_RADIUS, 0.72);
    const y = getMeadowHeight(x, z);
    const inTableClearZone = r < MEADOW_TABLETOP_RADIUS;
    // Keep inner-ring grass strictly below the lowest tabletop (y = -0.89)
    const scaleY = inTableClearZone
      ? 0.2 + rng() * 0.14
      : 0.36 + rng() * 0.34 + smoothstep(8, 22, r) * 0.22;
    const scaleXZ = inTableClearZone
      ? 0.8 + rng() * 0.35
      : 1.05 + rng() * 0.65 + smoothstep(10, 24, r) * 0.5;

    grass.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scaleXZ,
      scaleY,
      phase: rng() * Math.PI * 2,
      color: pickPalette(rng, grassPalette),
    });
  }

  const shrubs: PlantPlacement[] = [];
  const shrubTarget = 640;
  let shrubAttempts = 0;
  while (shrubs.length < shrubTarget && shrubAttempts < shrubTarget * 4) {
    shrubAttempts++;
    const { x, z, r } = sampleRingPoint(rng, MEADOW_TABLETOP_RADIUS + 0.12, MEADOW_OUTER_RADIUS - 0.5, 0.78);
    const pocket = fbm2D(x * 0.28 - 3.4, z * 0.28 + 9.2, 2);
    if (rng() > 0.35 + pocket * 0.75) continue;

    const y = getMeadowHeight(x, z);
    shrubs.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scale: 0.75 + rng() * 0.7 + smoothstep(10, 23, r) * 0.45,
      stemHeight: 1,
      phase: rng() * Math.PI * 2,
      color: pickPalette(rng, shrubPalette),
    });
  }

  const lupines: PlantPlacement[] = [];
  const lupineTarget = 2400;
  let lupineAttempts = 0;
  while (lupines.length < lupineTarget && lupineAttempts < lupineTarget * 5) {
    lupineAttempts++;
    const { x, z, r } = sampleRingPoint(rng, MEADOW_TABLETOP_RADIUS + 0.15, MEADOW_OUTER_RADIUS - 0.4, 0.76);
    const drift = getLupineDriftMask(x, z);
    // Concentrate purple lupines in organic sweeping drifts, matching the reference photo
    if (drift < 0.42 && rng() > 0.14) continue;
    if (rng() > 0.28 + drift * 0.82) continue;

    const y = getMeadowHeight(x, z);
    lupines.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scale: 0.88 + rng() * 0.55 + smoothstep(10, 23, r) * 0.45,
      stemHeight: 0.78 + rng() * 0.42,
      phase: rng() * Math.PI * 2,
      color: pickPalette(rng, lupinePalette),
    });
  }

  const poppies: PlantPlacement[] = [];
  const poppyTarget = 3800;
  let poppyAttempts = 0;
  while (poppies.length < poppyTarget && poppyAttempts < poppyTarget * 4) {
    poppyAttempts++;
    const { x, z, r } = sampleRingPoint(rng, MEADOW_TABLETOP_RADIUS + 0.05, MEADOW_OUTER_RADIUS - 0.3, 0.74);
    const drift = getLupineDriftMask(x, z);
    // Slightly favor open sunny areas around lupine drifts, while still mingling naturally
    if (drift > 0.78 && rng() > 0.45) continue;

    const y = getMeadowHeight(x, z);
    const roll = rng();
    const color =
      roll < 0.42
        ? pickPalette(rng, orangePoppyPalette)
        : roll < 0.7
          ? pickPalette(rng, yellowPoppyPalette)
          : pickPalette(rng, whitePoppyPalette);

    poppies.push({
      x,
      y,
      z,
      yaw: rng() * Math.PI * 2,
      scale: 0.92 + rng() * 0.58 + smoothstep(11, 24, r) * 0.45,
      stemHeight: 0.76 + rng() * 0.46,
      phase: rng() * Math.PI * 2,
      color,
    });
  }

  return { grass, shrubs, lupines, poppies };
}
