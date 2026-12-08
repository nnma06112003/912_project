import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  REEF_TERRAIN_RADIUS,
  WATER_SURFACE_Y,
  generateCoralReefLayout,
  getReefFloorColor,
  getReefHeight,
  getReefSandFactor,
  type CoralPlacement,
} from './coralReefLayout';
import { createSeededRandom } from './wildflowerMeadowLayout';

interface CoralReefProps {
  blowIntensity: number;
  mobile?: boolean;
}

interface GeomBuffers {
  positions: number[];
  normals: number[];
  bends: number[];
  tips: number[];
}

function createBuffers(): GeomBuffers {
  return { positions: [], normals: [], bends: [], tips: [] };
}

function pushVert(
  buf: GeomBuffers,
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  bend: number,
  tip: number
) {
  buf.positions.push(x, y, z);
  buf.normals.push(nx, ny, nz);
  buf.bends.push(bend);
  buf.tips.push(tip);
}

function pushTri(
  buf: GeomBuffers,
  a: [number, number, number, number, number, number, number, number],
  b: [number, number, number, number, number, number, number, number],
  c: [number, number, number, number, number, number, number, number]
) {
  pushVert(buf, ...a);
  pushVert(buf, ...b);
  pushVert(buf, ...c);
}

function finalizeGeom(buf: GeomBuffers): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(buf.positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(buf.normals, 3));
  geom.setAttribute('aBend', new THREE.Float32BufferAttribute(buf.bends, 1));
  geom.setAttribute('aTip', new THREE.Float32BufferAttribute(buf.tips, 1));
  geom.computeBoundingSphere();
  return geom;
}

function addTaperedBranch(
  buf: GeomBuffers,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  r0: number,
  r1: number,
  bend0: number,
  bend1: number,
  tip0: number,
  tip1: number,
  sides = 5
) {
  const dir = p1.clone().sub(p0);
  const len = dir.length();
  if (len < 1e-4) return;
  dir.divideScalar(len);

  const upRef = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3().crossVectors(dir, upRef).normalize();
  const bitangent = new THREE.Vector3().crossVectors(dir, tangent).normalize();

  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;

    const n0 = tangent.clone().multiplyScalar(Math.cos(a0)).addScaledVector(bitangent, Math.sin(a0));
    const n1 = tangent.clone().multiplyScalar(Math.cos(a1)).addScaledVector(bitangent, Math.sin(a1));

    const v00 = p0.clone().addScaledVector(n0, r0);
    const v01 = p0.clone().addScaledVector(n1, r0);
    const v10 = p1.clone().addScaledVector(n0, r1);
    const v11 = p1.clone().addScaledVector(n1, r1);

    pushTri(
      buf,
      [v00.x, v00.y, v00.z, n0.x, n0.y, n0.z, bend0, tip0],
      [v01.x, v01.y, v01.z, n1.x, n1.y, n1.z, bend0, tip0],
      [v11.x, v11.y, v11.z, n1.x, n1.y, n1.z, bend1, tip1]
    );
    pushTri(
      buf,
      [v00.x, v00.y, v00.z, n0.x, n0.y, n0.z, bend0, tip0],
      [v11.x, v11.y, v11.z, n1.x, n1.y, n1.z, bend1, tip1],
      [v10.x, v10.y, v10.z, n0.x, n0.y, n0.z, bend1, tip1]
    );
  }
}

/** Multi-forked pale staghorn / antler coral. */
function createStaghornGeometry(): THREE.BufferGeometry {
  const buf = createBuffers();
  const base = new THREE.Vector3(0, 0, 0);
  const limbs = 4;

  for (let i = 0; i < limbs; i++) {
    const yaw = (i / limbs) * Math.PI * 2 + 0.35;
    const spread = 0.24 + (i % 2) * 0.08;
    const mid = new THREE.Vector3(
      Math.cos(yaw) * spread,
      0.34 + (i % 2) * 0.06,
      Math.sin(yaw) * spread
    );
    addTaperedBranch(buf, base, mid, 0.055, 0.038, 0, 0.45, 0.1, 0.55, 5);

    for (let f = -1; f <= 1; f += 2) {
      const fYaw = yaw + f * 0.48;
      const tip = new THREE.Vector3(
        mid.x + Math.cos(fYaw) * 0.24,
        mid.y + 0.36 + (f > 0 ? 0.08 : 0),
        mid.z + Math.sin(fYaw) * 0.24
      );
      addTaperedBranch(buf, mid, tip, 0.034, 0.014, 0.45, 1.0, 0.55, 1.0, 4);
    }
  }

  return finalizeGeom(buf);
}

/** Fluffy clustered pink cauliflower / soft coral mounds. */
function createCauliflowerGeometry(): THREE.BufferGeometry {
  const buf = createBuffers();
  const lobeCount = 12;

  for (let i = 0; i < lobeCount; i++) {
    const t = i / lobeCount;
    const angle = i * 2.39996;
    const ring = 0.08 + Math.sqrt(t) * 0.28;
    const cx = Math.cos(angle) * ring;
    const cz = Math.sin(angle) * ring;
    const cy = 0.22 + (1 - Math.sqrt(t)) * 0.26;
    const rad = 0.11 + (1 - t * 0.35) * 0.06;

    // Short stem to lobe + faceted puff dome
    addTaperedBranch(
      buf,
      new THREE.Vector3(cx * 0.4, 0, cz * 0.4),
      new THREE.Vector3(cx, cy - rad * 0.35, cz),
      0.04,
      rad * 0.65,
      0,
      0.5,
      0.1,
      0.45,
      4
    );

    const sides = 5;
    const top = new THREE.Vector3(cx, cy + rad * 0.72, cz);
    const bot = new THREE.Vector3(cx, cy - rad * 0.35, cz);
    for (let s = 0; s < sides; s++) {
      const a0 = (s / sides) * Math.PI * 2;
      const a1 = ((s + 1) / sides) * Math.PI * 2;
      const p0 = new THREE.Vector3(cx + Math.cos(a0) * rad, cy + rad * 0.12, cz + Math.sin(a0) * rad);
      const p1 = new THREE.Vector3(cx + Math.cos(a1) * rad, cy + rad * 0.12, cz + Math.sin(a1) * rad);

      pushTri(
        buf,
        [p0.x, p0.y, p0.z, Math.cos(a0), 0.45, Math.sin(a0), 0.7, 0.7],
        [p1.x, p1.y, p1.z, Math.cos(a1), 0.45, Math.sin(a1), 0.7, 0.7],
        [top.x, top.y, top.z, 0, 1, 0, 0.9, 1.0]
      );
      pushTri(
        buf,
        [p1.x, p1.y, p1.z, Math.cos(a1), -0.35, Math.sin(a1), 0.6, 0.5],
        [p0.x, p0.y, p0.z, Math.cos(a0), -0.35, Math.sin(a0), 0.6, 0.5],
        [bot.x, bot.y, bot.z, 0, -1, 0, 0.4, 0.3]
      );
    }
  }

  return finalizeGeom(buf);
}

/** Dense spiky fire-orange / golden-amber bush coral. */
function createAcroporaGeometry(): THREE.BufferGeometry {
  const buf = createBuffers();
  const spikes = 13;

  for (let i = 0; i < spikes; i++) {
    const t = i / spikes;
    const angle = i * 2.39996;
    const reach = 0.08 + Math.sqrt(t) * 0.32;
    const h = 0.34 + (1 - t * 0.45) * 0.34;

    const p0 = new THREE.Vector3(Math.cos(angle) * 0.04, 0, Math.sin(angle) * 0.04);
    const pMid = new THREE.Vector3(Math.cos(angle) * reach * 0.55, h * 0.55, Math.sin(angle) * reach * 0.55);
    const pTip = new THREE.Vector3(Math.cos(angle) * reach, h, Math.sin(angle) * reach);

    addTaperedBranch(buf, p0, pMid, 0.044, 0.03, 0, 0.45, 0.15, 0.6, 4);
    addTaperedBranch(buf, pMid, pTip, 0.03, 0.011, 0.45, 1.0, 0.6, 1.0, 4);
  }

  return finalizeGeom(buf);
}

/** Ribbed fluted vase / elephant-ear coral matching the bright orange left-side coral. */
function createVaseCoralGeometry(): THREE.BufferGeometry {
  const buf = createBuffers();
  const segs = 14;
  const rings = 3;

  const ringPoint = (sIdx: number, rIdx: number): [number, number, number, number, number, number] => {
    const a = (sIdx / segs) * Math.PI * 2;
    const t = rIdx / rings;
    const flute = Math.sin(a * 5) * 0.055 * t;
    const radius = 0.12 + t * 0.32 + flute;
    const y = t * 0.58 + Math.cos(a * 3) * 0.045 * t;
    return [
      Math.cos(a) * radius,
      y,
      Math.sin(a) * radius,
      Math.cos(a) * 0.82,
      0.55,
      Math.sin(a) * 0.82,
    ];
  };

  for (let r = 0; r < rings; r++) {
    const b0 = r / rings;
    const b1 = (r + 1) / rings;
    for (let s = 0; s < segs; s++) {
      const p00 = ringPoint(s, r);
      const p01 = ringPoint(s + 1, r);
      const p10 = ringPoint(s, r + 1);
      const p11 = ringPoint(s + 1, r + 1);

      pushTri(
        buf,
        [p00[0], p00[1], p00[2], p00[3], p00[4], p00[5], b0, b0],
        [p01[0], p01[1], p01[2], p01[3], p01[4], p01[5], b0, b0],
        [p11[0], p11[1], p11[2], p11[3], p11[4], p11[5], b1, b1]
      );
      pushTri(
        buf,
        [p00[0], p00[1], p00[2], p00[3], p00[4], p00[5], b0, b0],
        [p11[0], p11[1], p11[2], p11[3], p11[4], p11[5], b1, b1],
        [p10[0], p10[1], p10[2], p10[3], p10[4], p10[5], b1, b1]
      );
    }
  }

  return finalizeGeom(buf);
}

/** 3-blade swaying underwater seagrass tuft. */
function createSeagrassGeometry(): THREE.BufferGeometry {
  const buf = createBuffers();
  const segs = 4;
  const blades = [
    { rot: 0, h: 0.65, w: 0.055 },
    { rot: 2.1, h: 0.54, w: 0.048 },
    { rot: 4.2, h: 0.58, w: 0.05 },
  ];

  for (const b of blades) {
    const cosY = Math.cos(b.rot);
    const sinY = Math.sin(b.rot);
    const rot = (x: number, z: number): [number, number] => [x * cosY + z * sinY, -x * sinY + z * cosY];

    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const w0 = b.w * (1 - t0 * 0.72);
      const w1 = b.w * (1 - t1 * 0.72);
      const y0 = t0 * b.h;
      const y1 = t1 * b.h;
      const z0 = Math.sin(t0 * 2.2) * 0.06;
      const z1 = Math.sin(t1 * 2.2) * 0.06;

      const [x0L, rZ0L] = rot(-w0 * 0.5, z0);
      const [x0R, rZ0R] = rot(w0 * 0.5, z0);
      const [x1L, rZ1L] = rot(-w1 * 0.5, z1);
      const [x1R, rZ1R] = rot(w1 * 0.5, z1);
      const [nx, nz] = rot(0, 1);

      pushTri(
        buf,
        [x0L, y0, rZ0L, nx, 0.35, nz, t0, t0],
        [x0R, y0, rZ0R, nx, 0.35, nz, t0, t0],
        [x1R, y1, rZ1R, nx, 0.35, nz, t1, t1]
      );
      pushTri(
        buf,
        [x0L, y0, rZ0L, nx, 0.35, nz, t0, t0],
        [x1R, y1, rZ1R, nx, 0.35, nz, t1, t1],
        [x1L, y1, rZ1L, nx, 0.35, nz, t1, t1]
      );
    }
  }

  return finalizeGeom(buf);
}

function createReefFloraMaterial(swayStrength: number, causticBoost: number): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uSwayStrength: { value: swayStrength },
      uCausticBoost: { value: causticBoost },
      uBlowBoost: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.28, 0.92, 0.25).normalize() },
    },
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    fog: true,
    vertexShader: /* glsl */ `
      attribute float aBend;
      attribute float aTip;
      attribute float aPhase;
      attribute vec3 aCoralColor;

      uniform float uTime;
      uniform float uSwayStrength;
      uniform float uBlowBoost;

      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vCoralColor;
      varying float vTip;

      #include <fog_pars_vertex>

      void main() {
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);

        float waveSpeed = 1.45 + uBlowBoost * 0.9;
        float currentX = sin(uTime * waveSpeed + worldPos.x * 0.45 + worldPos.z * 0.35 + aPhase);
        float currentZ = cos(uTime * waveSpeed * 0.82 + worldPos.z * 0.5 - aPhase);
        float bend = pow(clamp(aBend, 0.0, 1.0), 1.4) * uSwayStrength * (1.0 + uBlowBoost * 0.85);

        worldPos.x += currentX * bend;
        worldPos.z += currentZ * bend * 0.7;

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;

        mat3 instMat3 = mat3(modelMatrix) * mat3(instanceMatrix);
        vWorldNormal = normalize(instMat3 * normal);
        vWorldPos = worldPos.xyz;
        vCoralColor = aCoralColor;
        vTip = aTip;

        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCausticBoost;
      uniform vec3 uSunDir;

      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vCoralColor;
      varying float vTip;

      #include <fog_pars_fragment>

      float causticPattern(vec2 p, float t) {
        vec2 uv = p * 0.95;
        float w1 = sin(uv.x * 2.1 + t * 1.15 + sin(uv.y * 1.9 - t * 0.9));
        float w2 = cos(uv.y * 2.3 - t * 1.05 + sin(uv.x * 1.7 + t * 0.8));
        float w3 = sin((uv.x + uv.y) * 1.6 - t * 1.3);
        float ridge = 1.0 - abs(w1 + w2 * 0.7 + w3 * 0.45) * 0.48;
        return pow(clamp(ridge, 0.0, 1.0), 4.2);
      }

      void main() {
        vec3 n = normalize(vWorldNormal);
        if (!gl_FrontFacing) n = -n;

        vec3 baseCol = mix(vCoralColor * 0.62, vCoralColor * 1.16, smoothstep(0.0, 1.0, vTip));
        float hemi = n.y * 0.5 + 0.5;
        vec3 underwaterAmbient = mix(vec3(0.05, 0.25, 0.34), vec3(0.56, 0.88, 0.96), hemi);
        float sunDiff = max(dot(n, uSunDir), 0.0) * 0.72 + 0.28;

        float caust = causticPattern(vWorldPos.xz, uTime) * max(0.0, n.y * 0.75 + 0.25) * uCausticBoost;
        vec3 lit = baseCol * (underwaterAmbient * 0.55 + vec3(0.84, 0.98, 1.0) * sunDiff * 0.72)
          + vec3(0.45, 0.95, 1.0) * caust * 0.32;

        gl_FragColor = vec4(lit, 1.0);

        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function CausticSeabedTerrain() {
  const { geometry, material } = useMemo(() => {
    const radialSegs = 44;
    const angularSegs = 88;
    const positions: number[] = [];
    const colors: number[] = [];
    const sandFactors: number[] = [];
    const indices: number[] = [];
    const tmpColor = new THREE.Color();

    for (let rIdx = 0; rIdx <= radialSegs; rIdx++) {
      const rt = rIdx / radialSegs;
      const radius = Math.pow(rt, 1.12) * REEF_TERRAIN_RADIUS;
      for (let aIdx = 0; aIdx <= angularSegs; aIdx++) {
        const theta = (aIdx / angularSegs) * Math.PI * 2;
        const x = Math.cos(theta) * radius;
        const z = Math.sin(theta) * radius;
        const y = getReefHeight(x, z);
        positions.push(x, y, z);

        getReefFloorColor(x, z, tmpColor);
        colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
        sandFactors.push(getReefSandFactor(x, z));
      }
    }

    const rowStride = angularSegs + 1;
    for (let rIdx = 0; rIdx < radialSegs; rIdx++) {
      for (let aIdx = 0; aIdx < angularSegs; aIdx++) {
        const a = rIdx * rowStride + aIdx;
        const b = a + 1;
        const c = (rIdx + 1) * rowStride + aIdx;
        const d = c + 1;

        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.setAttribute('aSand', new THREE.Float32BufferAttribute(sandFactors, 1));
    geom.setIndex(indices);
    geom.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uSunDir: { value: new THREE.Vector3(0.28, 0.92, 0.25).normalize() },
        },
      ]),
      vertexShader: /* glsl */ `
        attribute vec3 color;
        attribute float aSand;

        varying vec3 vColor;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vSand;

        #include <fog_pars_vertex>

        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vec4 mvPosition = viewMatrix * worldPos;
          gl_Position = projectionMatrix * mvPosition;

          vColor = color;
          vWorldPos = worldPos.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vSand = aSand;

          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;

        varying vec3 vColor;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying float vSand;

        #include <fog_pars_fragment>

        float causticCell(vec2 p, float t) {
          vec2 q = p * 0.72;
          float a = sin(q.x * 2.4 + t * 1.15 + cos(q.y * 2.1 - t * 0.85));
          float b = cos(q.y * 2.6 - t * 1.05 + sin(q.x * 2.0 + t * 0.95));
          float c = sin((q.x - q.y) * 1.85 + t * 1.35);
          float web = 1.0 - abs(a + b * 0.82 + c * 0.5) * 0.44;
          return pow(clamp(web, 0.0, 1.0), 3.6);
        }

        void main() {
          vec3 n = normalize(vWorldNormal);
          float sunDiff = max(dot(n, uSunDir), 0.0) * 0.65 + 0.35;

          float c1 = causticCell(vWorldPos.xz, uTime);
          float c2 = causticCell(vWorldPos.xz * 1.38 + vec2(3.4, -2.1), -uTime * 0.85);
          float caustics = clamp(c1 * 0.72 + c2 * 0.52, 0.0, 1.0);

          float sandMask = mix(0.32, 1.0, vSand);
          vec3 base = vColor * (vec3(0.45, 0.78, 0.86) * 0.46 + vec3(0.92, 1.0, 1.0) * sunDiff * 0.66);
          vec3 causticGlow = vec3(0.70, 0.98, 1.0) * caustics * sandMask * 0.78;

          gl_FragColor = vec4(base + causticGlow, 1.0);

          #include <fog_fragment>
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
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

  useFrame(({ clock }) => {
    material.uniforms.uTime.value = clock.getElapsedTime();
  });

  return <mesh geometry={geometry} material={material} />;
}

function UnderwaterBackdropDome() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uSunDir: { value: new THREE.Vector3(0.2, 0.94, 0.25).normalize() },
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
            float h = clamp(vDir.y, -0.5, 1.0);
            vec3 deepOcean = vec3(0.012, 0.16, 0.25);
            vec3 midTeal = vec3(0.035, 0.42, 0.55);
            vec3 brightAqua = vec3(0.16, 0.68, 0.80);

            vec3 col = mix(deepOcean, midTeal, smoothstep(-0.32, 0.08, h));
            col = mix(col, brightAqua, smoothstep(0.05, 0.42, h));

            float sunBloom = pow(max(dot(normalize(vDir), uSunDir), 0.0), 6.0);
            col += vec3(0.45, 0.88, 0.96) * sunBloom * 0.35;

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

/** Rippling underside of the sunlit ocean surface with Snell's window & coral reflections. */
function OceanSurfaceCeiling({ blowIntensity }: { blowIntensity: number }) {
  const blowRef = useRef(0);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.FrontSide,
        transparent: true,
        depthWrite: false,
        fog: true,
        uniforms: THREE.UniformsUtils.merge([
          THREE.UniformsLib.fog,
          {
            uTime: { value: 0 },
            uBlowBoost: { value: 0 },
          },
        ]),
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uBlowBoost;

          varying vec3 vWorldPos;
          varying float vWave;

          #include <fog_pars_vertex>

          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            float spd = 1.0 + uBlowBoost * 0.65;
            float w = sin(worldPos.x * 0.72 + uTime * 1.45 * spd) * 0.11
              + cos(worldPos.z * 0.68 - uTime * 1.25 * spd) * 0.11
              + sin((worldPos.x + worldPos.z) * 1.35 + uTime * 2.1 * spd) * 0.045;
            worldPos.y += w;

            vec4 mvPosition = viewMatrix * worldPos;
            gl_Position = projectionMatrix * mvPosition;

            vWorldPos = worldPos.xyz;
            vWave = w;

            #include <fog_vertex>
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uBlowBoost;

          varying vec3 vWorldPos;
          varying float vWave;

          #include <fog_pars_fragment>

          void main() {
            vec2 p = vWorldPos.xz;
            float spd = 1.0 + uBlowBoost * 0.65;
            // Fine wave normal perturbation for glassy underwater ceiling ripples
            float dx = cos(p.x * 0.85 + uTime * 1.45 * spd) * 0.42
              + sin(p.x * 2.4 - p.y * 1.9 + uTime * 2.3 * spd) * 0.28;
            float dz = -sin(p.y * 0.82 - uTime * 1.25 * spd) * 0.42
              + cos(p.y * 2.5 + p.x * 1.7 - uTime * 2.0 * spd) * 0.28;

            vec3 n = normalize(vec3(dx, -1.0, dz));
            vec3 toCam = normalize(cameraPosition - vWorldPos);
            float upness = clamp(dot(toCam, -n), 0.0, 1.0);

            // Snell's window: bright sunlit sky/clouds above, turquoise & coral reflections at grazing angles
            float snell = smoothstep(0.14, 0.54, upness);
            float cloudPatch = smoothstep(0.05, 0.75, sin(p.x * 0.22 + 0.6) * cos(p.y * 0.2 - 0.5) + 0.45);
            vec3 skyWindow = mix(vec3(0.18, 0.70, 0.88), vec3(0.95, 0.98, 1.0), cloudPatch * 0.82);

            // Grazing internal reflections of turquoise water + coral pink/orange reef facets
            float coralFacet = smoothstep(0.18, 0.72, sin(dx * 5.8 + dz * 5.1 + p.x * 0.35));
            vec3 turquoiseReflect = vec3(0.04, 0.54, 0.66);
            vec3 coralReflect = vec3(0.92, 0.50, 0.44);
            vec3 grazing = mix(turquoiseReflect, coralReflect, coralFacet * 0.48);

            float rippleHighlight = pow(clamp(abs(dx - dz) * 1.25, 0.0, 1.0), 2.4) * 0.35;
            vec3 col = mix(grazing, skyWindow, snell) + vec3(0.84, 0.98, 1.0) * rippleHighlight;

            gl_FragColor = vec4(col, 0.94);

            #include <fog_fragment>
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    []
  );

  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ clock }, delta) => {
    blowRef.current += (blowIntensity - blowRef.current) * Math.min(1, delta * 4);
    material.uniforms.uTime.value = clock.getElapsedTime();
    material.uniforms.uBlowBoost.value = blowRef.current;
  });

  // Rotated +PI/2 around X so front face normal points downward (-Y) toward the underwater camera
  return (
    <mesh position={[0, WATER_SURFACE_Y, 0]} rotation={[Math.PI / 2, 0, 0]} material={material}>
      <circleGeometry args={[34, 64]} />
    </mesh>
  );
}

/** Soft diagonal sunlit underwater god rays descending into the reef canyon. */
function SunGodRays() {
  const groupRef = useRef<THREE.Group>(null);

  const rays = useMemo(
    () => [
      { pos: [-1.4, 0.65, -4.8] as [number, number, number], rotZ: 0.22, width: 1.5, phase: 0.2 },
      { pos: [1.6, 0.65, -5.6] as [number, number, number], rotZ: 0.18, width: 1.7, phase: 1.5 },
      { pos: [0.1, 0.65, -8.2] as [number, number, number], rotZ: 0.2, width: 2.2, phase: 2.8 },
      { pos: [-3.8, 0.65, -4.2] as [number, number, number], rotZ: 0.24, width: 1.3, phase: 4.1 },
      { pos: [4.5, 0.65, -3.5] as [number, number, number], rotZ: 0.16, width: 1.4, phase: 5.0 },
    ],
    []
  );

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;

          void main() {
            float horiz = smoothstep(0.0, 0.45, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
            float vert = smoothstep(0.02, 0.42, vUv.y) * smoothstep(0.95, 0.52, vUv.y);
            float shimmer = 0.78 + 0.22 * sin(uTime * 1.2 + vUv.x * 5.0);
            float alpha = pow(horiz, 1.6) * vert * shimmer * 0.075;
            gl_FragColor = vec4(0.68, 0.97, 1.0, alpha);
          }
        `,
      }),
    []
  );

  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ clock }) => {
    material.uniforms.uTime.value = clock.getElapsedTime();
  });

  return (
    <group ref={groupRef}>
      {rays.map((ray, i) => (
        <mesh key={i} position={ray.pos} rotation={[0, 0, ray.rotZ]} material={material}>
          <planeGeometry args={[ray.width, 3.8]} />
        </mesh>
      ))}
    </group>
  );
}

/** Stylized small orange reef fish swimming smoothly along the reef canyon. */
function ReefFishSchool({ fishSpecs }: { fishSpecs: ReturnType<typeof generateCoralReefLayout>['fish'] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const { geometry, material } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    // Sleek diamond-bodied fish facing +Z with forked tail at -Z
    const verts = new Float32Array([
      // Left side body
      0, 0, 0.14,   0, 0.045, 0.01,   -0.025, 0, 0.01,
      0, 0, 0.14,   -0.025, 0, 0.01,  0, -0.04, 0.01,
      0, 0.045, 0.01,  0, 0, -0.1,   -0.025, 0, 0.01,
      -0.025, 0, 0.01, 0, 0, -0.1,   0, -0.04, 0.01,
      // Right side body
      0, 0, 0.14,   0.025, 0, 0.01,  0, 0.045, 0.01,
      0, 0, 0.14,   0, -0.04, 0.01,  0.025, 0, 0.01,
      0, 0.045, 0.01,  0.025, 0, 0.01, 0, 0, -0.1,
      0.025, 0, 0.01,  0, -0.04, 0.01, 0, 0, -0.1,
      // Forked tail fin
      0, 0, -0.09,  0, 0.055, -0.17,  0, 0, -0.14,
      0, 0, -0.09,  0, 0, -0.14,      0, -0.055, -0.17,
    ]);
    geom.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geom.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.45,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    return { geometry: geom, material: mat };
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (mesh) {
      const c = new THREE.Color();
      fishSpecs.forEach((f, i) => {
        c.setRGB(f.color[0], f.color[1], f.color[2]);
        mesh.setColorAt(i, c);
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [fishSpecs, geometry, material]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const nextPos = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();

    for (let i = 0; i < fishSpecs.length; i++) {
      const f = fishSpecs[i];
      const ang = t * f.speed * f.direction + f.phase;
      const nextAng = ang + 0.05 * f.direction;

      const x = f.centerX + Math.cos(ang) * f.radiusX;
      const z = f.centerZ + Math.sin(ang) * f.radiusZ;
      const y = f.baseY + Math.sin(t * 1.4 + f.phase) * 0.18;

      nextPos.set(
        f.centerX + Math.cos(nextAng) * f.radiusX,
        f.baseY + Math.sin((t + 0.05) * 1.4 + f.phase) * 0.18,
        f.centerZ + Math.sin(nextAng) * f.radiusZ
      );

      dummy.position.set(x, y, z);
      dummy.lookAt(nextPos);
      // Subtle swimming tail-body yaw wiggle
      dummy.rotateY(Math.sin(t * 9.5 + f.phase) * 0.14);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, fishSpecs.length]}
      frustumCulled={false}
    />
  );
}

/** Shimmering underwater bubbles rising toward the sunlit ocean surface. */
function RisingBubbles({
  blowIntensity,
  mobile = false,
}: {
  blowIntensity: number;
  mobile?: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const blowRef = useRef(0);
  const bubbleCount = mobile ? 110 : 210;

  const { geometry, material, bubbles } = useMemo(() => {
    const rng = createSeededRandom(55123);
    const geom = new THREE.IcosahedronGeometry(0.032, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: '#e0faff',
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });

    const list = Array.from({ length: bubbleCount }, () => {
      const r = 2.0 + Math.pow(rng(), 0.72) * 16.5;
      const a = rng() * Math.PI * 2;
      return {
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        y: -1.2 + rng() * (WATER_SURFACE_Y + 1.1),
        speed: 0.45 + rng() * 0.65,
        phase: rng() * Math.PI * 2,
        scale: 0.5 + rng() * 1.1,
      };
    });

    return { geometry: geom, material: mat, bubbles: list };
  }, [bubbleCount]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(0.05, delta);
    const t = clock.getElapsedTime();
    blowRef.current += (blowIntensity - blowRef.current) * Math.min(1, delta * 4);
    const speedScale = 1 + blowRef.current * 1.2;

    for (let i = 0; i < bubbleCount; i++) {
      const b = bubbles[i];
      b.y += b.speed * speedScale * dt;
      if (b.y > WATER_SURFACE_Y - 0.08) {
        b.y = getReefHeight(b.x, b.z) + 0.1;
      }

      const wobbleX = Math.sin(t * 2.2 + b.phase) * 0.07;
      const wobbleZ = Math.cos(t * 1.9 + b.phase) * 0.07;
      dummy.position.set(b.x + wobbleX, b.y, b.z + wobbleZ);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, bubbleCount]}
      frustumCulled={false}
    />
  );
}

function attachCoralAttributes(geom: THREE.BufferGeometry, items: CoralPlacement[]) {
  const phases = new Float32Array(items.length);
  const colors = new Float32Array(items.length * 3);
  items.forEach((item, i) => {
    phases[i] = item.phase;
    colors[i * 3] = item.color[0];
    colors[i * 3 + 1] = item.color[1];
    colors[i * 3 + 2] = item.color[2];
  });
  geom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  geom.setAttribute('aCoralColor', new THREE.InstancedBufferAttribute(colors, 3));
}

function applyCoralMatrices(mesh: THREE.InstancedMesh | null, items: CoralPlacement[]) {
  if (!mesh) return;
  const dummy = new THREE.Object3D();
  items.forEach((item, i) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(item.tiltX, item.yaw, item.tiltZ);
    dummy.scale.setScalar(item.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}

export function CoralReef({ blowIntensity, mobile = false }: CoralReefProps) {
  const layout = useMemo(
    () => generateCoralReefLayout(20260912, { densityScale: mobile ? 0.55 : 1 }),
    [mobile]
  );

  const staghornRef = useRef<THREE.InstancedMesh>(null);
  const cauliflowerRef = useRef<THREE.InstancedMesh>(null);
  const acroporaRef = useRef<THREE.InstancedMesh>(null);
  const vaseRef = useRef<THREE.InstancedMesh>(null);
  const seagrassRef = useRef<THREE.InstancedMesh>(null);
  const blowSmoothRef = useRef(0);

  const {
    staghornGeo,
    staghornMat,
    cauliflowerGeo,
    cauliflowerMat,
    acroporaGeo,
    acroporaMat,
    vaseGeo,
    vaseMat,
    seagrassGeo,
    seagrassMat,
  } = useMemo(() => {
    const stGeo = createStaghornGeometry();
    const caGeo = createCauliflowerGeometry();
    const acGeo = createAcroporaGeometry();
    const vaGeo = createVaseCoralGeometry();
    const sgGeo = createSeagrassGeometry();

    attachCoralAttributes(stGeo, layout.staghorn);
    attachCoralAttributes(caGeo, layout.cauliflower);
    attachCoralAttributes(acGeo, layout.acropora);
    attachCoralAttributes(vaGeo, layout.vase);
    attachCoralAttributes(sgGeo, layout.seagrass);

    return {
      staghornGeo: stGeo,
      staghornMat: createReefFloraMaterial(0.022, 0.75),
      cauliflowerGeo: caGeo,
      cauliflowerMat: createReefFloraMaterial(0.065, 0.65),
      acroporaGeo: acGeo,
      acroporaMat: createReefFloraMaterial(0.032, 0.7),
      vaseGeo: vaGeo,
      vaseMat: createReefFloraMaterial(0.025, 0.7),
      seagrassGeo: sgGeo,
      seagrassMat: createReefFloraMaterial(0.24, 0.45),
    };
  }, [layout]);

  useEffect(() => {
    applyCoralMatrices(staghornRef.current, layout.staghorn);
    applyCoralMatrices(cauliflowerRef.current, layout.cauliflower);
    applyCoralMatrices(acroporaRef.current, layout.acropora);
    applyCoralMatrices(vaseRef.current, layout.vase);
    applyCoralMatrices(seagrassRef.current, layout.seagrass);
  }, [layout]);

  useEffect(
    () => () => {
      staghornGeo.dispose();
      staghornMat.dispose();
      cauliflowerGeo.dispose();
      cauliflowerMat.dispose();
      acroporaGeo.dispose();
      acroporaMat.dispose();
      vaseGeo.dispose();
      vaseMat.dispose();
      seagrassGeo.dispose();
      seagrassMat.dispose();
    },
    [
      staghornGeo,
      staghornMat,
      cauliflowerGeo,
      cauliflowerMat,
      acroporaGeo,
      acroporaMat,
      vaseGeo,
      vaseMat,
      seagrassGeo,
      seagrassMat,
    ]
  );

  useFrame(({ clock }, delta) => {
    const elapsed = clock.getElapsedTime();
    blowSmoothRef.current += (blowIntensity - blowSmoothRef.current) * Math.min(1, delta * 4);
    const boost = blowSmoothRef.current;

    for (const mat of [staghornMat, cauliflowerMat, acroporaMat, vaseMat, seagrassMat]) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uBlowBoost.value = boost;
    }
  });

  return (
    <group name="coral-reef-scene">
      <UnderwaterBackdropDome />
      <CausticSeabedTerrain />
      <OceanSurfaceCeiling blowIntensity={blowIntensity} />
      <SunGodRays />

      <instancedMesh
        ref={staghornRef}
        args={[staghornGeo, staghornMat, layout.staghorn.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={cauliflowerRef}
        args={[cauliflowerGeo, cauliflowerMat, layout.cauliflower.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={acroporaRef}
        args={[acroporaGeo, acroporaMat, layout.acropora.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={vaseRef}
        args={[vaseGeo, vaseMat, layout.vase.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={seagrassRef}
        args={[seagrassGeo, seagrassMat, layout.seagrass.length]}
        frustumCulled={false}
      />

      <ReefFishSchool fishSpecs={layout.fish} />
      <RisingBubbles blowIntensity={blowIntensity} mobile={mobile} />
    </group>
  );
}
