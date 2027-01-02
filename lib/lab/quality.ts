export type QualityTier = "high" | "medium" | "lite";

export interface QualitySignals {
  cores: number;
  memoryGb: number;
  saveData: boolean;
  reducedMotion: boolean;
}

export interface TierSettings {
  dpr: [number, number];
  atmosphereOctaves: number;
  windParticles: number;
  globePoints: number;
  antialias: boolean;
}

export const QUALITY_TIERS: Record<QualityTier, TierSettings> = {
  high: {
    dpr: [1, 1.75],
    atmosphereOctaves: 5,
    windParticles: 4200,
    globePoints: 8800,
    antialias: true,
  },
  medium: {
    dpr: [1, 1.4],
    atmosphereOctaves: 4,
    windParticles: 2600,
    globePoints: 5600,
    antialias: true,
  },
  lite: {
    dpr: [1, 1],
    atmosphereOctaves: 3,
    windParticles: 1200,
    globePoints: 3000,
    antialias: false,
  },
};

export function pickQualityTier(signals: QualitySignals): QualityTier {
  if (signals.saveData || signals.reducedMotion) return "lite";
  if (signals.cores >= 8 && signals.memoryGb >= 8) return "high";
  if (signals.cores >= 4 && signals.memoryGb >= 4) return "medium";
  return "lite";
}

export function detectQualityTier(): QualityTier {
  if (typeof window === "undefined") return "medium";

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };

  return pickQualityTier({
    cores: nav.hardwareConcurrency ?? 4,
    memoryGb: nav.deviceMemory ?? 4,
    saveData: Boolean(nav.connection?.saveData),
    reducedMotion:
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(prefers-reduced-data: reduce)").matches,
  });
}

export function supportsWebGL(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
