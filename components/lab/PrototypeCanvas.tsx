"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";

import type { QualityTier } from "@/lib/lab/quality";
import { QUALITY_TIERS } from "@/lib/lab/quality";

import { AtmosphereScene } from "./scenes/AtmosphereScene";
import { BullionScene } from "./scenes/BullionScene";
import { GlobeScene } from "./scenes/GlobeScene";
import { WindScene } from "./scenes/WindScene";
import type { AtmosphereCondition, SceneId, TimeOfDay } from "./types";

export interface LabSettings {
  scene: SceneId;
  tier: QualityTier;
  paused: boolean;
  condition: AtmosphereCondition;
  timeOfDay: TimeOfDay;
  windSpeed: number;
  windDirection: number;
  aqi: number;
}

interface FpsReporterProps {
  onFps: (fps: number) => void;
  paused: boolean;
  invalidateKey: string;
}

function FpsReporter({ onFps, paused, invalidateKey }: FpsReporterProps) {
  const frames = useRef(0);
  const lastReport = useRef(0);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    invalidate();
  }, [invalidate, invalidateKey]);

  useEffect(() => {
    if (paused) onFps(0);
  }, [paused, onFps]);

  useFrame(() => {
    if (paused) return;

    const now = performance.now();
    if (lastReport.current === 0) {
      lastReport.current = now;
      return;
    }

    frames.current += 1;
    const elapsed = now - lastReport.current;

    if (elapsed >= 500) {
      onFps(Math.round((frames.current * 1000) / elapsed));
      frames.current = 0;
      lastReport.current = now;
    }
  });

  return null;
}

interface PrototypeCanvasProps {
  settings: LabSettings;
  onFps: (fps: number) => void;
}

export default function PrototypeCanvas({ settings, onFps }: PrototypeCanvasProps) {
  const { scene, tier, paused, condition, timeOfDay, windSpeed, windDirection, aqi } = settings;
  const tierConfig = QUALITY_TIERS[tier];
  const invalidateKey = buildInvalidateKey(settings);

  return (
    <Canvas
      key={scene}
      dpr={tierConfig.dpr}
      frameloop={paused ? "demand" : "always"}
      camera={{
        position: [0, 0, scene === "globe" ? 5.2 : 4.8],
        fov: 42,
        near: 0.1,
        far: 100,
      }}
      gl={{
        antialias: tierConfig.antialias,
        alpha: false,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <color attach="background" args={[scene === "wind" ? "#05130f" : "#06140f"]} />

      {scene === "atmosphere" && (
        <AtmosphereScene
          condition={condition}
          timeOfDay={timeOfDay}
          paused={paused}
          octaves={tierConfig.atmosphereOctaves}
        />
      )}

      {scene === "wind" && (
        <WindScene
          speed={windSpeed}
          direction={windDirection}
          aqi={aqi}
          paused={paused}
          particles={tierConfig.windParticles}
        />
      )}

      {scene === "globe" && <GlobeScene tier={tier} paused={paused} />}

      {scene === "bullion" && <BullionScene paused={paused} />}

      <FpsReporter onFps={onFps} paused={paused} invalidateKey={invalidateKey} />
    </Canvas>
  );
}

function buildInvalidateKey(settings: LabSettings): string {
  return [
    settings.scene,
    settings.tier,
    settings.condition,
    settings.timeOfDay,
    settings.windSpeed,
    settings.windDirection,
    settings.aqi,
  ].join("|");
}
