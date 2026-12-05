"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, BookOpen } from "lucide-react";

/** Tactile spring, verified from `motion` 14.14.0 (re-exports `framer-motion` 14.14.0). */
const SPRING_TACTILE = {
  type: "spring",
  stiffness: 400,
  damping: 32,
  mass: 0.8,
} as const;

const staggerItem = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 },
};

/** Hero dual CTAs — Get started (primary) + Read the docs (secondary). */
export function HeroCtas({
  primaryHref,
  secondaryHref,
}: {
  primaryHref: string;
  secondaryHref: string;
}) {
  const router = useRouter();

  return (
    <motion.div
      variants={staggerItem}
      className="mt-8 flex w-full flex-col gap-[12px] min-tablet:flex-row min-tablet:gap-[12px]"
    >
      <motion.button
        type="button"
        whileTap={{ scale: 0.985 }}
        transition={SPRING_TACTILE}
        onClick={() => router.push(primaryHref)}
        className="h-[44px] w-full min-tablet:h-[42px] min-tablet:w-auto cursor-pointer rounded-md bg-df-cta px-5 text-sm font-semibold text-white transition-colors hover:bg-df-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Get started
        <ArrowRight className="size-4" aria-hidden="true" />
      </motion.button>
      <motion.button
        type="button"
        whileTap={{ scale: 0.985 }}
        transition={SPRING_TACTILE}
        onClick={() => router.push(secondaryHref)}
        className="h-[44px] w-full min-tablet:h-[42px] min-tablet:w-auto cursor-pointer rounded-md border border-df-cta px-5 text-sm font-semibold text-df-cta transition-colors hover:bg-df-cta hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <BookOpen className="size-4" aria-hidden="true" />
        Read the docs
      </motion.button>
    </motion.div>
  );
}
