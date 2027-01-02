"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";

import { cx } from "@/lib/cx";
import { aqiBand, aqiColor } from "@/lib/lab/aqi";
import type { QualityTier } from "@/lib/lab/quality";
import { detectQualityTier, QUALITY_TIERS, supportsWebGL } from "@/lib/lab/quality";

import type { LabSettings } from "./PrototypeCanvas";
import type { AtmosphereCondition, SceneId, TimeOfDay } from "./types";

const PrototypeCanvas = dynamic(() => import("./PrototypeCanvas"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center font-mono text-[10px] tracking-[0.24em] text-white/55 uppercase">
      Preparing WebGL…
    </div>
  ),
});

interface SceneMeta {
  id: SceneId;
  index: string;
  label: string;
  caption: string;
  title: string;
  description: string;
  notes: string[];
}

const SCENES: ReadonlyArray<SceneMeta> = [
  {
    id: "atmosphere",
    index: "01",
    label: "Atmosphere",
    caption: "Live sky shader",
    title: "Atmosphere engine",
    description:
      "A full-screen GLSL atmosphere built from layered FBM clouds, a sun bloom and condition-aware rain or snow. Time of day interpolates the palette.",
    notes: ["FBM clouds", "Sun bloom", "Rain / snow", "Film grain"],
  },
  {
    id: "wind",
    index: "02",
    label: "Wind field",
    caption: "Direction + AQI flow",
    title: "Wind field",
    description:
      "Particles drift along the wind vector while AQI shifts both the streamlines and particle colour. Speed and direction are uniform-driven.",
    notes: ["Instanced points", "Wind vector", "AQI hue", "Additive blending"],
  },
  {
    id: "globe",
    index: "03",
    label: "Globe",
    caption: "Day / night dot matrix",
    title: "Dot-matrix globe",
    description:
      "Land-aware points are sampled on a Fibonacci sphere with a shader-drawn day/night terminator, twilight band and a live city marker.",
    notes: ["Natural Earth 110m", "d3-geo land mask", "Point shader", "Orbit drag"],
  },
  {
    id: "bullion",
    index: "04",
    label: "Bullion",
    caption: "Brushed metal study",
    title: "Bullion material study",
    description:
      "Gold and silver coins built from MeshPhysicalMaterial, a procedural brushed normal map and a Lightformer studio environment — no HDRI downloads.",
    notes: ["Procedural normal map", "Lightformer studio", "Metalness 1.0", "Pointer tilt"],
  },
];

const TIME_OPTIONS: ReadonlyArray<{ value: TimeOfDay; label: string }> = [
  { value: "dawn", label: "Dawn" },
  { value: "day", label: "Day" },
  { value: "dusk", label: "Dusk" },
  { value: "night", label: "Night" },
];

const CONDITION_OPTIONS: ReadonlyArray<{ value: AtmosphereCondition; label: string }> = [
  { value: "clear", label: "Clear" },
  { value: "cloudy", label: "Cloudy" },
  { value: "rain", label: "Rain" },
  { value: "snow", label: "Snow" },
];

const TIER_OPTIONS: ReadonlyArray<{ value: QualityTier; label: string }> = [
  { value: "lite", label: "Lite" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-muted font-mono text-[10px] tracking-[0.22em] uppercase">
        {label}
      </legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={cx(
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              value === option.value
                ? "border-forest bg-forest text-lime"
                : "border-line bg-surface text-ink hover:border-line-strong",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function RangeControl({
  label,
  value,
  min,
  max,
  unit,
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  hint?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-muted font-mono text-[10px] tracking-[0.22em] uppercase">
          {label}
        </span>
        <span className="text-forest font-mono text-xs font-semibold">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="accent-forest mt-2 w-full"
      />
      {hint ? <span className="text-muted mt-1 block text-[11px]">{hint}</span> : null}
    </label>
  );
}

export default function PrototypeLab() {
  const [tier, setTier] = useState<QualityTier>(() => detectQualityTier());
  const [scene, setScene] = useState<SceneId>("atmosphere");
  const [paused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [webgl] = useState(() => supportsWebGL());
  const [fps, setFps] = useState(0);

  const [condition, setCondition] = useState<AtmosphereCondition>("cloudy");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("dusk");
  const [windSpeed, setWindSpeed] = useState(46);
  const [windDirection, setWindDirection] = useState(70);
  const [aqi, setAqi] = useState(42);

  const handleFps = useCallback((value: number) => setFps(value), []);

  const settings = useMemo<LabSettings>(
    () => ({
      scene,
      tier,
      paused,
      condition,
      timeOfDay,
      windSpeed,
      windDirection,
      aqi,
    }),
    [scene, tier, paused, condition, timeOfDay, windSpeed, windDirection, aqi],
  );

  const currentScene = SCENES.find((item) => item.id === scene) ?? SCENES[0];
  const tierConfig = QUALITY_TIERS[tier];
  const currentAqiBand = aqiBand(aqi);

  const fpsLabel = paused ? "Paused" : !webgl ? "No WebGL" : fps > 0 ? `${fps} fps` : "Measuring…";

  return (
    <div className="bg-bg text-text min-h-screen">
      <header className="border-line border-b">
        <div className="container-editorial flex h-[76px] items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Aeris home">
            <span className="bg-forest text-lime grid size-8 place-items-center rounded-full font-mono text-[11px] font-semibold">
              A
            </span>
            <span className="text-[15px] font-bold tracking-[0.16em] uppercase">Aeris</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-muted hover:text-forest hidden text-xs font-semibold sm:inline"
            >
              ← Back to overview
            </Link>
            <span className="text-muted font-mono text-[10px] tracking-[0.2em] uppercase">
              Phase 0 · Lab
            </span>
          </div>
        </div>
      </header>

      <main className="container-editorial pt-12 pb-20 sm:pt-16">
        <section className="mb-10 grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <p className="text-muted mb-4 font-mono text-[11px] font-semibold tracking-[0.28em] uppercase">
              <span className="bg-lime-strong mr-2 inline-block size-1.5 rounded-full align-middle" />
              WebGL prototype lab
            </p>
            <h1 className="font-display text-forest max-w-3xl text-[clamp(3rem,7.4vw,6.4rem)] leading-[0.9] tracking-[-0.03em] text-balance">
              Four scenes, one{" "}
              <em className="text-orange inline-block italic">living atmosphere.</em>
            </h1>
          </div>
          <p className="text-muted max-w-lg text-base leading-relaxed lg:col-span-4">
            These are the Phase 0 feasibility prototypes for Aeris 2.0. Try the controls, switch
            quality tiers and watch the frame rate — every scene is built to be driven by live
            weather, AQI, wind and metal data in Phase 2.
          </p>
        </section>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="bg-forest shadow-float relative overflow-hidden rounded-[32px] text-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <span
                    className={cx("size-2 rounded-full", paused ? "bg-gold" : "bg-lime")}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[10px] tracking-[0.22em] text-white/70 uppercase">
                    {currentScene.index} · {currentScene.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px]">
                  <span className="rounded-full border border-white/15 px-2.5 py-1 text-white/70 uppercase">
                    {tier} tier
                  </span>
                  <span
                    className={cx(
                      "rounded-full border px-2.5 py-1 font-semibold uppercase tabular-nums",
                      paused
                        ? "border-gold/40 bg-gold/15 text-gold"
                        : "border-lime/40 bg-lime/15 text-lime",
                    )}
                  >
                    {fpsLabel}
                  </span>
                </div>
              </div>

              <div className="relative aspect-[16/10] w-full sm:aspect-[16/9]">
                {webgl ? (
                  <PrototypeCanvas settings={settings} onFps={handleFps} />
                ) : (
                  <div className="from-forest-2 via-forest to-forest grid h-full place-items-center bg-gradient-to-br p-8 text-center">
                    <div className="max-w-md">
                      <p className="text-lime font-mono text-[10px] tracking-[0.24em] uppercase">
                        Static fallback
                      </p>
                      <p className="font-display mt-3 text-4xl leading-tight sm:text-5xl">
                        {currentScene.title}
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-white/65">
                        WebGL is unavailable in this browser, so the scene is replaced with a
                        readable static poster. All controls and readings remain in the page.
                      </p>
                      <p className="mt-5 font-mono text-[10px] tracking-[0.18em] text-white/45 uppercase">
                        {scene === "atmosphere"
                          ? `${timeOfDay} · ${condition}`
                          : scene === "wind"
                            ? `${windSpeed} km/h · ${windDirection}° · AQI ${aqi}`
                            : currentScene.caption}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-white/10 px-5 py-4 font-mono text-[10px] tracking-[0.12em] text-white/50 uppercase sm:px-6">
                {currentScene.notes.map((note) => (
                  <span key={note}>{note}</span>
                ))}
              </div>
            </div>
          </div>

          <aside className="bg-surface border-line rounded-[32px] border p-5 sm:p-6 lg:col-span-4">
            <p className="text-muted font-mono text-[10px] tracking-[0.24em] uppercase">
              Prototype scenes
            </p>
            <div className="mt-3 grid gap-2">
              {SCENES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={scene === item.id}
                  onClick={() => setScene(item.id)}
                  className={cx(
                    "flex items-center gap-3 rounded-[18px] border px-4 py-3 text-left transition-colors",
                    scene === item.id
                      ? "border-forest bg-forest text-white"
                      : "border-line hover:border-line-strong",
                  )}
                >
                  <span
                    className={cx(
                      "font-mono text-[10px]",
                      scene === item.id ? "text-lime" : "text-muted-2",
                    )}
                  >
                    {item.index}
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold">{item.label}</span>
                    <span
                      className={cx(
                        "block text-[11px]",
                        scene === item.id ? "text-white/60" : "text-muted",
                      )}
                    >
                      {item.caption}
                    </span>
                  </span>
                </button>
              ))}
            </div>

            <div className="border-line mt-5 border-t pt-5">
              <h2 className="font-display text-forest text-2xl leading-tight">
                {currentScene.title}
              </h2>
              <p className="text-muted mt-1.5 text-sm leading-relaxed">
                {currentScene.description}
              </p>
            </div>

            <div className="border-line mt-5 space-y-4 border-t pt-5">
              {scene === "atmosphere" ? (
                <>
                  <Segmented
                    label="Time of day"
                    value={timeOfDay}
                    options={TIME_OPTIONS}
                    onChange={setTimeOfDay}
                  />
                  <Segmented
                    label="Condition"
                    value={condition}
                    options={CONDITION_OPTIONS}
                    onChange={setCondition}
                  />
                </>
              ) : null}

              {scene === "wind" ? (
                <>
                  <RangeControl
                    label="Wind speed"
                    value={windSpeed}
                    min={0}
                    max={100}
                    unit=" km/h"
                    onChange={setWindSpeed}
                  />
                  <RangeControl
                    label="Wind direction"
                    value={windDirection}
                    min={0}
                    max={359}
                    unit="°"
                    onChange={setWindDirection}
                  />
                  <RangeControl
                    label="Air quality"
                    value={aqi}
                    min={0}
                    max={300}
                    unit=" AQI"
                    hint={currentAqiBand.label}
                    onChange={setAqi}
                  />
                  <div className="bg-forest flex items-center justify-between rounded-[18px] px-4 py-3 text-white">
                    <span className="font-mono text-[10px] tracking-[0.18em] text-white/55 uppercase">
                      AQI colour
                    </span>
                    <span className="flex items-center gap-2 font-mono text-xs">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: aqiColor(aqi) }}
                        aria-hidden="true"
                      />
                      {aqiColor(aqi).toUpperCase()}
                    </span>
                  </div>
                </>
              ) : null}

              {scene === "globe" ? (
                <dl className="bg-forest grid grid-cols-2 gap-4 rounded-[18px] p-4 font-mono text-[10px] text-white/55">
                  <div>
                    <dt className="tracking-[0.16em] uppercase">Marker</dt>
                    <dd className="mt-1 text-white">Mumbai</dd>
                  </div>
                  <div>
                    <dt className="tracking-[0.16em] uppercase">Points</dt>
                    <dd className="mt-1 text-white">{tierConfig.globePoints}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="tracking-[0.16em] uppercase">Interaction</dt>
                    <dd className="mt-1 text-white/80">
                      Drag to orbit · auto-rotates · terminator tracks world sun direction
                    </dd>
                  </div>
                </dl>
              ) : null}

              {scene === "bullion" ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="border-line rounded-[18px] border p-3">
                      <span className="bg-gold block size-3 rounded-full" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold">Gold 24K</p>
                      <p className="text-muted font-mono text-[10px]">roughness 0.24 · metal 1.0</p>
                    </div>
                    <div className="border-line rounded-[18px] border p-3">
                      <span className="bg-silver block size-3 rounded-full" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold">Silver 999</p>
                      <p className="text-muted font-mono text-[10px]">roughness 0.30 · metal 1.0</p>
                    </div>
                  </div>
                  <p className="text-muted text-[11px] leading-relaxed">
                    Move the pointer over the scene for a subtle specular tilt. No external HDRI or
                    texture downloads are used.
                  </p>
                </>
              ) : null}
            </div>

            <div className="border-line mt-5 space-y-4 border-t pt-5">
              <Segmented
                label="Quality tier"
                value={tier}
                options={TIER_OPTIONS}
                onChange={setTier}
              />
              <p className="text-muted font-mono text-[10px] leading-relaxed">
                DPR {tierConfig.dpr.join("–")} · {tierConfig.globePoints} globe points ·{" "}
                {tierConfig.windParticles} wind particles · {tierConfig.atmosphereOctaves} FBM
                octaves
              </p>
              <button
                type="button"
                aria-pressed={paused}
                onClick={() => setPaused((value) => !value)}
                className={cx(
                  "w-full rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors",
                  paused
                    ? "border-forest bg-forest text-lime"
                    : "border-line text-ink hover:border-line-strong",
                )}
              >
                {paused ? "Resume motion" : "Pause motion"}
              </button>
            </div>
          </aside>
        </div>

        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="bg-surface border-line rounded-[24px] border p-5">
            <p className="text-muted font-mono text-[10px] tracking-[0.2em] uppercase">
              Frame budget
            </p>
            <p className="text-forest mt-2 text-sm leading-relaxed">
              60 fps target on modern desktop, ≥ 30 fps for the lite tier on mid-range phones.
            </p>
          </div>
          <div className="bg-surface border-line rounded-[24px] border p-5">
            <p className="text-muted font-mono text-[10px] tracking-[0.2em] uppercase">
              Quality tiers
            </p>
            <p className="text-forest mt-2 text-sm leading-relaxed">
              High, medium and lite scale DPR, FBM octaves, particle counts and globe resolution
              from one shared config.
            </p>
          </div>
          <div className="bg-surface border-line rounded-[24px] border p-5">
            <p className="text-muted font-mono text-[10px] tracking-[0.2em] uppercase">
              Graceful fallbacks
            </p>
            <p className="text-forest mt-2 text-sm leading-relaxed">
              Reduced motion starts paused, data-saver picks the lite tier and missing WebGL renders
              a readable static poster.
            </p>
          </div>
        </section>

        <p className="text-muted mt-8 max-w-3xl text-xs leading-relaxed">
          Prototype controls are intentionally local for Phase 0. In Phase 2 each scene is wired to
          live Open-Meteo weather and AQI, world-clock data, and Gold-API / ExchangeRate-API
          readings with loading, error and stale-reading states.
        </p>
      </main>

      <footer className="border-line container-editorial text-muted flex flex-wrap items-center justify-between gap-3 border-t py-8 font-mono text-[11px]">
        <span>Aeris v2 · Phase 0 prototype lab</span>
        <span>No HDRI · procedural materials · tiered WebGL</span>
      </footer>
    </div>
  );
}
