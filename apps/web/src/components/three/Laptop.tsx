import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';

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

/**
 * Creates a high-resolution CanvasTexture drawing a realistic Pagecraft Visual Editor UI:
 * Top toolbar, left block icon rail, live Light Editorial site canvas with arch visual
 * and "Your Website Here" selected with real bounding box handles, and right inspector.
 */
function createEditorScreenTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 1280;
  const H = 800;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base chrome backdrop (#191A16 Ink Black)
  ctx.fillStyle = '#191A16';
  ctx.fillRect(0, 0, W, H);

  // Top Editor Toolbar
  ctx.fillStyle = '#22241F';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = '#33362E';
  ctx.fillRect(0, 55, W, 1);

  // Window traffic dots
  ['#E87461', '#F4D76B', '#777B52'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(28 + i * 20, 28, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Toolbar breadcrumb & title
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Pagecraft Studio', 105, 34);
  ctx.fillStyle = '#9EA18B';
  ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Portfolio  /  Home Page  ·  Saved', 278, 33);

  // Breakpoint pills & Publish CTA inside toolbar
  roundRect(ctx, W - 265, 13, 96, 30, 15);
  ctx.fillStyle = '#2F322B';
  ctx.fill();
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Preview', W - 241, 33);

  roundRect(ctx, W - 155, 13, 125, 30, 15);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Publish  ↗', W - 127, 33);

  // Left Tool Rail (#22241F)
  ctx.fillStyle = '#22241F';
  ctx.fillRect(0, 56, 72, H - 56);
  ctx.fillStyle = '#33362E';
  ctx.fillRect(71, 56, 1, H - 56);

  const toolIcons = ['+', 'L', 'T', 'B', 'P', 'AI'];
  toolIcons.forEach((lbl, idx) => {
    const y = 84 + idx * 62;
    roundRect(ctx, 16, y, 40, 40, 10);
    ctx.fillStyle = idx === 0 ? '#F4D76B' : '#2C2F28';
    ctx.fill();
    ctx.fillStyle = idx === 0 ? '#191A16' : '#E7E0D0';
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(lbl, idx === 5 ? 29 : 31, y + 25);
  });

  // Main Light Editorial Website Canvas Surface (#FFF8E8)
  const canvasX = 110;
  const canvasY = 84;
  const canvasW = 870;
  const canvasH = 682;
  roundRect(ctx, canvasX, canvasY, canvasW, canvasH, 20);
  ctx.fillStyle = '#FFF8E8';
  ctx.fill();

  // Inner Navbar inside website canvas
  ctx.fillStyle = '#191A16';
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ATELIER', canvasX + 34, canvasY + 42);
  ctx.fillStyle = '#777B52';
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Work    About    Notes    Contact', canvasX + 380, canvasY + 42);

  // Selection Bounding Box around Editable Hero Headline ("Your Website Here")
  const boxX = canvasX + 32;
  const boxY = canvasY + 128;
  const boxW = 355;
  const boxH = 195;
  ctx.strokeStyle = '#777B52';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(boxX, boxY, boxW, boxH);
  ctx.setLineDash([]);

  // Selection handles
  [
    [boxX, boxY],
    [boxX + boxW, boxY],
    [boxX, boxY + boxH],
    [boxX + boxW, boxY + boxH],
  ].forEach(([hx, hy]) => {
    ctx.fillStyle = '#F4D76B';
    ctx.fillRect(hx - 5, hy - 5, 10, 10);
    ctx.strokeStyle = '#191A16';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(hx - 5, hy - 5, 10, 10);
  });

  // Small tag on bounding box
  roundRect(ctx, boxX, boxY - 26, 128, 22, 6);
  ctx.fillStyle = '#191A16';
  ctx.fill();
  ctx.fillStyle = '#F4D76B';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Hero · Selected', boxX + 12, boxY - 11);

  // Headline inside selection
  ctx.fillStyle = '#191A16';
  ctx.font = '600 58px Georgia, serif';
  ctx.fillText('Your', boxX + 16, boxY + 62);
  ctx.fillText('Website', boxX + 16, boxY + 124);
  ctx.fillText('Here.', boxX + 16, boxY + 182);

  ctx.fillStyle = '#5D5F4D';
  ctx.font = '400 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Editorial stories & interactive systems.', canvasX + 42, canvasY + 365);

  // Website CTA button
  roundRect(ctx, canvasX + 42, canvasY + 392, 165, 42, 21);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Explore Work  ↗', canvasX + 68, canvasY + 418);

  // Arch architectural graphic inside the website preview (right half of canvas)
  const archX = canvasX + 440;
  const archY = canvasY + 95;
  const archW = 390;
  const archH = 540;
  roundRect(ctx, archX, archY, archW, archH, 24);
  const skyGrad = ctx.createLinearGradient(archX, archY, archX, archY + archH);
  skyGrad.addColorStop(0, '#F5E7C6');
  skyGrad.addColorStop(1, '#E7DEC8');
  ctx.fillStyle = skyGrad;
  ctx.fill();

  // Inner arch sky window
  ctx.save();
  ctx.beginPath();
  ctx.arc(archX + archW / 2, archY + 230, 125, Math.PI, 0);
  ctx.lineTo(archX + archW / 2 + 125, archY + archH);
  ctx.lineTo(archX + archW / 2 - 125, archY + archH);
  ctx.closePath();
  const winGrad = ctx.createLinearGradient(0, archY + 100, 0, archY + archH);
  winGrad.addColorStop(0, '#D4DFEB');
  winGrad.addColorStop(1, '#F7EBD1');
  ctx.fillStyle = winGrad;
  ctx.fill();
  ctx.lineWidth = 22;
  ctx.strokeStyle = '#EFE3C8';
  ctx.stroke();
  ctx.restore();

  // Stepped podium bars inside website canvas
  ctx.fillStyle = '#DED2B8';
  ctx.fillRect(archX + 60, archY + 445, 270, 26);
  ctx.fillStyle = '#777B52';
  roundRect(ctx, archX + 100, archY + 415, 110, 26, 8);
  ctx.fill();

  // Bottom thumbnails row in website preview
  [0, 1, 2].forEach((i) => {
    const cx = canvasX + 42 + i * 124;
    const cy = canvasY + 490;
    roundRect(ctx, cx, cy, 110, 130, 14);
    ctx.fillStyle = i === 1 ? '#777B52' : '#EFE7D4';
    ctx.fill();
  });

  // Right Inspector Drawer (#22241F)
  const inspX = 1004;
  roundRect(ctx, inspX, 84, 248, 682, 16);
  ctx.fillStyle = '#22241F';
  ctx.fill();
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Inspector', inspX + 20, 120);

  ['Typography', 'Spacing', 'Palette', 'Responsive'].forEach((sec, idx) => {
    const sy = 152 + idx * 86;
    roundRect(ctx, inspX + 16, sy, 216, 68, 10);
    ctx.fillStyle = '#2C2F28';
    ctx.fill();
    ctx.fillStyle = '#9EA18B';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sec, inspX + 28, sy + 24);
    ctx.fillStyle = idx === 2 ? '#F4D76B' : '#FFF8E8';
    roundRect(ctx, inspX + 28, sy + 36, idx === 2 ? 120 : 170, 14, 6);
    ctx.fill();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Generates crisp CanvasTexture for the detached 3D floating "AI Assistant ✨" card.
 */
function createAiCardTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 520;
  const H = 400;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFF9EC';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#E7E0D0';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Header
  ctx.fillStyle = '#191A16';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AI Assistant  ✦', 40, 74);

  // Divider
  ctx.fillStyle = '#E7E0D0';
  ctx.fillRect(40, 102, W - 80, 2);

  // Prompt suggestion box
  roundRect(ctx, 40, 126, W - 80, 124, 18);
  ctx.fillStyle = '#F7F0DE';
  ctx.fill();
  ctx.fillStyle = '#4B4C41';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Turn your idea into a', 62, 174);
  ctx.fillText('complete editorial portfolio.', 62, 208);

  // Butter Yellow Generate button
  roundRect(ctx, 40, 282, W - 80, 76, 20);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('⚡ Generate Section  ↗', 98, 330);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export const HeroLaptopModel: React.FC = () => {
  const screenTexture = useMemo(() => createEditorScreenTexture(), []);
  const aiCardTexture = useMemo(() => createAiCardTexture(), []);

  return (
    <group position={[0.1, -0.58, 0.25]} rotation={[0.04, -0.24, 0]}>
      {/* Laptop Aluminum Base Chassis */}
      <RoundedBox args={[3.25, 0.11, 2.15]} radius={0.05} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color="#DFDDD5" metalness={0.62} roughness={0.3} />
      </RoundedBox>

      {/* Recessed Keyboard Well */}
      <RoundedBox
        args={[2.75, 0.02, 1.05]}
        radius={0.02}
        position={[0, 0.055, -0.3]}
        receiveShadow
      >
        <meshStandardMaterial color="#C8C4B8" metalness={0.35} roughness={0.55} />
      </RoundedBox>

      {/* Stylized Key Rows */}
      {[0, 1, 2, 3].map((row) => (
        <mesh key={row} position={[0, 0.068, -0.66 + row * 0.22]} castShadow>
          <boxGeometry args={[2.55, 0.015, 0.14]} />
          <meshStandardMaterial color="#23241F" roughness={0.7} />
        </mesh>
      ))}

      {/* Subtle Force-Touch Trackpad */}
      <RoundedBox args={[1.05, 0.01, 0.62]} radius={0.02} position={[0, 0.056, 0.56]}>
        <meshStandardMaterial color="#D5D0C3" metalness={0.4} roughness={0.35} />
      </RoundedBox>

      {/* Display Lid Assembly (pivoted at rear hinge) */}
      <group position={[0, 0.06, -1.03]} rotation={[-0.22, 0, 0]}>
        {/* Outer Aluminum Lid Shell */}
        <RoundedBox
          args={[3.22, 2.08, 0.07]}
          radius={0.04}
          smoothness={4}
          position={[0, 1.05, 0]}
          castShadow
        >
          <meshStandardMaterial color="#191A16" metalness={0.55} roughness={0.32} />
        </RoundedBox>

        {/* Active Illuminated Pagecraft Editor Screen */}
        <mesh position={[0, 1.05, 0.039]}>
          <planeGeometry args={[3.04, 1.9]} />
          <meshStandardMaterial
            map={screenTexture || undefined}
            emissive="#FFF8E8"
            emissiveMap={screenTexture || undefined}
            emissiveIntensity={0.22}
            roughness={0.18}
            metalness={0.05}
          />
        </mesh>

        {/* Webcam dot */}
        <mesh position={[0, 2.04, 0.04]}>
          <sphereGeometry args={[0.018, 12, 12]} />
          <meshStandardMaterial color="#4A4D3E" metalness={0.8} roughness={0.2} />
        </mesh>

        {/* Detached Floating 3D "AI Assistant ✨" Panel beside Screen */}
        <group position={[1.48, 0.88, 0.34]} rotation={[0.04, -0.22, 0.02]}>
          <RoundedBox args={[1.22, 0.94, 0.045]} radius={0.05} smoothness={4} castShadow>
            <meshStandardMaterial color="#FFF9EC" roughness={0.35} metalness={0.06} />
          </RoundedBox>
          <mesh position={[0, 0, 0.025]}>
            <planeGeometry args={[1.16, 0.88]} />
            <meshStandardMaterial
              map={aiCardTexture || undefined}
              roughness={0.35}
              metalness={0.02}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
};
