"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { createBrushedNormalMap } from "@/lib/lab/textures";

const backdropVertex = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const backdropFragment = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    vec3 color = mix(vec3(0.018, 0.052, 0.044), vec3(0.035, 0.095, 0.08), uv.y);

    vec2 goldCenter = vec2(0.28, 0.56);
    float goldGlow = smoothstep(0.7, 0.0, distance(uv, goldCenter));
    color += vec3(0.76, 0.48, 0.15) * goldGlow * 0.2;

    vec2 silverCenter = vec2(0.78, 0.42);
    float silverGlow = smoothstep(0.66, 0.0, distance(uv, silverCenter));
    color += vec3(0.55, 0.68, 0.78) * silverGlow * 0.15;

    float vignette = smoothstep(0.95, 0.25, length(uv - 0.5));
    color *= 0.82 + 0.2 * vignette;
    gl_FragColor = vec4(color, 1.0);
  }
`;

interface CoinProps {
  color: string;
  roughness: number;
  normalMap: THREE.Texture;
  normalScale: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
}

function Coin({ color, roughness, normalMap, normalScale, position, rotation, scale }: CoinProps) {
  const normalScaleVector = useMemo(
    () => new THREE.Vector2(normalScale, normalScale),
    [normalScale],
  );

  const materialProps = {
    color,
    metalness: 1,
    roughness,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
    envMapIntensity: 1.45,
    normalMap,
    normalScale: normalScaleVector,
  } as const;

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh>
        <cylinderGeometry args={[1.05, 1.05, 0.14, 96, 1]} />
        <meshPhysicalMaterial {...materialProps} />
      </mesh>
      <mesh position={[0, 0.078, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.0, 0.032, 16, 96]} />
        <meshPhysicalMaterial {...materialProps} />
      </mesh>
      <mesh position={[0, 0.078, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.78, 0.015, 12, 96]} />
        <meshPhysicalMaterial {...materialProps} />
      </mesh>
      <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.3, 0.02, 12, 64]} />
        <meshPhysicalMaterial {...materialProps} />
      </mesh>
      <mesh position={[0, -0.078, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.0, 0.032, 16, 96]} />
        <meshPhysicalMaterial {...materialProps} />
      </mesh>
    </group>
  );
}

interface BullionSceneProps {
  paused: boolean;
}

export function BullionScene({ paused }: BullionSceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const targetRef = useRef({ x: 0 });
  const pointer = useThree((state) => state.pointer);
  const normalMap = useMemo(() => createBrushedNormalMap(), []);

  useEffect(() => () => normalMap.dispose(), [normalMap]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;

    const targetY = pointer.x * 0.22;
    targetRef.current.x = THREE.MathUtils.damp(targetRef.current.x, targetY, 3.5, delta);

    if (!paused) {
      const elapsed = performance.now() / 1000;
      groupRef.current.rotation.y = targetRef.current.x + Math.sin(elapsed * 0.35) * 0.18;
      groupRef.current.rotation.x = -0.08 + Math.sin(elapsed * 0.27) * 0.05;
    }
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          vertexShader={backdropVertex}
          fragmentShader={backdropFragment}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>

      <Environment resolution={256} frames={1}>
        <group rotation={[-Math.PI / 3, 0, 1]}>
          <Lightformer
            form="circle"
            intensity={6}
            rotation-x={Math.PI / 2}
            position={[0, 5, -4]}
            scale={2.5}
            color="#fff4d6"
          />
          <Lightformer
            form="ring"
            intensity={4}
            rotation-y={Math.PI / 2}
            position={[-5, 1, -1]}
            scale={4}
            color="#ffd9a0"
          />
          <Lightformer
            form="rect"
            intensity={3}
            rotation-y={-Math.PI / 2}
            position={[5, -1, 1]}
            scale={[6, 2, 1]}
            color="#c8f169"
          />
          <Lightformer
            form="circle"
            intensity={2}
            position={[0, -3, 2]}
            scale={2}
            color="#e8f1ff"
          />
        </group>
      </Environment>

      <ambientLight intensity={0.18} />
      <directionalLight position={[2.5, 3.5, 4]} intensity={2.4} color="#fff3d6" />
      <directionalLight position={[-4, 1.5, 2]} intensity={1.2} color="#c8f169" />
      <directionalLight position={[0.5, -3, 3]} intensity={0.9} color="#dbe9ff" />

      <group ref={groupRef} position={[0, -0.05, 0]} rotation={[-0.08, 0, 0]}>
        <Coin
          color="#e9ad3c"
          roughness={0.24}
          normalMap={normalMap}
          normalScale={0.32}
          position={[-0.72, 0.18, 0.18]}
          rotation={[Math.PI / 2 - 0.24, 0.12, 0.22]}
          scale={1.03}
        />
        <Coin
          color="#c2ccd4"
          roughness={0.3}
          normalMap={normalMap}
          normalScale={0.38}
          position={[0.88, -0.14, -0.32]}
          rotation={[Math.PI / 2 + 0.18, -0.22, -0.32]}
          scale={0.9}
        />
      </group>
    </>
  );
}
