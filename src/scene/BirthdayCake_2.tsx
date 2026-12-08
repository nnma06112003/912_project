import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { birthdayConfig } from '../config/birthdayConfig';
import { Candle } from './Candle';

interface BirthdayCakeProps {
  litCandles: boolean[];
  blowIntensity: number;
  mobile?: boolean;
}

/* ------------------------------------------------------------------ */
/* Layout (đo theo tỉ lệ ảnh mẫu, 1 đơn vị ≈ 320px)                    */
/* ------------------------------------------------------------------ */

// Chỉnh 2 giá trị này nếu bánh không vừa khung camera
const MODEL_SCALE = 0.5;
const MODEL_Y = -1.25;

const PLATE_Y = 2.29;
const BOTTOM = { radius: 1.26, height: 1.55, y: PLATE_Y };
const TOP = { radius: 0.96, height: 1.3, y: PLATE_Y + BOTTOM.height };
const CANDLE_Y = TOP.y + TOP.height + 0.01;

type Tone = 'rose' | 'pink' | 'blush' | 'cream' | 'ivory';
type PearlKind = 'white' | 'bronze' | null;

// [màu mép cánh, màu lòng cánh]
const TONES: Record<Tone, [string, string]> = {
  rose: ['#e27387', '#f3b9bd'],
  pink: ['#ea8fa0', '#fad8d4'],
  blush: ['#f5cfca', '#fdeee3'],
  cream: ['#fae5ae', '#fff1cc'],
  ivory: ['#fcebc2', '#fff7e2'],
};

const LEAF_TONE: [string, string] = ['#adcd8c', '#dfe9bb'];
const FROSTING = '#ffeec2';

interface FlowerSpec {
  px: number; // toạ độ tâm hoa trên ảnh mẫu
  py: number;
  size: number; // bán kính hoa (px)
  tone: Tone;
  spin: number;
  pearls: PearlKind;
}

interface TierFrame {
  cx: number; // trục giữa của tầng trên ảnh
  halfWidth: number;
  topPx: number;
  bottomPx: number;
}

const TOP_FRAME: TierFrame = { cx: 1106, halfWidth: 307, topPx: 222, bottomPx: 640 };
const BOTTOM_FRAME: TierFrame = { cx: 1095, halfWidth: 405, topPx: 645, bottomPx: 1165 };

const f = (
  px: number,
  py: number,
  size: number,
  tone: Tone,
  spin: number,
  pearls: PearlKind = null,
): FlowerSpec => ({ px, py, size, tone, spin, pearls });

// Thứ tự = thứ tự phết: hoa đứng sau nằm đè lên hoa đứng trước
const TOP_FLOWERS: FlowerSpec[] = [
  f(890, 350, 125, 'ivory', 0.5, 'bronze'),
  f(1100, 480, 120, 'blush', 0.9),
  f(1230, 390, 115, 'blush', 0.2),
  f(1385, 345, 125, 'blush', 1.1, 'bronze'),
  f(990, 560, 115, 'cream', 0.3, 'white'),
  f(1265, 535, 115, 'ivory', 0.8, 'bronze'),
  f(1385, 535, 105, 'pink', 0.4),
  f(815, 545, 100, 'blush', 0.1),
  f(1062, 322, 108, 'rose', 0.35, 'white'),
];

const BOTTOM_FLOWERS: FlowerSpec[] = [
  f(1040, 740, 135, 'cream', 0.6),
  f(1470, 730, 125, 'blush', 1.0),
  f(1160, 1075, 125, 'cream', 0.2),
  f(705, 818, 100, 'pink', 0.7, 'bronze'),
  f(710, 1050, 105, 'pink', 0.1),
  f(848, 785, 125, 'blush', 0.45, 'white'),
  f(1075, 915, 165, 'ivory', 1.05, 'bronze'),
  f(1235, 750, 112, 'pink', 0.15, 'bronze'),
  f(1345, 1030, 130, 'pink', 0.75, 'white'),
  f(885, 1048, 145, 'rose', 0.05, 'white'),
];

// [px, py, góc nghiêng]
const TOP_LEAVES: [number, number, number][] = [
  [938, 243, 0.2], [925, 465, 1.9], [1300, 385, 1.1], [1325, 572, 2.2], [805, 450, 1.7],
];
const BOTTOM_LEAVES: [number, number, number][] = [
  [878, 685, 1.0], [1388, 865, 1.35], [1205, 1122, 0.15], [728, 985, 1.7], [728, 700, 2.0],
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function createRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toSurface(px: number, py: number, frame: TierFrame, radius: number, height: number) {
  const nx = THREE.MathUtils.clamp((px - frame.cx) / frame.halfWidth, -0.985, 0.985);
  return {
    theta: Math.asin(nx),
    y: ((frame.bottomPx - py) / (frame.bottomPx - frame.topPx)) * height,
    unit: radius / frame.halfWidth,
  };
}

interface Stroke {
  theta: number; // gốc cánh hoa trên mặt trụ
  y: number;
  angle: number;
  length: number;
  width: number;
  tone: [string, string];
  relief: number;
}

interface MeshBuffer {
  positions: number[];
  colors: number[];
  indices: number[];
}

const RINGS = 9;
const SEGMENTS = 30;

/** Một nhát dao phết kem: lòng mỏng, mép gờ cao, có vân, uốn theo thân trụ. */
function addStroke(
  buffer: MeshBuffer,
  stroke: Stroke,
  radius: number,
  height: number,
  layer: number,
  random: () => number,
) {
  const start = buffer.positions.length / 3;
  const edge = new THREE.Color(stroke.tone[0]);
  const inner = new THREE.Color(stroke.tone[1]);
  const color = new THREE.Color();
  const phaseA = random() * Math.PI * 2;
  const phaseB = random() * Math.PI * 2;
  const cos = Math.cos(stroke.angle);
  const sin = Math.sin(stroke.angle);

  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS;
    for (let j = 0; j < SEGMENTS; j++) {
      const phi = (j / SEGMENTS) * Math.PI * 2;
      const wobble = 1 + 0.055 * Math.sin(phi * 3 + phaseA) + 0.03 * Math.sin(phi * 7 + phaseB);
      // Giọt nước: thon ở gốc, tròn rộng ở đầu cánh
      const along = stroke.length * (0.5 + 0.5 * Math.cos(phi) * t * wobble);
      const across =
        stroke.width * 0.5 * Math.sin(phi) * (1 + 0.28 * Math.cos(phi)) * t * wobble;

      const u = along * cos - across * sin;
      const v = along * sin + across * cos;
      const y = THREE.MathUtils.clamp(stroke.y + v, 0.012, height + 0.025);

      const tip = 0.5 + 0.5 * Math.cos(phi);
      const ridge = Math.exp(-Math.pow((t - 0.8) / 0.15, 2)) * (0.35 + 0.65 * tip);
      const streak = Math.sin((across / stroke.width) * 19 + phaseA + along * 5) * 0.12;
      const falloff = 1 - Math.pow(t, 8);
      const lift = stroke.relief * falloff * (0.45 + ridge + streak) + layer;

      const r = radius + 0.006 + lift;
      const theta = stroke.theta + u / radius;
      buffer.positions.push(Math.sin(theta) * r, y, Math.cos(theta) * r);

      const mix = THREE.MathUtils.clamp(
        Math.pow(t, 1.6) * (0.5 + 0.6 * tip) + streak * 1.5,
        0,
        1,
      );
      color.copy(inner).lerp(edge, mix);
      buffer.colors.push(color.r, color.g, color.b);
    }
  }

  for (let i = 0; i < RINGS; i++) {
    for (let j = 0; j < SEGMENTS; j++) {
      const a = start + i * SEGMENTS + j;
      const b = start + i * SEGMENTS + ((j + 1) % SEGMENTS);
      const c = a + SEGMENTS;
      const d = b + SEGMENTS;
      if (i > 0) buffer.indices.push(a, c, b);
      buffer.indices.push(b, c, d);
    }
  }
}

function toGeometry(buffer: MeshBuffer) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffer.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(buffer.colors, 3));
  geometry.setIndex(buffer.indices);
  geometry.computeVertexNormals();
  return geometry;
}

interface PearlSpec {
  position: [number, number, number];
  kind: Exclude<PearlKind, null>;
}

function buildDecoration(
  flowers: FlowerSpec[],
  leaves: [number, number, number][],
  frame: TierFrame,
  radius: number,
  height: number,
  seed: number,
) {
  const random = createRandom(seed);
  const buffer: MeshBuffer = { positions: [], colors: [], indices: [] };
  const pearls: PearlSpec[] = [];
  let layer = 0;
  const nextLayer = () => (layer += 0.00018);

  // 1) Lớp nền: các nhát kem nhạt phủ kín quanh thân
  const fillTones: Tone[] = ['cream', 'ivory', 'cream', 'ivory', 'blush'];
  const fillCount = Math.round(radius * 75);
  for (let i = 0; i < fillCount; i++) {
    addStroke(
      buffer,
      {
        theta: i * 2.39996,
        y: ((i + 0.5) / fillCount) * height - 0.08 + random() * 0.1,
        angle: random() * Math.PI * 2,
        length: 0.3 + random() * 0.2,
        width: 0.2 + random() * 0.12,
        tone: TONES[fillTones[Math.floor(random() * fillTones.length)]],
        relief: 0.022,
      },
      radius,
      height,
      nextLayer(),
      random,
    );
  }

  // 2) Hoa: mặt trước đúng vị trí ảnh, mặt sau lặp lại (xoay 180°)
  [0, Math.PI].forEach((turn) => {
    flowers.forEach((flower) => {
      const { theta, y, unit } = toSurface(flower.px, flower.py, frame, radius, height);
      const size = flower.size * unit;
      const center = theta + turn;
      const topLayer = nextLayer() + 0.004;

      for (let p = 0; p < 5; p++) {
        const angle = flower.spin + (p / 5) * Math.PI * 2 + (random() - 0.5) * 0.18;
        addStroke(
          buffer,
          {
            theta: center + (Math.cos(angle) * size * 0.08) / radius,
            y: y + Math.sin(angle) * size * 0.08,
            angle,
            length: size * (0.9 + random() * 0.16),
            width: size * (0.72 + random() * 0.14),
            tone: TONES[flower.tone],
            relief: 0.034,
          },
          radius,
          height,
          topLayer + p * 0.0007,
          random,
        );
      }

      if (flower.pearls) {
        const offsets: [number, number][] =
          flower.pearls === 'white'
            ? [[0, 0], [0.062, 0.012], [-0.012, 0.062], [-0.05, -0.028], [0.03, -0.055]]
            : [[-0.035, 0.038], [0.036, 0.012], [-0.012, -0.045], [0.022, 0.07]];
        offsets.forEach(([du, dv]) => {
          const a = center + du / radius;
          const r = radius + topLayer + 0.044;
          pearls.push({
            position: [Math.sin(a) * r, y + dv, Math.cos(a) * r],
            kind: flower.pearls as Exclude<PearlKind, null>,
          });
        });
      }
    });

    // 3) Lá xanh nhạt chen giữa các bông
    leaves.forEach(([px, py, angle]) => {
      const { theta, y } = toSurface(px, py, frame, radius, height);
      addStroke(
        buffer,
        {
          theta: theta + turn - (Math.cos(angle) * 0.09) / radius,
          y: y - Math.sin(angle) * 0.09,
          angle,
          length: 0.23,
          width: 0.11,
          tone: LEAF_TONE,
          relief: 0.03,
        },
        radius,
        height,
        nextLayer() + 0.007,
        random,
      );
    });
  });

  return { geometry: toGeometry(buffer), pearls };
}

/** Thân bánh phủ buttercream: mặt gợn nhẹ, mép trên xù tự nhiên. */
function buildTierBody(radius: number, height: number) {
  const profile: THREE.Vector2[] = [new THREE.Vector2(0.001, 0)];
  for (let i = 0; i <= 36; i++) {
    profile.push(new THREE.Vector2(radius, (i / 36) * (height - 0.025)));
  }
  profile.push(
    new THREE.Vector2(radius + 0.012, height + 0.012),
    new THREE.Vector2(radius - 0.025, height + 0.014),
  );
  for (let i = 9; i >= 0; i--) {
    profile.push(new THREE.Vector2(Math.max(0.001, (radius - 0.05) * (i / 10)), height));
  }

  const geometry = new THREE.LatheGeometry(profile, 120);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < radius - 0.08) continue; // giữ mặt trên phẳng để đặt nến
    const noise =
      Math.sin(x * 9 + y * 5) * 0.5 +
      Math.sin(z * 13 - y * 8) * 0.3 +
      Math.sin((x - z) * 23 + y * 17) * 0.2;
    const k = 1 + (noise * 0.012) / radius;
    const rim = y > height - 0.03 ? Math.max(0, noise) * 0.035 : 0;
    pos.setXYZ(i, x * k, y + rim, z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createTableclothTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const random = createRandom(7);
    ctx.fillStyle = '#fbf3d9';
    ctx.fillRect(0, 0, size, size);

    // Hoa nhí in trên khăn
    for (let i = 0; i < 150; i++) {
      const x = random() * size;
      const y = random() * size;
      const r = 7 + random() * 10;
      ctx.fillStyle = random() > 0.35 ? '#e5b4b4' : '#bccfa4';
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.8, r * 0.45, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Viền hồng - trắng
    const ring = (radius: number, width: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
      ctx.stroke();
    };
    ring(488, 52, '#fdf8f2');
    ring(448, 30, '#dc9d9f');
    ring(420, 6, '#dc9d9f');
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                      */
/* ------------------------------------------------------------------ */

function CakeTier({
  radius,
  height,
  y,
  frame,
  flowers,
  leaves,
  seed,
}: {
  radius: number;
  height: number;
  y: number;
  frame: TierFrame;
  flowers: FlowerSpec[];
  leaves: [number, number, number][];
  seed: number;
}) {
  const body = useMemo(() => buildTierBody(radius, height), [radius, height]);
  const decoration = useMemo(
    () => buildDecoration(flowers, leaves, frame, radius, height, seed),
    [flowers, leaves, frame, radius, height, seed],
  );

  useEffect(() => () => body.dispose(), [body]);
  useEffect(() => () => decoration.geometry.dispose(), [decoration]);

  return (
    <group position={[0, y, 0]}>
      <mesh geometry={body} castShadow receiveShadow>
        <meshStandardMaterial color={FROSTING} roughness={0.68} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={decoration.geometry} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.62} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
      {decoration.pearls.map((pearl, i) => (
        <mesh key={i} position={pearl.position} castShadow>
          <sphereGeometry args={[pearl.kind === 'white' ? 0.027 : 0.03, 14, 12]} />
          {pearl.kind === 'white' ? (
            <meshStandardMaterial color="#fffdf8" roughness={0.2} metalness={0.08} />
          ) : (
            // metalness vừa phải để không bị đen khi scene không có environment map
            <meshStandardMaterial color="#c4701f" roughness={0.22} metalness={0.45} />
          )}
        </mesh>
      ))}
    </group>
  );
}

function GlassMaterial({ opacity = 0.3 }: { opacity?: number }) {
  return (
    <meshPhysicalMaterial
      color="#bcd9a0"
      transparent
      opacity={opacity}
      roughness={0.05}
      clearcoat={1}
      clearcoatRoughness={0.05}
      side={THREE.DoubleSide}
      depthWrite={false}
    />
  );
}

const toProfile = (points: [number, number][]) => points.map(([r, y]) => new THREE.Vector2(r, y));

const STEM_PROFILE = toProfile([
  [0.001, 0.07], [0.5, 0.05], [0.7, 0.0], [0.74, 0.04], [0.71, 0.11], [0.58, 0.22],
  [0.42, 0.38], [0.29, 0.6], [0.22, 0.9], [0.19, 1.25], [0.185, 1.95], [0.2, 2.14],
  [0.34, 2.22],
]);

const PLATE_PROFILE = toProfile([
  [0.001, 2.215], [0.9, 2.215], [1.5, 2.23], [1.62, 2.28], [1.66, 2.36], [1.675, 2.45],
]);

const GLASS_RINGS: { radius: number; y: number; tube: number }[] = [
  { radius: 1.675, y: 2.45, tube: 0.016 }, // vành đĩa
  { radius: 0.72, y: 0.045, tube: 0.025 }, // chân đế
  { radius: 0.215, y: 1.78, tube: 0.034 }, // khoen cổ
];

function GlassStand() {
  return (
    <group>
      <mesh renderOrder={2}>
        <latheGeometry args={[STEM_PROFILE, 64]} />
        <GlassMaterial opacity={0.34} />
      </mesh>
      {/* Vòm thủy tinh bên trong thân */}
      <mesh position={[0, 1.82, 0]} renderOrder={1}>
        <sphereGeometry args={[0.16, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <GlassMaterial opacity={0.28} />
      </mesh>
      <mesh renderOrder={3} receiveShadow>
        <latheGeometry args={[PLATE_PROFILE, 72]} />
        <GlassMaterial opacity={0.36} />
      </mesh>
      {GLASS_RINGS.map((ring, i) => (
        <mesh key={i} position={[0, ring.y, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={4}>
          <torusGeometry args={[ring.radius, ring.tube, 12, 80]} />
          <GlassMaterial opacity={0.55} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export function BirthdayCake({ litCandles, blowIntensity, mobile = false }: BirthdayCakeProps) {
  const { colors } = birthdayConfig;

  const clothTexture = useMemo(() => createTableclothTexture(), []);
  useEffect(() => () => clothTexture.dispose(), [clothTexture]);

  const candlePositions = useMemo(() => {
    const count = Math.max(1, litCandles.length);
    const radius = count === 1 ? 0 : count <= 4 ? 0.42 : 0.56;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      return [Math.cos(angle) * radius, CANDLE_Y, Math.sin(angle) * radius] as [
        number,
        number,
        number,
      ];
    });
  }, [litCandles.length]);

  return (
    <group position={[0, MODEL_Y, 0]} scale={MODEL_SCALE}>
      {/* Khăn bàn hoa nhí */}
      <mesh position={[0, -0.07, 0]} receiveShadow>
        <cylinderGeometry args={[3.4, 3.4, 0.08, 72]} />
        <meshStandardMaterial attach="material-0" color="#f6e9dc" roughness={0.9} />
        <meshStandardMaterial attach="material-1" map={clothTexture} roughness={0.9} />
        <meshStandardMaterial attach="material-2" color="#f6e9dc" roughness={0.9} />
      </mesh>

      <GlassStand />

      <CakeTier {...BOTTOM} frame={BOTTOM_FRAME} flowers={BOTTOM_FLOWERS} leaves={BOTTOM_LEAVES} seed={11} />
      <CakeTier {...TOP} frame={TOP_FRAME} flowers={TOP_FLOWERS} leaves={TOP_LEAVES} seed={29} />

      {/* Ring of Interactive Candles */}
      {candlePositions.map((pos, idx) => (
        <Candle
          key={idx}
          index={idx}
          position={pos}
          color={colors.candleColors[idx % colors.candleColors.length]}
          lit={litCandles[idx] ?? false}
          blowIntensity={blowIntensity}
          mobile={mobile}
        />
      ))}
    </group>
  );
}
