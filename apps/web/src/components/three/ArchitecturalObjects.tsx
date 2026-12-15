import React from 'react';
import { RoundedBox } from '@react-three/drei';
import { useTravertineMaterialProps } from './ScenePrimitives';

/**
 * Restrained architectural travertine podium and micro accents that ground the
 * 3D laptop cleanly against the environmental hero photography without competing
 * with the display screen.
 */
export const ArchitecturalObjects: React.FC = () => {
  const stoneProps = useTravertineMaterialProps();

  return (
    <group>
      {/* Main Precision Travertine Desk Plinth */}
      <RoundedBox
        args={[3.95, 0.24, 2.65]}
        radius={0.09}
        smoothness={4}
        position={[0.12, -0.7, 0.22]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...stoneProps} color="#F2E9D5" />
      </RoundedBox>

      {/* Low Architectural Step Slab extending right-front */}
      <RoundedBox
        args={[2.2, 0.16, 1.35]}
        radius={0.07}
        smoothness={4}
        position={[1.18, -0.78, 0.85]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...stoneProps} color="#EAE0CA" />
      </RoundedBox>

      {/* Subtle Smooth Limestone Sphere resting left of keyboard deck (zero obstruction) */}
      <mesh position={[-1.58, -0.38, 0.85]} castShadow receiveShadow>
        <sphereGeometry args={[0.22, 32, 32]} />
        <meshStandardMaterial {...stoneProps} color="#EFE5D0" roughness={0.62} />
      </mesh>

      {/* Minimal Sage Olive Ceramic Accent Pebble */}
      <mesh position={[-1.92, -0.49, 0.62]} scale={[1.15, 0.72, 1.0]} castShadow receiveShadow>
        <sphereGeometry args={[0.14, 24, 24]} />
        <meshStandardMaterial color="#777B52" roughness={0.42} metalness={0.05} />
      </mesh>
    </group>
  );
};
