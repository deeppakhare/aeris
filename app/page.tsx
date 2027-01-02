export default function HomePage() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div className="max-w-xl">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.32em] text-emerald-700">
          Phase 0 · Scaffold
        </p>
        <h1 className="mt-4 text-5xl font-bold tracking-tight text-emerald-950 sm:text-6xl">
          Aeris v2 is booting.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          The Next.js foundation is in place. Design tokens, tooling and the WebGL prototype lab arrive in
          the next commits.
        </p>
      </div>
    </main>
  );
}
