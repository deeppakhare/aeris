import Link from "next/link";

const palette = [
  { name: "Ivory", token: "bg", hex: "#F4F1E8", className: "bg-bg border border-line" },
  { name: "Forest", token: "forest", hex: "#0E2A23", className: "bg-forest" },
  { name: "Lime", token: "lime", hex: "#C8F169", className: "bg-lime" },
  { name: "Gold", token: "gold", hex: "#E9AD3C", className: "bg-gold" },
  { name: "Silver", token: "silver", hex: "#A9B6C0", className: "bg-silver" },
  { name: "Orange", token: "orange", hex: "#E36F43", className: "bg-orange" },
  { name: "Sky", token: "sky", hex: "#7CC5E2", className: "bg-sky" },
];

export default function HomePage() {
  return (
    <div className="bg-bg text-text min-h-screen">
      <header className="border-line border-b">
        <div className="container-editorial flex h-[76px] items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Aeris home">
            <span className="bg-forest text-lime grid size-8 place-items-center rounded-full font-mono text-[11px] font-semibold">
              A
            </span>
            <span className="text-[15px] font-bold tracking-[0.16em] uppercase">Aeris</span>
          </Link>
          <span className="text-muted font-mono text-[11px] tracking-[0.2em] uppercase">
            v2 · Phase 0
          </span>
        </div>
      </header>

      <main>
        <section className="container-editorial pt-20 pb-16 sm:pt-28 sm:pb-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-8">
              <p className="text-muted mb-5 font-mono text-[11px] font-semibold tracking-[0.28em] uppercase">
                <span className="bg-lime-strong mr-2 inline-block size-1.5 rounded-full align-middle" />
                Foundation · Design tokens · Self-hosted type
              </p>
              <h1 className="font-display text-forest max-w-4xl text-[clamp(3.4rem,9vw,7.5rem)] leading-[0.88] tracking-[-0.03em] text-balance">
                A calmer way to read the{" "}
                <em className="text-orange inline-block italic">living world.</em>
              </h1>
              <p className="text-muted mt-8 max-w-xl text-lg leading-relaxed">
                Aeris is being rebuilt for the living atmosphere — live weather, air quality, world
                clocks and precious-metal rates, composed as one editorial experience. The Next.js
                foundation and Aeris design system are now in place.
              </p>
            </div>

            <div className="flex flex-col justify-end lg:col-span-4">
              <div className="bg-forest text-bg shadow-float relative overflow-hidden rounded-[32px] p-7">
                <div
                  className="bg-lime absolute -top-16 -right-16 size-44 rounded-full opacity-80 blur-2xl"
                  aria-hidden="true"
                />
                <p className="text-lime relative font-mono text-[10px] tracking-[0.24em] uppercase">
                  Phase 0 · Live in the lab
                </p>
                <p className="font-display relative mt-4 text-3xl leading-tight">
                  Atmosphere, wind field, globe &amp; bullion.
                </p>
                <p className="text-bg/65 relative mt-4 text-sm leading-relaxed">
                  Four WebGL prototypes are running in the lab, with tiered quality and motion
                  fallbacks.
                </p>
                <Link
                  href="/lab"
                  className="bg-lime text-forest hover:bg-lime-soft relative mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors"
                >
                  Open prototype lab <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section
          className="border-line container-editorial border-t py-14"
          aria-labelledby="palette"
        >
          <div className="mb-7 flex items-end justify-between gap-6">
            <div>
              <p className="text-muted font-mono text-[10px] tracking-[0.24em] uppercase">
                Design tokens
              </p>
              <h2 id="palette" className="font-display text-forest mt-1 text-3xl">
                The Aeris palette
              </h2>
            </div>
            <span className="text-muted hidden font-mono text-[11px] sm:block">
              Ported from base.css → Tailwind v4 @theme
            </span>
          </div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
            {palette.map((color) => (
              <li key={color.token}>
                <div className={`h-20 rounded-[18px] ${color.className}`} />
                <p className="mt-2.5 text-sm font-semibold">{color.name}</p>
                <p className="text-muted font-mono text-[10px]">
                  {color.hex} · --{color.token}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-line container-editorial border-t py-14" aria-labelledby="type">
          <p className="text-muted font-mono text-[10px] tracking-[0.24em] uppercase">Typography</p>
          <h2 id="type" className="font-display text-forest mt-1 text-3xl">
            Three voices, self-hosted
          </h2>
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            <article className="bg-surface border-line rounded-[24px] border p-6">
              <p className="text-muted font-mono text-[10px] tracking-[0.2em] uppercase">
                Instrument Serif
              </p>
              <p className="font-display text-forest mt-4 text-5xl leading-none">
                Living sky <em>stillness.</em>
              </p>
              <p className="text-muted mt-4 text-sm">Display · editorial headlines</p>
            </article>
            <article className="bg-surface border-line rounded-[24px] border p-6">
              <p className="text-muted font-mono text-[10px] tracking-[0.2em] uppercase">Manrope</p>
              <p className="text-forest mt-4 text-2xl leading-snug font-semibold">
                Clear readings for weather, air and metals.
              </p>
              <p className="text-muted mt-4 text-sm">Sans · interface and body copy</p>
            </article>
            <article className="bg-surface border-line rounded-[24px] border p-6">
              <p className="text-muted font-mono text-[10px] tracking-[0.2em] uppercase">
                JetBrains Mono
              </p>
              <p className="text-forest mt-4 font-mono text-2xl leading-snug">
                24.6°C · AQI 42 · ₹11,842
              </p>
              <p className="text-muted mt-4 text-sm">Mono · live readings and labels</p>
            </article>
          </div>
        </section>
      </main>

      <footer className="border-line container-editorial text-muted flex flex-wrap items-center justify-between gap-3 border-t py-8 font-mono text-[11px]">
        <span>Aeris v2 · Phase 0 foundation</span>
        <span>Built for motion, WebGL and live data.</span>
      </footer>
    </div>
  );
}
