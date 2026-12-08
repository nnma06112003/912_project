import * as THREE from 'three';
import { createSeededRandom, fbm2D, smoothstep } from './wildflowerMeadowLayout';

export const REEF_BASE_Y = -1.35;
export const REEF_TABLETOP_RADIUS = 3.7;
export const REEF_OUTER_RADIUS = 22.5;
export const REEF_TERRAIN_RADIUS = 28.0;
export const WATER_SURFACE_Y = 2.72;

export interface CoralPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
  tiltX: number;
  tiltZ: number;
  scale: number;
  phase: number;
  color: [number, number, number];
}

export interface FishPathSpec {
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  speed: number;
  phase: number;
  scale: number;
  direction: 1 | -1;
  color: [number, number, number];
}

export interface CoralReefLayout {
  staghorn: CoralPlacement[];
  cauliflower: CoralPlacement[];
  acropora: CoralPlacement[];
  vase: CoralPlacement[];
  seagrass: CoralPlacement[];
  fish: FishPathSpec[];
}

/** Gently winding sandy canyon axis matching the sunlit central sand channel in the photo. */
export function getReefChannelCenterX(z: number): number {
  return Math.sin(z * 0.14) * 1.15;
}

/** Returns [0..1]: 1 = sunlit white coral sand, 0 = dark rocky coral shelf. */
export function getReefSandFactor(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= REEF_TABLETOP_RADIUS) return 1.0;

  const channelDist = Math.abs(x - getReefChannelCenterX(z));
  // Wider sandy clearing near center, narrowing into a picturesque sandy channel in the distance
  const channelHalfWidth = 2.25 - smoothstep(4.0, 18.0, Math.abs(z)) * 0.55;
  const inChannel = 1.0 - smoothstep(channelHalfWidth - 0.65, channelHalfWidth + 1.35, channelDist);

  const pocketNoise = fbm2D(x * 0.24 + 4.2, z * 0.24 - 7.1, 2);
  return THREE.MathUtils.clamp(inChannel + (pocketNoise - 0.52) * 0.35, 0, 1);
}

/**
 * Reef seabed height:
 * - Flat at REEF_BASE_Y beneath all cake tabletops (r <= 3.7).
 * - Flanking reef shelves rise on both sides of the sandy channel, capped safely below
 *   camera orbit paths inside r <= 10.5 before rising higher in the outer reef walls.
 */
export function getReefHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= REEF_TABLETOP_RADIUS) {
    return REEF_BASE_Y;
  }

  const sandFactor = getReefSandFactor(x, z);
  const shelfFactor = 1.0 - sandFactor;
  const outsideClear = smoothstep(REEF_TABLETOP_RADIUS, 6.2, r);
  const outerWallMask = smoothstep(10.2, 22.0, r);

  const rockNoise = fbm2D(x * 0.22 + 9.1, z * 0.22 + 2.7, 3);
  const ripples = Math.sin(x * 1.8 + z * 1.2) * 0.045 * sandFactor;

  // Inner reef terraces max out around y ~ +0.05 (well below camera orbit y >= 0.8),
  // while outer reef ridges climb gently toward +1.85 in the distance.
  const innerShelfLift = shelfFactor * outsideClear * (0.72 + rockNoise * 0.65);
  const outerRidgeLift =
    (0.35 + shelfFactor * 0.95) * outerWallMask * (0.9 + rockNoise * 0.85);

  return REEF_BASE_Y + ripples + innerShelfLift + outerRidgeLift;
}

export function getReefFloorColor(x: number, z: number, out = new THREE.Color()): THREE.Color {
  const sandFactor = getReefSandFactor(x, z);
  const n = fbm2D(x * 0.35 - 2.1, z * 0.35 + 6.4, 2);

  const brightSand = new THREE.Color('#cceeed');
  const warmSand = new THREE.Color('#9cd5d8');
  const reefRockDark = new THREE.Color('#1d474d');
  const reefRockMoss = new THREE.Color('#2f6466');

  const sandColor = brightSand.clone().lerp(warmSand, smoothstep(0.3, 0.8, n));
  const rockColor = reefRockDark.clone().lerp(reefRockMoss, smoothstep(0.25, 0.78, n));

  out.copy(rockColor).lerp(sandColor, sandFactor);
  return out;
}

function srgbToLinear(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

export interface CoralReefLayoutOptions {
  densityScale?: number;
}

export function generateCoralReefLayout(
  seed = 20260912,
  options: CoralReefLayoutOptions = {}
): CoralReefLayout {
  const rng = createSeededRandom(seed);
  const densityScale = THREE.MathUtils.clamp(options.densityScale ?? 1, 0.2, 1);
  const scaled = (n: number) => Math.max(1, Math.round(n * densityScale));

  const staghornPalette = ['#ede6d6', '#f5efe2', '#dfd2ba', '#cce0d6', '#e6dcd0'].map(srgbToLinear);
  const cauliflowerPalette = ['#fb7185', '#f472b6', '#fda4af', '#f9a8d4', '#ff7b94'].map(srgbToLinear);
  const acroporaPalette = ['#f97316', '#fb923c', '#f59e0b', '#eab308', '#ea580c'].map(srgbToLinear);
  const vasePalette = ['#f45d48', '#fb7156', '#e5533d', '#ff7c61'].map(srgbToLinear);
  const seagrassPalette = ['#2d6a4f', '#40916c', '#52b788', '#3c7a66'].map(srgbToLinear);
  const fishPalette = ['#ff6b1a', '#fb923c', '#ff8c2e', '#fbbf24'].map(srgbToLinear);

  const sampleReefSpot = (preferLeftRightBias = 0): { x: number; z: number; r: number; sand: number } | null => {
    for (let attempt = 0; attempt < 18; attempt++) {
      const r = REEF_TABLETOP_RADIUS + 0.18 + Math.pow(rng(), 0.76) * (REEF_OUTER_RADIUS - REEF_TABLETOP_RADIUS - 0.5);
      const angle = rng() * Math.PI * 2;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const sand = getReefSandFactor(x, z);

      // Keep the bright central sandy caustic channel open
      if (sand > 0.62 && rng() > 0.08) continue;
      if (preferLeftRightBias !== 0 && x * preferLeftRightBias < 0 && rng() > 0.35) continue;
      return { x, z, r, sand };
    }
    return null;
  };

  const makeCoralList = (
    count: number,
    palette: readonly [number, number, number][],
    minScale: number,
    maxScale: number,
    sideBias = 0
  ): CoralPlacement[] => {
    const list: CoralPlacement[] = [];
    let guard = 0;
    while (list.length < count && guard < count * 5) {
      guard++;
      const spot = sampleReefSpot(sideBias);
      if (!spot) continue;
      const y = getReefHeight(spot.x, spot.z) - 0.04;
      const distBoost = smoothstep(8, 21, spot.r) * 0.42;
      list.push({
        x: spot.x,
        y,
        z: spot.z,
        yaw: rng() * Math.PI * 2,
        tiltX: (rng() - 0.5) * 0.24,
        tiltZ: (rng() - 0.5) * 0.24,
        scale: minScale + rng() * (maxScale - minScale) + distBoost,
        phase: rng() * Math.PI * 2,
        color: pick(rng, palette),
      });
    }
    return list;
  };

  const staghorn = makeCoralList(scaled(430), staghornPalette, 0.75, 1.38);
  const cauliflower = makeCoralList(scaled(460), cauliflowerPalette, 0.72, 1.35, 1);
  const acropora = makeCoralList(scaled(520), acroporaPalette, 0.72, 1.35);
  const vase = makeCoralList(scaled(140), vasePalette, 0.85, 1.42, -1);

  const seagrass: CoralPlacement[] = [];
  const seagrassTarget = scaled(900);
  for (let i = 0; i < seagrassTarget; i++) {
    const r =
      REEF_TABLETOP_RADIUS +
      0.1 +
      Math.pow(rng(), 0.78) * (REEF_OUTER_RADIUS - REEF_TABLETOP_RADIUS - 0.1);
    const angle = rng() * Math.PI * 2;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const sand = getReefSandFactor(x, z);
    if (sand > 0.78 && rng() > 0.15) continue;

    seagrass.push({
      x,
      y: getReefHeight(x, z) - 0.02,
      z,
      yaw: rng() * Math.PI * 2,
      tiltX: 0,
      tiltZ: 0,
      scale: 0.65 + rng() * 0.7 + smoothstep(9, 21, r) * 0.35,
      phase: rng() * Math.PI * 2,
      color: pick(rng, seagrassPalette),
    });
  }

  // Schools of bright orange reef fish cruising around the reef canyon & mid-water
  const fish: FishPathSpec[] = [];
  const schoolCenters = [
    { cx: -3.2, cz: -4.2, rx: 1.8, rz: 1.3, by: 0.25 },
    { cx: 3.4, cz: -3.6, rx: 1.9, rz: 1.4, by: 0.35 },
    { cx: -0.4, cz: -7.5, rx: 2.6, rz: 1.8, by: 0.55 },
    { cx: -4.8, cz: 1.5, rx: 1.6, rz: 2.1, by: 0.15 },
    { cx: 4.5, cz: 2.0, rx: 1.7, rz: 2.0, by: 0.2 },
  ];

  const fishCount = scaled(48);
  for (let i = 0; i < fishCount; i++) {
    const school = schoolCenters[i % schoolCenters.length];
    fish.push({
      centerX: school.cx + (rng() - 0.5) * 1.4,
      centerZ: school.cz + (rng() - 0.5) * 1.4,
      radiusX: school.rx + (rng() - 0.5) * 0.8,
      radiusZ: school.rz + (rng() - 0.5) * 0.8,
      baseY: school.by + (rng() - 0.5) * 0.85,
      speed: 0.26 + rng() * 0.22,
      phase: rng() * Math.PI * 2,
      scale: 0.72 + rng() * 0.55,
      direction: i % 2 === 0 ? 1 : -1,
      color: pick(rng, fishPalette),
    });
  }

  return { staghorn, cauliflower, acropora, vase, seagrass, fish };
}
