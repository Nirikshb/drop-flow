"use client";

import { motion } from "motion/react";

import { SectionHeading } from "@/components/marketing/section";

/** How It Works stagger sequence. */
const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07 } },
};

const staggerItem = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 },
};

const howItWorksSteps = [
  {
    index: "01",
    title: "Connect your storage",
    description:
      "Tell Dropflow which bucket holds your files — AWS S3 or Cloudflare R2 — and we keep metadata separate from your data.",
  },
  {
    index: "02",
    title: "Install the SDK",
    description:
      "Add @dropflow/sdk to your app and initialize it with your project's public key. Two lines of code.",
  },
  {
    index: "03",
    title: "Upload and manage assets",
    description:
      "Upload files from the browser; Dropflow handles validation, retries and asset metadata for you.",
  },
];

/** How It Works: 3-step horizontal flow with monospace indices (Point 4). */
export function HowItWorks() {
  return (
    <section className="border-t border-df-light-border py-[88px]">
      <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
        <div className="max-w-3xl">
          <SectionHeading
            eyebrow="How it works"
            title="Connect storage, install the SDK, ship uploads."
            description="Three steps from an empty bucket to a production-ready upload flow."
            align="center"
          />
        </div>
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="mt-14 grid gap-[16px] min-tablet:grid-cols-3 min-laptop:gap-[20px] min-wide:gap-[24px]"
        >
          {howItWorksSteps.map((step) => (
            <motion.div
              variants={staggerItem}
              key={step.index}
              className="rounded-xl border border-df-light-border bg-df-card p-6"
            >
              <span className="font-mono text-[12px] tracking-wider text-df-muted uppercase">
                {step.index}
              </span>
              <h3 className="mt-3 text-[17px] font-semibold tracking-tight text-df-ink">
                {step.title}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-df-slate">
                {step.description}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
