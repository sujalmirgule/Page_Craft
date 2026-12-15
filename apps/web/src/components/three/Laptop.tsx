import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';

function roundRectPath(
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
 * Generates a crisp 1920x1200 CanvasTexture depicting the real Pagecraft Visual Editor
 * inside the 3D laptop display — top toolbar, left block/tool rail, live Light Editorial
 * website canvas with selected Hero boundaries + floating contextual formatting bar,
 * and an integrated docked AI Assistant panel.
 */
function createPagecraftEditorTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const W = 1920;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Crisp studio frame (#191A16 Ink Black)
  ctx.fillStyle = '#191A16';
  ctx.fillRect(0, 0, W, H);

  // ------------------------------------------------------------------
  // 1. TOP STUDIO TOOLBAR
  // ------------------------------------------------------------------
  ctx.fillStyle = '#21221D';
  ctx.fillRect(0, 0, W, 86);
  ctx.fillStyle = '#32342C';
  ctx.fillRect(0, 85, W, 2);

  // Window traffic dots
  ['#E87461', '#F4D76B', '#777B52'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(42 + i * 28, 43, 8.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Pagecraft Brand & Breadcrumb
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Pagecraft', 148, 52);

  roundRectPath(ctx, 298, 25, 290, 36, 10);
  ctx.fillStyle = '#2B2D26';
  ctx.fill();
  ctx.fillStyle = '#C7C3B4';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Studio  /  Home Page  ·  Saved', 316, 49);

  // Breakpoint Switcher Pills
  ['Desktop', 'Tablet', 'Mobile'].forEach((bp, idx) => {
    const bx = 815 + idx * 96;
    roundRectPath(ctx, bx, 24, 88, 38, 10);
    ctx.fillStyle = idx === 0 ? '#393B31' : '#262822';
    ctx.fill();
    ctx.fillStyle = idx === 0 ? '#F4D76B' : '#A9A696';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(bp, bx + 14, 49);
  });

  // Top Right Preview & Publish CTAs
  roundRectPath(ctx, W - 386, 22, 134, 42, 21);
  ctx.fillStyle = '#2E3028';
  ctx.fill();
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Preview', W - 352, 49);

  roundRectPath(ctx, W - 232, 22, 194, 42, 21);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Publish Site  ↗', W - 200, 49);

  // ------------------------------------------------------------------
  // 2. LEFT VERTICAL RAIL + COMPACT BLOCK PALETTE
  // ------------------------------------------------------------------
  ctx.fillStyle = '#20211C';
  ctx.fillRect(0, 86, 94, H - 86);
  ctx.fillStyle = '#32342C';
  ctx.fillRect(93, 86, 2, H - 86);

  const railButtons = [
    { label: '+', active: true },
    { label: 'P', active: false },
    { label: 'T', active: false },
    { label: 'B', active: false },
    { label: 'L', active: false },
    { label: 'AI', active: false },
  ];
  railButtons.forEach((btn, idx) => {
    const ry = 122 + idx * 82;
    roundRectPath(ctx, 21, ry, 52, 52, 14);
    ctx.fillStyle = btn.active ? '#F4D76B' : '#2B2D26';
    ctx.fill();
    ctx.fillStyle = btn.active ? '#191A16' : '#E7E0D0';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(btn.label, btn.label.length > 1 ? 35 : 39, ry + 33);
  });

  // Compact Left Block Layers List
  ctx.fillStyle = '#242620';
  ctx.fillRect(95, 86, 232, H - 86);
  ctx.fillStyle = '#32342C';
  ctx.fillRect(326, 86, 2, H - 86);

  ctx.fillStyle = '#9E9B8C';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PAGE BLOCKS', 118, 128);

  const layerItems = ['Hero Header', 'About Studio', 'Case Studies', 'Capabilities', 'Testimonials', 'Contact CTA'];
  layerItems.forEach((name, idx) => {
    const ly = 152 + idx * 72;
    roundRectPath(ctx, 114, ly, 194, 56, 12);
    ctx.fillStyle = idx === 0 ? '#32352A' : '#2A2C25';
    ctx.fill();
    if (idx === 0) {
      ctx.strokeStyle = '#F4D76B';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = idx === 0 ? '#FFF8E8' : '#C9C4B4';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(name, 134, ly + 34);
  });

  // ------------------------------------------------------------------
  // 3. CENTRAL LIVE WEBSITE CANVAS (#FFF8E8 VANILLA CREAM)
  // ------------------------------------------------------------------
  const cX = 362;
  const cY = 122;
  const cW = 1096;
  const cH = 1038;
  roundRectPath(ctx, cX, cY, cW, cH, 24);
  ctx.fillStyle = '#FFF8E8';
  ctx.fill();

  // Website Canvas Mini Navbar
  ctx.fillStyle = '#191A16';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ATELIER', cX + 48, cY + 62);
  ctx.fillStyle = '#777B52';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Portfolio     Studio     Journal     Contact', cX + 510, cY + 62);
  ctx.fillStyle = '#E7E0D0';
  ctx.fillRect(cX + 48, cY + 86, cW - 96, 2);

  // Selected Element Bounding Box around Editable Serif Headline
  const bX = cX + 46;
  const bY = cY + 186;
  const bW = 472;
  const bH = 264;
  ctx.strokeStyle = '#777B52';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 7]);
  ctx.strokeRect(bX, bY, bW, bH);
  ctx.setLineDash([]);

  // Corner Handles
  [
    [bX, bY],
    [bX + bW, bY],
    [bX, bY + bH],
    [bX + bW, bY + bH],
  ].forEach(([hx, hy]) => {
    ctx.fillStyle = '#F4D76B';
    ctx.fillRect(hx - 7, hy - 7, 14, 14);
    ctx.strokeStyle = '#191A16';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx - 7, hy - 7, 14, 14);
  });

  // Contextual Mini Toolbar Floating Just Above Selection
  roundRectPath(ctx, bX, bY - 46, 332, 36, 10);
  ctx.fillStyle = '#191A16';
  ctx.fill();
  ctx.fillStyle = '#F4D76B';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Hero Title', bX + 14, bY - 22);
  ctx.fillStyle = '#E7E0D0';
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('|  Serif  ·  64px  ·  Align L', bX + 106, bY - 22);

  // Crisp Serif Headline Inside Selected Box
  ctx.fillStyle = '#191A16';
  ctx.font = '600 76px Georgia, serif';
  ctx.fillText('Your', bX + 20, bY + 78);
  ctx.fillText('Website', bX + 20, bY + 162);
  ctx.fillText('Here.', bX + 20, bY + 242);

  ctx.fillStyle = '#5B5D4C';
  ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Editorial design systems and responsive', cX + 54, cY + 498);
  ctx.fillText('websites built visually.', cX + 54, cY + 530);

  // Website CTA Button
  roundRectPath(ctx, cX + 54, cY + 566, 224, 58, 29);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Explore Work  ↗', cX + 86, cY + 602);

  // Editorial Arch Visual Showcase Card on Right Half of Website Canvas
  const cardX = cX + 562;
  const cardY = cY + 132;
  const cardW = 486;
  const cardH = 528;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 28);
  const stoneGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
  stoneGrad.addColorStop(0, '#F5E7C6');
  stoneGrad.addColorStop(1, '#E6D9BE');
  ctx.fillStyle = stoneGrad;
  ctx.fill();

  // Inner Sky Archway inside Preview
  ctx.save();
  ctx.beginPath();
  ctx.arc(cardX + cardW / 2, cardY + 250, 152, Math.PI, 0);
  ctx.lineTo(cardX + cardW / 2 + 152, cardY + cardH);
  ctx.lineTo(cardX + cardW / 2 - 152, cardY + cardH);
  ctx.closePath();
  const winGrad = ctx.createLinearGradient(0, cardY + 95, 0, cardY + cardH);
  winGrad.addColorStop(0, '#CFE0ED');
  winGrad.addColorStop(1, '#F6ECD4');
  ctx.fillStyle = winGrad;
  ctx.fill();
  ctx.lineWidth = 28;
  ctx.strokeStyle = '#EFE3C8';
  ctx.stroke();
  ctx.restore();

  // Stone step & Olive botanical inside Preview Arch
  ctx.fillStyle = '#D9CCB0';
  roundRectPath(ctx, cardX + 74, cardY + 438, 338, 36, 10);
  ctx.fill();
  ctx.fillStyle = '#777B52';
  roundRectPath(ctx, cardX + 126, cardY + 400, 130, 32, 10);
  ctx.fill();

  // Bottom Portfolio Grid Preview Strip inside Canvas
  [0, 1, 2].forEach((idx) => {
    const px = cX + 54 + idx * 340;
    const py = cY + 706;
    roundRectPath(ctx, px, py, 316, 260, 20);
    ctx.fillStyle = idx === 1 ? '#777B52' : '#F3EBDA';
    ctx.fill();
    ctx.fillStyle = idx === 1 ? '#FFF8E8' : '#191A16';
    ctx.font = '600 22px Georgia, serif';
    ctx.fillText(idx === 0 ? 'Editorial Case Study' : idx === 1 ? 'Architectural System' : 'Interactive Studio', px + 24, py + 54);
    roundRectPath(ctx, px + 24, py + 84, 268, 120, 14);
    ctx.fillStyle = idx === 1 ? 'rgba(255,248,232,0.18)' : '#E7DEC8';
    ctx.fill();
  });

  // ------------------------------------------------------------------
  // 4. DOCKED RIGHT AI ASSISTANT & DESIGN INSPECTOR PANEL (INSIDE SCREEN!)
  // ------------------------------------------------------------------
  const pX = 1492;
  const pY = 122;
  const pW = 396;
  const pH = 1038;
  roundRectPath(ctx, pX, pY, pW, pH, 22);
  ctx.fillStyle = '#242620';
  ctx.fill();

  // Docked AI Assistant Card inside Right Inspector
  roundRectPath(ctx, pX + 20, pY + 24, pW - 40, 444, 18);
  ctx.fillStyle = '#FFF9EC';
  ctx.fill();

  ctx.fillStyle = '#191A16';
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AI Assistant  ✦', pX + 44, pY + 74);
  ctx.fillStyle = '#E7E0D0';
  ctx.fillRect(pX + 44, pY + 96, pW - 88, 2);

  roundRectPath(ctx, pX + 44, pY + 118, pW - 88, 152, 14);
  ctx.fillStyle = '#F5EEDF';
  ctx.fill();
  ctx.fillStyle = '#3F4135';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Generate an architectural', pX + 62, pY + 162);
  ctx.fillText('Projects section matched to', pX + 62, pY + 190);
  ctx.fillText('my Light Editorial palette.', pX + 62, pY + 218);

  // AI Quick Action Tags
  roundRectPath(ctx, pX + 44, pY + 288, 134, 34, 17);
  ctx.fillStyle = '#E7E0D0';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Improve Copy', pX + 62, pY + 310);

  roundRectPath(ctx, pX + 188, pY + 288, 142, 34, 17);
  ctx.fillStyle = '#777B52';
  ctx.fill();
  ctx.fillStyle = '#FFF8E8';
  ctx.fillText('SEO Metadata', pX + 208, pY + 310);

  // Butter Yellow Generate Button
  roundRectPath(ctx, pX + 44, pY + 362, pW - 88, 72, 20);
  ctx.fillStyle = '#F4D76B';
  ctx.fill();
  ctx.fillStyle = '#191A16';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('⚡ Generate Block  ↗', pX + 86, pY + 406);

  // Style & Theme Tokens below AI Card inside Inspector
  ctx.fillStyle = '#FFF8E8';
  ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Theme Tokens', pX + 24, pY + 516);

  [
    { label: 'Palette', swatch: '#F4D76B', sub: 'Vanilla & Olive' },
    { label: 'Heading Font', swatch: '#FFF8E8', sub: 'Instrument Serif' },
    { label: 'Section Spacing', swatch: '#777B52', sub: 'Balanced · 48px' },
    { label: 'Responsive', swatch: '#E7E0D0', sub: 'Desktop / Tablet' },
  ].forEach((row, idx) => {
    const ry = pY + 544 + idx * 112;
    roundRectPath(ctx, pX + 20, ry, pW - 40, 92, 14);
    ctx.fillStyle = '#2E3028';
    ctx.fill();
    ctx.fillStyle = '#9EA18B';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.label, pX + 38, ry + 32);
    ctx.fillStyle = '#FFF8E8';
    ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.sub, pX + 38, ry + 64);
    roundRectPath(ctx, pX + pW - 84, ry + 28, 36, 36, 10);
    ctx.fillStyle = row.swatch;
    ctx.fill();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

function createRoundedSlabGeometry(
  width: number,
  height: number,
  depth: number,
  cornerRadius: number,
  bevelSize = 0.004
): THREE.BufferGeometry {
  const innerW = Math.max(0.02, width - bevelSize * 2);
  const innerD = Math.max(0.02, depth - bevelSize * 2);
  const r = Math.min(cornerRadius, innerW * 0.45, innerD * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-innerW / 2 + r, -innerD / 2);
  shape.lineTo(innerW / 2 - r, -innerD / 2);
  shape.quadraticCurveTo(innerW / 2, -innerD / 2, innerW / 2, -innerD / 2 + r);
  shape.lineTo(innerW / 2, innerD / 2 - r);
  shape.quadraticCurveTo(innerW / 2, innerD / 2, innerW / 2 - r, innerD / 2);
  shape.lineTo(-innerW / 2 + r, innerD / 2);
  shape.quadraticCurveTo(-innerW / 2, innerD / 2, -innerW / 2, innerD / 2 - r);
  shape.lineTo(-innerW / 2, -innerD / 2 + r);
  shape.quadraticCurveTo(-innerW / 2, -innerD / 2, -innerW / 2 + r, -innerD / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, height - bevelSize * 2),
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  // Rotate so extrusion lies vertically; center vertically in [0 .. height]
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  return geo;
}

/**
 * Generates an instanced per-keycap array with strictly bounded beveled geometry
 * inside a sunken jet-black well so every row (function row, numbers, QWERTY, home,
 * shift, modifiers, spacebar, and inverted-T arrows) has unmistakable physical gaps.
 */
const KeyboardKeysGrid: React.FC = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  // Bounded unit keycap geometry fitting strictly inside [-0.48..0.48] in X/Z and [0..1] in Y
  const unitKeyGeo = useMemo(() => {
    const inner = 0.82;
    const r = 0.12;
    const shape = new THREE.Shape();
    shape.moveTo(-inner / 2 + r, -inner / 2);
    shape.lineTo(inner / 2 - r, -inner / 2);
    shape.quadraticCurveTo(inner / 2, -inner / 2, inner / 2, -inner / 2 + r);
    shape.lineTo(inner / 2, inner / 2 - r);
    shape.quadraticCurveTo(inner / 2, inner / 2, inner / 2 - r, inner / 2);
    shape.lineTo(-inner / 2 + r, inner / 2);
    shape.quadraticCurveTo(-inner / 2, inner / 2, -inner / 2, inner / 2 - r);
    shape.lineTo(-inner / 2, -inner / 2 + r);
    shape.quadraticCurveTo(-inner / 2, -inner / 2, -inner / 2 + r, -inner / 2);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.075,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeBoundingBox();
    if (geo.boundingBox) {
      geo.translate(0, -geo.boundingBox.min.y, 0);
    }
    return geo;
  }, []);

  const keyTransforms = useMemo(() => {
    const transforms: Array<{ x: number; z: number; w: number; d: number; yScale?: number }> = [];
    const wellW = 2.74;
    const gap = 0.028;
    const rows = [
      { z: -0.68, d: 0.088, specs: Array(14).fill(1) }, // Function row
      { z: -0.50, d: 0.132, specs: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.55] }, // Number row
      { z: -0.32, d: 0.132, specs: [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.05] }, // QWERTY
      { z: -0.14, d: 0.132, specs: [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.85] }, // Home row
      { z: 0.04, d: 0.132, specs: [2.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.35] }, // Shift row
    ];

    rows.forEach((row) => {
      const units = row.specs.reduce((acc, s) => acc + s, 0);
      const gaps = row.specs.length - 1;
      const unitW = (wellW - gaps * gap) / units;
      let cursorX = -wellW / 2;
      row.specs.forEach((span) => {
        const w = span * unitW;
        transforms.push({ x: cursorX + w / 2, z: row.z, w, d: row.d });
        cursorX += w + gap;
      });
    });

    // Bottom modifier row + Spacebar + inverted-T Arrow cluster
    const bottomSpecs = [1.05, 1.05, 1.05, 1.32, 5.2, 1.32, 1.05, 1.0, 1.0, 1.0];
    const bottomUnits = bottomSpecs.reduce((acc, s) => acc + s, 0);
    const bottomUnitW = (wellW - (bottomSpecs.length - 1) * gap) / bottomUnits;
    let bx = -wellW / 2;
    bottomSpecs.forEach((span, idx) => {
      const w = span * bottomUnitW;
      if (idx === 8) {
        transforms.push({ x: bx + w / 2, z: 0.19, w, d: 0.06, yScale: 0.028 });
        transforms.push({ x: bx + w / 2, z: 0.264, w, d: 0.06, yScale: 0.028 });
      } else if (idx === 7 || idx === 9) {
        transforms.push({ x: bx + w / 2, z: 0.26, w, d: 0.066, yScale: 0.028 });
      } else {
        transforms.push({ x: bx + w / 2, z: 0.225, w, d: 0.14 });
      }
      bx += w + gap;
    });

    return transforms;
  }, []);

  useEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    keyTransforms.forEach((k, idx) => {
      // Deck top aluminum = 0.056; dark well floor = 0.065; keys rise from 0.062 to ~0.098
      dummy.position.set(k.x, 0.062, k.z);
      dummy.scale.set(k.w, k.yScale ?? 0.036, k.d);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(idx, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    meshRef.current.computeBoundingSphere();
  }, [keyTransforms]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[unitKeyGeo, undefined, keyTransforms.length]}
      frustumCulled={false}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color="#30322B" roughness={0.44} metalness={0.18} />
    </instancedMesh>
  );
};

export const HeroLaptopModel: React.FC = () => {
  const screenTexture = useMemo(() => createPagecraftEditorTexture(), []);

  // Precision beveled unibody base slab (top sits at y = +0.056 when mounted at y=0.038)
  const deckBaseGeometry = useMemo(() => {
    const W = 3.32;
    const D = 2.26;
    const r = 0.11;
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2 + r, -D / 2);
    shape.lineTo(W / 2 - r, -D / 2);
    shape.quadraticCurveTo(W / 2, -D / 2, W / 2, -D / 2 + r);
    shape.lineTo(W / 2, D / 2 - r);
    shape.quadraticCurveTo(W / 2, D / 2, W / 2 - r, D / 2);
    shape.lineTo(-W / 2 + r, D / 2);
    shape.quadraticCurveTo(-W / 2, D / 2, -W / 2, D / 2 - r);
    shape.lineTo(-W / 2, -D / 2 + r);
    shape.quadraticCurveTo(-W / 2, -D / 2, -W / 2 + r, -D / 2);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 4,
    });
    geo.rotateX(Math.PI / 2);
    return geo;
  }, []);

  const keyboardCollarGeo = useMemo(() => createRoundedSlabGeometry(2.88, 0.008, 1.15, 0.04, 0.002), []);
  const keyboardTrayGeo = useMemo(() => createRoundedSlabGeometry(2.82, 0.01, 1.09, 0.035, 0.002), []);
  const trackpadRimGeo = useMemo(() => createRoundedSlabGeometry(1.22, 0.008, 0.75, 0.045, 0.002), []);
  const trackpadGlassGeo = useMemo(() => createRoundedSlabGeometry(1.18, 0.011, 0.71, 0.04, 0.002), []);

  // Precision rounded display lid with thin bezel lip
  const lidBackGeometry = useMemo(() => {
    const W = 3.3;
    const H = 2.12;
    const r = 0.095;
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2 + r, 0);
    shape.lineTo(W / 2 - r, 0);
    shape.quadraticCurveTo(W / 2, 0, W / 2, r);
    shape.lineTo(W / 2, H - r);
    shape.quadraticCurveTo(W / 2, H, W / 2 - r, H);
    shape.lineTo(-W / 2 + r, H);
    shape.quadraticCurveTo(-W / 2, H, -W / 2, H - r);
    shape.lineTo(-W / 2, r);
    shape.quadraticCurveTo(-W / 2, 0, -W / 2 + r, 0);

    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 4,
    });
  }, []);

  return (
    <group position={[0.12, -0.5, 0.26]} rotation={[0.075, -0.34, 0]}>
      {/* CNC Brushed Aluminum Unibody Bottom Chassis (top deck surface at y=+0.056) */}
      <mesh geometry={deckBaseGeometry} position={[0, 0.038, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#E6E3DA" metalness={0.76} roughness={0.25} />
      </mesh>

      {/* Dark Precision Foot Pads under Chassis */}
      {[
        [-1.38, -0.88],
        [1.38, -0.88],
        [-1.38, 0.88],
        [1.38, 0.88],
      ].map(([fx, fz], i) => (
        <mesh key={i} position={[fx, -0.056, fz]}>
          <cylinderGeometry args={[0.09, 0.09, 0.014, 16]} />
          <meshStandardMaterial color="#242520" roughness={0.85} />
        </mesh>
      ))}

      {/* Side USB-C Thunderbolt Ports Detail on Left Side Edge */}
      {[-0.65, -0.45].map((pz, i) => (
        <RoundedBox key={i} args={[0.02, 0.022, 0.09]} radius={0.008} position={[-1.675, 0.002, pz]}>
          <meshStandardMaterial color="#23241F" metalness={0.8} roughness={0.3} />
        </RoundedBox>
      ))}

      {/* Front Lid-Opening Thumb Scoop Lip */}
      <RoundedBox args={[0.58, 0.018, 0.05]} radius={0.008} position={[0, 0.05, 1.115]}>
        <meshStandardMaterial color="#B9B5A8" metalness={0.62} roughness={0.35} />
      </RoundedBox>

      {/* Left & Right Precision Laser-Perforated Speaker Grilles */}
      {[-1.51, 1.51].map((sx, idx) => (
        <RoundedBox key={idx} args={[0.14, 0.004, 1.02]} radius={0.002} position={[sx, 0.057, -0.22]}>
          <meshStandardMaterial color="#B5B1A4" metalness={0.4} roughness={0.68} />
        </RoundedBox>
      ))}

      {/* Dark Anodized Keyboard Frame Collar + Deep Jet-Black Key Well */}
      <mesh geometry={keyboardCollarGeo} position={[0, 0.052, -0.22]} receiveShadow>
        <meshStandardMaterial color="#ABA79B" metalness={0.55} roughness={0.42} />
      </mesh>
      <mesh geometry={keyboardTrayGeo} position={[0, 0.055, -0.22]} receiveShadow>
        <meshStandardMaterial color="#121310" roughness={0.82} metalness={0.08} />
      </mesh>

      {/* Individual Instanced Chamfered 3D Keyboard Keys */}
      <KeyboardKeysGrid />

      {/* Trackpad Chamfer Surround Bezel + Force-Touch Satin Glass Surface */}
      <mesh geometry={trackpadRimGeo} position={[0, 0.052, 0.695]} receiveShadow>
        <meshStandardMaterial color="#959185" metalness={0.65} roughness={0.35} />
      </mesh>
      <mesh geometry={trackpadGlassGeo} position={[0, 0.055, 0.695]} receiveShadow>
        <meshPhysicalMaterial
          color="#C5C0B2"
          metalness={0.32}
          roughness={0.26}
          clearcoat={0.35}
          clearcoatRoughness={0.22}
        />
      </mesh>

      {/* Articulated Titanium Barrel Hinge Assembly Connecting Base & Display */}
      <group position={[0, 0.072, -1.07]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.048, 0.048, 2.38, 24]} />
          <meshStandardMaterial color="#1F201B" metalness={0.75} roughness={0.26} />
        </mesh>
        {/* Side Aluminum Hinge Clutch Caps */}
        {[-1.34, 1.34].map((hx, idx) => (
          <mesh key={idx} position={[hx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.05, 0.24, 20]} />
            <meshStandardMaterial color="#D6D2C8" metalness={0.84} roughness={0.22} />
          </mesh>
        ))}
      </group>

      {/* Slim Display Lid Pivoted Open (~106 deg) */}
      <group position={[0, 0.08, -1.08]} rotation={[-0.24, 0, 0]}>
        {/* Aluminum Outer Shell Lid */}
        <mesh geometry={lidBackGeometry} position={[0, 0, -0.045]} castShadow>
          <meshStandardMaterial color="#E2DFD6" metalness={0.78} roughness={0.24} />
        </mesh>

        {/* Ultra-Thin Matte Black Display Bezel Frame */}
        <RoundedBox
          args={[3.24, 2.06, 0.016]}
          radius={0.055}
          smoothness={4}
          position={[0, 1.055, 0.008]}
        >
          <meshStandardMaterial color="#141512" roughness={0.32} metalness={0.18} />
        </RoundedBox>

        {/* Crisp Active Pagecraft Editor Screen (16:10) */}
        <mesh position={[0, 1.045, 0.019]}>
          <planeGeometry args={[3.1, 1.93]} />
          <meshStandardMaterial
            map={screenTexture || undefined}
            emissive="#FFF8E8"
            emissiveMap={screenTexture || undefined}
            emissiveIntensity={0.3}
            roughness={0.14}
            metalness={0.04}
          />
        </mesh>

        {/* Top Bezel Micro Camera Housing + Green LED */}
        <mesh position={[0, 2.045, 0.02]}>
          <circleGeometry args={[0.016, 16]} />
          <meshBasicMaterial color="#2D332B" />
        </mesh>
        <mesh position={[0.036, 2.045, 0.02]}>
          <circleGeometry args={[0.006, 12]} />
          <meshBasicMaterial color="#777B52" />
        </mesh>
      </group>
    </group>
  );
};
