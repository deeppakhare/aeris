import type { Metadata } from "next";

import LabLoader from "@/components/lab/LabLoader";

export const metadata: Metadata = {
  title: "Prototype lab — Aeris v2",
  description:
    "Phase 0 WebGL prototypes for Aeris: atmosphere shader, wind field, dot-matrix globe and bullion material study.",
};

export default function LabPage() {
  return <LabLoader />;
}
