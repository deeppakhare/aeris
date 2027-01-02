"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { aqiColor } from "@/lib/lab/aqi";

const backgroundVertex = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const backgroundFragment = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform vec2 uDirection;
  uniform vec3 uAqiColor;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amplitude * noise(p);
      p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.04 + 5.2;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = vUv;
    vec3 color = mix(vec3(0.02, 0.06, 0.05), vec3(0.05, 0.14, 0.12), uv.y);
    color += uAqiColor * 0.045 * (0.5 + 0.5 * uv.y);

    // Rotate the flow lines into the wind direction.
    float angle = atan(uDirection.y, uDirection.x);
    float c = cos(-angle);
    float s = sin(-angle);
    vec2 rotated = mat2(c, -s, s, c) * (uv - 0.5);
    float flowNoise = fbm(vec2(rotated.x * 2.4 - uTime * uSpeed * 1.4, rotated.y * 2.4));
    float stream = sin(rotated.y * 38.0 + flowNoise * 5.2 + uTime * 0.35);
    float line = smoothstep(0.965, 1.0, stream) * smoothstep(0.78, 0.1, abs(rotated.x));
    color += uAqiColor * line * (0.18 + 0.14 * uSpeed * 4.0);

    float vignette = smoothstep(0.95, 0.25, length(uv - 0.5));
    color *= 0.82 + 0.22 * vignette;
    gl_FragColor = vec4(color, 1.0);
  }
`;

const pointsVertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uSize;
  uniform float uDpr;
  uniform vec2 uDirection;
  uniform vec3 uAqiColor;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float speedFactor = 0.35 + aSeed * 0.9;
    vec2 drifted = position.xy + uDirection * uTime * uSpeed * speedFactor + 0.5;
    vec2 wrapped = mod(drifted, 1.0);

    float edge =
      smoothstep(0.0, 0.09, wrapped.x) *
      smoothstep(1.0, 0.91, wrapped.x) *
      smoothstep(0.0, 0.1, wrapped.y) *
      smoothstep(1.0, 0.9, wrapped.y);

    vec2 clip = (wrapped - 0.5) * 2.0;
    gl_Position = vec4(clip, 0.0, 1.0);
    gl_PointSize = uSize * uDpr * (0.55 + aSeed * 0.9);
    vAlpha = edge * (0.3 + aSeed * 0.7);
    vColor = mix(uAqiColor, vec3(1.0, 0.97, 0.88), aSeed * 0.32);
  }
`;

const pointsFragment = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec2 centered = gl_PointCoord - 0.5;
    float distanceToCenter = length(centered);
    float alpha = smoothstep(0.5, 0.04, distanceToCenter);
    gl_FragColor = vec4(vColor, alpha * vAlpha);
  }
`;

function createWindGeometry(count: number): THREE.BufferGeometry {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  let seed = 42;

  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    positions[i * 3] = random();
    positions[i * 3 + 1] = random();
    positions[i * 3 + 2] = 0;
    seeds[i] = random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

interface WindSceneProps {
  speed: number;
  direction: number;
  aqi: number;
  paused: boolean;
  particles: number;
}

export function WindScene({ speed, direction, aqi, paused, particles }: WindSceneProps) {
  const backgroundMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const pointsMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const geometry = useMemo(() => createWindGeometry(particles), [particles]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const shared = useMemo(() => {
    const angle = (direction * Math.PI) / 180;
    const aqiHex = aqiColor(aqi);

    return {
      direction: new THREE.Vector2(Math.cos(angle), Math.sin(angle)),
      speed: 0.04 + (speed / 100) * 0.34,
      color: new THREE.Color(aqiHex),
    };
  }, [speed, direction, aqi]);

  const backgroundUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: shared.speed },
      uDirection: { value: shared.direction },
      uAqiColor: { value: shared.color },
    }),
    [shared],
  );

  const pointUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: shared.speed },
      uDirection: { value: shared.direction },
      uAqiColor: { value: shared.color },
      uSize: { value: 2.1 },
      uDpr: { value: 1 },
    }),
    [shared],
  );

  useFrame((state, delta) => {
    if (paused) return;
    if (backgroundMaterialRef.current) {
      backgroundMaterialRef.current.uniforms.uTime.value += delta;
    }
    if (pointsMaterialRef.current) {
      pointsMaterialRef.current.uniforms.uTime.value += delta;
      pointsMaterialRef.current.uniforms.uDpr.value =
        state.viewport.dpr ?? state.gl.getPixelRatio();
    }
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={backgroundMaterialRef}
          vertexShader={backgroundVertex}
          fragmentShader={backgroundFragment}
          uniforms={backgroundUniforms}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      <points geometry={geometry} frustumCulled={false} renderOrder={0}>
        <shaderMaterial
          ref={pointsMaterialRef}
          vertexShader={pointsVertex}
          fragmentShader={pointsFragment}
          uniforms={pointUniforms}
          transparent
          depthTest={false}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}
