"use client";

import dynamic from "next/dynamic";

const PrototypeLab = dynamic(() => import("./PrototypeLab"), {
  ssr: false,
  loading: () => (
    <div className="bg-bg text-muted grid min-h-screen place-items-center font-mono text-[10px] tracking-[0.24em] uppercase">
      Loading prototype lab…
    </div>
  ),
});

export default function LabLoader() {
  return <PrototypeLab />;
}
