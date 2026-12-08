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
  // Steeper than before so the flowering hillside fills the frame like the reference photo
  const bowlLift = Math.pow(slopeT, 1.2) * 7.0;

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

/** Ground vertex color: deep shaded green pockets under foliage, sunlit chartreuse on the crowns. */
export function getMeadowGroundColor(x: number, z: number, out = new THREE.Color()): THREE.Color {
  const n1 = fbm2D(x * 0.19 + 3.1, z * 0.19 + 8.7, 3);
  const n2 = fbm2D(x * 0.45 - 5.2, z * 0.45 + 2.4, 2);
  const lupineTint = smoothstep(0.56, 0.85, getLupineDriftMask(x, z));

  const deepShade = new THREE.Color('#23421a');
  const leafGreen = new THREE.Color('#44692a');
  const sunlitGreen = new THREE.Color('#6f9238');
  const violetShade = new THREE.Color('#3d4470');

  out.copy(deepShade).lerp(leafGreen, smoothstep(0.22, 0.6, n1));
  out.lerp(sunlitGreen, smoothstep(0.52, 0.9, n1 * 0.6 + n2 * 0.4) * 0.7);
  out.lerp(violetShade, lupineTint * 0.14);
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

/** Per-instance brightness jitter in linear space so neighbouring blooms never look stamped. */
function jitterColor(rng: () => number, c: [number, number, number], amount = 0.1): [number, number, number] {
  const k = 1 - amount + rng() * amount * 2;
  return [c[0] * k, c[1] * k, c[2] * k];
}

/**
 * Builds the meadow to match the reference photograph:
 *  - leafy green mounds scattered over the slope, with periwinkle flower colonies
 *    perched on those mounds inside sweeping drifts (`lupines` = purple flower sprays),
 *  - Iceland-poppy-like blooms (orange / golden yellow / creamy white) standing tall above the
 *    foliage on thin stems, grouped in colour patches,
 *  - fine grass blades for ground texture.
 * The returned shape (grass / shrubs / lupines / poppies) is unchanged.
 */
export interface MeadowLayoutOptions {
  densityScale?: number;
}

export function generateMeadowLayout(
  seed = 9122026,
  options: MeadowLayoutOptions = {}
): MeadowLayout {
  const rng = createSeededRandom(seed);
  const densityScale = THREE.MathUtils.clamp(options.densityScale ?? 1, 0.2, 1);
  const scaled = (n: number) => Math.max(1, Math.round(n * densityScale));

  const grassPalette = [
    '#35601f',
    '#47762a',
    '#5c8d30',
    '#74a43a',
    '#8dba47',
    '#a5cb55',
  ].map(srgbToLinearArray);

  // Leafy mounds: dark understory greens through sunlit chartreuse
  const shrubPalette = [
    '#23501a',
    '#2f6120',
    '#3f762a',
    '#548c31',
    '#6ca03b',
    '#86b647',
  ].map(srgbToLinearArray);

  // Periwinkle / blue-violet florets seen in the photo
  const violetPalette = [
    '#8c85cf',
    '#9b94db',
    '#7f7ac6',
    '#a9a1e0',
    '#7a82cb',
    '#b5aee6',
    '#9283cf',
  ].map(srgbToLinearArray);

  const orangePoppyPalette = ['#ff6a0d', '#f7500f', '#ff8a1a', '#ff7a00', '#ec4a0c'].map(srgbToLinearArray);
  const yellowPoppyPalette = ['#ffc300', '#ffd21a', '#f6b800', '#ffdd33', '#ffb90f'].map(srgbToLinearArray);
  const whitePoppyPalette = ['#ffffff', '#f7f4ea', '#fff9de', '#eeebe0'].map(srgbToLinearArray);

  // ---- ground-cover grass -------------------------------------------------------------------
  const grass: GrassPlacement[] = [];
  const grassCount = scaled(10000);
  for (let i = 0; i < grassCount; i++) {
    const { x, z, r } = sampleRingPoint(rng, MEADOW_INNER_CLEAR_RADIUS, MEADOW_OUTER_RADIUS, 0.62);
    const y = getMeadowHeight(x, z);
    const inTableClearZone = r < MEADOW_TABLETOP_RADIUS;
    // Keep inner-ring grass strictly below the lowest tabletop (y = -0.89)
    const scaleY = inTableClearZone
      ? 0.2 + rng() * 0.14
      : 0.3 + rng() * 0.3 + smoothstep(8, 22, r) * 0.18;
    const scaleXZ = inTableClearZone
      ? 0.8 + rng() * 0.35
      : 0.8 + rng() * 0.5 + smoothstep(10, 24, r) * 0.45;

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

  // ---- leafy mounds with perched purple colonies --------------------------------------------
  const shrubs: PlantPlacement[] = [];
  const lupines: PlantPlacement[] = [];

  const moundTarget = scaled(1050);
  for (let m = 0; m < moundTarget; m++) {
    const { x: cx, z: cz, r: cr } = sampleRingPoint(
      rng,
      MEADOW_TABLETOP_RADIUS + 0.35,
      MEADOW_OUTER_RADIUS - 0.8,
      0.52
    );
    const drift = getLupineDriftMask(cx, cz);
    const farBoost = 0.85 + smoothstep(9, 23, cr) * 0.6;
    const R = (0.7 + rng() * 1.0) * farBoost;
    const purpleChance = 0.04 + smoothstep(0.42, 0.72, drift) * 0.8;
    const isPurple = rng() < purpleChance;

    const domeH = R * 0.2;
    const tuftCount = Math.round(4 + R * R * 6.5);
    for (let t = 0; t < tuftCount; t++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * R;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      const rr = Math.hypot(x, z);
      if (rr < MEADOW_TABLETOP_RADIUS + 0.12 || rr > MEADOW_OUTER_RADIUS - 0.3) continue;
      const k = d / R;
      const lift = domeH * (1 - k * k);
      shrubs.push({
        x,
        y: getMeadowHeight(x, z) + lift,
        z,
        yaw: rng() * Math.PI * 2,
        scale: (0.7 + rng() * 0.5) * (1 - 0.2 * k) * farBoost,
        stemHeight: 0.85 + rng() * 0.3,
        phase: rng() * Math.PI * 2,
        color: jitterColor(rng, pickPalette(rng, shrubPalette), 0.06),
      });
    }

    if (isPurple) {
      const sprayCount = Math.round(2 + R * R * 7.5);
      for (let s = 0; s < sprayCount; s++) {
        const a = rng() * Math.PI * 2;
        const d = Math.pow(rng(), 0.7) * R * 0.95;
        const x = cx + Math.cos(a) * d;
        const z = cz + Math.sin(a) * d;
        const rr = Math.hypot(x, z);
        if (rr < MEADOW_TABLETOP_RADIUS + 0.15 || rr > MEADOW_OUTER_RADIUS - 0.3) continue;
        const k = d / R;
        const lift = domeH * (1 - k * k) * 0.8;
        lupines.push({
          x,
          y: getMeadowHeight(x, z) + lift,
          z,
          yaw: rng() * Math.PI * 2,
          scale: (0.9 + rng() * 0.5) * farBoost,
          stemHeight: 0.8 + rng() * 0.45,
          phase: rng() * Math.PI * 2,
          color: jitterColor(rng, pickPalette(rng, violetPalette), 0.07),
        });
      }
    }
  }

  // A few free-standing purple sprays so mound edges feel natural rather than cut out
  const strayTarget = scaled(260);
  let strayAttempts = 0;
  let strays = 0;
  while (strays < strayTarget && strayAttempts < strayTarget * 6) {
    strayAttempts++;
    const { x, z, r } = sampleRingPoint(rng, MEADOW_TABLETOP_RADIUS + 0.15, MEADOW_OUTER_RADIUS - 0.4, 0.6);
    const drift = getLupineDriftMask(x, z);
    if (rng() > 0.1 + drift * 0.9) continue;
    strays++;
    lupines.push({
      x,
      y: getMeadowHeight(x, z),
      z,
      yaw: rng() * Math.PI * 2,
      scale: 0.85 + rng() * 0.5 + smoothstep(10, 23, r) * 0.4,
      stemHeight: 0.75 + rng() * 0.4,
      phase: rng() * Math.PI * 2,
      color: jitterColor(rng, pickPalette(rng, violetPalette), 0.07),
    });
  }

  // ---- poppies: tall thin stems above the foliage, orange / yellow / white colour patches ----
  const poppies: PlantPlacement[] = [];
  const poppyTarget = scaled(9200);
  let poppyAttempts = 0;
  while (poppies.length < poppyTarget && poppyAttempts < poppyTarget * 5) {
    poppyAttempts++;
    const { x, z, r } = sampleRingPoint(rng, MEADOW_TABLETOP_RADIUS + 0.05, MEADOW_OUTER_RADIUS - 0.3, 0.58);
    const drift = getLupineDriftMask(x, z);
    // Poppies gather in loose swathes (as in the photo) instead of an even sprinkle
    const swathe = fbm2D(x * 0.17 - 9.0, z * 0.17 + 5.0, 3);
    if (rng() > 0.1 + 0.95 * smoothstep(0.34, 0.7, swathe)) continue;
    // ...and sit in the gaps between purple drifts, like the alternating bands in the photo
    if (rng() < 0.6 * smoothstep(0.55, 0.85, drift)) continue;

    // Colour patches: orange-dominant, yellow-dominant, with white scattered through everything
    const patch = fbm2D(x * 0.16 + 31.0, z * 0.16 - 17.0, 3);
    const roll = rng();
    const whiteChance = 0.3 + 0.1 * Math.sin(x * 0.31 + z * 0.17);
    let color: [number, number, number];
    if (roll < whiteChance) {
      color = pickPalette(rng, whitePoppyPalette);
    } else if (patch + (rng() - 0.5) * 0.3 < 0.48) {
      color = pickPalette(rng, orangePoppyPalette);
    } else {
      color = pickPalette(rng, yellowPoppyPalette);
    }

    poppies.push({
      x,
      y: getMeadowHeight(x, z),
      z,
      yaw: rng() * Math.PI * 2,
      scale: 0.85 + rng() * 0.45 + smoothstep(11, 24, r) * 0.45,
      stemHeight: 0.6 + rng() * 0.65,
      phase: rng() * Math.PI * 2,
      color: jitterColor(rng, color, 0.04),
    });
  }

  return { grass, shrubs, lupines, poppies };
}
