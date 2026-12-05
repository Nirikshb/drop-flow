"use client";

import { motion } from "motion/react";

import { HeroCtas } from "@/components/marketing/HeroCtas";
import { HeroIsometric } from "@/components/marketing/HeroIsometric";

/** Hero stagger sequence (Framer Motion, `staggerChildren: 0.07`). */
const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07 } },
};

const staggerItem = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 },
};

/** Hero section: status badge, H1, subheadline, dual CTAs and the isometric pipeline. */
export function Hero() {
  return (
    <section className="relative overflow-hidden border-b">
      <div className="absolute inset-0 blueprint-grid" aria-hidden="true" />
      <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 gap-[32px] py-[40px] min-tablet:gap-[40px] min-laptop:grid-cols-[7fr_5fr] min-laptop:py-[64px] min-wide:max-desktop:gap-[40px] min-desktop:gap-[48px] min-desktop:py-[96px] min-wide:py-[80px] min-tablet:max-laptop:py-[56px]"
        >
          <motion.div variants={staggerItem}>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-df-light-border bg-df-tab px-2.5 py-1 text-[11px] font-medium text-df-slate">
              <span className="size-1.5 rounded-full bg-df-accent" aria-hidden="true" />
              Developer infrastructure · Uploads
            </span>
          </motion.div>

          <motion.div variants={staggerItem} className="mt-6">
            <h1 className="text-[30px] leading-[36px] tracking-[-0.025em] min-tablet:max-laptop:text-[38px] min-tablet:max-laptop:leading-[44px] min-laptop:max-wide:text-[40px] min-laptop:max-wide:leading-[46px] min-wide:max-desktop:text-[44px] min-wide:max-desktop:leading-[50px] min-desktop:text-[48px] min-desktop:leading-[54px] min-desktop:tracking-[-0.03em]">
              File uploads and asset management, without building the infrastructure.
            </h1>
          </motion.div>

          <motion.div variants={staggerItem} className="mt-6 max-w-[580px]">
            <p className="text-[15px] leading-[24px] min-desktop:text-[18px] min-desktop:leading-[28px]">
              One SDK for validation, direct-to-storage uploads, progress and
              asset management. Dropflow handles the plumbing so you can keep
              building.
            </p>
          </motion.div>

          <motion.div variants={staggerItem}>
            <HeroCtas primaryHref="/signup" secondaryHref="/docs" />
          </motion.div>

          <motion.div variants={staggerItem}>
            <HeroIsometric />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
