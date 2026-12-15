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

interface CollaboratorProps {
  position: [number, number, number];
  rotationY: number;
  shirtColor: string;
  collarColor: string;
  skinColor: string;
  hairColor: string;
  leftArmCurve: [number, number, number][];
  rightArmCurve: [number, number, number][];
  scale?: number;
}

/**
 * Cohesive sculptural 3D human figure with smooth LatheGeometry anatomical torso,
 * rounded shoulder curvature, sloped head, collar accent, and articulated arms
 * positioned in collaborative poses.
 */
const SculptedCollaborator: React.FC<CollaboratorProps> = ({
  position,
  rotationY,
  shirtColor,
  collarColor,
  skinColor,
  hairColor,
  leftArmCurve,
  rightArmCurve,
  scale = 1,
}) => {
  const torsoGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.33, 0.14),
      new THREE.Vector2(0.28, 0.42),
      new THREE.Vector2(0.31, 0.62), // chest/shoulders
      new THREE.Vector2(0.22, 0.74), // upper shoulder taper
      new THREE.Vector2(0.11, 0.78), // neck base
      new THREE.Vector2(0.0, 0.78),
    ];
    return new THREE.LatheGeometry(pts, 32);
  }, []);

  const leftArmGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      leftArmCurve.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    return new THREE.TubeGeometry(curve, 20, 0.068, 12, false);
  }, [leftArmCurve]);

  const rightArmGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      rightArmCurve.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    return new THREE.TubeGeometry(curve, 20, 0.068, 12, false);
  }, [rightArmCurve]);

  const leftHandPos = leftArmCurve[leftArmCurve.length - 1];
  const rightHandPos = rightArmCurve[rightArmCurve.length - 1];

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Sculpted Continuous Torso */}
      <mesh geometry={torsoGeo} castShadow receiveShadow>
        <meshStandardMaterial color={shirtColor} roughness={0.42} metalness={0.04} />
      </mesh>

      {/* Collar Ring Detail */}
      <mesh position={[0, 0.76, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.12, 0.025, 12, 24]} />
        <meshStandardMaterial color={collarColor} roughness={0.4} />
      </mesh>

      {/* Neck Cylinder */}
      <mesh position={[0, 0.83, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.095, 0.12, 20]} />
        <meshStandardMaterial color={skinColor} roughness={0.45} />
      </mesh>

      {/* Sculpted Head */}
      <mesh position={[0, 1.04, 0.02]} castShadow>
        <sphereGeometry args={[0.21, 32, 32]} />
        <meshStandardMaterial color={skinColor} roughness={0.42} />
      </mesh>

      {/* Stylized Architectural Hair Cap */}
      <mesh position={[0, 1.1, -0.02]} rotation={[-0.22, 0, 0]} castShadow>
        <sphereGeometry args={[0.218, 28, 28, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        <meshStandardMaterial color={hairColor} roughness={0.6} />
      </mesh>

      {/* Articulated Left & Right Arms */}
      <mesh geometry={leftArmGeo} castShadow>
        <meshStandardMaterial color={shirtColor} roughness={0.42} />
      </mesh>
      <mesh geometry={rightArmGeo} castShadow>
        <meshStandardMaterial color={shirtColor} roughness={0.42} />
      </mesh>

      {/* Hands */}
      <mesh position={leftHandPos} castShadow>
        <sphereGeometry args={[0.065, 16, 16]} />
        <meshStandardMaterial color={skinColor} roughness={0.45} />
      </mesh>
      <mesh position={rightHandPos} castShadow>
        <sphereGeometry args={[0.065, 16, 16]} />
        <meshStandardMaterial color={skinColor} roughness={0.45} />
      </mesh>
    </group>
  );
};

function createSharedBoardTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, 512, 340);
  ctx.fillStyle = '#191A16';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText('Live Layout', 36, 62);
  ctx.fillStyle = '#F4D76B';
  ctx.fillRect(36, 86, 200, 14);
  ctx.fillStyle = '#777B52';
  ctx.fillRect(36, 122, 440, 110);
  ctx.fillStyle = '#E7E0D0';
  ctx.fillRect(36, 250, 210, 56);
  ctx.fillRect(266, 250, 210, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const CollaborationRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const badgeRef = useRef<THREE.Group>(null);
  const stoneProps = useTravertineMaterialProps();
  const boardTex = useMemo(() => createSharedBoardTexture(), []);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current || !badgeRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      -0.08 + state.pointer.x * 0.16,
      0.06
    );
    badgeRef.current.position.y = 1.46 + Math.sin(t * 1.4) * 0.06;
  });

  return (
    <group ref={groupRef} position={[0, -0.58, 0]} scale={0.95}>
      {/* Shared Travertine Collaborator Table */}
      <mesh position={[0, 0.28, 0.25]} castShadow receiveShadow>
        <cylinderGeometry args={[1.05, 1.02, 0.08, 48]} />
        <meshStandardMaterial {...stoneProps} color="#F2E9D5" />
      </mesh>
      <mesh position={[0, 0.14, 0.25]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.34, 0.28, 32]} />
        <meshStandardMaterial {...stoneProps} color="#E6DBC4" />
      </mesh>

      {/* Shared Website Canvas Board on the Table */}
      <group position={[0, 0.36, 0.25]} rotation={[-0.32, 0, 0]}>
        <RoundedBox args={[0.92, 0.62, 0.04]} radius={0.04} castShadow>
          <meshStandardMaterial color="#191A16" roughness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0, 0.023]}>
          <planeGeometry args={[0.84, 0.55]} />
          <meshStandardMaterial map={boardTex || undefined} roughness={0.3} />
        </mesh>
      </group>

      {/* Character 1 (Left — Sage Olive Sweater, Gesturing Toward Board) */}
      <SculptedCollaborator
        position={[-1.02, -0.05, 0.15]}
        rotationY={0.85}
        shirtColor="#777B52"
        collarColor="#FFF8E8"
        skinColor="#EAD0BA"
        hairColor="#23241F"
        leftArmCurve={[
          [-0.25, 0.56, 0],
          [-0.32, 0.38, 0.14],
          [-0.14, 0.42, 0.35],
        ]}
        rightArmCurve={[
          [0.25, 0.56, 0],
          [0.34, 0.46, 0.24],
          [0.2, 0.5, 0.48],
        ]}
      />

      {/* Character 2 (Center-Back — Butter Yellow Top, Leading Design Review) */}
      <SculptedCollaborator
        position={[0, 0.02, -0.78]}
        rotationY={0.04}
        shirtColor="#F4D76B"
        collarColor="#191A16"
        skinColor="#DFB99B"
        hairColor="#352B22"
        leftArmCurve={[
          [-0.26, 0.56, 0],
          [-0.32, 0.42, 0.22],
          [-0.18, 0.44, 0.46],
        ]}
        rightArmCurve={[
          [0.26, 0.56, 0],
          [0.32, 0.42, 0.22],
          [0.18, 0.44, 0.46],
        ]}
        scale={1.03}
      />

      {/* Character 3 (Right — Vanilla Cream Atelier Top, Reviewing & Pointing) */}
      <SculptedCollaborator
        position={[1.02, -0.05, 0.15]}
        rotationY={-0.85}
        shirtColor="#FFFDF7"
        collarColor="#777B52"
        skinColor="#F2DAC7"
        hairColor="#594736"
        leftArmCurve={[
          [-0.25, 0.56, 0],
          [-0.32, 0.46, 0.24],
          [-0.18, 0.5, 0.48],
        ]}
        rightArmCurve={[
          [0.25, 0.56, 0],
          [0.32, 0.38, 0.14],
          [0.12, 0.42, 0.34],
        ]}
      />

      {/* Floating Shared Collaboration Comment Tile */}
      <group ref={badgeRef} position={[0.72, 1.46, 0.05]} rotation={[0.04, -0.18, 0.06]}>
        <RoundedBox args={[0.46, 0.34, 0.05]} radius={0.09} castShadow>
          <meshStandardMaterial color="#F4D76B" roughness={0.32} />
        </RoundedBox>
        <mesh position={[0, 0, 0.032]} rotation={[0, 0, -0.42]}>
          <coneGeometry args={[0.085, 0.18, 3]} />
          <meshStandardMaterial color="#191A16" roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
};

export const CollaborationScene: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <Safe3DContainer
      className="w-full h-[300px] sm:h-[360px]"
      fallback={
        <div className="w-full h-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 flex items-center justify-center gap-4">
          {['#777B52', '#F4D76B', '#EFE7D6'].map((c, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className="w-10 h-10 rounded-full border border-[#E7E0D0]" style={{ backgroundColor: c }} />
              <div className="w-14 h-16 rounded-t-3xl border border-[#E7E0D0]" style={{ backgroundColor: c }} />
            </div>
          ))}
        </div>
      }
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 1.15, 4.45], fov: 36 }} gl={{ alpha: true, antialias: true }}>
        <StudioLighting />
        <CollaborationRig reducedMotion={reducedMotion} />
        <ContactShadows position={[0, -0.66, 0]} opacity={0.28} scale={6.2} blur={2.4} far={2.5} color="#191A16" />
      </Canvas>
    </Safe3DContainer>
  );
};
