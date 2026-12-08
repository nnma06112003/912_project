import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { birthdayConfig } from '../config/birthdayConfig';
import { Candle } from './Candle';

interface BirthdayCakeProps {
  litCandles: boolean[];
  blowIntensity: number;
  mobile?: boolean;
}

/* -------------------------------------------------------------------------- */
/*  Dimensions                                                                */
/* -------------------------------------------------------------------------- */

const CAKE_RADIUS = 1.5;
const CAKE_BASE_Y = 0.05;
const CAKE_HEIGHT = 1.45;
const CAKE_TOP_Y = CAKE_BASE_Y + CAKE_HEIGHT;

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

/** Whale shark / whale silhouette. Head points towards +x in local space. */
function drawWhale(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  len: number,
  angle: number,
  flip: boolean,
  rnd: () => number,
  spotCount = 1500,
) {
  const k = len / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(k, flip ? -k * 1.12 : k * 1.12);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const edge = 'rgba(20,40,96,0.9)';

  // Pectoral fins (behind body)
  const finLower = new Path2D();
  finLower.moveTo(0.42, 0.2);
  finLower.quadraticCurveTo(0.34, 0.52, 0.08, 0.6);
  finLower.quadraticCurveTo(0.2, 0.38, 0.12, 0.22);
  finLower.closePath();

  const finUpper = new Path2D();
  finUpper.moveTo(0.5, -0.19);
  finUpper.quadraticCurveTo(0.52, -0.5, 0.78, -0.56);
  finUpper.quadraticCurveTo(0.66, -0.34, 0.72, -0.18);
  finUpper.closePath();

  ctx.fillStyle = 'rgba(52,92,165,0.92)';
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.011;
  [finLower, finUpper].forEach((f) => {
    ctx.fill(f);
    ctx.stroke(f);
  });

  // Body
  const body = new Path2D();
  body.moveTo(1.0, 0.08);
  body.bezierCurveTo(1.0, -0.28, 0.6, -0.34, 0.1, -0.22);
  body.bezierCurveTo(-0.3, -0.12, -0.5, -0.05, -0.74, -0.03);
  body.lineTo(-0.98, -0.2);
  body.quadraticCurveTo(-0.9, 0.0, -0.96, 0.2);
  body.lineTo(-0.74, 0.05);
  body.bezierCurveTo(-0.5, 0.1, -0.25, 0.26, 0.1, 0.34);
  body.bezierCurveTo(0.6, 0.4, 1.0, 0.36, 1.0, 0.08);
  body.closePath();

  const grad = ctx.createLinearGradient(-1, 0, 1, 0);
  grad.addColorStop(0, '#3d6199');
  grad.addColorStop(0.5, '#2f548e');
  grad.addColorStop(1, '#264779');
  ctx.fillStyle = grad;
  ctx.fill(body);
  ctx.lineWidth = 0.011;
  ctx.strokeStyle = edge;
  ctx.stroke(body);

  // Sparkle / spot texture clipped to body
  ctx.save();
  ctx.clip(body);
  ctx.strokeStyle = 'rgba(170,205,255,0.22)';
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  ctx.moveTo(-0.6, -0.04);
  ctx.bezierCurveTo(-0.2, -0.05, 0.4, -0.12, 0.9, 0.0);
  ctx.stroke();
  for (let i = 0; i < spotCount; i++) {
    const x = -1 + 2 * rnd();
    const y = (rnd() - 0.45) * 0.6;
    const r = 0.0018 + rnd() * 0.0042;
    ctx.shadowColor = 'rgba(255,255,255,0.7)';
    ctx.shadowBlur = 3;
    ctx.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Eye hint
  ctx.fillStyle = 'rgba(190,215,255,0.55)';
  ctx.beginPath();
  ctx.arc(0.8, 0.06, 0.012, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawJellyfish(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  angle: number,
  tint: [string, string],
  rnd: () => number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.lineCap = 'round';

  // Tentacles
  ctx.strokeStyle = 'rgba(240,250,255,0.85)';
  ctx.lineWidth = r * 0.045;
  for (let i = 0; i < 11; i++) {
    const x0 = -r * 0.85 + (i * 1.7 * r) / 10;
    const sway = (rnd() - 0.5) * r * 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, r * 0.12);
    ctx.bezierCurveTo(
      x0 + sway,
      r * 0.9,
      x0 - sway,
      r * 1.7,
      x0 + sway * 0.6,
      r * (2.4 + rnd() * 0.9),
    );
    ctx.stroke();
  }

  // Bell
  const bell = new Path2D();
  bell.moveTo(-r, 0);
  bell.bezierCurveTo(-r, -r * 1.35, r, -r * 1.35, r, 0);
  bell.quadraticCurveTo(r * 0.5, r * 0.28, 0, r * 0.1);
  bell.quadraticCurveTo(-r * 0.5, r * 0.28, -r, 0);
  const g = ctx.createRadialGradient(0, -r * 0.5, r * 0.1, 0, -r * 0.2, r * 1.2);
  g.addColorStop(0, tint[0]);
  g.addColorStop(1, tint[1]);
  ctx.fillStyle = g;
  ctx.fill(bell);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = r * 0.05;
  ctx.stroke(bell);

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = r * 0.03;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * r * 0.22, r * 0.08);
    ctx.quadraticCurveTo(i * r * 0.3, -r * 0.7, i * r * 0.12, -r * 1.05);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.97)';
  ctx.shadowColor = 'rgba(255,255,255,0.8)';
  ctx.shadowBlur = r * 0.6;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r * 0.62, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r * 0.62, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill();
  ctx.restore();
}

function drawFish(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, angle: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-l, 0);
  ctx.quadraticCurveTo(0, -l * 0.55, l, 0);
  ctx.quadraticCurveTo(0, l * 0.5, -l, 0);
  ctx.fill();
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/*  Texture painters                                                          */
/* -------------------------------------------------------------------------- */

/** Top of the cake: airbrushed ombre + two whales, jellyfish, fish, sparkles. */
function paintTopTexture(mobile: boolean): THREE.CanvasTexture {
  const LOGICAL_SIZE = 1536;
  const SIZE = mobile ? 1024 : LOGICAL_SIZE;
  const S = LOGICAL_SIZE / 2;
  const { canvas, ctx } = makeCanvas(SIZE, SIZE);
  const rnd = mulberry32(7);
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const texScale = SIZE / LOGICAL_SIZE;
  ctx.scale(texScale, texScale);

  // Airbrushed ombre – dark navy centre → soft pale blue rim
  const bg = ctx.createRadialGradient(S, S * 0.98, 0, S, S, S);
  bg.addColorStop(0, '#1d4686');
  bg.addColorStop(0.3, '#2c5899');
  bg.addColorStop(0.62, '#5c88be');
  bg.addColorStop(0.88, '#88a9d0');
  bg.addColorStop(1, '#9db8d8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);

  // Airbrush grain
  const grainCount = mobile ? 3600 : 9000;
  for (let i = 0; i < grainCount; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * S;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(20,50,110,0.03)';
    ctx.beginPath();
    ctx.arc(S + Math.cos(a) * d, S + Math.sin(a) * d, 1 + rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const P = (u: number, v: number): [number, number] => [S + u * S, S + v * S];

  // Small school of fish (lower right, swirling)
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const u = 0.78 - t * 0.5 + (rnd() - 0.5) * 0.1;
    const v = 0.1 + t * 0.5 + Math.sin(t * 6) * 0.06 + (rnd() - 0.5) * 0.08;
    if (u * u + v * v > 0.8) continue;
    const [x, y] = P(u, v);
    const shade = ['#4f93da', '#5aa0e0', '#3f7ec9', '#6aaee6'][i % 4];
    drawFish(ctx, x, y, 17 + rnd() * 9, -0.55 + (rnd() - 0.5) * 0.5 + t * 0.5, shade);
  }

  // Whales
  const whaleSpots = mobile ? 600 : 1500;
  const [w1x, w1y] = P(0.12, -0.26);
  drawWhale(ctx, w1x, w1y, S * 1.02, 0.5, false, rnd, whaleSpots);
  const [w2x, w2y] = P(-0.15, 0.26);
  drawWhale(ctx, w2x, w2y, S * 1.0, -2.65, true, rnd, whaleSpots);

  // Jellyfish
  const [j1x, j1y] = P(0.36, -0.72);
  drawJellyfish(ctx, j1x, j1y, S * 0.105, -0.3, ['#b6cdf2', '#7f9fdc'], rnd);
  const [j2x, j2y] = P(-0.8, 0.3);
  drawJellyfish(ctx, j2x, j2y, S * 0.105, -0.35, ['#e6f3fb', '#a9cfee'], rnd);

  // Sparkles
  [
    [-0.52, -0.3, 22],
    [-0.42, -0.4, 18],
    [0.62, 0.17, 20],
    [-0.1, 0.75, 12],
    [0.3, -0.62, 11],
  ].forEach(([u, v, r]) => {
    const [x, y] = P(u, v);
    drawSparkle(ctx, x, y, r);
  });

  // Tiny sugar pearls scattered across the surface
  for (let i = 0; i < 300; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * 0.96 * S;
    const r = 1.3 + rnd() * 2.6;
    const x = S + Math.cos(a) * d;
    const y = S + Math.sin(a) * d;
    ctx.fillStyle = `rgba(255,255,255,${0.65 + rnd() * 0.3})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,40,90,0.18)';
    ctx.beginPath();
    ctx.arc(x + r * 0.5, y + r * 0.6, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = mobile ? 4 : 8;
  return tex;
}

/** Side of the cake: blue gradient + hand-painted white whale fins/waves. */
function paintSideTexture(inscription: string, mobile: boolean): THREE.CanvasTexture {
  const W = 3200;
  const H = 496; // matches circumference : height ratio so nothing is stretched
  const canvasW = mobile ? 2048 : W;
  const canvasH = mobile ? 318 : H;
  const { canvas, ctx } = makeCanvas(canvasW, canvasH);
  const rnd = mulberry32(21);
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.scale(canvasW / W, canvasH / H);

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#a6bfdc');
  g.addColorStop(0.25, '#86a8d0');
  g.addColorStop(0.6, '#6590c6');
  g.addColorStop(1, '#4372b2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const sideGrainCount = mobile ? 4800 : 14000;
  for (let i = 0; i < sideGrainCount; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(20,50,110,0.03)';
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H, 1 + rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // White painted whale fins / waves (drawn 3x for seamless wrap)
  const fin = (x: number, y: number, len: number, h: number, flipY: number) => {
    for (const off of [-W, 0, W]) {
      ctx.save();
      ctx.translate(x + off, y);
      ctx.scale(1, flipY);
      const p = new Path2D();
      p.moveTo(0, 0);
      p.bezierCurveTo(len * 0.15, -h * 1.25, len * 0.75, -h * 1.25, len, -h * 0.05);
      p.bezierCurveTo(len * 0.7, h * 0.35, len * 0.3, h * 0.35, 0, 0);
      const fg = ctx.createLinearGradient(0, -h, 0, h * 0.3);
      fg.addColorStop(0, 'rgba(255,255,255,0.6)');
      fg.addColorStop(1, 'rgba(255,255,255,0.22)');
      ctx.fillStyle = fg;
      ctx.fill(p);
      ctx.shadowColor = 'rgba(255,255,255,0.6)';
      ctx.shadowBlur = 6;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.stroke(p);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(len * 0.04, -h * 0.02 * i);
        ctx.quadraticCurveTo(len * (0.25 + i * 0.1), -h * (0.28 + i * 0.15), len * (0.5 + i * 0.1), -h * (0.04 + i * 0.1));
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  const count = 13;
  for (let i = 0; i < count; i++) {
    const x = (i / count) * W + rnd() * 80;
    const y = H * (0.74 + rnd() * 0.1);
    const len = 420 + rnd() * 260;
    const h = 150 + rnd() * 110;
    fin(x, y, len, h, i % 2 === 0 ? 1 : 0.8);
  }

  // Flowing white wave line
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 20) {
    const y = H * 0.8 + Math.sin((x / W) * Math.PI * 2 * 10) * 18;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Floating tiny dots (bubbles)
  const bubbleCount = mobile ? 260 : 520;
  for (let i = 0; i < bubbleCount; i++) {
    const y = H * (0.45 + rnd() * 0.55);
    const r = 1.2 + rnd() * 2.8;
    ctx.fillStyle = `rgba(255,255,255,${0.5 + rnd() * 0.45})`;
    ctx.beginPath();
    ctx.arc(rnd() * W, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate inscription at the front (u = 0 → seam, so draw at both ends)
  if (inscription) {
    ctx.save();
    ctx.font = 'italic 400 60px "Snell Roundhand", "Brush Script MT", Georgia, serif';
    const maxW = 1100;
    const measured = ctx.measureText(inscription).width;
    if (measured > maxW) {
      const size = Math.max(32, Math.floor((60 * maxW) / measured));
      ctx.font = `italic 400 ${size}px "Snell Roundhand", "Brush Script MT", Georgia, serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.shadowColor = 'rgba(20,50,110,0.35)';
    ctx.shadowBlur = 4;
    ctx.fillText(inscription, 0, H * 0.34);
    ctx.fillText(inscription, W, H * 0.34);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = mobile ? 4 : 8;
  return tex;
}

/* -------------------------------------------------------------------------- */
/*  3D decorations                                                            */
/* -------------------------------------------------------------------------- */

interface PearlSpec {
  p: [number, number, number];
  s: number;
}

function Pearls({ items }: { items: PearlSpec[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    items.forEach((it, i) => {
      dummy.position.set(it.p[0], it.p[1], it.p[2]);
      dummy.scale.setScalar(it.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [items]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow frustumCulled={false}>
      <sphereGeometry args={[1, 14, 14]} />
      <meshStandardMaterial color="#fffaf3" roughness={0.16} metalness={0.15} />
    </instancedMesh>
  );
}

function Starfish({ position, rotationY = 0 }: { position: [number, number, number]; rotationY?: number }) {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    const outer = 0.19;
    const inner = 0.08;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelSize: 0.016,
      bevelThickness: 0.016,
      bevelSegments: 4,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const dots = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
        return [Math.cos(a) * 0.11, 0.05, -Math.sin(a) * 0.11] as [number, number, number];
      }),
    [],
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial color="#4eb3c6" roughness={0.45} />
      </mesh>
      {dots.map((d, i) => (
        <mesh key={i} position={d}>
          <sphereGeometry args={[0.012, 8, 8]} />
          <meshStandardMaterial color="#e8fbff" roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.05, 0]}>
        <sphereGeometry args={[0.02, 10, 10]} />
        <meshStandardMaterial color="#e8fbff" roughness={0.3} />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export function BirthdayCake({ litCandles, blowIntensity, mobile = false }: BirthdayCakeProps) {
  const { colors, cakeInscription } = birthdayConfig;

  const topTexture = useMemo(() => paintTopTexture(mobile), [mobile]);
  const sideTexture = useMemo(
    () => paintSideTexture(cakeInscription, mobile),
    [cakeInscription, mobile]
  );

  useEffect(() => () => topTexture.dispose(), [topTexture]);
  useEffect(() => () => sideTexture.dispose(), [sideTexture]);

  // Sugar pearls hugging the base + scattered up the lower side (like the reference)
  const basePearls = useMemo<PearlSpec[]>(() => {
    const rnd = mulberry32(99);
    const items: PearlSpec[] = [];

    // Continuous fine row along the bottom edge
    const rowCount = 130;
    for (let i = 0; i < rowCount; i++) {
      const a = (i / rowCount) * Math.PI * 2;
      const s = 0.016 + rnd() * 0.006;
      const r = CAKE_RADIUS + 0.008;
      items.push({ p: [Math.sin(a) * r, CAKE_BASE_Y + s * 0.9, Math.cos(a) * r], s });
    }

    // Wavy scatter climbing the lower side
    for (let i = 0; i < 110; i++) {
      const a = rnd() * Math.PI * 2;
      const wave = 0.5 + 0.5 * Math.sin(a * 5);
      const h = 0.1 + wave * 0.2 + rnd() * 0.22;
      const big = rnd() > 0.9;
      const s = big ? 0.034 + rnd() * 0.016 : 0.009 + rnd() * 0.012;
      const r = CAKE_RADIUS + s * 0.35;
      items.push({ p: [Math.sin(a) * r, CAKE_BASE_Y + h, Math.cos(a) * r], s });
    }
    return items;
  }, []);

  // A few pearls sitting on top of the cake + along the rim
  const topPearls = useMemo<PearlSpec[]>(() => {
    const rnd = mulberry32(5);
    const items: PearlSpec[] = [];
    for (let i = 0; i < 28; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * (CAKE_RADIUS - 0.12);
      const s = 0.012 + rnd() * 0.012;
      items.push({ p: [Math.cos(a) * d, CAKE_TOP_Y + s * 0.7, Math.sin(a) * d], s });
    }
    const rim = 70;
    for (let i = 0; i < rim; i++) {
      const a = (i / rim) * Math.PI * 2;
      const s = 0.012 + rnd() * 0.006;
      const r = CAKE_RADIUS - 0.03;
      items.push({ p: [Math.cos(a) * r, CAKE_TOP_Y + s * 0.6, Math.sin(a) * r], s });
    }
    return items;
  }, []);

  // Candles sit on the back arc so the painted whales stay visible
  const candlePositions = useMemo(() => {
    const count = Math.max(1, litCandles.length);
    const radius = CAKE_RADIUS * 0.8;
    const start = -Math.PI * 0.88;
    const end = -Math.PI * 0.12;
    return Array.from({ length: count }, (_, i) => {
      const angle = count === 1 ? -Math.PI / 2 : start + ((end - start) * i) / (count - 1);
      return [Math.cos(angle) * radius, CAKE_TOP_Y, Math.sin(angle) * radius] as [number, number, number];
    });
  }, [litCandles.length]);

  const bodyCenterY = CAKE_BASE_Y + CAKE_HEIGHT / 2;

  return (
    <group position={[0, -0.55, 0]}>
      {/* Soft white silk tabletop */}
      <mesh position={[0, -0.03, 0]} receiveShadow>
        <cylinderGeometry args={[3.4, 3.5, 0.08, 64]} />
        <meshStandardMaterial color="#dfe6f1" roughness={0.9} />
      </mesh>

      {/* Matte white cake board */}
      <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.95, 1.95, 0.05, 72]} />
        <meshStandardMaterial color="#f6f8fb" roughness={0.55} />
      </mesh>

      {/* Single tall fondant tier – painted side */}
      <mesh position={[0, bodyCenterY, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[CAKE_RADIUS, CAKE_RADIUS, CAKE_HEIGHT, 96, 1]} />
        <meshStandardMaterial attach="material-0" map={sideTexture} roughness={0.62} />
        <meshStandardMaterial attach="material-1" color="#9ab9de" roughness={0.6} />
        <meshStandardMaterial attach="material-2" color="#4a7bb9" roughness={0.6} />
      </mesh>

      {/* Painted top surface (undistorted circular decal) */}
      <mesh position={[0, CAKE_TOP_Y + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[CAKE_RADIUS, 96]} />
        <meshStandardMaterial
          map={topTexture}
          roughness={0.55}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Soft rounded top edge & bottom edge */}
      <mesh position={[0, CAKE_TOP_Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[CAKE_RADIUS - 0.005, 0.03, 12, 96]} />
        <meshStandardMaterial color="#a3bfe0" roughness={0.6} />
      </mesh>
      <mesh position={[0, CAKE_BASE_Y + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[CAKE_RADIUS + 0.002, 0.026, 10, 96]} />
        <meshStandardMaterial color="#4f80be" roughness={0.6} />
      </mesh>

      {/* Sugar starfish (upper-left, as in the reference) */}
      <Starfish position={[-0.83, CAKE_TOP_Y + 0.006, -0.86]} rotationY={0.45} />

      {/* Sugar pearls */}
      <Pearls items={basePearls} />
      <Pearls items={topPearls} />

      {/* Ring of interactive candles */}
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