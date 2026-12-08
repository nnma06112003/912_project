import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CandleProps {
  position: [number, number, number];
  color: string;
  lit: boolean;
  blowIntensity: number;
  index: number;
  mobile?: boolean;
}

const FLAME_VERTEX_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uWind;
  uniform float uSeed;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Taper and sway increasingly toward the flame tip
    float h = clamp(uv.y, 0.0, 1.0);
    float flicker = sin(uTime * 11.0 + uSeed + h * 4.5) * 0.035
                  + cos(uTime * 19.0 + uSeed * 2.1) * 0.018;
    float windBend = uWind * (0.28 + 0.12 * sin(uTime * 28.0 + uSeed));
    pos.x += (flicker + windBend * 0.35) * h * h;
    pos.z -= windBend * h * h;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FLAME_FRAGMENT_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uWind;
  uniform float uSeed;

  void main() {
    float y = vUv.y;
    float x = (vUv.x - 0.5) * 2.0;

    // Teardrop silhouette
    float width = sin(pow(y, 0.65) * 3.14159) * (1.0 - y * 0.35);
    float dist = abs(x) / max(0.001, width);
    float mask = smoothstep(1.0, 0.15, dist) * smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.82, y);

    float pulse = 0.88 + 0.12 * sin(uTime * 14.0 + uSeed);
    vec3 blueCore = vec3(0.35, 0.62, 1.0);
    vec3 warmGold = vec3(1.0, 0.78, 0.28);
    vec3 tipOrange = vec3(1.0, 0.38, 0.12);

    vec3 col = mix(blueCore, warmGold, smoothstep(0.05, 0.42, y));
    col = mix(col, tipOrange, smoothstep(0.55, 0.95, y));

    float alpha = mask * pulse * (1.0 - uWind * 0.25);
    gl_FragColor = vec4(col * 1.45, alpha);
  }
`;

const SMOKE_COUNT = 8;

export function Candle({ position, color, lit, blowIntensity, index, mobile = false }: CandleProps) {
  const flameGroupRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const smokeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const wasLitRef = useRef(lit);
  const smokeAgeRef = useRef(99);
  const windSmoothRef = useRef(0);

  const flameUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uWind: { value: 0 },
      uSeed: { value: index * 2.37 + 1.1 },
    }),
    [index]
  );

  // Build stripe texture for pastel birthday candle
  const stripeTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 10;
      for (let i = -128; i < 256; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 128, 128);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [color]);

  useEffect(() => {
    return () => {
      stripeTexture.dispose();
    };
  }, [stripeTexture]);

  useEffect(() => {
    if (wasLitRef.current && !lit) {
      smokeAgeRef.current = 0;
    }
    wasLitRef.current = lit;
  }, [lit]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const targetWind = lit ? Math.min(1, blowIntensity * 1.25) : 0;
    windSmoothRef.current += (targetWind - windSmoothRef.current) * Math.min(1, delta * 12);

    flameUniforms.uTime.value = t;
    flameUniforms.uWind.value = windSmoothRef.current;

    if (flameGroupRef.current) {
      const scaleTarget = lit ? Math.max(0.48, 1 - windSmoothRef.current * 0.42) : 0.001;
      const flickerScale = lit ? 1 + Math.sin(t * 17 + index) * 0.06 : 1;
      flameGroupRef.current.scale.set(
        scaleTarget * flickerScale,
        scaleTarget * (1 + windSmoothRef.current * 0.15),
        scaleTarget * flickerScale
      );
      flameGroupRef.current.visible = lit;
    }

    if (lightRef.current) {
      const baseIntensity = lit ? 0.72 : 0;
      const flicker =
        lit ? Math.sin(t * 13 + index * 1.7) * 0.08 + Math.cos(t * 23 + index) * 0.04 : 0;
      lightRef.current.intensity = Math.max(
        0,
        (baseIntensity + flicker) * (1 - windSmoothRef.current * 0.35)
      );
    }

    if (haloRef.current) {
      haloRef.current.visible = lit;
      const pulse = 1 + Math.sin(t * 9 + index) * 0.08;
      haloRef.current.scale.setScalar(pulse * (1 - windSmoothRef.current * 0.25));
    }

    // Animate smoke puffs rising after candle goes out
    if (smokeAgeRef.current < 3.0) {
      smokeAgeRef.current += delta;
      const age = smokeAgeRef.current;
      for (let i = 0; i < SMOKE_COUNT; i++) {
        const mesh = smokeRefs.current[i];
        if (!mesh) continue;
        const puffDelay = i * 0.12;
        const localAge = age - puffDelay;
        if (localAge <= 0 || localAge > 2.2) {
          mesh.visible = false;
          continue;
        }
        mesh.visible = true;
        const progress = localAge / 2.2;
        mesh.position.y = 0.56 + progress * 0.95;
        mesh.position.x = Math.sin(progress * 6 + index + i) * 0.07 * progress;
        mesh.position.z = Math.cos(progress * 5 + i) * 0.06 * progress;
        const s = 0.03 + progress * 0.11;
        mesh.scale.setScalar(s);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(progress * Math.PI) * 0.34;
      }
    } else {
      for (let i = 0; i < SMOKE_COUNT; i++) {
        const mesh = smokeRefs.current[i];
        if (mesh) mesh.visible = false;
      }
    }
  });

  return (
    <group position={position}>
      {/* Gold candle holder cup */}
      <mesh position={[0, 0.02, 0]} castShadow={!mobile}>
        <cylinderGeometry args={[0.055, 0.065, 0.04, 16]} />
        <meshStandardMaterial color="#e8be6b" roughness={0.28} metalness={0.75} />
      </mesh>

      {/* Wax body */}
      <mesh position={[0, 0.25, 0]} castShadow={!mobile} receiveShadow>
        <cylinderGeometry args={[0.042, 0.046, 0.44, 20]} />
        <meshStandardMaterial map={stripeTexture} roughness={0.42} metalness={0.02} />
      </mesh>

      {/* Melted wax rim */}
      <mesh position={[0, 0.465, 0]}>
        <torusGeometry args={[0.035, 0.012, 10, 20]} />
        <meshStandardMaterial color="#fff8ef" roughness={0.3} />
      </mesh>

      {/* Wick */}
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.006, 0.007, 0.07, 8]} />
        <meshStandardMaterial color={lit ? '#2d1c16' : '#1b1414'} roughness={0.9} />
      </mesh>

      {/* Dynamic Shader Flame */}
      <group ref={flameGroupRef} position={[0, 0.55, 0]}>
        <mesh position={[0, 0.1, 0]}>
          <planeGeometry args={[0.16, 0.25, 8, 12]} />
          <shaderMaterial
            vertexShader={FLAME_VERTEX_SHADER}
            fragmentShader={FLAME_FRAGMENT_SHADER}
            uniforms={flameUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Cross plane so flame reads cleanly from every 360 degree angle */}
        <mesh position={[0, 0.1, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.16, 0.25, 8, 12]} />
          <shaderMaterial
            vertexShader={FLAME_VERTEX_SHADER}
            fragmentShader={FLAME_FRAGMENT_SHADER}
            uniforms={flameUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Soft halo aura */}
      <mesh ref={haloRef} position={[0, 0.64, 0]}>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshBasicMaterial
          color="#ffbe6b"
          transparent
          opacity={0.14}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Warm candle point light */}
      <pointLight
        ref={lightRef}
        position={[0, 0.68, 0]}
        color="#ffbe6b"
        intensity={0.72}
        distance={3.8}
        decay={2}
      />

      {/* Rising smoke puffs when extinguished */}
      {Array.from({ length: SMOKE_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            smokeRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial color="#e8dfe8" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
