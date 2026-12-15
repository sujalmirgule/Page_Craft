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

interface SeatedPersonProps {
  seatPos: [number, number, number];
  yaw: number;
  topColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  chairColor: string;
  pose: 'typing' | 'pointing' | 'sketching';
}

/**
 * Generates an open miniature silver/dark laptop resting cleanly on the collaboration table.
 */
const MiniTableLaptop: React.FC<{ position: [number, number, number]; rotationY: number }> = ({
  position,
  rotationY,
}) => {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <RoundedBox args={[0.42, 0.02, 0.28]} radius={0.008} castShadow receiveShadow>
        <meshStandardMaterial color="#DFDDD5" metalness={0.75} roughness={0.28} />
      </RoundedBox>
      <RoundedBox args={[0.35, 0.008, 0.14]} radius={0.004} position={[0, 0.012, -0.04]}>
        <meshStandardMaterial color="#23241F" roughness={0.6} />
      </RoundedBox>
      <group position={[0, 0.012, -0.13]} rotation={[-0.3, 0, 0]}>
        <RoundedBox args={[0.41, 0.26, 0.014]} radius={0.008} position={[0, 0.13, 0]} castShadow>
          <meshStandardMaterial color="#191A16" metalness={0.5} roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0.13, 0.009]}>
          <planeGeometry args={[0.37, 0.22]} />
          <meshBasicMaterial color="#FFF8E8" />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Articulated, anatomically proportioned 3D human seated naturally on a studio chair
 * (pelvis on seat, bent thighs/knees/shins/shoes on floor, sculpted waist/chest/shoulders,
 * collar, neck, contoured head with sculpted jawline/hair, articulated upper/lower arms & hands).
 */
const SeatedHuman: React.FC<SeatedPersonProps> = ({
  seatPos,
  yaw,
  topColor,
  pantsColor,
  skinColor,
  hairColor,
  chairColor,
  pose,
}) => {
  const torsoGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.165, 0.02),
      new THREE.Vector2(0.145, 0.18), // tapered waist
      new THREE.Vector2(0.175, 0.42), // ribcage
      new THREE.Vector2(0.195, 0.52), // shoulders
      new THREE.Vector2(0.11, 0.59), // collarbone slope
      new THREE.Vector2(0.065, 0.62), // neck base
      new THREE.Vector2(0.0, 0.62),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  const limbCurve = (points: [number, number, number][], radius: number) => {
    const c = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return new THREE.TubeGeometry(c, 16, radius, 12, false);
  };

  const leftArmGeo = useMemo(() => {
    if (pose === 'typing') {
      return limbCurve([[-0.21, 0.49, 0.02], [-0.24, 0.26, 0.16], [-0.11, 0.23, 0.41]], 0.044);
    }
    if (pose === 'pointing') {
      return limbCurve([[-0.21, 0.49, 0.02], [-0.25, 0.26, 0.18], [-0.14, 0.24, 0.36]], 0.044);
    }
    return limbCurve([[-0.21, 0.49, 0.02], [-0.23, 0.28, 0.16], [-0.12, 0.25, 0.42]], 0.044);
  }, [pose]);

  const rightArmGeo = useMemo(() => {
    if (pose === 'typing') {
      return limbCurve([[0.21, 0.49, 0.02], [0.24, 0.26, 0.16], [0.11, 0.23, 0.41]], 0.044);
    }
    if (pose === 'pointing') {
      return limbCurve([[0.21, 0.49, 0.02], [0.23, 0.32, 0.22], [0.06, 0.3, 0.52]], 0.044);
    }
    return limbCurve([[0.21, 0.49, 0.02], [0.24, 0.32, 0.2], [0.1, 0.28, 0.44]], 0.044);
  }, [pose]);

  const leftHandPos: [number, number, number] =
    pose === 'typing'
      ? [-0.11, 0.23, 0.42]
      : pose === 'pointing'
        ? [-0.14, 0.24, 0.37]
        : [-0.12, 0.25, 0.43];
  const rightHandPos: [number, number, number] =
    pose === 'typing'
      ? [0.11, 0.23, 0.42]
      : pose === 'pointing'
        ? [0.06, 0.3, 0.53]
        : [0.1, 0.28, 0.45];

  return (
    <group position={seatPos} rotation={[0, yaw, 0]}>
      {/* Modern Studio Task Chair */}
      <group position={[0, 0, -0.04]}>
        {/* Sculpted Seat Cushion */}
        <RoundedBox args={[0.46, 0.065, 0.44]} radius={0.025} position={[0, 0.42, 0.04]} castShadow receiveShadow>
          <meshStandardMaterial color={chairColor} roughness={0.62} />
        </RoundedBox>
        {/* Curved Mid-Back Support */}
        <RoundedBox args={[0.42, 0.36, 0.055]} radius={0.024} position={[0, 0.72, -0.18]} rotation={[-0.08, 0, 0]} castShadow>
          <meshStandardMaterial color={chairColor} roughness={0.62} />
        </RoundedBox>
        {/* Spine Post */}
        <mesh position={[0, 0.52, -0.17]} castShadow>
          <boxGeometry args={[0.06, 0.24, 0.03]} />
          <meshStandardMaterial color="#191A16" metalness={0.65} roughness={0.35} />
        </mesh>
        {/* Pedestal Stem & 4-Point Base */}
        <mesh position={[0, 0.21, 0.02]} castShadow>
          <cylinderGeometry args={[0.028, 0.032, 0.38, 16]} />
          <meshStandardMaterial color="#23241F" metalness={0.7} roughness={0.3} />
        </mesh>
        {[0, Math.PI / 2].map((r, i) => (
          <mesh key={i} position={[0, 0.03, 0.02]} rotation={[0, r + Math.PI / 4, 0]} castShadow>
            <boxGeometry args={[0.48, 0.032, 0.035]} />
            <meshStandardMaterial color="#23241F" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* Seated Hips & Legs Assembly resting naturally on chair and floor */}
      <group position={[0, 0.47, 0]}>
        {/* Seated Pelvis */}
        <RoundedBox args={[0.32, 0.13, 0.26]} radius={0.05} position={[0, 0.04, 0.02]} castShadow>
          <meshStandardMaterial color={pantsColor} roughness={0.72} />
        </RoundedBox>

        {/* Left & Right Legs (Thigh forward -> Knee -> Shin down -> Shoe flat on y=0) */}
        {[-0.1, 0.1].map((lx, idx) => (
          <group key={idx} position={[lx, 0.02, 0.04]}>
            {/* Thigh extending forward */}
            <mesh position={[0, 0.0, 0.19]} rotation={[Math.PI / 2 + 0.05, 0, 0]} castShadow>
              <capsuleGeometry args={[0.068, 0.28, 8, 16]} />
              <meshStandardMaterial color={pantsColor} roughness={0.72} />
            </mesh>
            {/* Knee + Vertical Shin down to ankle */}
            <mesh position={[0, -0.22, 0.36]} rotation={[0.06, 0, 0]} castShadow>
              <capsuleGeometry args={[0.056, 0.34, 8, 16]} />
              <meshStandardMaterial color={pantsColor} roughness={0.72} />
            </mesh>
            {/* Crafted Sneaker / Loafers flat on floor (seatPos.y=0 -> relative y=-0.45) */}
            <RoundedBox args={[0.095, 0.065, 0.2]} radius={0.025} position={[0, -0.455, 0.42]} castShadow>
              <meshStandardMaterial color="#FFF8E8" roughness={0.5} />
            </RoundedBox>
            <RoundedBox args={[0.098, 0.018, 0.205]} radius={0.008} position={[0, -0.482, 0.42]}>
              <meshStandardMaterial color="#191A16" roughness={0.8} />
            </RoundedBox>
          </group>
        ))}

        {/* Attentively Leaning Sculpted Upper Torso */}
        <group position={[0, 0.08, 0]} rotation={[0.14, 0, 0]}>
          <mesh geometry={torsoGeo} castShadow receiveShadow>
            <meshStandardMaterial color={topColor} roughness={0.56} metalness={0.03} />
          </mesh>
          {/* Tailored Shoulder Pads smoothing shoulder transition */}
          {[-0.19, 0.19].map((sx, idx) => (
            <mesh key={idx} position={[sx, 0.49, 0.01]} castShadow>
              <sphereGeometry args={[0.058, 16, 16]} />
              <meshStandardMaterial color={topColor} roughness={0.56} />
            </mesh>
          ))}

          {/* Neck */}
          <mesh position={[0, 0.65, 0.01]} castShadow>
            <cylinderGeometry args={[0.05, 0.06, 0.1, 16]} />
            <meshStandardMaterial color={skinColor} roughness={0.48} />
          </mesh>

          {/* Anatomically Contoured Head tilted slightly toward table */}
          <group position={[0, 0.78, 0.02]} rotation={[0.12, 0, 0]}>
            {/* Cranium */}
            <mesh scale={[0.92, 1.08, 0.98]} castShadow>
              <sphereGeometry args={[0.125, 28, 28]} />
              <meshStandardMaterial color={skinColor} roughness={0.48} />
            </mesh>
            {/* Subtle Jaw/Chin Taper */}
            <mesh position={[0, -0.055, 0.03]} scale={[0.78, 0.72, 0.85]}>
              <sphereGeometry args={[0.09, 20, 20]} />
              <meshStandardMaterial color={skinColor} roughness={0.48} />
            </mesh>
            {/* Architectural Hair Shell */}
            <mesh position={[0, 0.042, -0.022]} rotation={[-0.28, 0, 0]} scale={[0.97, 1.04, 1.04]} castShadow>
              <sphereGeometry args={[0.128, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              <meshStandardMaterial color={hairColor} roughness={0.68} />
            </mesh>
          </group>

          {/* Articulated Left & Right Arms + Hands */}
          <mesh geometry={leftArmGeo} castShadow>
            <meshStandardMaterial color={topColor} roughness={0.56} />
          </mesh>
          <mesh geometry={rightArmGeo} castShadow>
            <meshStandardMaterial color={topColor} roughness={0.56} />
          </mesh>

          {/* Detailed Hand + Thumb Pair */}
          {[leftHandPos, rightHandPos].map(([hx, hy, hz], hIdx) => (
            <group key={hIdx} position={[hx, hy, hz]}>
              <RoundedBox args={[0.052, 0.03, 0.075]} radius={0.012} castShadow>
                <meshStandardMaterial color={skinColor} roughness={0.48} />
              </RoundedBox>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
};

function createSharedTableMockupTexture(): THREE.CanvasTexture | null {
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
  ctx.fillText('Editorial Draft v4', 34, 58);
  ctx.fillStyle = '#F4D76B';
  ctx.fillRect(34, 80, 180, 14);
  ctx.fillStyle = '#777B52';
  ctx.fillRect(34, 118, 444, 108);
  ctx.fillStyle = '#E7E0D0';
  ctx.fillRect(34, 244, 212, 58);
  ctx.fillRect(266, 244, 212, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const CollaborationRig: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  const groupRef = useRef<THREE.Group>(null);
  const badgeRef = useRef<THREE.Group>(null);
  const stoneProps = useTravertineMaterialProps();
  const boardTex = useMemo(() => createSharedTableMockupTexture(), []);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current || !badgeRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      -0.12 + state.pointer.x * 0.14,
      0.06
    );
    badgeRef.current.position.y = 1.48 + Math.sin(t * 1.4) * 0.05;
  });

  return (
    <group ref={groupRef} position={[0, -0.72, 0]} scale={0.92}>
      {/* Shared Studio Travertine Table (y = 0.72 top surface aligns cleanly with seated forearms y ≈ 0.76) */}
      <mesh position={[0, 0.72, 0.05]} castShadow receiveShadow>
        <cylinderGeometry args={[1.18, 1.15, 0.06, 48]} />
        <meshStandardMaterial {...stoneProps} color="#F3EAD7" />
      </mesh>
      <mesh position={[0, 0.36, 0.05]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.28, 0.72, 32]} />
        <meshStandardMaterial {...stoneProps} color="#E6DBC4" />
      </mesh>

      {/* Open Laptop Operated by Seated Person 1 */}
      <MiniTableLaptop position={[-0.45, 0.76, 0.18]} rotationY={1.1} />

      {/* Shared Layout Tablet Facing Person 2 & 3 */}
      <group position={[0.25, 0.765, -0.05]} rotation={[-Math.PI / 2 + 0.08, 0, -0.35]}>
        <RoundedBox args={[0.56, 0.38, 0.02]} radius={0.02} castShadow>
          <meshStandardMaterial color="#191A16" roughness={0.35} />
        </RoundedBox>
        <mesh position={[0, 0, 0.012]}>
          <planeGeometry args={[0.5, 0.32]} />
          <meshStandardMaterial map={boardTex || undefined} roughness={0.3} />
        </mesh>
      </group>

      {/* Person 1 (Seated Left — Sage Olive Knitwear, Operating Laptop) */}
      <SeatedHuman
        seatPos={[-1.08, 0, 0.3]}
        yaw={1.12}
        topColor="#777B52"
        pantsColor="#2E3028"
        skinColor="#EAD0BA"
        hairColor="#23241F"
        chairColor="#E7E0D0"
        pose="typing"
      />

      {/* Person 2 (Seated Center-Back — Butter Yellow Sweater, Pointing & Reviewing Tablet) */}
      <SeatedHuman
        seatPos={[0.02, 0, -0.95]}
        yaw={0.06}
        topColor="#F4D76B"
        pantsColor="#393B31"
        skinColor="#DCB798"
        hairColor="#352B22"
        chairColor="#E7E0D0"
        pose="pointing"
      />

      {/* Person 3 (Seated Right — Vanilla Cream Overshirt, Contributing Ideas) */}
      <SeatedHuman
        seatPos={[1.05, 0, 0.28]}
        yaw={-1.1}
        topColor="#FFF9EC"
        pantsColor="#4D4F40"
        skinColor="#F2DAC7"
        hairColor="#594736"
        chairColor="#777B52"
        pose="sketching"
      />

      {/* Floating Shared Live-Cursor / Comment Pill */}
      <group ref={badgeRef} position={[0.42, 1.48, -0.1]} rotation={[0.04, -0.15, 0.05]}>
        <RoundedBox args={[0.42, 0.3, 0.04]} radius={0.08} castShadow>
          <meshStandardMaterial color="#F4D76B" roughness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0, 0.028]} rotation={[0, 0, -0.42]}>
          <coneGeometry args={[0.075, 0.16, 3]} />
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
      className="w-full h-[320px] sm:h-[380px]"
      fallback={
        <div className="w-full h-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 flex items-center justify-center">
          <div className="text-center space-y-2">
            <p className="font-editorial text-2xl text-[#191A16]">Real-Time Studio Team</p>
            <p className="text-xs text-[#4D4F40]">Owner, Editor & Viewer roles collaborating live</p>
          </div>
        </div>
      }
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0.15, 1.45, 4.45], fov: 36 }} gl={{ alpha: true, antialias: true }}>
        <StudioLighting />
        <CollaborationRig reducedMotion={reducedMotion} />
        <ContactShadows position={[0, -0.74, 0]} opacity={0.32} scale={6.8} blur={2.4} far={2.6} color="#191A16" />
      </Canvas>
    </Safe3DContainer>
  );
};
