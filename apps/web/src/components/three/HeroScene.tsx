import React, { useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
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
  const { size } = useThree();
  const isCompactCanvas = size.width < 460;
  const responsiveScale = isCompactCanvas ? 0.8 : 0.94;
  const responsiveX = isCompactCanvas ? -0.14 : 0;

  useFrame((state) => {
    if (!groupRef.current) return;
    if (startTimeRef.current === null) {
      startTimeRef.current = state.clock.elapsedTime;
    }
    const elapsed = state.clock.elapsedTime - startTimeRef.current;
    const entranceProgress = Math.min(1, elapsed / 1.0);
    const eased = 1 - Math.pow(1 - entranceProgress, 3);

    if (reducedMotion) {
      groupRef.current.position.y = -0.14;
      groupRef.current.rotation.y = 0;
      groupRef.current.rotation.x = 0.02;
      return;
    }

    const floatY = Math.sin(state.clock.elapsedTime * 0.95) * 0.04;
    const targetRotY = state.pointer.x * 0.1;
    const targetRotX = 0.02 - state.pointer.y * 0.06;

    groupRef.current.position.y = THREE.MathUtils.lerp(
      groupRef.current.position.y,
      -0.14 + floatY - (1 - eased) * 0.35,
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
    <group ref={groupRef} scale={responsiveScale} position={[responsiveX, -0.14, 0]}>
      <ArchitecturalObjects />
      <HeroLaptopModel />
    </group>
  );
};

export const HeroFallbackVisual: React.FC = () => (
  <div className="w-full h-full min-h-[380px] sm:min-h-[480px] rounded-[2rem] border border-[#E7E0D0] bg-[#FFF8E8]/92 backdrop-blur-md p-6 sm:p-8 flex flex-col justify-between shadow-2xl">
    <div className="flex items-center justify-between border-b border-[#E7E0D0] pb-3">
      <span className="text-xs font-semibold uppercase tracking-widest text-[#777B52]">
        Pagecraft Visual Studio
      </span>
      <span className="px-3 py-1 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-bold">
        Publish Site ↗
      </span>
    </div>
    <div className="my-5 grid grid-cols-12 gap-3 flex-1 items-stretch">
      <div className="col-span-8 rounded-2xl border-2 border-dashed border-[#777B52] bg-[#FFFDF7] p-5 flex flex-col justify-center">
        <p className="font-editorial text-4xl text-[#191A16] leading-tight">Your Website Here.</p>
        <p className="text-xs text-[#5D5F4D] mt-2">
          Editorial blocks & responsive preview.
        </p>
      </div>
      <div className="col-span-4 rounded-2xl bg-[#191A16] p-3.5 text-[#FFF8E8] flex flex-col justify-between text-xs">
        <span className="font-bold">AI Assistant ✦</span>
        <span className="px-2 py-1.5 rounded-lg bg-[#F4D76B] text-[#191A16] font-bold text-center">
          Generate ↗
        </span>
      </div>
    </div>
  </div>
);

export const HeroScene: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <Safe3DContainer
      className="w-full h-[360px] sm:h-[460px] lg:h-[530px] relative select-none"
      fallback={<HeroFallbackVisual />}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0.44, 1.62, 5.32], fov: 35 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <StudioLighting />
        <AnimatedHeroRig reducedMotion={reducedMotion} />
        <ContactShadows
          position={[0.1, -0.92, 0.25]}
          opacity={0.36}
          scale={8.5}
          blur={2.2}
          far={3}
          color="#191A16"
        />
      </Canvas>
    </Safe3DContainer>
  );
};
