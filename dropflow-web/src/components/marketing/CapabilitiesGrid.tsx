"use client";

import type { CSSProperties } from "react";
import { motion } from "motion/react";
import {
  Database,
  FolderOpen,
  KeyRound,
  Layers,
  SearchCheck,
  Upload,
} from "lucide-react";

import { SectionHeading } from "@/components/marketing/section";

/** Architectural elevation shadow for the elevated planes. */
const CARD_ELEVATION: CSSProperties = {
  filter:
    "drop-shadow(0 1px 2px rgba(9, 9, 11, 0.04)) drop-shadow(0 8px 24px rgba(9, 9, 11, 0.06))",
};

const capabilities = [
  {
    title: "Direct uploads",
    description:
      "Upload files straight from the browser — bytes go to your bucket, not through Dropflow.",
    icon: Upload,
  },
  {
    title: "Asset management",
    description:
      "Browse, filter and manage every upload as a queryable asset with metadata and history.",
    icon: FolderOpen,
  },
  {
    title: "Project-level separation",
    description:
      "Isolate projects, buckets and credentials per customer — nothing crosses boundaries.",
    icon: Layers,
  },
  {
    title: "API keys",
    description:
      "Create, revoke and scope API keys for programmatic access, per project.",
    icon: KeyRound,
  },
  {
    title: "Usage visibility",
    description:
      "Track storage, upload counts and request volume with per-month reporting.",
    icon: SearchCheck,
  },
  {
    title: "Customer-owned storage",
    description:
      "Your files live in your bucket — AWS S3 or Cloudflare R2. We never take custody.",
    icon: Database,
  },
];

/** Core Capabilities Grid: 6-card architectural grid (Point 6). */
export function CapabilitiesGrid() {
  return (
    <section id="capabilities" className="border-t border-df-light-border py-[88px]">
      <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
        <div className="max-w-3xl">
          <SectionHeading
            eyebrow="Core capabilities"
            title="Everything an upload pipeline needs"
            description="Practical primitives that remove entire categories of bugs from your app."
            align="center"
          />
        </div>
        <div className="mt-10 grid grid-cols-1 gap-[16px] min-tablet:grid-cols-2 min-tablet:gap-[20px] min-laptop:grid-cols-3 min-laptop:gap-[20px] min-wide:gap-[24px]">
          {capabilities.map((cap) => (
            <motion.div
              key={cap.title}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2 }}
              className="rounded-xl border border-df-light-border bg-df-card p-6"
              style={CARD_ELEVATION}
            >
              <cap.icon className="size-5 text-df-accent" aria-hidden="true" />
              <h3 className="mt-4 text-[17px] font-semibold tracking-tight text-df-ink">
                {cap.title}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-df-slate">
                {cap.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
