import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HeroLaptopModel } from './Laptop';
import { ArchitecturalObjects } from './ArchitecturalObjects';
import {
  Safe3DContainer,
  StudioLighting,
  usePrefersReducedMotion,
} from './ScenePrimitives';

const AnimatedHeroRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const startTimeRef = useRef<number | null>(null);

  useFrame((state) => {
    if (!groupRef.current) return;
    if (startTimeRef.current === null) {
      startTimeRef.current = state.clock.elapsedTime;
    }
    const elapsed = state.clock.elapsedTime - startTimeRef.current;
    const entranceProgress = Math.min(1, elapsed / 1.1);
    const eased = 1 - Math.pow(1 - entranceProgress, 3);

    if (reducedMotion) {
      groupRef.current.position.y = -0.1;
      groupRef.current.rotation.y = -0.04;
      groupRef.current.rotation.x = 0.03;
      return;
    }

    const floatY = Math.sin(state.clock.elapsedTime * 1.05) * 0.07;
    const targetRotY = -0.05 + state.pointer.x * 0.14;
    const targetRotX = 0.04 - state.pointer.y * 0.08;

    groupRef.current.position.y = THREE.MathUtils.lerp(
      groupRef.current.position.y,
      -0.12 + floatY - (1 - eased) * 0.45,
      0.08
    );
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetRotY,
      0.06
    );
    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetRotX,
      0.06
    );
  });

  return (
    <group ref={groupRef} scale={0.88}>
      <ArchitecturalObjects />
      <HeroLaptopModel />
    </group>
  );
};

export const HeroFallbackVisual: React.FC = () => (
  <div className="w-full h-full min-h-[380px] sm:min-h-[480px] rounded-[2rem] border border-[#E7E0D0] bg-gradient-to-br from-[#FFFDF7] via-[#F7EFE0] to-[#EAE1CD] p-6 sm:p-8 flex flex-col justify-between shadow-xl relative overflow-hidden">
    <div className="flex items-center justify-between">
      <span className="text-xs font-semibold uppercase tracking-widest text-[#777B52]">
        Pagecraft Visual Studio
      </span>
      <span className="px-3 py-1 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-bold">
        Interactive Editor
      </span>
    </div>
    <div className="my-6 rounded-2xl border-2 border-dashed border-[#777B52] bg-[#FFF8E8] p-6 shadow-inner">
      <p className="font-editorial text-4xl text-[#191A16] leading-tight">Your Website Here.</p>
      <p className="text-sm text-[#5D5F4D] mt-2">
        Visual block composer with live AI assistant and instant publishing.
      </p>
    </div>
    <div className="flex items-center justify-between rounded-xl bg-[#191A16] px-4 py-3 text-[#FFF8E8] text-xs">
      <span>AI Assistant ✦ Ready</span>
      <span className="px-2.5 py-1 rounded-lg bg-[#F4D76B] text-[#191A16] font-bold">Generate ↗</span>
    </div>
  </div>
);

export const HeroScene: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <Safe3DContainer
      className="w-full h-[380px] sm:h-[480px] lg:h-[540px] relative select-none"
      fallback={<HeroFallbackVisual />}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0.22, 0.92, 6.3], fov: 39 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <StudioLighting />
        <AnimatedHeroRig reducedMotion={reducedMotion} />
      </Canvas>
    </Safe3DContainer>
  );
};
