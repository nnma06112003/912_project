import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sparkles, Stars } from '@react-three/drei';
import * as THREE from 'three';
import {
  getBackgroundStyleById,
  type BackgroundStyleId,
  type BackgroundStyleOption,
  type CakeStyleId,
} from '../config/sceneStyles';
import {
  computeOrbitBounds,
  computeResponsiveFov,
  getPerformanceTier,
} from '../utils/deviceProfile';
import { CAKE_COMPONENTS } from './cakeRegistry';
import { ConfettiBurst } from './ConfettiBurst';
import { CoralReef } from './CoralReef';
import { WildflowerMeadow } from './WildflowerMeadow';

interface CakeSceneProps {
  litCandles: boolean[];
  blowIntensity: number;
  allExtinguished: boolean;
  cakeStyle: CakeStyleId;
  backgroundStyle: BackgroundStyleId;
}

function RoomLighting({
  allExtinguished,
  lighting,
  mobile,
}: {
  allExtinguished: boolean;
  lighting: BackgroundStyleOption['lighting'];
  mobile: boolean;
}) {
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.SpotLight>(null);

  const targets = useMemo(
    () => ({
      ambient: new THREE.Color(lighting.ambientColor),
      hemiSky: new THREE.Color(lighting.hemisphereSky),
      hemiGround: new THREE.Color(lighting.hemisphereGround),
      key: new THREE.Color(lighting.keyColor),
      rim: new THREE.Color(lighting.rimColor),
    }),
    [lighting]
  );

  useFrame((_, delta) => {
    const t = Math.min(1, delta * 3.2);
    const modeIdx = allExtinguished ? 1 : 0;

    if (ambientRef.current) {
      ambientRef.current.intensity +=
        (lighting.ambientIntensity[modeIdx] - ambientRef.current.intensity) * t;
      ambientRef.current.color.lerp(targets.ambient, t);
    }
    if (hemiRef.current) {
      hemiRef.current.intensity += (lighting.hemisphereIntensity - hemiRef.current.intensity) * t;
      hemiRef.current.color.lerp(targets.hemiSky, t);
      hemiRef.current.groundColor.lerp(targets.hemiGround, t);
    }
    if (keyRef.current) {
      keyRef.current.intensity += (lighting.keyIntensity[modeIdx] - keyRef.current.intensity) * t;
      keyRef.current.color.lerp(targets.key, t);
    }
    if (rimRef.current) {
      rimRef.current.intensity += (lighting.rimIntensity[modeIdx] - rimRef.current.intensity) * t;
      rimRef.current.color.lerp(targets.rim, t);
    }
  });

  return (
    <>
      <ambientLight
        ref={ambientRef}
        intensity={lighting.ambientIntensity[0]}
        color={lighting.ambientColor}
      />
      <hemisphereLight
        ref={hemiRef}
        args={[lighting.hemisphereSky, lighting.hemisphereGround, lighting.hemisphereIntensity]}
      />
      <directionalLight
        ref={keyRef}
        position={[3.5, 5.5, 4.2]}
        intensity={lighting.keyIntensity[0]}
        color={lighting.keyColor}
        castShadow
        shadow-mapSize-width={mobile ? 512 : 1024}
        shadow-mapSize-height={mobile ? 512 : 1024}
        shadow-bias={-0.0005}
      />
      <spotLight
        ref={rimRef}
        position={[-4, 4.5, -3.5]}
        intensity={lighting.rimIntensity[0]}
        angle={0.55}
        penumbra={0.8}
        color={lighting.rimColor}
      />
    </>
  );
}

function ResponsiveCameraAndControls({
  isDragging,
  blowIntensity,
  onDragStart,
  onDragEnd,
}: {
  isDragging: boolean;
  blowIntensity: number;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  const aspect = size.width / Math.max(1, size.height);
  const targetFov = computeResponsiveFov(aspect);
  const orbitBounds = computeOrbitBounds(aspect);

  useLayoutEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      if (Math.abs(camera.fov - targetFov) > 0.05 || Math.abs(camera.aspect - aspect) > 0.001) {
        camera.fov = targetFov;
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
    }
  }, [aspect, camera, targetFov]);

  useFrame(() => {
    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  });

  return (
    <OrbitControls
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.06}
      minDistance={orbitBounds.minDistance}
      maxDistance={orbitBounds.maxDistance}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI * 0.48}
      target={[0, orbitBounds.targetY, 0]}
      autoRotate={!isDragging && blowIntensity < 0.18}
      autoRotateSpeed={0.55}
      onStart={onDragStart}
      onEnd={onDragEnd}
    />
  );
}

export function CakeScene({
  litCandles,
  blowIntensity,
  allExtinguished,
  cakeStyle,
  backgroundStyle,
}: CakeSceneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const isMobile = useMemo(() => getPerformanceTier() === 'mobile', []);

  const bg = getBackgroundStyleById(backgroundStyle);
  const CakeComponent = CAKE_COMPONENTS[cakeStyle] ?? CAKE_COMPONENTS['midnight-whale'];

  return (
    <Canvas
      shadows
      resize={{ debounce: 0, scroll: false }}
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      camera={{ position: [0, 2.35, 5.6], fov: 40, near: 0.1, far: 50 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
    >
      {bg.fogColor && bg.fogRange && (
        <fog
          attach="fog"
          args={[bg.fogColor, bg.fogRange[0], bg.fogRange[1]]}
        />
      )}

      <RoomLighting allExtinguished={allExtinguished} lighting={bg.lighting} mobile={isMobile} />

      {backgroundStyle === 'wildflower-meadow' && (
        <WildflowerMeadow blowIntensity={blowIntensity} mobile={isMobile} />
      )}
      {backgroundStyle === 'coral-reef' && (
        <CoralReef blowIntensity={blowIntensity} mobile={isMobile} />
      )}

      <CakeComponent
        key={cakeStyle}
        litCandles={litCandles}
        blowIntensity={blowIntensity}
        mobile={isMobile}
      />

      <ConfettiBurst active={allExtinguished} mobile={isMobile} />

      {bg.atmosphere.showStars && (
        <Stars
          radius={16}
          depth={22}
          count={isMobile ? 450 : 850}
          factor={2.8}
          saturation={0.35}
          fade
          speed={0.75}
        />
      )}

      {/* Atmospheric floating sparkles */}
      <Sparkles
        key={`${bg.id}-${isMobile ? 'm' : 'd'}`}
        count={isMobile ? Math.max(12, Math.round(bg.atmosphere.sparkleCount * 0.6)) : bg.atmosphere.sparkleCount}
        scale={[7.5, 4.8, 7.5]}
        position={[0, 1.2, 0]}
        size={2.2}
        speed={0.28}
        opacity={bg.atmosphere.sparkleOpacity}
        color={bg.atmosphere.sparkleColor}
      />

      <ResponsiveCameraAndControls
        isDragging={isDragging}
        blowIntensity={blowIntensity}
        onDragStart={() => setIsDragging(true)}
        onDragEnd={() => setIsDragging(false)}
      />
    </Canvas>
  );
}
