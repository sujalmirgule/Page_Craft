import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  Safe3DContainer,
  StudioLighting,
  usePrefersReducedMotion,
} from './ScenePrimitives';

/* ============================================================================
 * Feature Scene A: Visual Editing Experience (Layered Cards + 3D Cursor Arrow)
 * ============================================================================ */
const VisualEditorRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const ref = useRef<THREE.Group>(null);
  const pointerRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (reducedMotion || !ref.current || !pointerRef.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, 0.25 + state.pointer.x * 0.16, 0.06);
    ref.current.rotation.x = THREE.MathUtils.lerp(ref.current.rotation.x, -0.08 - state.pointer.y * 0.1, 0.06);
    pointerRef.current.position.x = 0.55 + Math.sin(t * 1.4) * 0.12;
    pointerRef.current.position.y = -0.25 + Math.cos(t * 1.2) * 0.1;
  });

  const cursorGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.45);
    s.lineTo(-0.22, -0.12);
    s.lineTo(-0.04, -0.06);
    s.lineTo(-0.08, -0.35);
    s.lineTo(0.06, -0.37);
    s.lineTo(0.1, -0.08);
    s.lineTo(0.28, -0.04);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 });
  }, []);

  return (
    <group ref={ref} rotation={[-0.08, 0.25, 0]}>
      {/* Back Butter Yellow Panel */}
      <RoundedBox args={[2.25, 1.55, 0.07]} radius={0.12} position={[-0.45, 0.18, -0.55]} rotation={[0, 0.06, 0.04]} castShadow>
        <meshStandardMaterial color="#F4D76B" roughness={0.35} />
      </RoundedBox>

      {/* Middle Sage Olive Panel */}
      <RoundedBox args={[2.25, 1.55, 0.07]} radius={0.12} position={[-0.12, 0.05, -0.18]} castShadow>
        <meshStandardMaterial color="#777B52" roughness={0.4} />
      </RoundedBox>

      {/* Front Frosted Vanilla Cream Panel */}
      <RoundedBox args={[2.3, 1.6, 0.07]} radius={0.12} position={[0.25, -0.12, 0.22]} castShadow>
        <meshPhysicalMaterial
          color="#FFFDF7"
          roughness={0.22}
          transmission={0.22}
          thickness={0.4}
          clearcoat={0.5}
        />
      </RoundedBox>

      {/* Selection Handle Pill on Front Panel */}
      <RoundedBox args={[0.95, 0.28, 0.03]} radius={0.08} position={[0.12, 0.2, 0.27]}>
        <meshStandardMaterial color="#EFE6D1" roughness={0.6} />
      </RoundedBox>

      {/* Sculpted 3D Ink-Black Cursor Arrow */}
      <group ref={pointerRef} position={[0.55, -0.25, 0.56]} rotation={[0.1, -0.1, 0.42]}>
        <mesh geometry={cursorGeo} castShadow>
          <meshStandardMaterial color="#191A16" roughness={0.3} metalness={0.2} />
        </mesh>
      </group>
    </group>
  );
};

export const VisualEditorScene: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <Safe3DContainer
      className="w-full h-[290px] sm:h-[340px]"
      fallback={
        <div className="w-full h-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 flex items-center justify-center">
          <div className="grid grid-cols-3 gap-2 w-64">
            <div className="h-28 rounded-2xl bg-[#F4D76B]" />
            <div className="h-28 rounded-2xl bg-[#777B52] -ml-6 mt-3" />
            <div className="h-28 rounded-2xl bg-[#FFF8E8] border border-[#E7E0D0] -ml-6 mt-6 shadow-md" />
          </div>
        </div>
      }
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 0.3, 4.3], fov: 38 }} gl={{ alpha: true, antialias: true }}>
        <StudioLighting />
        <VisualEditorRig reducedMotion={reducedMotion} />
      </Canvas>
    </Safe3DContainer>
  );
};

/* ============================================================================
 * Feature Scene B: Create with AI (Beveled Stacked Keycap Tiles "AI ✦")
 * ============================================================================ */
function createAiTileTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFF9EC';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#191A16';
  ctx.font = '700 170px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AI', 105, 315);

  // Sparkle 4-point star
  ctx.fillStyle = '#F4D76B';
  ctx.beginPath();
  const cx = 375;
  const cy = 220;
  ctx.moveTo(cx, cy - 62);
  ctx.quadraticCurveTo(cx + 8, cy - 8, cx + 62, cy);
  ctx.quadraticCurveTo(cx + 8, cy + 8, cx, cy + 62);
  ctx.quadraticCurveTo(cx - 8, cy + 8, cx - 62, cy);
  ctx.quadraticCurveTo(cx - 8, cy - 8, cx, cy - 62);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const AiTilesRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const aiTex = useMemo(() => createAiTileTexture(), []);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current) return;
    groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 1.1) * 0.08;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, -0.32 + state.pointer.x * 0.2, 0.06);
  });

  return (
    <group ref={groupRef} rotation={[0.58, -0.32, 0.14]} scale={0.95}>
      {/* Butter Yellow Lower Tile */}
      <RoundedBox args={[1.65, 0.36, 1.65]} radius={0.14} position={[-0.45, -0.25, 0.35]} castShadow>
        <meshStandardMaterial color="#F4D76B" roughness={0.32} />
      </RoundedBox>

      {/* Sage Olive Middle/Right Tile */}
      <RoundedBox args={[1.65, 0.36, 1.65]} radius={0.14} position={[0.65, -0.14, -0.15]} castShadow>
        <meshStandardMaterial color="#777B52" roughness={0.38} />
      </RoundedBox>

      {/* Cream Top Hero Tile with AI ✦ Texture */}
      <group position={[0.02, 0.26, -0.1]}>
        <RoundedBox args={[1.75, 0.42, 1.75]} radius={0.15} castShadow>
          <meshStandardMaterial color="#FFF9EC" roughness={0.28} />
        </RoundedBox>
        <mesh position={[0, 0.215, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.55, 1.55]} />
          <meshStandardMaterial map={aiTex || undefined} roughness={0.32} />
        </mesh>
      </group>
    </group>
  );
};

export const AiTilesScene: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <Safe3DContainer
      className="w-full h-[290px] sm:h-[340px]"
      fallback={
        <div className="w-full h-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 flex items-center justify-center">
          <div className="w-40 h-40 rounded-3xl bg-[#FFF8E8] border-2 border-[#E7E0D0] shadow-xl flex items-center justify-center font-bold text-4xl text-[#191A16]">
            AI <span className="text-[#F4D76B] ml-1">✦</span>
          </div>
        </div>
      }
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 0.65, 4.15], fov: 38 }} gl={{ alpha: true, antialias: true }}>
        <StudioLighting />
        <AiTilesRig reducedMotion={reducedMotion} />
      </Canvas>
    </Safe3DContainer>
  );
};
