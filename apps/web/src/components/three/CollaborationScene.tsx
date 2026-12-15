import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  Safe3DContainer,
  StudioLighting,
  usePrefersReducedMotion,
} from './ScenePrimitives';

interface CharacterProps {
  position: [number, number, number];
  color: string;
  scale?: number;
}

const PegCharacter: React.FC<CharacterProps> = ({ position, color, scale = 1 }) => {
  return (
    <group position={position} scale={scale}>
      {/* Torso dome */}
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.48, 0.72, 32]} />
        <meshStandardMaterial color={color} roughness={0.38} metalness={0.04} />
      </mesh>
      {/* Head sphere */}
      <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.31, 32, 32]} />
        <meshStandardMaterial color={color} roughness={0.32} metalness={0.04} />
      </mesh>
    </group>
  );
};

const CollaborationRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const badgeRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current || !badgeRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      -0.12 + state.pointer.x * 0.18,
      0.06
    );
    badgeRef.current.position.y = 1.48 + Math.sin(t * 1.5) * 0.08;
  });

  return (
    <group ref={groupRef} position={[0, -0.58, 0]}>
      {/* Warm Stone Base Disk */}
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <cylinderGeometry args={[1.65, 1.65, 0.1, 48]} />
        <meshStandardMaterial color="#EFE7D6" roughness={0.75} />
      </mesh>

      {/* Center-back Butter Yellow Character */}
      <PegCharacter position={[0, 0, -0.45]} color="#F4D76B" scale={1.06} />

      {/* Front-left Sage Olive Character */}
      <PegCharacter position={[-0.78, 0, 0.35]} color="#777B52" scale={1.02} />

      {/* Front-right Vanilla Cream Character */}
      <PegCharacter position={[0.78, 0, 0.35]} color="#FFF9EC" scale={1.02} />

      {/* Floating Shared Cursor / Comment Tile */}
      <group ref={badgeRef} position={[0.92, 1.48, 0.15]} rotation={[0.06, -0.18, 0.08]}>
        <RoundedBox args={[0.48, 0.42, 0.08]} radius={0.1} castShadow>
          <meshStandardMaterial color="#F4D76B" roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0, 0.05]} rotation={[0, 0, -0.4]}>
          <coneGeometry args={[0.11, 0.22, 3]} />
          <meshStandardMaterial color="#191A16" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
};

export const CollaborationScene: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <Safe3DContainer
      className="w-full h-[290px] sm:h-[340px]"
      fallback={
        <div className="w-full h-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 flex items-center justify-center gap-4">
          {['#777B52', '#F4D76B', '#EFE7D6'].map((c, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className="w-10 h-10 rounded-full border border-[#E7E0D0]" style={{ backgroundColor: c }} />
              <div className="w-14 h-16 rounded-t-3xl border border-[#E7E0D0]" style={{ backgroundColor: c }} />
            </div>
          ))}
        </div>
      }
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 0.95, 4.1], fov: 38 }} gl={{ alpha: true, antialias: true }}>
        <StudioLighting />
        <CollaborationRig reducedMotion={reducedMotion} />
      </Canvas>
    </Safe3DContainer>
  );
};
