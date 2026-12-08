import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface ConfettiBurstProps {
  active: boolean;
  mobile?: boolean;
}

interface ParticleState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  scale: number;
  color: THREE.Color;
}

const DESKTOP_CONFETTI_COUNT = 220;
const MOBILE_CONFETTI_COUNT = 120;
const CONFETTI_COLORS = ['#f7b8c6', '#f2ca7d', '#fff3e4', '#cdb4db', '#a0e7e5', '#ff8fab'];

export function ConfettiBurst({ active, mobile = false }: ConfettiBurstProps) {
  const confettiCount = mobile ? MOBILE_CONFETTI_COUNT : DESKTOP_CONFETTI_COUNT;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo<ParticleState[]>(() => {
    return Array.from({ length: confettiCount }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 3.1;
      return {
        pos: new THREE.Vector3(0, 1.1, 0),
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          2.8 + Math.random() * 3.8,
          Math.sin(angle) * speed
        ),
        rot: new THREE.Euler(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI
        ),
        spin: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9,
          (Math.random() - 0.5) * 9
        ),
        scale: 0.75 + Math.random() * 0.7,
        color: new THREE.Color(CONFETTI_COLORS[i % CONFETTI_COLORS.length]),
      };
    });
  }, [confettiCount]);

  useEffect(() => {
    if (!active || !meshRef.current) return;
    particles.forEach((p, idx) => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * 3.2;
      p.pos.set(
        (Math.random() - 0.5) * 0.6,
        0.95 + Math.random() * 0.4,
        (Math.random() - 0.5) * 0.6
      );
      p.vel.set(
        Math.cos(angle) * speed,
        3.0 + Math.random() * 3.8,
        Math.sin(angle) * speed
      );
      meshRef.current?.setColorAt(idx, p.color);
    });
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [active, particles]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh || !active) return;

    const dt = Math.min(delta, 0.05);
    for (let i = 0; i < confettiCount; i++) {
      const p = particles[i];
      p.vel.y -= 3.8 * dt;
      p.vel.multiplyScalar(1 - 0.85 * dt);
      p.pos.addScaledVector(p.vel, dt);

      if (p.pos.y < -0.82) {
        p.pos.y = -0.82;
        p.vel.set(0, 0, 0);
        p.spin.set(0, 0, 0);
      } else {
        p.rot.x += p.spin.x * dt;
        p.rot.y += p.spin.y * dt;
        p.rot.z += p.spin.z * dt;
      }

      dummy.position.copy(p.pos);
      dummy.rotation.copy(p.rot);
      dummy.scale.set(p.scale, p.scale, p.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (!active) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, confettiCount]} frustumCulled={false}>
      <planeGeometry args={[0.09, 0.14]} />
      <meshStandardMaterial
        roughness={0.35}
        metalness={0.25}
        side={THREE.DoubleSide}
        vertexColors={false}
      />
    </instancedMesh>
  );
}
