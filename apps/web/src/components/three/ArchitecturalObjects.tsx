import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBox } from '@react-three/drei';
import { useTravertineMaterialProps } from './ScenePrimitives';

export const ArchitecturalObjects: React.FC = () => {
  const stoneProps = useTravertineMaterialProps();

  // Extruded Romanesque Stone Arch geometry
  const archGeometry = useMemo(() => {
    const outerRadius = 1.05;
    const innerRadius = 0.62;
    const straightHeight = 1.15;

    const shape = new THREE.Shape();
    shape.moveTo(-outerRadius, 0);
    shape.lineTo(-outerRadius, straightHeight);
    shape.absarc(0, straightHeight, outerRadius, Math.PI, 0, true);
    shape.lineTo(outerRadius, 0);
    shape.lineTo(innerRadius, 0);
    shape.lineTo(innerRadius, straightHeight);
    shape.absarc(0, straightHeight, innerRadius, 0, Math.PI, false);
    shape.lineTo(-innerRadius, 0);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 0.38,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 4,
      curveSegments: 32,
    });
    extrude.center();
    return extrude;
  }, []);

  // Sculptural Sage Olive cradle ribbon curving gracefully left of screen and behind lid (never occluding screen)
  const oliveRibbonGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-2.15, 0.32, -0.55),
        new THREE.Vector3(-2.1, -0.45, 0.45),
        new THREE.Vector3(-1.35, -0.78, 1.15),
        new THREE.Vector3(0.45, -0.82, 1.38),
        new THREE.Vector3(2.05, -0.52, 0.72),
        new THREE.Vector3(2.25, 0.25, -1.25),
        new THREE.Vector3(0.35, 1.25, -1.75),
        new THREE.Vector3(-1.55, 0.85, -1.45),
      ],
      true
    );
    return new THREE.TubeGeometry(curve, 96, 0.125, 16, true);
  }, []);

  // Grounded olive foliage leaves nestled strictly at lower-left podium step
  const leafPositions: Array<{ pos: [number, number, number]; rot: [number, number, number]; scale: number }> = [
    { pos: [-1.42, -0.56, 1.15], rot: [0.25, 0.45, 0.55], scale: 0.22 },
    { pos: [-1.24, -0.5, 1.24], rot: [-0.2, 0.25, -0.32], scale: 0.2 },
    { pos: [-1.52, -0.62, 1.02], rot: [0.2, -0.25, 0.85], scale: 0.18 },
  ];

  return (
    <group>
      {/* Main Limestone Stepped Podium Base */}
      <RoundedBox
        args={[4.2, 0.34, 2.75]}
        radius={0.12}
        smoothness={4}
        position={[0.1, -0.84, 0.25]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...stoneProps} />
      </RoundedBox>

      {/* Secondary Front-Right Podium Step */}
      <RoundedBox
        args={[2.1, 0.28, 1.45]}
        radius={0.1}
        smoothness={4}
        position={[1.38, -0.92, 0.95]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...stoneProps} color="#EBE0CA" />
      </RoundedBox>

      {/* Circular Side Cylinder Pedestal on Left */}
      <mesh position={[-1.95, -0.86, 0.35]} castShadow receiveShadow>
        <cylinderGeometry args={[0.85, 0.85, 0.32, 40]} />
        <meshStandardMaterial {...stoneProps} color="#EAE0CA" />
      </mesh>

      {/* Sculptural Romanesque Stone Arch behind Left */}
      <group position={[-1.48, 0.72, -1.28]} rotation={[0, 0.22, 0]}>
        <mesh geometry={archGeometry} castShadow receiveShadow>
          <meshStandardMaterial {...stoneProps} color="#F2E9D6" />
        </mesh>
        {/* Warm Soft Sky Inner Arch Backing */}
        <mesh position={[0, -0.05, -0.22]}>
          <planeGeometry args={[1.18, 1.85]} />
          <meshBasicMaterial color="#DCE6EE" />
        </mesh>
      </group>

      {/* Butter Yellow Glowing Ring Sculpture Cleanly Behind Laptop Lid */}
      <mesh position={[0.78, 0.86, -1.62]} rotation={[0.04, -0.08, 0.12]} castShadow>
        <torusGeometry args={[1.42, 0.12, 24, 72]} />
        <meshPhysicalMaterial
          color="#F4D76B"
          roughness={0.22}
          metalness={0.1}
          clearcoat={0.7}
          clearcoatRoughness={0.15}
        />
      </mesh>

      {/* Translucent Sage Olive Ribbon Loop */}
      <mesh geometry={oliveRibbonGeo} castShadow>
        <meshPhysicalMaterial
          color="#777B52"
          roughness={0.2}
          metalness={0.08}
          transmission={0.22}
          thickness={0.45}
          clearcoat={0.8}
          clearcoatRoughness={0.12}
        />
      </mesh>

      {/* Tactile Limestone Sphere sitting Left-Front */}
      <mesh position={[-1.24, -0.15, 0.86]} castShadow receiveShadow>
        <sphereGeometry args={[0.35, 36, 36]} />
        <meshStandardMaterial {...stoneProps} color="#EFE5D0" roughness={0.65} />
      </mesh>

      {/* Minimalist Olive Botanical Sprigs at Podium Corner */}
      {leafPositions.map((leaf, i) => (
        <mesh key={i} position={leaf.pos} rotation={leaf.rot} scale={[leaf.scale, leaf.scale * 2.0, leaf.scale * 0.2]} castShadow>
          <sphereGeometry args={[0.5, 16, 12]} />
          <meshStandardMaterial color={i % 2 === 0 ? '#777B52' : '#8E9364'} roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
};
