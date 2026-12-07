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
  const baseWidth = 0.088;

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

/** Multi-leaf outward-arching shrub tuft for lush green foliage pockets. */
function createShrubTuftGeometry(): THREE.BufferGeometry {
  const buf = createEmptyParts();
  const leafCount = 7;

  for (let i = 0; i < leafCount; i++) {
    const yaw = (i / leafCount) * Math.PI * 2 + (i % 2) * 0.24;
    const pitch = 0.42 + (i % 3) * 0.16;
    const len = 0.44 + (i % 2) * 0.14;
    const width = 0.14;

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => {
      // Pitch outward along local +Z, then rotate around Y
      const py = ly * cosP - lz * sinP;
      const pz = ly * sinP + lz * cosP;
      return [lx * cosY + pz * sinY, py, -lx * sinY + pz * cosY];
    };

    const p0 = toWorld(0, 0, 0);
    const pL = toWorld(-width * 0.5, len * 0.52, 0.03);
    const pR = toWorld(width * 0.5, len * 0.52, 0.03);
    const pTip = toWorld(0, len, 0.14);

    const n = toWorld(0, 0.55, 0.84);
    const nLen = Math.hypot(n[0], n[1], n[2]) || 1;
    const nx = n[0] / nLen;
    const ny = Math.abs(n[1] / nLen) + 0.3;
    const nz = n[2] / nLen;

    pushTriangle(
      buf,
      [p0[0], p0[1], p0[2], nx, ny, nz, 0.0, 0, 0.0],
      [pR[0], pR[1], pR[2], nx, ny, nz, 0.35, 0, 0.5],
      [pL[0], pL[1], pL[2], nx, ny, nz, 0.35, 0, 0.5]
    );
    pushTriangle(
      buf,
      [pL[0], pL[1], pL[2], nx, ny, nz, 0.35, 0, 0.5],
      [pR[0], pR[1], pR[2], nx, ny, nz, 0.35, 0, 0.5],
      [pTip[0], pTip[1], pTip[2], nx, ny, nz, 0.72, 0, 1.0]
    );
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

/** Purple lupine / wild sage flower spike with green stem and spiraled florets. */
function createLupineSpikeGeometry(): THREE.BufferGeometry {
  const buf = createEmptyParts();

  // Slender green stem
  addPrismSegment(buf, 0, 0, 0, 0.016, 0.01, 0.44, 0.01, 0.013, 0, 0.55, 0, 3);
  addPrismSegment(buf, 0.01, 0.44, 0.01, 0.013, 0.02, 0.84, 0.02, 0.008, 0.55, 1.0, 0, 3);

  // Spiraled raceme of plump lavender-violet florets
  const floretCount = 12;
  for (let i = 0; i < floretCount; i++) {
    const t = i / (floretCount - 1);
    const y = 0.30 + t * 0.54;
    const angle = i * 2.39996; // Golden angle spiral
    const radial = (1 - t * 0.52) * 0.068;
    const fx = 0.015 + Math.cos(angle) * radial;
    const fz = 0.015 + Math.sin(angle) * radial;
    const fw = (0.082 - t * 0.03) * 1.05;
    const fh = 0.105 - t * 0.032;
    const bend = THREE.MathUtils.clamp(y / 0.85, 0, 1);

    const nx = Math.cos(angle);
    const nz = Math.sin(angle);
    const tx = -nz;
    const tz = nx;

    // Twin crossed petal diamond per floret for soft volumetric silhouette
    pushTriangle(
      buf,
      [fx - tx * fw, y, fz - tz * fw, nx, 0.5, nz, bend, 1, 0.4],
      [fx + tx * fw, y, fz + tz * fw, nx, 0.5, nz, bend, 1, 0.4],
      [fx + nx * fw * 0.45, y + fh, fz + nz * fw * 0.45, nx, 0.8, nz, bend, 1, 1.0]
    );
    pushTriangle(
      buf,
      [fx - tx * fw, y, fz - tz * fw, nx, 0.3, nz, bend, 1, 0.4],
      [fx, y - fh * 0.48, fz, nx, -0.2, nz, bend, 1, 0.15],
      [fx + tx * fw, y, fz + tz * fw, nx, 0.3, nz, bend, 1, 0.4]
    );
    pushTriangle(
      buf,
      [fx, y - fh * 0.3, fz, tx, 0.4, tz, bend, 1, 0.25],
      [fx + nx * fw * 0.85, y + fh * 0.2, fz + nz * fw * 0.85, nx, 0.65, nz, bend, 1, 0.85],
      [fx, y + fh * 0.85, fz, tx, 0.75, tz, bend, 1, 1.0]
    );
  }

  return finalizeGeometry(buf);
}

/** Graceful 5-petal cup poppy / meadow bloom on a slender arching stem. */
function createPoppyGeometry(): THREE.BufferGeometry {
  const buf = createEmptyParts();

  // Slender green stem curving gently to the bloom head
  addPrismSegment(buf, 0, 0, 0, 0.013, 0.015, 0.38, 0.01, 0.01, 0, 0.5, 0, 3);
  addPrismSegment(buf, 0.015, 0.38, 0.01, 0.01, 0.03, 0.72, 0.02, 0.008, 0.5, 0.94, 0, 3);

  const hx = 0.03;
  const hy = 0.72;
  const hz = 0.02;

  // 5 cupped rounded-fan petals (fuller sunlit bloom silhouette)
  const petalCount = 5;
  for (let i = 0; i < petalCount; i++) {
    const a0 = (i / petalCount) * Math.PI * 2;
    const aL = a0 - 0.64;
    const aR = a0 + 0.64;
    const rMid = 0.112;
    const rOuter = 0.175;
    const cupYMid = 0.038;
    const cupYOuter = 0.088;

    const pBase: [number, number, number] = [hx, hy, hz];
    const pMidL: [number, number, number] = [
      hx + Math.cos(aL) * rMid,
      hy + cupYMid,
      hz + Math.sin(aL) * rMid,
    ];
    const pMidR: [number, number, number] = [
      hx + Math.cos(aR) * rMid,
      hy + cupYMid,
      hz + Math.sin(aR) * rMid,
    ];
    const pTip: [number, number, number] = [
      hx + Math.cos(a0) * rOuter,
      hy + cupYOuter,
      hz + Math.sin(a0) * rOuter,
    ];

    const nx = Math.cos(a0) * 0.35;
    const nz = Math.sin(a0) * 0.35;
    const ny = 0.92;

    pushTriangle(
      buf,
      [pBase[0], pBase[1], pBase[2], 0, 1, 0, 0.94, 1, 0.1],
      [pMidR[0], pMidR[1], pMidR[2], nx, ny, nz, 0.97, 1, 0.65],
      [pMidL[0], pMidL[1], pMidL[2], nx, ny, nz, 0.97, 1, 0.65]
    );
    pushTriangle(
      buf,
      [pMidL[0], pMidL[1], pMidL[2], nx, ny, nz, 0.97, 1, 0.65],
      [pMidR[0], pMidR[1], pMidR[2], nx, ny, nz, 0.97, 1, 0.65],
      [pTip[0], pTip[1], pTip[2], nx, ny, nz, 1.0, 1, 1.0]
    );
  }

  // Golden-amber stamen center
  const centerRadius = 0.032;
  const centerHeight = 0.038;
  const cSides = 5;
  for (let i = 0; i < cSides; i++) {
    const a0 = (i / cSides) * Math.PI * 2;
    const a1 = ((i + 1) / cSides) * Math.PI * 2;
    pushTriangle(
      buf,
      [hx + Math.cos(a0) * centerRadius, hy + 0.015, hz + Math.sin(a0) * centerRadius, 0, 1, 0, 0.95, 2, 0.4],
      [hx + Math.cos(a1) * centerRadius, hy + 0.015, hz + Math.sin(a1) * centerRadius, 0, 1, 0, 0.95, 2, 0.4],
      [hx, hy + centerHeight, hz, 0, 1, 0, 0.96, 2, 1.0]
    );
  }

  return finalizeGeometry(buf);
}

function createPlantWindMaterial(swayStrength: number, isFlower = false): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uWindDir: { value: new THREE.Vector2(MEADOW_WIND_DIR[0], MEADOW_WIND_DIR[1]) },
      uBlowBoost: { value: 0 },
      uSwayStrength: { value: swayStrength },
      uIsFlower: { value: isFlower ? 1.0 : 0.0 },
      uSunDir: { value: new THREE.Vector3(0.42, 0.78, 0.46).normalize() },
    },
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    fog: true,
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

      #include <fog_pars_vertex>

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

        #include <fog_vertex>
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

      #include <fog_pars_fragment>

      void main() {
        vec3 n = normalize(vWorldNormal);
        if (!gl_FrontFacing) n = -n;

        vec3 albedo;
        if (vPart < 0.5) {
          // Green grass / stem / foliage with rich root AO and sunlit tip warmth
          vec3 stemBase = mix(vBaseColor, vec3(0.11, 0.30, 0.03), uIsFlower);
          albedo = mix(stemBase * 0.44, stemBase * 1.18 + vec3(0.03, 0.05, 0.0), smoothstep(0.0, 1.0, vTip));
        } else if (vPart < 1.5) {
          // Flower petals / florets
          albedo = mix(vBaseColor * 0.82, vBaseColor * 1.14, smoothstep(0.15, 1.0, vTip));
        } else {
          // Warm golden-amber stamen center
          albedo = mix(vec3(0.42, 0.22, 0.02), vec3(0.85, 0.56, 0.05), vTip);
        }

        float hemi = n.y * 0.5 + 0.5;
        vec3 ambient = mix(vec3(0.24, 0.36, 0.15), vec3(0.82, 0.88, 0.82), hemi);
        float sunDiff = max(dot(n, uSunDir), 0.0) * 0.72 + 0.28;
        float translucency = pow(max(dot(-vViewDir, uSunDir), 0.0), 2.4) * (vPart > 0.5 ? 0.30 : 0.20);

        vec3 litColor = albedo * (ambient * 0.58 + vec3(1.0, 0.96, 0.86) * sunDiff * 0.68)
          + albedo * vec3(1.0, 0.95, 0.78) * translucency;

        gl_FragColor = vec4(litColor, 1.0);

        #include <fog_fragment>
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
      <meshStandardMaterial vertexColors roughness={0.95} metalness={0.0} />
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

          float alpha = pulse * endFade * edgeFade * (0.48 + uBlowBoost * 0.24);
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
function WindParticles({ blowIntensity }: { blowIntensity: number }) {
  const petalsRef = useRef<THREE.InstancedMesh>(null);
  const pollenRef = useRef<THREE.Points>(null);
  const blowRef = useRef(0);

  const petalCount = 220;
  const pollenCount = 200;
  const windX = MEADOW_WIND_DIR[0];
  const windZ = MEADOW_WIND_DIR[1];
  const crossX = -windZ;
  const crossZ = windX;

  const { petalGeo, petalMat, petalParticles, petalColors, pollenGeo, pollenParticles } = useMemo(() => {
    const rng = createSeededRandom(8675309);

    // Curved single petal quad
    const pGeo = new THREE.PlaneGeometry(0.095, 0.064, 2, 1);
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
  }, [crossX, crossZ, windX, windZ]);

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
          size={0.048}
          sizeAttenuation
          transparent
          opacity={0.72}
          depthWrite={false}
        />
      </points>
    </>
  );
}

export function WildflowerMeadow({ blowIntensity }: WildflowerMeadowProps) {
  const layout = useMemo(() => generateMeadowLayout(9122026), []);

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
    const lGeo = createLupineSpikeGeometry();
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
      <WindParticles blowIntensity={blowIntensity} />
    </group>
  );
}
