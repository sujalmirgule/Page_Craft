import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  Safe3DContainer,
  StudioLighting,
  usePrefersReducedMotion,
} from './ScenePrimitives';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function createFrontEditorPanelTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 720;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, W, H);

  // Subtle mini top bar
  ctx.fillStyle = '#E7E0D0';
  ctx.fillRect(0, 0, W, 56);
  ['#777B52', '#F4D76B', '#191A16'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(30 + i * 20, 28, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#191A16';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Hero Canvas Block', 105, 34);

  // Selection wireframe around Hero title block
  ctx.strokeStyle = '#777B52';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(48, 96, 360, 175);
  ctx.setLineDash([]);

  // Corner handles
  [
    [48, 96],
    [408, 96],
    [48, 271],
    [408, 271],
  ].forEach(([hx, hy]) => {
    ctx.fillStyle = '#F4D76B';
    ctx.fillRect(hx - 6, hy - 6, 12, 12);
    ctx.strokeStyle = '#191A16';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(hx - 6, hy - 6, 12, 12);
  });

  ctx.fillStyle = '#191A16';
  ctx.font = '600 44px Georgia, serif';
  ctx.fillText('Studio Visuals', 70, 162);
  ctx.fillText('Designed Live', 70, 218);

  // Action CTA pill inside wireframe card
  roundRect(ctx, 48, 304, 170, 46, 23);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Publish  ↗', 88, 333);

  // Right miniature arch illustration inside panel
  roundRect(ctx, 444, 96, 230, 326, 22);
  ctx.fillStyle = '#EFE5D1';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(559, 230, 74, Math.PI, 0);
  ctx.lineTo(633, 422);
  ctx.lineTo(485, 422);
  ctx.closePath();
  ctx.fillStyle = '#DCE6EE';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#777B52';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMiddleGridPanelTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 720;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#777B52';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.22)';
  ctx.lineWidth = 2;
  for (let x = 48; x < W; x += 56) {
    ctx.strokeRect(x, 36, 40, H - 72);
  }
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('12-Column Layout Grid', 44, 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ============================================================================
 * Feature Scene A: Powerful Visual Editing Experience
 * ============================================================================ */
const VisualEditorRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const ref = useRef<THREE.Group>(null);
  const pointerRef = useRef<THREE.Group>(null);
  const frontTex = useMemo(() => createFrontEditorPanelTexture(), []);
  const gridTex = useMemo(() => createMiddleGridPanelTexture(), []);

  useFrame((state) => {
    if (reducedMotion || !ref.current || !pointerRef.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, 0.22 + state.pointer.x * 0.14, 0.06);
    ref.current.rotation.x = THREE.MathUtils.lerp(ref.current.rotation.x, -0.06 - state.pointer.y * 0.08, 0.06);
    pointerRef.current.position.x = 0.68 + Math.sin(t * 1.35) * 0.14;
    pointerRef.current.position.y = -0.22 + Math.cos(t * 1.15) * 0.09;
  });

  const cursorGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.36);
    s.lineTo(-0.18, -0.1);
    s.lineTo(-0.03, -0.05);
    s.lineTo(-0.06, -0.28);
    s.lineTo(0.05, -0.3);
    s.lineTo(0.08, -0.07);
    s.lineTo(0.22, -0.04);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
    });
  }, []);

  return (
    <group ref={ref} rotation={[-0.06, 0.22, 0]} position={[0, 0.05, 0]}>
      {/* Back Butter Yellow Palette Card */}
      <RoundedBox
        args={[2.4, 1.6, 0.055]}
        radius={0.11}
        position={[-0.48, 0.2, -0.58]}
        rotation={[0, 0.05, 0.04]}
        castShadow
      >
        <meshStandardMaterial color="#F4D76B" roughness={0.34} metalness={0.05} />
      </RoundedBox>

      {/* Middle Sage Olive Structural Grid Blueprint Panel */}
      <group position={[-0.12, 0.06, -0.18]}>
        <RoundedBox args={[2.42, 1.62, 0.055]} radius={0.11} castShadow>
          <meshStandardMaterial color="#777B52" roughness={0.38} />
        </RoundedBox>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[2.24, 1.46]} />
          <meshStandardMaterial map={gridTex || undefined} roughness={0.45} />
        </mesh>
      </group>

      {/* Front Hero Website Block Canvas */}
      <group position={[0.26, -0.1, 0.24]}>
        <RoundedBox args={[2.46, 1.66, 0.06]} radius={0.11} castShadow receiveShadow>
          <meshStandardMaterial color="#FFFDF7" roughness={0.28} />
        </RoundedBox>
        <mesh position={[0, 0, 0.033]}>
          <planeGeometry args={[2.3, 1.52]} />
          <meshStandardMaterial map={frontTex || undefined} roughness={0.24} />
        </mesh>
      </group>

      {/* Sleek White-Trimmed Dark Pointer Cursor */}
      <group ref={pointerRef} position={[0.68, -0.22, 0.44]} rotation={[0.08, -0.08, 0.36]}>
        <mesh geometry={cursorGeo} scale={1.16} position={[0, 0, -0.01]}>
          <meshStandardMaterial color="#FFFDF7" roughness={0.35} />
        </mesh>
        <mesh geometry={cursorGeo} castShadow>
          <meshStandardMaterial color="#191A16" roughness={0.25} metalness={0.22} />
        </mesh>
      </group>
    </group>
  );
};

export const VisualEditorScene: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <Safe3DContainer
      className="w-full h-[300px] sm:h-[360px]"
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
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0.15, 0.28, 4.45], fov: 36 }} gl={{ alpha: true, antialias: true }}>
        <StudioLighting />
        <VisualEditorRig reducedMotion={reducedMotion} />
        <ContactShadows position={[0, -1.15, 0]} opacity={0.28} scale={6.5} blur={2.4} far={2.5} color="#191A16" />
      </Canvas>
    </Safe3DContainer>
  );
};

/* ============================================================================
 * Feature Scene B: Create with AI (Chamfered Beveled Architectural Tiles "AI ✦")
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
  ctx.strokeStyle = '#EFE5CE';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, 472, 472);

  ctx.fillStyle = '#191A16';
  ctx.font = '700 176px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AI', 98, 322);

  ctx.fillStyle = '#F4D76B';
  ctx.beginPath();
  const cx = 378;
  const cy = 210;
  ctx.moveTo(cx, cy - 64);
  ctx.quadraticCurveTo(cx + 8, cy - 8, cx + 64, cy);
  ctx.quadraticCurveTo(cx + 8, cy + 8, cx, cy + 64);
  ctx.quadraticCurveTo(cx - 8, cy + 8, cx - 64, cy);
  ctx.quadraticCurveTo(cx - 8, cy - 8, cx, cy - 64);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const AiTilesRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const sparkRef = useRef<THREE.Group>(null);
  const aiTex = useMemo(() => createAiTileTexture(), []);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.position.y = Math.sin(t * 1.05) * 0.06;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, -0.3 + state.pointer.x * 0.16, 0.06);
    if (sparkRef.current) {
      sparkRef.current.rotation.y = t * 0.55;
      sparkRef.current.position.y = 0.72 + Math.sin(t * 1.8) * 0.05;
    }
  });

  return (
    <group ref={groupRef} rotation={[0.52, -0.3, 0.12]} scale={0.9}>
      {/* Butter Yellow Lower Tile */}
      <RoundedBox args={[1.65, 0.34, 1.65]} radius={0.14} smoothness={4} position={[-0.48, -0.22, 0.38]} castShadow>
        <meshPhysicalMaterial color="#F4D76B" roughness={0.25} clearcoat={0.5} clearcoatRoughness={0.2} />
      </RoundedBox>

      {/* Sage Olive Mid Tile */}
      <RoundedBox args={[1.65, 0.34, 1.65]} radius={0.14} smoothness={4} position={[0.64, -0.12, -0.14]} castShadow>
        <meshPhysicalMaterial color="#777B52" roughness={0.32} clearcoat={0.45} clearcoatRoughness={0.22} />
      </RoundedBox>

      {/* Cream Hero Top Tile with AI ✦ */}
      <group position={[0.04, 0.26, -0.08]}>
        <RoundedBox args={[1.76, 0.4, 1.76]} radius={0.15} smoothness={4} castShadow>
          <meshPhysicalMaterial color="#FFF9EC" roughness={0.24} clearcoat={0.4} clearcoatRoughness={0.2} />
        </RoundedBox>
        <mesh position={[0, 0.204, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.56, 1.56]} />
          <meshStandardMaterial map={aiTex || undefined} roughness={0.28} />
        </mesh>
      </group>

      {/* Orbiting Micro Gold Sparkle Diamonds */}
      <group ref={sparkRef} position={[0.05, 0.72, -0.05]}>
        {[
          [0.95, 0, 0.35],
          [-0.85, 0.12, -0.55],
          [0.2, 0.2, -0.95],
        ].map(([sx, sy, sz], i) => (
          <mesh key={i} position={[sx, sy, sz]} rotation={[0.4, 0.7, 0.2]}>
            <octahedronGeometry args={[0.08, 0]} />
            <meshStandardMaterial color="#F4D76B" emissive="#F4D76B" emissiveIntensity={0.25} roughness={0.2} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

export const AiTilesScene: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();
  return (
    <Safe3DContainer
      className="w-full h-[300px] sm:h-[360px]"
      fallback={
        <div className="w-full h-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 flex items-center justify-center">
          <div className="w-40 h-40 rounded-3xl bg-[#FFF8E8] border-2 border-[#E7E0D0] shadow-xl flex items-center justify-center font-bold text-4xl text-[#191A16]">
            AI <span className="text-[#F4D76B] ml-1">✦</span>
          </div>
        </div>
      }
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 0.68, 4.4], fov: 37 }} gl={{ alpha: true, antialias: true }}>
        <StudioLighting />
        <AiTilesRig reducedMotion={reducedMotion} />
        <ContactShadows position={[0, -0.95, 0]} opacity={0.28} scale={5.5} blur={2.4} far={2.5} color="#191A16" />
      </Canvas>
    </Safe3DContainer>
  );
};
