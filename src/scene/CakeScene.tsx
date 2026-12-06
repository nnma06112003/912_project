import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { BirthdayCake } from './BirthdayCake_4';
import { ConfettiBurst } from './ConfettiBurst';

interface CakeSceneProps {
  litCandles: boolean[];
  blowIntensity: number;
  allExtinguished: boolean;
}

function RoomLighting({ allExtinguished }: { allExtinguished: boolean }) {
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.SpotLight>(null);

  useFrame((_, delta) => {
    const targetAmbient = allExtinguished ? 0.92 : 0.34;
    const targetKey = allExtinguished ? 1.55 : 0.62;
    const targetRim = allExtinguished ? 1.8 : 0.95;

    if (ambientRef.current) {
      ambientRef.current.intensity +=
        (targetAmbient - ambientRef.current.intensity) * Math.min(1, delta * 2.2);
    }
    if (keyRef.current) {
      keyRef.current.intensity +=
        (targetKey - keyRef.current.intensity) * Math.min(1, delta * 2.2);
    }
    if (rimRef.current) {
      rimRef.current.intensity +=
        (targetRim - rimRef.current.intensity) * Math.min(1, delta * 2.2);
    }
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.34} color="#ffdce6" />
      <hemisphereLight args={['#ffe8ef', '#221126', 0.38]} />
      <directionalLight
        ref={keyRef}
        position={[3.5, 5.5, 4.2]}
        intensity={0.62}
        color="#fff0dc"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
      />
      <spotLight
        ref={rimRef}
        position={[-4, 4.5, -3.5]}
        intensity={0.95}
        angle={0.55}
        penumbra={0.8}
        color="#f7b8c6"
      />
    </>
  );
}

export function CakeScene({ litCandles, blowIntensity, allExtinguished }: CakeSceneProps) {
  const [isDragging, setIsDragging] = useState(false);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 2.35, 5.6], fov: 40, near: 0.1, far: 50 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
    >
      <color attach="background" args={['#130b14']} />
      <fog attach="fog" args={['#130b14', 8, 22]} />

      <RoomLighting allExtinguished={allExtinguished} />

      <BirthdayCake litCandles={litCandles} blowIntensity={blowIntensity} />

      <ConfettiBurst active={allExtinguished} />

      {/* Dreamy floating golden dust motes */}
      <Sparkles
        count={48}
        scale={[7, 4.5, 7]}
        position={[0, 1.2, 0]}
        size={2.2}
        speed={0.28}
        opacity={0.48}
        color="#f5d08a"
      />

      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        minDistance={3.4}
        maxDistance={9.5}
        minPolarAngle={0.28}
        maxPolarAngle={Math.PI * 0.48}
        target={[0, 0.45, 0]}
        autoRotate={!isDragging && blowIntensity < 0.18}
        autoRotateSpeed={0.55}
        onStart={() => setIsDragging(true)}
        onEnd={() => setIsDragging(false)}
      />
    </Canvas>
  );
}
