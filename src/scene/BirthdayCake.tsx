import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { birthdayConfig } from '../config/birthdayConfig';
import { Candle } from './Candle';

interface BirthdayCakeProps {
  litCandles: boolean[];
  blowIntensity: number;
}

interface DripSpec {
  angle: number;
  length: number;
  thickness: number;
}

function Strawberry({ position, rotation = [0, 0, 0] }: { position: [number, number, number]; rotation?: [number, number, number] }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.08, 0]} castShadow rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.095, 0.17, 14]} />
        <meshStandardMaterial color={birthdayConfig.colors.berryRed} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.135, 0]} castShadow>
        <sphereGeometry args={[0.078, 12, 10]} />
        <meshStandardMaterial color={birthdayConfig.colors.berryRed} roughness={0.35} />
      </mesh>
      {/* Green leafy calyx */}
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[0.085, 0.02, 0.022, 6]} />
        <meshStandardMaterial color="#4a8f5a" roughness={0.55} />
      </mesh>
    </group>
  );
}

function Macaron({
  position,
  color,
  rotationY = 0,
}: {
  position: [number, number, number];
  color: string;
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0.18, rotationY, 0.1]}>
      <mesh position={[0, -0.028, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.095, 0.04, 18]} />
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.095, 0.095, 0.025, 18]} />
        <meshStandardMaterial color="#fff8f0" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.028, 0]} castShadow>
        <cylinderGeometry args={[0.095, 0.1, 0.04, 18]} />
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
    </group>
  );
}

function FrostingDrips({
  radius,
  topY,
  color,
  count,
  seedOffset = 0,
}: {
  radius: number;
  topY: number;
  color: string;
  count: number;
  seedOffset?: number;
}) {
  const drips = useMemo<DripSpec[]>(() => {
    return Array.from({ length: count }, (_, i) => {
      const wave = Math.sin(i * 1.9 + seedOffset) * 0.5 + 0.5;
      const length = 0.12 + wave * 0.26;
      const thickness = 0.042 + ((i + seedOffset) % 3) * 0.011;
      return {
        angle: (i / count) * Math.PI * 2,
        length,
        thickness,
      };
    });
  }, [count, seedOffset]);

  return (
    <group>
      {/* Top glaze cap */}
      <mesh position={[0, topY + 0.012, 0]} receiveShadow>
        <cylinderGeometry args={[radius + 0.022, radius + 0.022, 0.045, 48]} />
        <meshStandardMaterial color={color} roughness={0.22} metalness={0.03} />
      </mesh>

      {drips.map((d, idx) => {
        const x = Math.cos(d.angle) * (radius + 0.008);
        const z = Math.sin(d.angle) * (radius + 0.008);
        return (
          <group key={idx} position={[x, topY, z]}>
            <mesh position={[0, -d.length / 2, 0]}>
              <cylinderGeometry args={[d.thickness, d.thickness * 0.85, d.length, 10]} />
              <meshStandardMaterial color={color} roughness={0.22} />
            </mesh>
            <mesh position={[0, -d.length, 0]}>
              <sphereGeometry args={[d.thickness * 0.92, 10, 10]} />
              <meshStandardMaterial color={color} roughness={0.22} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function BirthdayCake({ litCandles, blowIntensity }: BirthdayCakeProps) {
  const { colors, cakeInscription } = birthdayConfig;

  // Crisp dynamic CanvasTexture for the front birthday plaque
  const plaqueTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#3a2028';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle gold inner border
      ctx.strokeStyle = '#e6b86a';
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

      ctx.fillStyle = '#fff3e4';
      ctx.font = 'italic 700 58px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cakeInscription, canvas.width / 2, canvas.height / 2 + 4);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [cakeInscription]);

  useEffect(() => {
    return () => {
      plaqueTexture.dispose();
    };
  }, [plaqueTexture]);

  // Precompute piped pearl positions & sprinkles
  const bottomPearls = useMemo(() => {
    const count = 34;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return [Math.cos(a) * 1.46, 0.045, Math.sin(a) * 1.46] as [number, number, number];
    });
  }, []);

  const topPearls = useMemo(() => {
    const count = 26;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      return [Math.cos(a) * 0.99, 0.91, Math.sin(a) * 0.99] as [number, number, number];
    });
  }, []);

  const sprinkles = useMemo(() => {
    const palette = ['#ff8fab', '#ffd166', '#a0e7e5', '#cdb4db', '#ffffff'];
    return Array.from({ length: 42 }, (_, i) => {
      const angle = i * 2.39996; // Golden angle distribution
      const r = 0.22 + Math.sqrt((i + 1) / 42) * 0.66;
      return {
        pos: [Math.cos(angle) * r, 1.59, Math.sin(angle) * r] as [number, number, number],
        rot: [0, (i * 1.1) % Math.PI, Math.PI / 2] as [number, number, number],
        color: palette[i % palette.length],
      };
    });
  }, []);

  const candlePositions = useMemo(() => {
    const count = Math.max(1, litCandles.length);
    const radius = count === 1 ? 0 : count <= 4 ? 0.42 : 0.56;
    return Array.from({ length: count }, (_, i) => {
      // Start near the back/side so front plaque stays clean & readable
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      return [Math.cos(angle) * radius, 1.58, Math.sin(angle) * radius] as [
        number,
        number,
        number,
      ];
    });
  }, [litCandles.length]);

  return (
    <group position={[0, -0.55, 0]}>
      {/* Tabletop warm velvet disc */}
      <mesh position={[0, -0.34, 0]} receiveShadow>
        <cylinderGeometry args={[3.4, 3.5, 0.08, 64]} />
        <meshStandardMaterial color="#211223" roughness={0.85} />
      </mesh>

      {/* Porcelain pedestal foot */}
      <mesh position={[0, -0.23, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.52, 0.85, 0.14, 40]} />
        <meshStandardMaterial color={colors.platePorcelain} roughness={0.22} metalness={0.05} />
      </mesh>
      <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.36, 0.14, 32]} />
        <meshStandardMaterial color={colors.platePorcelain} roughness={0.22} metalness={0.05} />
      </mesh>

      {/* Cake plate */}
      <mesh position={[0, -0.02, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.82, 1.65, 0.08, 56]} />
        <meshStandardMaterial color={colors.platePorcelain} roughness={0.18} metalness={0.06} />
      </mesh>
      {/* Gold plate rim */}
      <mesh position={[0, 0.022, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.79, 0.018, 12, 64]} />
        <meshStandardMaterial color={colors.goldAccent} roughness={0.25} metalness={0.82} />
      </mesh>

      {/* Bottom Cake Tier */}
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.42, 1.44, 0.88, 56]} />
        <meshStandardMaterial color={colors.creamSponge} roughness={0.52} />
      </mesh>
      <FrostingDrips
        radius={1.42}
        topY={0.89}
        color={colors.strawberryFrosting}
        count={24}
        seedOffset={0}
      />

      {/* Bottom piped buttercream pearls */}
      {bottomPearls.map((pos, i) => (
        <mesh key={i} position={pos} castShadow>
          <sphereGeometry args={[0.058, 10, 10]} />
          <meshStandardMaterial color="#fff9f2" roughness={0.35} />
        </mesh>
      ))}

      {/* Top Cake Tier */}
      <mesh position={[0, 1.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.96, 0.98, 0.68, 48]} />
        <meshStandardMaterial color={colors.strawberryFrosting} roughness={0.48} />
      </mesh>
      <FrostingDrips
        radius={0.96}
        topY={1.57}
        color={colors.dripGlaze}
        count={18}
        seedOffset={3}
      />

      {/* Top tier piped pearls */}
      {topPearls.map((pos, i) => (
        <mesh key={i} position={pos} castShadow>
          <sphereGeometry args={[0.046, 10, 10]} />
          <meshStandardMaterial color="#fff9f2" roughness={0.35} />
        </mesh>
      ))}

      {/* Decorative Strawberries & Macarons on bottom ledge */}
      <Strawberry position={[0.95, 0.91, 0.7]} rotation={[0, 0.3, 0]} />
      <Strawberry position={[-0.92, 0.91, 0.72]} rotation={[0, -0.4, 0]} />
      <Strawberry position={[0.05, 0.91, -1.18]} rotation={[0, 0.8, 0]} />
      <Strawberry position={[-1.08, 0.91, -0.48]} rotation={[0, 1.1, 0]} />

      <Macaron position={[1.12, 0.98, -0.45]} color="#f8c8dc" rotationY={0.7} />
      <Macaron position={[-0.65, 0.98, -0.96]} color="#f9e2af" rotationY={-0.6} />

      {/* Decorative Strawberries on top rim */}
      <Strawberry position={[0.72, 1.58, 0.36]} rotation={[0.1, 0.4, 0]} />
      <Strawberry position={[-0.74, 1.58, 0.32]} rotation={[0.1, -0.5, 0]} />

      {/* Sprinkles on top surface */}
      {sprinkles.map((s, idx) => (
        <mesh key={idx} position={s.pos} rotation={s.rot}>
          <capsuleGeometry args={[0.012, 0.042, 4, 8]} />
          <meshStandardMaterial color={s.color} roughness={0.32} />
        </mesh>
      ))}

      {/* Front Chocolate & Gold Birthday Plaque */}
      <group position={[0, 0.38, 1.47]} rotation={[-0.14, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.94, 0.36, 0.04]} />
          <meshStandardMaterial color="#3a2028" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.022]}>
          <planeGeometry args={[0.9, 0.32]} />
          <meshStandardMaterial map={plaqueTexture} roughness={0.35} />
        </mesh>
      </group>

      {/* Ring of Interactive Candles */}
      {candlePositions.map((pos, idx) => (
        <Candle
          key={idx}
          index={idx}
          position={pos}
          color={colors.candleColors[idx % colors.candleColors.length]}
          lit={litCandles[idx] ?? false}
          blowIntensity={blowIntensity}
        />
      ))}
    </group>
  );
}
