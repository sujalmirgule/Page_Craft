import React, { useEffect, useMemo, useRef, useState } from 'react';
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

/* ============================================================================
 * Feature Scene A: Powerful Visual Editing Experience
 * ============================================================================ */
function createFrontEditorPanelTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 960;
  const H = 640;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Ivory studio window surface
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, W, H);

  // Top studio app chrome
  ctx.fillStyle = '#EFE7D4';
  ctx.fillRect(0, 0, W, 68);
  ctx.fillStyle = '#DED5BF';
  ctx.fillRect(0, 67, W, 2);

  ['#777B52', '#F4D76B', '#191A16'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(34 + i * 24, 34, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  // Document Breadcrumb Pill
  roundRect(ctx, 114, 17, 250, 34, 10);
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Home / Hero  ·  Saved', 134, 39);

  // Viewport Breakpoint Pill Group
  roundRect(ctx, 435, 17, 168, 34, 10);
  ctx.fillStyle = '#E3DAC4';
  ctx.fill();
  roundRect(ctx, 440, 21, 78, 26, 7);
  ctx.fillStyle = '#191A16';
  ctx.fill();
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Desktop', 453, 39);
  ctx.fillStyle = '#5D5F4D';
  ctx.fillText('Tablet', 536, 39);

  // Top-right Publish pill
  roundRect(ctx, W - 154, 16, 126, 36, 18);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Publish  ↗', W - 130, 39);

  // Left Compact Block Library Strip
  ctx.fillStyle = '#F5EFE0';
  ctx.fillRect(0, 69, 152, H - 69);
  ctx.fillStyle = '#E5DCC6';
  ctx.fillRect(151, 69, 2, H - 69);

  ctx.fillStyle = '#777B52';
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('BLOCKS', 24, 102);

  ['Hero', 'About', 'Projects', 'Skills', 'Contact'].forEach((item, idx) => {
    const by = 118 + idx * 52;
    roundRect(ctx, 18, by, 116, 40, 10);
    ctx.fillStyle = idx === 0 ? '#191A16' : '#FFFDF7';
    ctx.fill();
    if (idx !== 0) {
      ctx.strokeStyle = '#E2D9C5';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = idx === 0 ? '#FFF8E8' : '#3E4035';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(item, 34, by + 25);
  });

  // Main Website Canvas Framing
  const cX = 182;
  const cY = 92;
  const cW = 748;
  const cH = 516;
  roundRect(ctx, cX, cY, cW, cH, 18);
  ctx.fillStyle = '#FFF8E8';
  ctx.fill();
  ctx.strokeStyle = '#E6DEC9';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Mini Website Navbar
  ctx.fillStyle = '#191A16';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ATELIER STUDIO', cX + 28, cY + 38);
  ctx.fillStyle = '#777B52';
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Work    About    Journal', cX + 498, cY + 38);
  ctx.fillStyle = '#E7E0D0';
  ctx.fillRect(cX + 28, cY + 52, cW - 56, 1.5);

  // Selected Hero Block Floating Tag & Dashed Bounding Box
  roundRect(ctx, cX + 28, cY + 72, 168, 24, 6);
  ctx.fillStyle = '#777B52';
  ctx.fill();
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('HERO BLOCK  ·  EDIT', cX + 40, cY + 88);

  const selX = cX + 28;
  const selY = cY + 100;
  const selW = 408;
  const selH = 192;
  ctx.strokeStyle = '#777B52';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(selX, selY, selW, selH);
  ctx.setLineDash([]);

  [
    [selX, selY],
    [selX + selW, selY],
    [selX, selY + selH],
    [selX + selW, selY + selH],
  ].forEach(([hx, hy]) => {
    ctx.fillStyle = '#F4D76B';
    ctx.fillRect(hx - 6, hy - 6, 12, 12);
    ctx.strokeStyle = '#191A16';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(hx - 6, hy - 6, 12, 12);
  });

  // Hero Serif Copy
  ctx.fillStyle = '#191A16';
  ctx.font = '600 44px Georgia, serif';
  ctx.fillText('Studio Visuals', selX + 18, selY + 62);
  ctx.fillText('Designed Live', selX + 18, selY + 114);
  ctx.fillStyle = '#5B5D4C';
  ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Structured blocks, themes & live preview.', selX + 18, selY + 158);

  // Explore CTA inside Preview Website
  roundRect(ctx, selX, cY + 314, 152, 42, 21);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Explore Work ↗', selX + 24, cY + 340);

  // Architectural Preview Card on Right Half of Website Canvas
  const imgX = cX + 462;
  const imgY = cY + 86;
  const imgW = 256;
  const imgH = 290;
  roundRect(ctx, imgX, imgY, imgW, imgH, 20);
  const stoneBg = ctx.createLinearGradient(imgX, imgY, imgX, imgY + imgH);
  stoneBg.addColorStop(0, '#F3E4C2');
  stoneBg.addColorStop(1, '#E2D4B4');
  ctx.fillStyle = stoneBg;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(imgX + imgW / 2, imgY + 140, 76, Math.PI, 0);
  ctx.lineTo(imgX + imgW / 2 + 76, imgY + imgH);
  ctx.lineTo(imgX + imgW / 2 - 76, imgY + imgH);
  ctx.closePath();
  const skyGrad = ctx.createLinearGradient(0, imgY + 60, 0, imgY + imgH);
  skyGrad.addColorStop(0, '#CFE0ED');
  skyGrad.addColorStop(1, '#F6ECD4');
  ctx.fillStyle = skyGrad;
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#777B52';
  ctx.stroke();
  ctx.restore();

  // Bottom 2 Portfolio Showcase Thumbnails in Website Preview
  [0, 1].forEach((idx) => {
    const px = cX + 28 + idx * 346;
    const py = cY + 402;
    roundRect(ctx, px, py, 326, 92, 14);
    ctx.fillStyle = idx === 0 ? '#EFE5CF' : '#777B52';
    ctx.fill();
    ctx.fillStyle = idx === 0 ? '#191A16' : '#FFF8E8';
    ctx.font = '600 15px Georgia, serif';
    ctx.fillText(idx === 0 ? 'Architecture Monograph' : 'Modular Grid System', px + 18, py + 36);
    roundRect(ctx, px + 18, py + 52, 118, 18, 9);
    ctx.fillStyle = idx === 0 ? '#D9CCB0' : 'rgba(255,248,232,0.28)';
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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
  for (let x = 44; x < W - 32; x += 54) {
    ctx.strokeRect(x, 64, 38, H - 96);
  }
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('12-Column Responsive Grid', 44, 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createYellowTokensPanelTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 720;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#F4D76B';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#191A16';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Design Tokens  ·  Editorial Serif', 42, 46);

  ['#FFF8E8', '#777B52', '#191A16', '#E7E0D0'].forEach((sw, i) => {
    roundRect(ctx, 42 + i * 74, 80, 56, 56, 14);
    ctx.fillStyle = sw;
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const VisualEditorRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const ref = useRef<THREE.Group>(null);
  const pointerRef = useRef<THREE.Group>(null);
  const frontTex = useMemo(() => createFrontEditorPanelTexture(), []);
  const gridTex = useMemo(() => createMiddleGridPanelTexture(), []);
  const yellowTex = useMemo(() => createYellowTokensPanelTexture(), []);

  useFrame((state) => {
    if (reducedMotion || !ref.current || !pointerRef.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.y = THREE.MathUtils.lerp(ref.current.rotation.y, 0.2 + state.pointer.x * 0.12, 0.06);
    ref.current.rotation.x = THREE.MathUtils.lerp(ref.current.rotation.x, -0.05 - state.pointer.y * 0.07, 0.06);
    pointerRef.current.position.x = 0.56 + Math.sin(t * 1.25) * 0.09;
    pointerRef.current.position.y = -0.14 + Math.cos(t * 1.05) * 0.06;
  });

  // Compact, proportional sculpted 3D cursor with crisp silhouette
  const cursorGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.21);
    s.lineTo(-0.105, -0.055);
    s.lineTo(-0.02, -0.025);
    s.lineTo(-0.036, -0.165);
    s.lineTo(0.032, -0.175);
    s.lineTo(0.048, -0.04);
    s.lineTo(0.13, -0.022);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, {
      depth: 0.026,
      bevelEnabled: true,
      bevelSize: 0.007,
      bevelThickness: 0.007,
    });
  }, []);

  return (
    <group ref={ref} rotation={[-0.05, 0.2, 0]} position={[0, 0.04, 0]}>
      {/* Rear Layer: Butter Yellow Theme Tokens */}
      <group position={[-0.5, 0.22, -0.62]} rotation={[0, 0.06, 0.03]}>
        <RoundedBox args={[2.36, 1.56, 0.055]} radius={0.095} castShadow>
          <meshStandardMaterial color="#F4D76B" roughness={0.32} metalness={0.05} />
        </RoundedBox>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[2.22, 1.44]} />
          <meshStandardMaterial map={yellowTex || undefined} roughness={0.34} />
        </mesh>
      </group>

      {/* Middle Layer: Sage Olive 12-Column Responsive Grid */}
      <group position={[-0.12, 0.06, -0.18]}>
        <RoundedBox args={[2.4, 1.6, 0.055]} radius={0.095} castShadow>
          <meshStandardMaterial color="#777B52" roughness={0.36} />
        </RoundedBox>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[2.24, 1.46]} />
          <meshStandardMaterial map={gridTex || undefined} roughness={0.4} />
        </mesh>
      </group>

      {/* Front Window: Crisp Detailed Website Editor */}
      <group position={[0.28, -0.1, 0.28]}>
        <RoundedBox args={[2.48, 1.68, 0.064]} radius={0.095} castShadow receiveShadow>
          <meshStandardMaterial color="#E7E0D0" roughness={0.28} />
        </RoundedBox>
        <mesh position={[0, 0, 0.035]}>
          <planeGeometry args={[2.36, 1.57]} />
          <meshStandardMaterial map={frontTex || undefined} roughness={0.22} />
        </mesh>
      </group>

      {/* Compact Sculpted 3D Pointer Cursor with White Rim Edge */}
      <group ref={pointerRef} position={[0.56, -0.14, 0.44]} rotation={[0.08, -0.06, 0.34]}>
        <mesh geometry={cursorGeo} scale={1.13} position={[0, 0, -0.007]}>
          <meshStandardMaterial color="#FFFDF7" roughness={0.3} />
        </mesh>
        <mesh geometry={cursorGeo} castShadow>
          <meshStandardMaterial color="#191A16" roughness={0.22} metalness={0.25} />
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
        <ContactShadows position={[0, -1.16, 0]} opacity={0.3} scale={6.5} blur={2.4} far={2.5} color="#191A16" />
      </Canvas>
    </Safe3DContainer>
  );
};

/* ============================================================================
 * Feature Scene B: Rich High-Contrast Interactive AI Creative Workspace
 * ============================================================================ */
type AiPreviewMode = 'hero' | 'seo' | 'bio' | 'applied';

function createGeneratedLayoutTexture(mode: AiPreviewMode): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, 640, 440);

  // Subtle top Warm Stone header bar
  ctx.fillStyle = '#F5EFE0';
  ctx.fillRect(0, 0, 640, 62);
  ctx.fillStyle = '#E7E0D0';
  ctx.fillRect(0, 61, 640, 2);

  // Active mode status pill
  const pillColor = mode === 'applied' ? '#191A16' : mode === 'seo' ? '#777B52' : '#F4D76B';
  const pillText = mode === 'applied' || mode === 'seo' ? '#FFF8E8' : '#191A16';
  roundRect(ctx, 28, 16, 178, 30, 15);
  ctx.fillStyle = pillColor;
  ctx.fill();
  ctx.fillStyle = pillText;
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  const badgeLabel =
    mode === 'applied'
      ? 'Draft Applied  ✓'
      : mode === 'seo'
        ? 'SEO Metadata  ✦'
        : mode === 'bio'
          ? 'Bio Rewrite  ✦'
          : 'AI Hero Draft  ✦';
  ctx.fillText(badgeLabel, 46, 36);

  ctx.fillStyle = '#777B52';
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Pagecraft Preview', 486, 36);

  // Dynamic Title & Subtitle reflecting selected preview mode
  ctx.fillStyle = '#191A16';
  ctx.font = '700 38px Georgia, serif';
  const heading =
    mode === 'seo'
      ? 'Search-Ready Studio'
      : mode === 'bio'
        ? 'Crafted Designer Bio'
        : mode === 'applied'
          ? 'Published Draft Ready'
          : 'Generated Hero';
  ctx.fillText(heading, 30, 122);

  ctx.fillStyle = '#4D4F40';
  ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
  const sub =
    mode === 'seo'
      ? 'Title, OpenGraph & structured portfolio tags tuned.'
      : mode === 'bio'
        ? 'Crisp narrative tone tailored for architecture roles.'
        : mode === 'applied'
          ? 'Synced into Home Page canvas · Ready to publish.'
          : 'Structured headline, bio & responsive CTA block.';
  ctx.fillText(sub, 30, 160);

  // Highlighted Preview Block Card inside Suggestion Canvas
  roundRect(ctx, 30, 194, 580, 212, 18);
  ctx.fillStyle = mode === 'applied' ? '#EAE4D0' : '#F3E9D2';
  ctx.fill();
  ctx.strokeStyle = mode === 'applied' ? '#777B52' : '#DFD3B6';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Mini content lines & arch graphic
  roundRect(ctx, 52, 222, 280, 18, 9);
  ctx.fillStyle = '#191A16';
  ctx.fill();
  roundRect(ctx, 52, 254, 232, 13, 6);
  ctx.fillStyle = '#777B52';
  ctx.fill();
  roundRect(ctx, 52, 278, 196, 13, 6);
  ctx.fillStyle = '#9D9782';
  ctx.fill();

  // Apply Draft button
  roundRect(ctx, 52, 326, 192, 50, 25);
  ctx.fillStyle = mode === 'applied' ? '#777B52' : '#F4D76B';
  ctx.fill();
  ctx.fillStyle = mode === 'applied' ? '#FFF8E8' : '#191A16';
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(mode === 'applied' ? 'Draft Applied ✓' : 'Apply Draft ↗', 78, 357);

  // Right Thumbnail Window inside suggestion card
  roundRect(ctx, 412, 218, 174, 162, 14);
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(499, 304, 48, Math.PI, 0);
  ctx.lineTo(547, 380);
  ctx.lineTo(451, 380);
  ctx.closePath();
  ctx.fillStyle = '#D5E2EB';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#777B52';
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createAiCoreFaceTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // High-contrast Ink Black architectural face with Vanilla Cream AI mark & Butter Yellow accent
  ctx.fillStyle = '#191A16';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#777B52';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, 464, 464);

  // Subtle top studio label
  ctx.fillStyle = '#A9A696';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PAGECRAFT', 112, 96);

  ctx.fillStyle = '#FFF8E8';
  ctx.font = '700 164px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AI', 96, 326);

  ctx.fillStyle = '#F4D76B';
  ctx.beginPath();
  const cx = 374;
  const cy = 222;
  ctx.moveTo(cx, cy - 64);
  ctx.quadraticCurveTo(cx + 8, cy - 8, cx + 64, cy);
  ctx.quadraticCurveTo(cx + 8, cy + 8, cx, cy + 64);
  ctx.quadraticCurveTo(cx - 8, cy + 8, cx - 64, cy);
  ctx.quadraticCurveTo(cx - 8, cy - 8, cx, cy - 64);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSuggestionChipTexture(
  label: string,
  bgHex: string,
  textHex: string,
  dotHex: string
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 400, 128);
  ctx.fillStyle = dotHex;
  ctx.beginPath();
  ctx.arc(48, 64, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = textHex;
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(label, 86, 76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const AiWorkspaceRig: React.FC<{
  reducedMotion: boolean;
  mode: AiPreviewMode;
  onSelectMode: (m: AiPreviewMode) => void;
}> = ({ reducedMotion, mode, onSelectMode }) => {
  const groupRef = useRef<THREE.Group>(null);
  const floatCardsRef = useRef<THREE.Group>(null);
  const sparkleRef = useRef<THREE.Mesh>(null);
  const seoRef = useRef<THREE.Group>(null);
  const bioRef = useRef<THREE.Group>(null);
  const stoneProps = useTravertineMaterialProps();

  const layoutTex = useMemo(() => createGeneratedLayoutTexture(mode), [mode]);
  const aiCoreTex = useMemo(() => createAiCoreFaceTexture(), []);
  const seoChipTex = useMemo(
    () => createSuggestionChipTexture('SEO Tags ✦', '#777B52', '#FFF8E8', '#F4D76B'),
    []
  );
  const bioChipTex = useMemo(
    () => createSuggestionChipTexture('Bio Rewrite', '#F4D76B', '#191A16', '#191A16'),
    []
  );

  useEffect(() => {
    return () => {
      layoutTex?.dispose();
    };
  }, [layoutTex]);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current || !floatCardsRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      -0.18 + state.pointer.x * 0.13,
      0.06
    );
    floatCardsRef.current.position.y = Math.sin(t * 1.1) * 0.05;
    if (sparkleRef.current) {
      sparkleRef.current.rotation.y = t * 0.9;
      sparkleRef.current.position.y = 0.8 + Math.sin(t * 1.8) * 0.04;
    }
    if (seoRef.current) {
      const targetScale = mode === 'seo' ? 1.08 : 1;
      seoRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
    }
    if (bioRef.current) {
      const targetScale = mode === 'bio' ? 1.08 : 1;
      bioRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.16, 0]} scale={0.9}>
      {/* Two-Tier Grounded Warm Stone Plinth with Sage Olive Inlay Ring */}
      <mesh position={[0, -0.62, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.64, 1.72, 0.14, 48]} />
        <meshStandardMaterial {...stoneProps} color="#DFD4BA" />
      </mesh>
      <mesh position={[0, -0.52, 0]} receiveShadow>
        <cylinderGeometry args={[1.44, 1.48, 0.07, 48]} />
        <meshStandardMaterial {...stoneProps} color="#ECE3CE" />
      </mesh>
      <mesh position={[0, -0.483, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.32, 1.38, 48]} />
        <meshStandardMaterial color="#777B52" roughness={0.45} />
      </mesh>

      {/* Sculptural Ink-Black Central AI Studio Monolith + Gold Trim Backing */}
      <group
        position={[-0.72, 0.08, 0.28]}
        rotation={[0.14, 0.34, -0.04]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectMode('hero');
        }}
      >
        <RoundedBox args={[1.18, 1.18, 0.32]} radius={0.14} smoothness={4} castShadow receiveShadow>
          <meshPhysicalMaterial
            color="#191A16"
            roughness={0.26}
            metalness={0.22}
            clearcoat={0.48}
            clearcoatRoughness={0.18}
          />
        </RoundedBox>
        {/* Butter Yellow Trim Backing Collar */}
        <RoundedBox args={[1.22, 1.22, 0.06]} radius={0.15} position={[0, 0, -0.14]}>
          <meshStandardMaterial color="#F4D76B" roughness={0.34} metalness={0.15} />
        </RoundedBox>
        <mesh position={[0, 0, 0.166]}>
          <planeGeometry args={[1.02, 1.02]} />
          <meshStandardMaterial map={aiCoreTex || undefined} roughness={0.28} />
        </mesh>
      </group>

      {/* Orbiting Butter Gold 3D Sparkle Diamond */}
      <mesh ref={sparkleRef} position={[-1.08, 0.78, 0.36]} rotation={[0.4, 0.6, 0.2]} castShadow>
        <octahedronGeometry args={[0.11, 0]} />
        <meshStandardMaterial color="#F4D76B" roughness={0.22} metalness={0.35} />
      </mesh>

      {/* Emerging Layered Website Section & Contextual Suggestion Chips */}
      <group ref={floatCardsRef}>
        {/* Front Generated Website Draft Card (clickable to preview Apply Draft) */}
        <group
          position={[0.76, 0.24, -0.05]}
          rotation={[-0.04, -0.22, 0.02]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectMode(mode === 'applied' ? 'hero' : 'applied');
          }}
        >
          <RoundedBox args={[1.88, 1.32, 0.065]} radius={0.1} smoothness={4} castShadow>
            <meshStandardMaterial color={mode === 'applied' ? '#777B52' : '#E7E0D0'} roughness={0.28} />
          </RoundedBox>
          <mesh position={[0, 0, 0.036]}>
            <planeGeometry args={[1.76, 1.21]} />
            <meshStandardMaterial map={layoutTex || undefined} roughness={0.24} />
          </mesh>
        </group>

        {/* Secondary Sage Olive Structural Backing Plate */}
        <RoundedBox
          args={[1.66, 1.16, 0.05]}
          radius={0.1}
          position={[0.94, 0.12, -0.32]}
          rotation={[0, -0.25, -0.02]}
          castShadow
        >
          <meshStandardMaterial color="#777B52" roughness={0.38} />
        </RoundedBox>

        {/* Tertiary Butter Yellow Accent Layer Backing */}
        <RoundedBox
          args={[1.48, 1.02, 0.045]}
          radius={0.1}
          position={[1.1, -0.02, -0.56]}
          rotation={[0, -0.28, -0.05]}
          castShadow
        >
          <meshStandardMaterial color="#F4D76B" roughness={0.34} />
        </RoundedBox>

        {/* Interactive Floating SEO Tags Pill (Sage Olive) */}
        <group
          ref={seoRef}
          position={[-0.36, 0.96, -0.08]}
          rotation={[0.05, 0.18, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectMode('seo');
          }}
        >
          <RoundedBox args={[1.12, 0.36, 0.055]} radius={0.09} castShadow>
            <meshStandardMaterial color="#777B52" roughness={0.32} />
          </RoundedBox>
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[1.04, 0.31]} />
            <meshStandardMaterial map={seoChipTex || undefined} roughness={0.3} />
          </mesh>
        </group>

        {/* Interactive Floating Bio Rewrite Pill (Butter Yellow) */}
        <group
          ref={bioRef}
          position={[0.94, -0.32, 0.42]}
          rotation={[-0.08, -0.22, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onSelectMode('bio');
          }}
        >
          <RoundedBox args={[1.12, 0.36, 0.055]} radius={0.09} castShadow>
            <meshStandardMaterial color="#F4D76B" roughness={0.3} />
          </RoundedBox>
          <mesh position={[0, 0, 0.03]}>
            <planeGeometry args={[1.04, 0.31]} />
            <meshStandardMaterial map={bioChipTex || undefined} roughness={0.28} />
          </mesh>
        </group>

        {/* Grounded Dark Ink & Olive Studio Weight Accent */}
        <mesh position={[-1.12, -0.32, 0.62]} castShadow>
          <sphereGeometry args={[0.15, 28, 28]} />
          <meshStandardMaterial color="#777B52" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
};

const AI_PREVIEW_TABS: Array<{ id: AiPreviewMode; label: string }> = [
  { id: 'hero', label: 'Hero Draft' },
  { id: 'seo', label: 'SEO Tags' },
  { id: 'bio', label: 'Bio Rewrite' },
  { id: 'applied', label: 'Apply Draft' },
];

export const AiTilesScene: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();
  const [previewMode, setPreviewMode] = useState<AiPreviewMode>('hero');

  return (
    <div className="space-y-3">
      <Safe3DContainer
        className="w-full h-[300px] sm:h-[360px]"
        fallback={
          <div className="w-full h-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 flex items-center justify-center">
            <div className="w-40 h-40 rounded-3xl bg-[#191A16] border-2 border-[#777B52] shadow-xl flex items-center justify-center font-bold text-4xl text-[#FFF8E8]">
              AI <span className="text-[#F4D76B] ml-1">✦</span>
            </div>
          </div>
        }
      >
        <Canvas shadows dpr={[1, 2]} camera={{ position: [0.15, 0.52, 4.45], fov: 36 }} gl={{ alpha: true, antialias: true }}>
          <StudioLighting />
          <AiWorkspaceRig
            reducedMotion={reducedMotion}
            mode={previewMode}
            onSelectMode={setPreviewMode}
          />
          <ContactShadows position={[0, -0.78, 0]} opacity={0.34} scale={6} blur={2.4} far={2.4} color="#191A16" />
        </Canvas>
      </Safe3DContainer>

      {/* Subtle Honest Visual Workspace Preview Controls */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 px-2">
        <span className="text-[11px] font-medium text-[#615F52] mr-1">
          Interactive 3D preview:
        </span>
        {AI_PREVIEW_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPreviewMode(tab.id)}
            aria-pressed={previewMode === tab.id}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors border ${
              previewMode === tab.id
                ? 'bg-[#191A16] text-[#F4D76B] border-[#191A16]'
                : 'bg-[#FFFDF7] text-[#3D3C34] border-[#E7E0D0] hover:border-[#777B52]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
};
