import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  MEADOW_TERRAIN_RADIUS,
  MEADOW_WIND_DIR,
  createSeededRandom,
  generateMeadowLayout,
  getMeadowGroundColor,
  getMeadowHeight,
} from './wildflowerMeadowLayout';

interface WildflowerMeadowProps {
  blowIntensity: number;
  mobile?: boolean;
}

interface GeometryPart {
  positions: number[];
  normals: number[];
  bends: number[];
  parts: number[];
  tips: number[];
}

function createEmptyParts(): GeometryPart {
  return { positions: [], normals: [], bends: [], parts: [], tips: [] };
}

function pushVertex(
  buf: GeometryPart,
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  bend: number,
  part: number,
  tip: number
) {
  buf.positions.push(x, y, z);
  buf.normals.push(nx, ny, nz);
  buf.bends.push(bend);
  buf.parts.push(part);
  buf.tips.push(tip);
}

function pushTriangle(
  buf: GeometryPart,
  a: [number, number, number, number, number, number, number, number, number],
  b: [number, number, number, number, number, number, number, number, number],
  c: [number, number, number, number, number, number, number, number, number]
) {
  pushVertex(buf, ...a);
  pushVertex(buf, ...b);
  pushVertex(buf, ...c);
}

type V3 = [number, number, number];
const vAdd = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vSub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vMul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const vCross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const vNorm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const V_UP: V3 = [0, 1, 0];

/** Convenience wrapper: one lit vertex tuple for pushTriangle. */
function vert(
  p: V3,
  n: V3,
  bend: number,
  part: number,
  tip: number
): [number, number, number, number, number, number, number, number, number] {
  return [p[0], p[1], p[2], n[0], n[1], n[2], bend, part, tip];
}

function finalizeGeometry(buf: GeometryPart): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(buf.positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(buf.normals, 3));
  geom.setAttribute('aBend', new THREE.Float32BufferAttribute(buf.bends, 1));
  geom.setAttribute('aPart', new THREE.Float32BufferAttribute(buf.parts, 1));
  geom.setAttribute('aTip', new THREE.Float32BufferAttribute(buf.tips, 1));
  geom.computeBoundingSphere();
  return geom;
}

/** Twin crossed tapered grass blades per instance for lush meadow coverage. */
function createGrassBladeGeometry(): THREE.BufferGeometry {
  const buf = createEmptyParts();
  const segs = 4;
  const baseWidth = 0.1;

  const bladeSpecs = [
    { rotY: 0, archZ: 0.14, offsetX: 0, heightMul: 1.0 },
    { rotY: 1.15, archZ: 0.16, offsetX: 0.032, heightMul: 0.88 },
  ];

  for (const spec of bladeSpecs) {
    const cosY = Math.cos(spec.rotY);
    const sinY = Math.sin(spec.rotY);

    const rot = (x: number, z: number): [number, number] => [
      x * cosY + z * sinY + spec.offsetX,
      -x * sinY + z * cosY,
    ];

    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const y0 = t0 * spec.heightMul;
      const y1 = t1 * spec.heightMul;
      const z0 = t0 * t0 * spec.archZ;
      const z1 = t1 * t1 * spec.archZ;
      const w0 = baseWidth * Math.pow(1 - t0, 0.76);
      const w1 = baseWidth * Math.pow(1 - t1, 0.76);

      const ny = 0.36;
      const [nxL, nzL] = rot(-0.22, 0.94);
      const [nxR, nzR] = rot(0.22, 0.94);

      const [x0L, rZ0L] = rot(-w0 * 0.5, z0);
      const [x0R, rZ0R] = rot(w0 * 0.5, z0);
      const [x1L, rZ1L] = rot(-w1 * 0.5, z1);
      const [x1R, rZ1R] = rot(w1 * 0.5, z1);
      const [xTip, rZTip] = rot(0, z1);

      if (i < segs - 1) {
        pushTriangle(
          buf,
          [x0L, y0, rZ0L, nxL, ny, nzL, t0, 0, t0],
          [x0R, y0, rZ0R, nxR, ny, nzR, t0, 0, t0],
          [x1R, y1, rZ1R, nxR, ny, nzR, t1, 0, t1]
        );
        pushTriangle(
          buf,
          [x0L, y0, rZ0L, nxL, ny, nzL, t0, 0, t0],
          [x1R, y1, rZ1R, nxR, ny, nzR, t1, 0, t1],
          [x1L, y1, rZ1L, nxL, ny, nzL, t1, 0, t1]
        );
      } else {
        pushTriangle(
          buf,
          [x0L, y0, rZ0L, nxL, ny, nzL, t0, 0, t0],
          [x0R, y0, rZ0R, nxR, ny, nzR, t0, 0, t0],
          [xTip, y1, rZTip, 0, 0.65, 0.75, 1, 0, 1]
        );
      }
    }
  }

  return finalizeGeometry(buf);
}

/**
 * Leafy understory tuft. Thirteen broad pointed leaves fan out from the root in three rings
 * (upright centre, spreading middle, drooping skirt). Placed in overlapping clusters, they build the
 * dark-shadowed, sunlit-on-top foliage mounds that the flowers sit on in the reference photo.
 */
function createShrubTuftGeometry(): THREE.BufferGeometry {
  const buf = createEmptyParts();
  const rng = createSeededRandom(4242);
  const leafCount = 9;

  for (let i = 0; i < leafCount; i++) {
    const ring = i < 3 ? 0 : i < 6 ? 1 : 2;
    const yaw = i * 2.39996 + rng() * 0.35;
    const elev = [1.2, 0.82, 0.46][ring] + (rng() - 0.5) * 0.22;
    const len = [0.58, 0.54, 0.46][ring] * (0.85 + rng() * 0.3);
    const wid = len * (0.5 + rng() * 0.14);
    const droop = 0.08 + ring * 0.1;

    const ce = Math.cos(elev);
    const d: V3 = [ce * Math.sin(yaw), Math.sin(elev), ce * Math.cos(yaw)];
    const side = vNorm(vCross(V_UP, d));

    const base: V3 = [d[0] * 0.02, 0, d[2] * 0.02];
    const mid = vAdd(vAdd(base, vMul(d, len * 0.46)), vMul(V_UP, len * 0.02));
    const tip = vAdd(vAdd(base, vMul(d, len)), vMul(V_UP, -droop * len));

    const bl = vSub(base, vMul(side, wid * 0.1));
    const br = vAdd(base, vMul(side, wid * 0.1));
    const l1 = vSub(mid, vMul(side, wid * 0.5));
    const r1 = vAdd(mid, vMul(side, wid * 0.5));

    // Soft hemispheric normal: leaf normal blended toward up so mounds read as lit domes
    let n = vNorm(vCross(vSub(r1, bl), vSub(l1, bl)));
    if (n[1] < 0) n = vMul(n, -1);
    n = vNorm(vAdd(vMul(n, 0.5), vMul(V_UP, 0.5)));

    pushTriangle(buf, vert(bl, n, 0.0, 0, 0.0), vert(br, n, 0.0, 0, 0.0), vert(r1, n, 0.34, 0, 0.6));
    pushTriangle(buf, vert(bl, n, 0.0, 0, 0.0), vert(r1, n, 0.34, 0, 0.6), vert(l1, n, 0.34, 0, 0.6));
    pushTriangle(buf, vert(l1, n, 0.34, 0, 0.6), vert(r1, n, 0.34, 0, 0.6), vert(tip, n, 0.7, 0, 1.0));
  }

  return finalizeGeometry(buf);
}

function addPrismSegment(
  buf: GeometryPart,
  x0: number,
  y0: number,
  z0: number,
  r0: number,
  x1: number,
  y1: number,
  z1: number,
  r1: number,
  bend0: number,
  bend1: number,
  part: number,
  sides = 3
) {
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const v00: [number, number, number] = [x0 + c0 * r0, y0, z0 + s0 * r0];
    const v01: [number, number, number] = [x0 + c1 * r0, y0, z0 + s1 * r0];
    const v10: [number, number, number] = [x1 + c0 * r1, y1, z1 + s0 * r1];
    const v11: [number, number, number] = [x1 + c1 * r1, y1, z1 + s1 * r1];

    pushTriangle(
      buf,
      [v00[0], v00[1], v00[2], c0, 0.25, s0, bend0, part, bend0],
      [v01[0], v01[1], v01[2], c1, 0.25, s1, bend0, part, bend0],
      [v11[0], v11[1], v11[2], c1, 0.25, s1, bend1, part, bend1]
    );
    pushTriangle(
      buf,
      [v00[0], v00[1], v00[2], c0, 0.25, s0, bend0, part, bend0],
      [v11[0], v11[1], v11[2], c1, 0.25, s1, bend1, part, bend1],
      [v10[0], v10[1], v10[2], c0, 0.25, s0, bend1, part, bend1]
    );
  }
}

/**
 * Periwinkle flower spray (the `lupines` instances): a wiry stem that forks into a loose cloud of tiny
 * violet florets, like the blue-violet colonies in the photo. Each floret is a small tilted diamond whose
 * brightness varies, which gives the speckled, glittering texture of the real thing.
 */
function createPurpleSprayGeometry(): THREE.BufferGeometry {
  const buf = createEmptyParts();
  const rng = createSeededRandom(777);

  addPrismSegment(buf, 0, 0, 0, 0.012, 0.01, 0.27, 0.0, 0.01, 0, 0.5, 0, 3);
  addPrismSegment(buf, 0.01, 0.27, 0.0, 0.01, 0.018, 0.48, 0.008, 0.006, 0.5, 0.9, 0, 3);

  const clusters: { c: V3; n: number; spread: number }[] = [
    { c: [0.018, 0.5, 0.008], n: 8, spread: 0.065 },
  ];
  for (let k = 0; k < 4; k++) {
    const a = k * 1.5708 + rng() * 0.7;
    const rad = 0.1 + rng() * 0.06;
    clusters.push({
      c: [0.012 + Math.cos(a) * rad, 0.37 + rng() * 0.11, Math.sin(a) * rad],
      n: 4,
      spread: 0.05,
    });
  }

  for (let k = 1; k < clusters.length; k++) {
    // Thin crossed stalk from the main stem out to each side cluster
    const c = clusters[k].c;
    const s0: V3 = [0.012, c[1] - 0.15, 0.0];
    const w = 0.006;
    const bendHi = Math.min(1, c[1] / 0.55);
    const bendLo = Math.min(1, s0[1] / 0.55);
    const stalkN: V3 = [0, 1, 0];
    for (const e of [[1, 0, 0] as V3, [0, 0, 1] as V3]) {
      pushTriangle(
        buf,
        vert(vSub(s0, vMul(e, w)), stalkN, bendLo, 0, bendLo),
        vert(vAdd(s0, vMul(e, w)), stalkN, bendLo, 0, bendLo),
        vert(c, stalkN, bendHi, 0, bendHi)
      );
    }
  }

  for (const cl of clusters) {
    for (let f = 0; f < cl.n; f++) {
      const dir = vNorm([rng() - 0.5, (rng() - 0.35) * 0.9, rng() - 0.5]);
      const p = vAdd(cl.c, vMul(dir, cl.spread * (0.4 + 0.6 * rng())));
      const n = vNorm(vAdd(dir, vMul(V_UP, 0.6)));
      const t1 = vNorm(vCross(n, [rng() - 0.5, 1, rng() - 0.5]));
      const t2 = vCross(n, t1);
      const r = 0.032 + rng() * 0.014;
      const a = vAdd(p, vMul(t1, r));
      const b = vAdd(p, vMul(t2, r * 0.9));
      const c = vSub(p, vMul(t1, r));
      const d = vSub(p, vMul(t2, r * 0.9));
      const bend = Math.min(1, p[1] / 0.55);
      const tipA = 0.55 + rng() * 0.45;
      const tipB = 0.2 + rng() * 0.45;

      pushTriangle(buf, vert(a, n, bend, 1, tipA), vert(b, n, bend, 1, tipB), vert(c, n, bend, 1, tipA));
      pushTriangle(buf, vert(a, n, bend, 1, tipA), vert(c, n, bend, 1, tipA), vert(d, n, bend, 1, tipB));
    }
  }

  return finalizeGeometry(buf);
}

/**
 * Iceland-poppy bloom: a very thin, tall, pale stem that hooks over at the top and carries a rounded,
 * glowing cup (five faceted petals) with a hairy green calyx. A second hair-thin stem with a tiny
 * green bud adds the forest of fine stems visible in the photo.
 */
function createPoppyGeometry(): THREE.BufferGeometry {
  const buf = createEmptyParts();

  // Stem path: upright, then a gentle hook over to the bloom
  const stem: { p: V3; r: number; bend: number }[] = [
    { p: [0, 0, 0], r: 0.0105, bend: 0 },
    { p: [0.004, 0.3, 0.003], r: 0.0095, bend: 0.33 },
    { p: [0.014, 0.6, 0.0], r: 0.0085, bend: 0.66 },
    { p: [0.04, 0.8, 0.0], r: 0.0075, bend: 0.86 },
    { p: [0.085, 0.87, 0.0], r: 0.0065, bend: 0.95 },
  ];
  for (let i = 0; i < stem.length - 1; i++) {
    const a = stem[i];
    const b = stem[i + 1];
    addPrismSegment(buf, a.p[0], a.p[1], a.p[2], a.r, b.p[0], b.p[1], b.p[2], b.r, a.bend, b.bend, 0, 3);
  }

  // Bloom frame: axis points outward and slightly down (nodding), u/w span the cross-section
  const neck = stem[stem.length - 1].p;
  const axis = vNorm([0.86, -0.5, 0]);
  const u = vNorm([0.5, 0.86, 0]);
  const w: V3 = [0, 0, 1];
  const L = 0.142;
  const sides = 5;

  const ring = (t: number, r: number, i: number): { p: V3; radial: V3 } => {
    const phi = ((i % sides) / sides) * Math.PI * 2 + 0.3;
    const radial = vAdd(vMul(u, Math.cos(phi)), vMul(w, Math.sin(phi)));
    return { p: vAdd(vAdd(neck, vMul(axis, t * L)), vMul(radial, r)), radial };
  };

  // [t along bloom axis, radius, aTip brightness]
  const calyx = { t: 0.14, r: 0.038 };
  const petals = [
    { t: 0.14, r: 0.046, tip: 0.18 },
    { t: 0.45, r: 0.078, tip: 0.55 },
    { t: 0.8, r: 0.066, tip: 0.92 },
  ];
  const apexT = 1.02;
  const bloomBend = 0.97;

  // Hairy green calyx cone
  for (let i = 0; i < sides; i++) {
    const a0 = ring(0, 0.012, i);
    const a1 = ring(0, 0.012, i + 1);
    const b0 = ring(calyx.t, calyx.r, i);
    const b1 = ring(calyx.t, calyx.r, i + 1);
    const n0 = vNorm(vAdd(b0.radial, vMul(axis, -0.3)));
    const n1 = vNorm(vAdd(b1.radial, vMul(axis, -0.3)));
    pushTriangle(buf, vert(a0.p, n0, 0.95, 0, 0.3), vert(a1.p, n1, 0.95, 0, 0.3), vert(b1.p, n1, 0.96, 0, 0.55));
    pushTriangle(buf, vert(a0.p, n0, 0.95, 0, 0.3), vert(b1.p, n1, 0.96, 0, 0.55), vert(b0.p, n0, 0.96, 0, 0.55));
  }

  // Rounded petal cup: two bands plus a pinched apex
  for (let k = 0; k < petals.length - 1; k++) {
    const A = petals[k];
    const B = petals[k + 1];
    const slope = (B.r - A.r) / (L * (B.t - A.t));
    for (let i = 0; i < sides; i++) {
      const a0 = ring(A.t, A.r, i);
      const a1 = ring(A.t, A.r, i + 1);
      const b0 = ring(B.t, B.r, i);
      const b1 = ring(B.t, B.r, i + 1);
      const n0 = vNorm(vSub(a0.radial, vMul(axis, slope)));
      const n1 = vNorm(vSub(a1.radial, vMul(axis, slope)));
      pushTriangle(buf, vert(a0.p, n0, bloomBend, 1, A.tip), vert(a1.p, n1, bloomBend, 1, A.tip), vert(b1.p, n1, bloomBend, 1, B.tip));
      pushTriangle(buf, vert(a0.p, n0, bloomBend, 1, A.tip), vert(b1.p, n1, bloomBend, 1, B.tip), vert(b0.p, n0, bloomBend, 1, B.tip));
    }
  }
  const last = petals[petals.length - 1];
  const apex = vAdd(neck, vMul(axis, apexT * L));
  for (let i = 0; i < sides; i++) {
    const a0 = ring(last.t, last.r, i);
    const a1 = ring(last.t, last.r, i + 1);
    const nA = vNorm(vAdd(a0.radial, vMul(axis, 0.9)));
    const nB = vNorm(vAdd(a1.radial, vMul(axis, 0.9)));
    pushTriangle(buf, vert(a0.p, nA, bloomBend, 1, last.tip), vert(a1.p, nB, bloomBend, 1, last.tip), vert(apex, axis, 1.0, 1, 1.0));
  }

  // Hair-thin companion stem with a small unopened green bud
  const s0: V3 = [0, 0, 0];
  const s1: V3 = [-0.03, 0.78, 0.012];
  for (const e of [[1, 0, 0] as V3, [0, 0, 1] as V3]) {
    pushTriangle(
      buf,
      vert(vSub(s0, vMul(e, 0.006)), V_UP, 0, 0, 0),
      vert(vAdd(s0, vMul(e, 0.006)), V_UP, 0, 0, 0),
      vert(s1, V_UP, 0.88, 0, 0.88)
    );
  }
  const budTop: V3 = vAdd(s1, [-0.004, 0.06, 0]);
  const budR = 0.017;
  const budPts: V3[] = [
    vAdd(s1, [budR, 0.018, 0]),
    vAdd(s1, [0, 0.018, budR]),
    vAdd(s1, [-budR, 0.018, 0]),
    vAdd(s1, [0, 0.018, -budR]),
  ];
  for (let i = 0; i < 4; i++) {
    const a = budPts[i];
    const b = budPts[(i + 1) % 4];
    const n = vNorm(vAdd(vAdd(a, b), [0, 0.05, 0]));
    pushTriangle(buf, vert(a, n, 0.9, 0, 0.7), vert(b, n, 0.9, 0, 0.7), vert(budTop, n, 0.95, 0, 1.0));
  }

  return finalizeGeometry(buf);
}

function createPlantWindMaterial(swayStrength: number, isFlower = false): THREE.ShaderMaterial {
  const uniforms = {
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(MEADOW_WIND_DIR[0], MEADOW_WIND_DIR[1]) },
    uBlowBoost: { value: 0 },
    uSwayStrength: { value: swayStrength },
    uIsFlower: { value: isFlower ? 1.0 : 0.0 },
    uSunDir: { value: new THREE.Vector3(0.42, 0.78, 0.46).normalize() },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: /* glsl */ `
      attribute float aBend;
      attribute float aPart;
      attribute float aTip;
      attribute float aPhase;
      attribute vec3 aFlowerColor;

      uniform float uTime;
      uniform vec2 uWindDir;
      uniform float uBlowBoost;
      uniform float uSwayStrength;

      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vBaseColor;
      varying float vPart;
      varying float vTip;
      varying float vShade;

      void main() {
        vec4 worldBase = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);

        vec2 crossDir = vec2(-uWindDir.y, uWindDir.x);
        float windCoord = dot(worldBase.xz, uWindDir);
        float crossCoord = dot(worldBase.xz, crossDir);

        float speedMul = 1.0 + uBlowBoost * 0.75;
        float gustPrimary = sin(windCoord * 0.40 - uTime * 1.95 * speedMul + sin(crossCoord * 0.24) * 1.35);
        float gustSecondary = sin(windCoord * 0.88 - uTime * 3.15 * speedMul + aPhase * 0.45);
        float flutter = sin(uTime * 4.9 + aPhase * 6.2831 + windCoord * 1.45) * 0.16;

        float gustWave = 0.26 + 0.62 * (gustPrimary * 0.5 + 0.5) + 0.18 * (gustSecondary * 0.5 + 0.5);
        float amp = gustWave * (1.0 + uBlowBoost * 0.92) * uSwayStrength;
        float bendWeight = pow(clamp(aBend, 0.0, 1.0), 1.55);

        vec2 horizOffset = uWindDir * ((amp + flutter * uSwayStrength * 0.65) * bendWeight)
          + crossDir * (flutter * uSwayStrength * 0.42 * bendWeight);

        worldPos.xz += horizOffset;
        worldPos.y -= abs(amp) * 0.22 * bendWeight;

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;

        mat3 instMat3 = mat3(modelMatrix) * mat3(instanceMatrix);
        vWorldNormal = normalize(instMat3 * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        vBaseColor = aFlowerColor;
        vPart = aPart;
        vTip = aTip;

        // Broad drifting light/shade patches (hill undulation + mound shadows) as seen in the photo
        float shadeA = sin(worldBase.x * 0.35 + worldBase.z * 0.21) * sin(worldBase.x * 0.17 - worldBase.z * 0.41);
        float shadeB = sin(worldBase.x * 0.83 - worldBase.z * 0.57 + aPhase) * 0.5 + 0.5;
        vShade = 0.64 + 0.36 * smoothstep(-0.5, 0.5, shadeA) - 0.1 * shadeB;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uIsFlower;

      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vBaseColor;
      varying float vPart;
      varying float vTip;
      varying float vShade;

      void main() {
        vec3 n = normalize(vWorldNormal);
        if (!gl_FrontFacing) n = -n;

        vec3 albedo;
        if (vPart < 0.5) {
          // Green grass / stem / foliage with rich root AO and sunlit tip warmth
          // Flower stems are a pale sunlit lime; leaves/grass use their per-instance green
          vec3 stemBase = mix(vBaseColor, vec3(0.2, 0.4, 0.06), uIsFlower);
          albedo = mix(stemBase * 0.4, stemBase * 1.25 + vec3(0.04, 0.05, 0.0), smoothstep(0.0, 1.0, vTip));
          albedo *= vec3(1.18, 1.0, 0.8);
          albedo = mix(vec3(dot(albedo, vec3(0.3, 0.55, 0.15))), albedo, 0.82);
        } else if (vPart < 1.5) {
          // Flower petals / florets
          albedo = mix(vBaseColor * 0.8, vBaseColor * 1.16, smoothstep(0.15, 1.0, vTip));
        } else {
          // Warm golden-amber stamen center
          albedo = mix(vec3(0.42, 0.22, 0.02), vec3(0.85, 0.56, 0.05), vTip);
        }

        float hemi = n.y * 0.5 + 0.5;
        vec3 ambient = mix(vec3(0.24, 0.36, 0.15), vec3(0.82, 0.88, 0.82), hemi);
        float sunDiff = max(dot(n, uSunDir), 0.0) * 0.72 + 0.28;
        float translucency = pow(max(dot(-vViewDir, uSunDir), 0.0), 2.4) * (vPart > 0.5 ? 0.42 : 0.22);

        vec3 litColor = albedo * (ambient * 0.72 + vec3(1.0, 0.96, 0.82) * sunDiff * 1.05)
          + albedo * vec3(1.0, 0.95, 0.78) * translucency;
        // Petals glow softly where sunlight shines through them
        litColor += (vPart > 0.5 && vPart < 1.5) ? albedo * 0.18 * smoothstep(0.4, 1.0, vTip) : vec3(0.0);
        litColor *= vShade;

        gl_FragColor = vec4(litColor, 1.0);

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function attachInstanceAttributes(
  geom: THREE.BufferGeometry,
  phases: Float32Array,
  colors: Float32Array
) {
  geom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  geom.setAttribute('aFlowerColor', new THREE.InstancedBufferAttribute(colors, 3));
}

function MeadowTerrain() {
  const geometry = useMemo(() => {
    const radialSegs = 42;
    const angularSegs = 84;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const tmpColor = new THREE.Color();

    for (let rIdx = 0; rIdx <= radialSegs; rIdx++) {
      const rt = rIdx / radialSegs;
      const radius = Math.pow(rt, 1.15) * MEADOW_TERRAIN_RADIUS;
      for (let aIdx = 0; aIdx <= angularSegs; aIdx++) {
        const theta = (aIdx / angularSegs) * Math.PI * 2;
        const x = Math.cos(theta) * radius;
        const z = Math.sin(theta) * radius;
        const y = getMeadowHeight(x, z);
        positions.push(x, y, z);

        getMeadowGroundColor(x, z, tmpColor);
        colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }

    const rowStride = angularSegs + 1;
    for (let rIdx = 0; rIdx < radialSegs; rIdx++) {
      for (let aIdx = 0; aIdx < angularSegs; aIdx++) {
        const a = rIdx * rowStride + aIdx;
        const b = a + 1;
        const c = (rIdx + 1) * rowStride + aIdx;
        const d = c + 1;

        // Counter-clockwise when viewed from above (+Y upward normals)
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors fog={false} roughness={0.95} metalness={0.0} />
    </mesh>
  );
}

function MeadowSkyDome() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uSunDir: { value: new THREE.Vector3(0.42, 0.78, 0.46).normalize() },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uSunDir;
          varying vec3 vDir;

          void main() {
            float h = clamp(vDir.y, -0.25, 1.0);
            vec3 horizon = vec3(0.76, 0.87, 0.72);
            vec3 lowerSky = vec3(0.73, 0.88, 0.96);
            vec3 zenith = vec3(0.35, 0.65, 0.90);

            vec3 col = mix(horizon, lowerSky, smoothstep(-0.02, 0.18, h));
            col = mix(col, zenith, smoothstep(0.14, 0.78, h));

            float sunGlow = pow(max(dot(normalize(vDir), uSunDir), 0.0), 12.0);
            col += vec3(1.0, 0.95, 0.78) * sunGlow * 0.28;

            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    []
  );

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh material={material}>
      <sphereGeometry args={[36, 32, 20]} />
    </mesh>
  );
}

/** Graceful sunlit air-flow ribbons gliding across the meadow. */
function WindRibbons({ blowIntensity }: { blowIntensity: number }) {
  const blowRef = useRef(0);

  const { geometry, material } = useMemo(() => {
    const rng = createSeededRandom(314159);
    const ribbonCount = 18;
    const segs = 28;
    const positions: number[] = [];
    const uvs: number[] = [];
    const phases: number[] = [];
    const speeds: number[] = [];
    const indices: number[] = [];

    const windX = MEADOW_WIND_DIR[0];
    const windZ = MEADOW_WIND_DIR[1];
    const crossX = -windZ;
    const crossZ = windX;

    let vOffset = 0;

    for (let r = 0; r < ribbonCount; r++) {
      // Spread ribbon tracks across the visible meadow both in front of and behind the cake
      const crossDist = (r / (ribbonCount - 1) - 0.5) * 24 + (rng() - 0.5) * 1.4;
      const baseAlong = (rng() - 0.5) * 16;
      const length = 8.5 + rng() * 6.5;
      const baseY = -0.15 + rng() * 2.05;
      const width = 0.062 + rng() * 0.036;
      const phase = rng() * Math.PI * 2;
      const speed = 0.18 + rng() * 0.12;
      const waveAmp = 0.36 + rng() * 0.34;

      for (let i = 0; i <= segs; i++) {
        const s = i / segs;
        const along = baseAlong + (s - 0.5) * length;
        const sway = Math.sin(s * Math.PI * 2.6 + phase) * waveAmp;
        const lift = Math.cos(s * Math.PI * 2.0 + phase) * 0.24;

        const cx = windX * along + crossX * (crossDist + sway);
        const cz = windZ * along + crossZ * (crossDist + sway);
        const terrainLift = Math.max(0, getMeadowHeight(cx, cz) + 1.35) * 0.55;
        const cy = baseY + lift + terrainLift;

        // Ribbon thickness tapers nicely toward head & tail
        const taper = Math.sin(s * Math.PI);
        const w = width * (0.25 + 0.75 * taper);

        positions.push(cx - crossX * w, cy - w * 0.35, cz - crossZ * w);
        positions.push(cx + crossX * w, cy + w * 0.35, cz + crossZ * w);

        uvs.push(s, 0);
        uvs.push(s, 1);
        phases.push(phase, phase);
        speeds.push(speed, speed);
      }

      for (let i = 0; i < segs; i++) {
        const a = vOffset + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
      vOffset += (segs + 1) * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
    geom.setAttribute('aSpeed', new THREE.Float32BufferAttribute(speeds, 1));
    geom.setIndex(indices);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uBlowBoost: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uBlowBoost;

        varying vec2 vUv;
        varying float vPhase;
        varying float vSpeed;

        void main() {
          vUv = uv;
          vPhase = aPhase;
          vSpeed = aSpeed;

          vec3 pos = position;
          float wave = sin(uv.x * 7.0 - uTime * (2.8 + uBlowBoost * 1.6) + aPhase);
          pos.y += wave * 0.08 * sin(uv.x * 3.14159);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uBlowBoost;

        varying vec2 vUv;
        varying float vPhase;
        varying float vSpeed;

        void main() {
          float flow = fract(vUv.x - uTime * (vSpeed * (1.0 + uBlowBoost * 0.9)) - vPhase * 0.159);
          // Smooth wispy pulse along the ribbon
          float pulse = smoothstep(0.0, 0.25, flow) * (1.0 - smoothstep(0.25, 0.92, flow));
          float endFade = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
          float edgeFade = sin(vUv.y * 3.14159);

          float alpha = pulse * endFade * edgeFade * (0.1 + uBlowBoost * 0.5);
          if (alpha < 0.004) discard;

          vec3 col = mix(vec3(0.96, 1.0, 0.90), vec3(1.0, 0.99, 0.88), pulse);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    return { geometry: geom, material: mat };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  useFrame(({ clock }, delta) => {
    blowRef.current += (blowIntensity - blowRef.current) * Math.min(1, delta * 4);
    material.uniforms.uTime.value = clock.getElapsedTime();
    material.uniforms.uBlowBoost.value = blowRef.current;
  });

  return <mesh geometry={geometry} material={material} />;
}

interface PetalParticle {
  along: number;
  cross: number;
  baseY: number;
  speed: number;
  phase: number;
  spinSpeed: number;
  scale: number;
}

/** Fluttering wind-borne petals and sunlit pollen drifting across the field. */
function WindParticles({
  blowIntensity,
  mobile = false,
}: {
  blowIntensity: number;
  mobile?: boolean;
}) {
  const petalsRef = useRef<THREE.InstancedMesh>(null);
  const pollenRef = useRef<THREE.Points>(null);
  const blowRef = useRef(0);

  const petalCount = mobile ? 110 : 220;
  const pollenCount = mobile ? 100 : 200;
  const windX = MEADOW_WIND_DIR[0];
  const windZ = MEADOW_WIND_DIR[1];
  const crossX = -windZ;
  const crossZ = windX;

  const { petalGeo, petalMat, petalParticles, petalColors, pollenGeo, pollenParticles } = useMemo(() => {
    const rng = createSeededRandom(8675309);

    // Curved single petal quad
    const pGeo = new THREE.PlaneGeometry(0.07, 0.048, 2, 1);
    const pos = pGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      pos.setZ(i, Math.abs(px) * 0.35);
    }
    pGeo.computeVertexNormals();

    const pMat = new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });

    const palette = ['#fb923c', '#f97316', '#facc15', '#fffdf5', '#9fa5f0'].map(
      (hex) => new THREE.Color(hex)
    );

    const pList: PetalParticle[] = [];
    const pColors: THREE.Color[] = [];
    for (let i = 0; i < petalCount; i++) {
      pList.push({
        along: (rng() - 0.5) * 30,
        cross: (rng() - 0.5) * 24,
        baseY: -0.35 + rng() * 2.8,
        speed: 1.55 + rng() * 1.45,
        phase: rng() * Math.PI * 2,
        spinSpeed: 1.4 + rng() * 2.6,
        scale: 0.7 + rng() * 0.75,
      });
      pColors.push(palette[Math.floor(rng() * palette.length)]);
    }

    const polList: PetalParticle[] = [];
    const polPos = new Float32Array(pollenCount * 3);
    for (let i = 0; i < pollenCount; i++) {
      const item: PetalParticle = {
        along: (rng() - 0.5) * 28,
        cross: (rng() - 0.5) * 22,
        baseY: -0.45 + rng() * 3.0,
        speed: 1.1 + rng() * 1.15,
        phase: rng() * Math.PI * 2,
        spinSpeed: 1,
        scale: 1,
      };
      polList.push(item);
      polPos[i * 3] = windX * item.along + crossX * item.cross;
      polPos[i * 3 + 1] = item.baseY;
      polPos[i * 3 + 2] = windZ * item.along + crossZ * item.cross;
    }

    const polGeo = new THREE.BufferGeometry();
    polGeo.setAttribute('position', new THREE.BufferAttribute(polPos, 3));

    return {
      petalGeo: pGeo,
      petalMat: pMat,
      petalParticles: pList,
      petalColors: pColors,
      pollenGeo: polGeo,
      pollenParticles: polList,
    };
  }, [crossX, crossZ, petalCount, pollenCount, windX, windZ]);

  useEffect(() => {
    const mesh = petalsRef.current;
    if (mesh) {
      for (let i = 0; i < petalCount; i++) {
        mesh.setColorAt(i, petalColors[i]);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return () => {
      petalGeo.dispose();
      petalMat.dispose();
      pollenGeo.dispose();
    };
  }, [petalColors, petalGeo, petalMat, pollenGeo]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const t = clock.getElapsedTime();
    blowRef.current += (blowIntensity - blowRef.current) * Math.min(1, delta * 4);
    const speedScale = 1 + blowRef.current * 1.15;

    const mesh = petalsRef.current;
    if (mesh) {
      for (let i = 0; i < petalCount; i++) {
        const p = petalParticles[i];
        p.along += p.speed * speedScale * dt;
        if (p.along > 15) p.along -= 30;

        const crossOffset = Math.sin(t * 0.9 + p.phase) * 0.65;
        const x = windX * p.along + crossX * (p.cross + crossOffset);
        const z = windZ * p.along + crossZ * (p.cross + crossOffset);

        const ground = getMeadowHeight(x, z);
        const y = Math.max(ground + 0.38, p.baseY + Math.sin(t * 1.35 + p.phase) * 0.28);

        // Softly shrink near wrap boundaries so particles never pop
        const edgeFade = 1 - Math.pow(Math.max(0, Math.abs(p.along) - 11.5) / 3.5, 2);
        const s = Math.max(0, p.scale * edgeFade);

        dummy.position.set(x, y, z);
        dummy.rotation.set(
          t * p.spinSpeed + p.phase,
          t * p.spinSpeed * 0.7 + p.phase,
          Math.sin(t * 2.2 + p.phase) * 0.9
        );
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    const pts = pollenRef.current;
    if (pts) {
      const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pollenCount; i++) {
        const p = pollenParticles[i];
        p.along += p.speed * speedScale * dt;
        if (p.along > 14) p.along -= 28;

        const crossOffset = Math.cos(t * 0.8 + p.phase) * 0.45;
        const x = windX * p.along + crossX * (p.cross + crossOffset);
        const z = windZ * p.along + crossZ * (p.cross + crossOffset);
        const ground = getMeadowHeight(x, z);
        const y = Math.max(ground + 0.28, p.baseY + Math.sin(t * 1.15 + p.phase) * 0.22);

        attr.setXYZ(i, x, y, z);
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh
        ref={petalsRef}
        args={[petalGeo, petalMat, petalCount]}
        frustumCulled={false}
      />
      <points ref={pollenRef} geometry={pollenGeo} frustumCulled={false}>
        <pointsMaterial
          color="#fff9cf"
          size={0.034}
          sizeAttenuation
          transparent
          opacity={0.72}
          depthWrite={false}
        />
      </points>
    </>
  );
}

export function WildflowerMeadow({ blowIntensity, mobile = false }: WildflowerMeadowProps) {
  const layout = useMemo(
    () => generateMeadowLayout(9122026, { densityScale: mobile ? 0.45 : 1 }),
    [mobile]
  );

  const grassRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);
  const lupineRef = useRef<THREE.InstancedMesh>(null);
  const poppyRef = useRef<THREE.InstancedMesh>(null);
  const blowSmoothRef = useRef(0);

  const {
    grassGeo,
    grassMat,
    shrubGeo,
    shrubMat,
    lupineGeo,
    lupineMat,
    poppyGeo,
    poppyMat,
  } = useMemo(() => {
    const gGeo = createGrassBladeGeometry();
    const sGeo = createShrubTuftGeometry();
    const lGeo = createPurpleSprayGeometry();
    const pGeo = createPoppyGeometry();

    const gPhases = new Float32Array(layout.grass.length);
    const gColors = new Float32Array(layout.grass.length * 3);
    layout.grass.forEach((item, i) => {
      gPhases[i] = item.phase;
      gColors[i * 3] = item.color[0];
      gColors[i * 3 + 1] = item.color[1];
      gColors[i * 3 + 2] = item.color[2];
    });
    attachInstanceAttributes(gGeo, gPhases, gColors);

    const fillPlantAttrs = (
      geom: THREE.BufferGeometry,
      items: typeof layout.poppies
    ) => {
      const phases = new Float32Array(items.length);
      const colors = new Float32Array(items.length * 3);
      items.forEach((item, i) => {
        phases[i] = item.phase;
        colors[i * 3] = item.color[0];
        colors[i * 3 + 1] = item.color[1];
        colors[i * 3 + 2] = item.color[2];
      });
      attachInstanceAttributes(geom, phases, colors);
    };

    fillPlantAttrs(sGeo, layout.shrubs);
    fillPlantAttrs(lGeo, layout.lupines);
    fillPlantAttrs(pGeo, layout.poppies);

    return {
      grassGeo: gGeo,
      grassMat: createPlantWindMaterial(0.42, false),
      shrubGeo: sGeo,
      shrubMat: createPlantWindMaterial(0.22, false),
      lupineGeo: lGeo,
      lupineMat: createPlantWindMaterial(0.38, true),
      poppyGeo: pGeo,
      poppyMat: createPlantWindMaterial(0.50, true),
    };
  }, [layout]);

  // Populate static instance transform matrices once
  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (grassRef.current) {
      layout.grass.forEach((item, i) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(0, item.yaw, 0);
        dummy.scale.set(item.scaleXZ, item.scaleY, item.scaleXZ);
        dummy.updateMatrix();
        grassRef.current!.setMatrixAt(i, dummy.matrix);
      });
      grassRef.current.instanceMatrix.needsUpdate = true;
    }

    const applyPlantMatrices = (
      mesh: THREE.InstancedMesh | null,
      items: typeof layout.poppies
    ) => {
      if (!mesh) return;
      items.forEach((item, i) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(0, item.yaw, 0);
        dummy.scale.set(item.scale, item.scale * item.stemHeight, item.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };

    applyPlantMatrices(shrubRef.current, layout.shrubs);
    applyPlantMatrices(lupineRef.current, layout.lupines);
    applyPlantMatrices(poppyRef.current, layout.poppies);
  }, [layout]);

  useEffect(
    () => () => {
      grassGeo.dispose();
      grassMat.dispose();
      shrubGeo.dispose();
      shrubMat.dispose();
      lupineGeo.dispose();
      lupineMat.dispose();
      poppyGeo.dispose();
      poppyMat.dispose();
    },
    [grassGeo, grassMat, shrubGeo, shrubMat, lupineGeo, lupineMat, poppyGeo, poppyMat]
  );

  useFrame(({ clock }, delta) => {
    const elapsed = clock.getElapsedTime();
    blowSmoothRef.current += (blowIntensity - blowSmoothRef.current) * Math.min(1, delta * 4);
    const boost = blowSmoothRef.current;

    for (const mat of [grassMat, shrubMat, lupineMat, poppyMat]) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uBlowBoost.value = boost;
    }
  });

  return (
    <group name="wildflower-meadow-scene">
      <MeadowSkyDome />
      <MeadowTerrain />

      <instancedMesh
        ref={grassRef}
        args={[grassGeo, grassMat, layout.grass.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={shrubRef}
        args={[shrubGeo, shrubMat, layout.shrubs.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={lupineRef}
        args={[lupineGeo, lupineMat, layout.lupines.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={poppyRef}
        args={[poppyGeo, poppyMat, layout.poppies.length]}
        frustumCulled={false}
      />

      <WindRibbons blowIntensity={blowIntensity} />
      <WindParticles blowIntensity={blowIntensity} mobile={mobile} />
    </group>
  );
}
