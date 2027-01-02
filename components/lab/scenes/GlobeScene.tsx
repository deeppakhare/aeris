"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import { getGlobeGeometry, latLonToXyz } from "@/lib/lab/globe";
import type { QualityTier } from "@/lib/lab/quality";
import { QUALITY_TIERS } from "@/lib/lab/quality";

const globeVertex = /* glsl */ `
  attribute float aLand;
  uniform vec3 uSunDir;
  uniform float uPointSize;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vec3 worldNormal = normalize(mat3(modelMatrix) * normalize(position));
    float sunAmount = dot(worldNormal, normalize(uSunDir));
    float day = smoothstep(-0.15, 0.35, sunAmount);

    vec3 oceanColor = mix(vec3(0.035, 0.095, 0.105), vec3(0.16, 0.36, 0.38), day);
    vec3 landColor = mix(vec3(0.10, 0.22, 0.18), vec3(0.78, 0.95, 0.41), day);
    vec3 color = mix(oceanColor, landColor, aLand);

    float twilight = smoothstep(0.32, 0.0, abs(sunAmount));
    color += vec3(0.91, 0.60, 0.26) * twilight * (0.14 + 0.8 * aLand);

    vec4 viewPosition = viewMatrix * worldPosition;
    gl_Position = projectionMatrix * viewPosition;

    float landWeight = step(0.5, aLand);
    gl_PointSize =
      uPointSize *
      mix(0.7, 1.55, landWeight) *
      (4.5 / max(2.0, -viewPosition.z));

    vColor = color;
    vAlpha = mix(0.34 + day * 0.16, 0.55 + day * 0.45, landWeight);
  }
`;

const globeFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 centered = gl_PointCoord - 0.5;
    float distanceToCenter = length(centered);
    float alpha = smoothstep(0.5, 0.14, distanceToCenter);
    gl_FragColor = vec4(vColor, alpha * vAlpha);
  }
`;

const glowVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-viewPosition.xyz);
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const glowFragment = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;

  void main() {
    float fresnel = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.6);
    gl_FragColor = vec4(vec3(0.45, 0.78, 0.82) * fresnel, fresnel * 0.5);
  }
`;

const SUN_DIRECTION = new THREE.Vector3(1, 0.35, 0.6).normalize();
const MUMBAI_MARKER = latLonToXyz(19.076, 72.8777, 1.6);

function Marker() {
  const pulseRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!pulseRef.current) return;
    const scale = 1 + Math.sin(state.clock.elapsedTime * 3.2) * 0.28;
    pulseRef.current.scale.setScalar(scale);
  });

  return (
    <group position={MUMBAI_MARKER}>
      <mesh>
        <sphereGeometry args={[0.032, 16, 16]} />
        <meshBasicMaterial color="#c8f169" toneMapped={false} />
      </mesh>
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.065, 16, 16]} />
        <meshBasicMaterial
          color="#c8f169"
          transparent
          opacity={0.28}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

interface GlobeSceneProps {
  tier: QualityTier;
  paused: boolean;
}

export function GlobeScene({ tier, paused }: GlobeSceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const dpr = useThree((state) => state.viewport.dpr ?? state.gl.getPixelRatio());
  const pointCount = QUALITY_TIERS[tier].globePoints;
  const geometry = useMemo(() => getGlobeGeometry(pointCount), [pointCount]);

  const uniforms = useMemo(
    () => ({
      uSunDir: { value: SUN_DIRECTION },
      uPointSize: { value: 2.35 * dpr },
    }),
    [dpr],
  );

  useFrame((_, delta) => {
    if (!paused && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.1;
    }
  });

  return (
    <>
      <color attach="background" args={["#06140f"]} />
      <group rotation={[-0.32, 0, -0.18]}>
        <group ref={groupRef}>
          <points geometry={geometry} frustumCulled={false}>
            <shaderMaterial
              vertexShader={globeVertex}
              fragmentShader={globeFragment}
              uniforms={uniforms}
              transparent
              depthWrite={false}
            />
          </points>
          <Marker />
        </group>
        <mesh scale={1.075}>
          <sphereGeometry args={[1.55, 64, 64]} />
          <shaderMaterial
            vertexShader={glowVertex}
            fragmentShader={glowFragment}
            transparent
            depthWrite={false}
            side={THREE.BackSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        rotateSpeed={0.55}
        minPolarAngle={Math.PI / 2 - 0.75}
        maxPolarAngle={Math.PI / 2 + 0.75}
      />
    </>
  );
}
