import React, { Component, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';

/**
 * Checks whether browser supports WebGL rendering cleanly.
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const ctx =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    return Boolean(ctx);
  } catch {
    return false;
  }
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  return reduced;
}

/**
 * Generates a subtle warm limestone/travertine procedural surface texture
 * matching the warm editorial tactile stone aesthetic.
 */
export function createTravertineTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#EFE5D1';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal stone striations
  for (let y = 0; y < 256; y += 3) {
    const alpha = 0.025 + ((y * 17) % 10) * 0.004;
    ctx.fillStyle = y % 6 === 0 ? `rgba(119, 123, 82, ${alpha})` : `rgba(255, 248, 232, ${alpha * 1.4})`;
    ctx.fillRect(0, y, 256, 2);
  }

  // Soft mineral flecks
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 0.6 + rand() * 1.4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(130, 118, 92, 0.14)' : 'rgba(255, 252, 244, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function useTravertineMaterialProps() {
  return useMemo(() => {
    const map = createTravertineTexture();
    return {
      map: map || undefined,
      color: '#F3EAD7',
      roughness: 0.78,
      metalness: 0.04,
    };
  }, []);
}

export const StudioLighting: React.FC = () => {
  return (
    <>
      <ambientLight intensity={0.95} color="#FFF8E8" />
      <hemisphereLight args={['#FFFDF7', '#D6CEBA', 0.85]} />
      <directionalLight
        position={[5.5, 7.5, 6]}
        intensity={1.75}
        color="#FFF6DF"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={25}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-5, 3, -2]} intensity={0.6} color="#E7E0D0" />
      <pointLight position={[2.2, 1.5, 3.2]} intensity={0.65} color="#F4D76B" distance={8} />
    </>
  );
};

interface BoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

export class WebGLSceneBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Gracefully show editorial SVG/HTML fallback instead of crashing
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export const Safe3DContainer: React.FC<{
  fallback: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ fallback, children, className = '' }) => {
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    setSupported(isWebGLAvailable());
  }, []);

  if (supported === false) {
    return <div className={className}>{fallback}</div>;
  }

  return (
    <div className={className}>
      <WebGLSceneBoundary fallback={fallback}>
        {supported === null ? fallback : children}
      </WebGLSceneBoundary>
    </div>
  );
};
