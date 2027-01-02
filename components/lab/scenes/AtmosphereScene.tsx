"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import type { AtmosphereCondition, TimeOfDay } from "../types";

const PALETTES: Record<
  TimeOfDay,
  { top: string; mid: string; horizon: string; sun: string; cloud: string }
> = {
  dawn: {
    top: "#28344f",
    mid: "#c96f4b",
    horizon: "#f2c48b",
    sun: "#ffd9a0",
    cloud: "#f6d7c3",
  },
  day: {
    top: "#3b86b8",
    mid: "#8fc9e6",
    horizon: "#e8f3f5",
    sun: "#fff4c8",
    cloud: "#ffffff",
  },
  dusk: {
    top: "#221f3d",
    mid: "#7c3f5c",
    horizon: "#e46f43",
    sun: "#ffb36b",
    cloud: "#d7a3a8",
  },
  night: {
    top: "#06141a",
    mid: "#0c2a33",
    horizon: "#163c32",
    sun: "#cfe9ff",
    cloud: "#b7d1d6",
  },
};

const CONDITIONS: Record<AtmosphereCondition, { code: number; cloudiness: number }> = {
  clear: { code: 0, cloudiness: 0.22 },
  cloudy: { code: 1, cloudiness: 0.82 },
  rain: { code: 2, cloudiness: 0.96 },
  snow: { code: 3, cloudiness: 0.78 },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uCondition;
  uniform float uCloudiness;
  uniform float uOctaves;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyMid;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uCloudColor;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    mat2 rotation = mat2(0.8, -0.6, 0.6, 0.8);

    for (int i = 0; i < 6; i++) {
      if (float(i) >= uOctaves) break;
      value += amplitude * noise(p);
      p = rotation * p * 2.03 + 17.7;
      amplitude *= 0.5;
    }

    return value;
  }

  void main() {
    vec2 uv = vUv;

    vec3 sky = mix(uHorizon, uSkyMid, smoothstep(0.0, 0.55, uv.y));
    sky = mix(sky, uSkyTop, smoothstep(0.35, 1.0, uv.y));

    // Sun or moon disc with warm atmospheric bloom.
    vec2 sunPosition = vec2(0.72, 0.62);
    float sunDistance = distance(uv, sunPosition);
    float sunDisc = smoothstep(0.085, 0.055, sunDistance);
    float sunGlow = exp(-sunDistance * 5.2) * 0.55;
    sky += uSunColor * (sunDisc * 1.35 + sunGlow);

    // Layered clouds, driven by condition + time.
    vec2 cloudUv = vec2(uv.x * 1.8 + uTime * 0.012, uv.y * 1.25);
    float cloudNoise = fbm(
      cloudUv * 2.1 + fbm(cloudUv * 1.2 + vec2(uTime * 0.008, 0.0)) * 0.85
    );
    float cloudMask =
      smoothstep(0.54 - uCloudiness * 0.32, 0.8, cloudNoise) *
      smoothstep(0.05, 0.4, uv.y);
    vec3 cloudColor = mix(uCloudColor * 0.7, uCloudColor * 1.08, smoothstep(0.35, 0.95, cloudNoise));
    cloudColor = mix(cloudColor, uHorizon * 1.05, smoothstep(0.5, 0.08, uv.y) * 0.52);
    sky = mix(sky, cloudColor, cloudMask * (0.5 + 0.5 * uCloudiness));

    // Rain streaks.
    if (uCondition > 1.5 && uCondition < 2.5) {
      float rainUv = uv.x * 74.0 + sin(uv.y * 8.0 + uTime * 2.0) * 0.45;
      float rain = smoothstep(
        0.985,
        1.0,
        sin(rainUv + uv.y * 12.0 - uTime * 13.0) * 0.5 + 0.5
      );
      float rainFade = smoothstep(0.0, 0.22, uv.y) * smoothstep(1.0, 0.82, uv.y);
      sky = mix(sky, vec3(0.78, 0.88, 0.92), rain * 0.42 * rainFade);
    }

    // Snow flakes.
    if (uCondition > 2.5) {
      vec2 snowUv = vec2(uv.x * 34.0, uv.y * 22.0 + uTime * 2.2);
      snowUv.x += sin(snowUv.y * 0.8) * 0.6;
      vec2 cell = floor(snowUv);
      vec2 local = fract(snowUv) - 0.5;
      float flake = step(0.93, hash(cell)) * smoothstep(0.38, 0.0, length(local));
      sky = mix(sky, vec3(0.95, 0.97, 0.99), flake * 0.8);
    }

    // Soft vignette + film grain.
    vec2 centered = uv - 0.5;
    float vignette = smoothstep(1.15, 0.32, length(centered * vec2(1.0, 1.1)));
    sky *= 0.86 + 0.18 * vignette;
    sky += (hash(gl_FragCoord.xy + uTime) - 0.5) * 0.026;

    gl_FragColor = vec4(sky, 1.0);
  }
`;

interface AtmosphereSceneProps {
  condition: AtmosphereCondition;
  timeOfDay: TimeOfDay;
  paused: boolean;
  octaves: number;
}

export function AtmosphereScene({ condition, timeOfDay, paused, octaves }: AtmosphereSceneProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(() => {
    const palette = PALETTES[timeOfDay];
    const conditionConfig = CONDITIONS[condition];

    return {
      uTime: { value: 0 },
      uCondition: { value: conditionConfig.code },
      uCloudiness: { value: conditionConfig.cloudiness },
      uOctaves: { value: octaves },
      uSkyTop: { value: new THREE.Color(palette.top) },
      uSkyMid: { value: new THREE.Color(palette.mid) },
      uHorizon: { value: new THREE.Color(palette.horizon) },
      uSunColor: { value: new THREE.Color(palette.sun) },
      uCloudColor: { value: new THREE.Color(palette.cloud) },
    };
  }, [condition, timeOfDay, octaves]);

  useFrame((_, delta) => {
    if (!paused && materialRef.current) {
      materialRef.current.uniforms.uTime.value += delta;
    }
  });

  return (
    <mesh frustumCulled={false} renderOrder={-1}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}
