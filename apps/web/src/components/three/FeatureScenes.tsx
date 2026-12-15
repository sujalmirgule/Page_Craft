import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  Safe3DContainer,
  StudioLighting,
  usePrefersReducedMotion,
  useTravertineMaterialProps,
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

  ctx.strokeStyle = '#777B52';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(48, 96, 360, 175);
  ctx.setLineDash([]);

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

  roundRect(ctx, 48, 304, 170, 46, 23);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Publish  ↗', 88, 333);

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
    pointerRef.current.position.x = 0.68 + Math.sin(t * 1.35) * 0.12;
    pointerRef.current.position.y = -0.22 + Math.cos(t * 1.15) * 0.08;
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
      <RoundedBox args={[2.4, 1.6, 0.055]} radius={0.11} position={[-0.48, 0.2, -0.58]} rotation={[0, 0.05, 0.04]} castShadow>
        <meshStandardMaterial color="#F4D76B" roughness={0.34} metalness={0.05} />
      </RoundedBox>

      <group position={[-0.12, 0.06, -0.18]}>
        <RoundedBox args={[2.42, 1.62, 0.055]} radius={0.11} castShadow>
          <meshStandardMaterial color="#777B52" roughness={0.38} />
        </RoundedBox>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[2.24, 1.46]} />
          <meshStandardMaterial map={gridTex || undefined} roughness={0.45} />
        </mesh>
      </group>

      <group position={[0.26, -0.1, 0.24]}>
        <RoundedBox args={[2.46, 1.66, 0.06]} radius={0.11} castShadow receiveShadow>
          <meshStandardMaterial color="#FFFDF7" roughness={0.28} />
        </RoundedBox>
        <mesh position={[0, 0, 0.033]}>
          <planeGeometry args={[2.3, 1.52]} />
          <meshStandardMaterial map={frontTex || undefined} roughness={0.24} />
        </mesh>
      </group>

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
          <p className="font-editorial text-2xl text-[#191A16]">Visual Block Studio</p>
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
 * Feature Scene B: Rich AI Creative Workspace (Central AI Monolith + Emerging Sections)
 * ============================================================================ */
function createGeneratedLayoutTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, 512, 360);
  ctx.fillStyle = '#777B52';
  roundRect(ctx, 28, 28, 128, 32, 16);
  ctx.fill();
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AI Layout ✦', 46, 50);

  ctx.fillStyle = '#191A16';
  ctx.font = '700 36px Georgia, serif';
  ctx.fillText('Generated Hero', 28, 114);
  ctx.fillStyle = '#4D4F40';
  ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Crafted bio, responsive grid & SEO.', 28, 152);

  roundRect(ctx, 28, 190, 456, 130, 18);
  ctx.fillStyle = '#EFE5D1';
  ctx.fill();
  roundRect(ctx, 48, 212, 180, 44, 22);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Apply Draft ↗', 76, 240);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAiCoreFaceTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFF9EC';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#E7E0D0';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.fillStyle = '#191A16';
  ctx.font = '700 168px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AI', 102, 314);

  ctx.fillStyle = '#F4D76B';
  ctx.beginPath();
  const cx = 374;
  const cy = 205;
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

function createSuggestionChipTexture(label: string, accent: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, 360, 120);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(46, 60, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(label, 84, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const AiWorkspaceRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const floatCardsRef = useRef<THREE.Group>(null);
  const stoneProps = useTravertineMaterialProps();
  const layoutTex = useMemo(() => createGeneratedLayoutTexture(), []);
  const aiCoreTex = useMemo(() => createAiCoreFaceTexture(), []);
  const seoChipTex = useMemo(() => createSuggestionChipTexture('SEO Tags ✦', '#777B52'), []);
  const bioChipTex = useMemo(() => createSuggestionChipTexture('Bio Rewrite', '#F4D76B'), []);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current || !floatCardsRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, -0.2 + state.pointer.x * 0.14, 0.06);
    floatCardsRef.current.position.y = Math.sin(t * 1.15) * 0.06;
  });

  return (
    <group ref={groupRef} position={[0, -0.18, 0]} scale={0.9}>
      {/* Grounded Travertine Base Plinth */}
      <mesh position={[0, -0.58, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.58, 1.66, 0.16, 48]} />
        <meshStandardMaterial {...stoneProps} color="#EFE5D0" />
      </mesh>

      {/* Central Beveled AI Engine Core Keycap Standing at Angle */}
      <group position={[-0.55, 0.08, 0.25]} rotation={[0.14, 0.36, -0.06]}>
        <RoundedBox args={[1.18, 1.18, 0.34]} radius={0.14} smoothness={4} castShadow receiveShadow>
          <meshPhysicalMaterial color="#FFF9EC" roughness={0.26} clearcoat={0.45} clearcoatRoughness={0.2} />
        </RoundedBox>
        <mesh position={[0, 0, 0.175]}>
          <planeGeometry args={[1.02, 1.02]} />
          <meshStandardMaterial map={aiCoreTex || undefined} roughness={0.28} />
        </mesh>
      </group>

      {/* Emerging Layered Website Section & Contextual AI Suggestion Cards */}
      <group ref={floatCardsRef}>
        {/* Generated Editorial Website Section Card */}
        <group position={[0.62, 0.26, -0.12]} rotation={[-0.04, -0.24, 0.02]}>
          <RoundedBox args={[1.82, 1.28, 0.06]} radius={0.1} smoothness={4} castShadow>
            <meshStandardMaterial color="#FFFDF7" roughness={0.28} />
          </RoundedBox>
          <mesh position={[0, 0, 0.034]}>
            <planeGeometry args={[1.7, 1.18]} />
            <meshStandardMaterial map={layoutTex || undefined} roughness={0.26} />
          </mesh>
        </group>

        {/* Secondary Butter Yellow Theme Output Card Backing */}
        <RoundedBox
          args={[1.55, 1.08, 0.05]}
          radius={0.1}
          position={[0.78, 0.08, -0.42]}
          rotation={[0, -0.28, -0.04]}
          castShadow
        >
          <meshStandardMaterial color="#F4D76B" roughness={0.32} />
        </RoundedBox>

        {/* Floating SEO Tags Pill */}
        <group position={[-0.45, 0.92, -0.15]} rotation={[0.05, 0.18, 0]}>
          <RoundedBox args={[1.06, 0.36, 0.05]} radius={0.09} castShadow>
            <meshStandardMaterial color="#FFFDF7" roughness={0.3} />
          </RoundedBox>
          <mesh position={[0, 0, 0.028]}>
            <planeGeometry args={[0.98, 0.31]} />
            <meshStandardMaterial map={seoChipTex || undefined} roughness={0.3} />
          </mesh>
        </group>

        {/* Floating Bio Rewrite Pill */}
        <group position={[0.95, -0.3, 0.42]} rotation={[-0.08, -0.22, 0]}>
          <RoundedBox args={[1.06, 0.36, 0.05]} radius={0.09} castShadow>
            <meshStandardMaterial color="#FFFDF7" roughness={0.3} />
          </RoundedBox>
          <mesh position={[0, 0, 0.028]}>
            <planeGeometry args={[0.98, 0.31]} />
            <meshStandardMaterial map={bioChipTex || undefined} roughness={0.3} />
          </mesh>
        </group>

        {/* Subtle Architectural Olive Sphere Accent Grounded on Plinth */}
        <mesh position={[-1.08, -0.34, 0.65]} castShadow>
          <sphereGeometry args={[0.17, 28, 28]} />
          <meshStandardMaterial color="#777B52" roughness={0.42} />
        </mesh>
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
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0.15, 0.52, 4.45], fov: 36 }} gl={{ alpha: true, antialias: true }}>
        <StudioLighting />
        <AiWorkspaceRig reducedMotion={reducedMotion} />
        <ContactShadows position={[0, -0.78, 0]} opacity={0.3} scale={6} blur={2.4} far={2.4} color="#191A16" />
      </Canvas>
    </Safe3DContainer>
  );
};
