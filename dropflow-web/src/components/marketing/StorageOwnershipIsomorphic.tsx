"use client";

import type { CSSProperties } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/utils";

/**
 * 2-tier isometric separation diagram. Verified against Wikipedia
 * (Isometric projection: the x-axis extends diagonally down-and-right, the
 * y-axis diagonally down-left, z-axis straight up):
 *   screenX = (a − b)·cos30°,  screenY = (a + b)·sin30° − z
 */
const COS30 = 0.8660254037844386;
const SIN30 = 0.5;

interface IsoBox {
  a: number; /** Base along the screen-down axis. */
  b: number; /** Base along the screen-down-left axis. */
  w: number; /** Depth along the screen-down-right axis. */
  d: number; /** Depth along the screen-down-left axis. */
  h: number; /** Height. */
  z: number; /** Base height (up). */
}

function iso(a: number, b: number, z: number): { x: number; y: number } {
  return { x: (a - b) * COS30, y: (a + b) * SIN30 - z };
}

function facePoints(box: IsoBox, z: number): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = [];
  for (const x of [box.a, box.a + box.w]) {
    for (const y of [box.b, box.b + box.d]) {
      points.push(iso(x, y, z));
    }
  }
  return points;
}

function facePath(box: IsoBox, z: number): string {
  const [p1, p2, p3, p4] = facePoints(box, z);
  return `M${p1.x} ${p1.y}L${p2.x} ${p2.y}L${p3.x} ${p3.y}L${p4.x} ${p4.y}Z`;
}

/**
 * Tier 1 (top): Dropflow metadata & auth — obsidian control surface.
 * Tier 2 (bottom): Customer-owned storage bucket — white, "100% custody".
 */
const TIER_DROPFLOW: IsoBox = { a: 0, b: 0, w: 140, d: 80, h: 45, z: 62 };
const TIER_STORAGE: IsoBox = { a: 0, b: 0, w: 180, d: 100, h: 50, z: 7 };

const TIER_DROPFLOW_FRONT = facePath(TIER_DROPFLOW, TIER_DROPFLOW.z);
const TIER_DROPFLOW_TOP = facePath(TIER_DROPFLOW, TIER_DROPFLOW.z + TIER_DROPFLOW.h);
const TIER_STORAGE_FRONT = facePath(TIER_STORAGE, TIER_STORAGE.z);
const TIER_STORAGE_TOP = facePath(TIER_STORAGE, TIER_STORAGE.z + TIER_STORAGE.h);

/** Label positions, verified clear of both boxes' faces. */
const LABEL_DROPFLOW_MAIN = iso(70, 40, 84.5);
const LABEL_DROPFLOW_MONO = iso(70, 40, 73.5);
const LABEL_STORAGE_MAIN = iso(90, 50, 32);
const LABEL_STORAGE_MONO = iso(90, 50, 24);
const LABEL_ISOLATION = iso(80, 45, 34.5);

/** The explicit architectural isolation plane between the two tiers. */
const ISOLATION_LINE = `M${iso(70, 40, 62).x} ${iso(70, 40, 62).y}L${iso(90, 50, 7).x} ${iso(90, 50, 7).y}`;

function computeViewBox(): string {
  const points = [
    ...facePoints(TIER_DROPFLOW, TIER_DROPFLOW.z),
    ...facePoints(TIER_DROPFLOW, TIER_DROPFLOW.z + TIER_DROPFLOW.h),
    ...facePoints(TIER_STORAGE, TIER_STORAGE.z),
    ...facePoints(TIER_STORAGE, TIER_STORAGE.z + TIER_STORAGE.h),
    LABEL_DROPFLOW_MAIN,
    LABEL_DROPFLOW_MONO,
    LABEL_STORAGE_MAIN,
    LABEL_STORAGE_MONO,
    LABEL_ISOLATION,
  ];
  const minX = Math.min(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const maxX = Math.max(...points.map((p) => p.x));
  const maxY = Math.max(...points.map((p) => p.y));
  const pad = 6;
  return `${(minX - pad).toFixed(2)} ${(minY - pad).toFixed(2)} ${(maxX - minX + 2 * pad).toFixed(2)} ${(maxY - minY + 2 * pad).toFixed(2)}`;
}

const VIEW_BOX = computeViewBox();

const TOP_EDGE_HIGHLIGHT: CSSProperties = {
  boxShadow: "inset 0 1px 0 0 rgba(255, 255, 255, 0.08)",
};

export function StorageOwnershipIsomorphic() {
  return (
    <div
      className={cn(
        "mx-auto w-full overflow-x-clip rounded-xl border border-df-dark-border bg-df-dark p-6",
      )}
      style={TOP_EDGE_HIGHLIGHT}
    >
      <svg
        viewBox={VIEW_BOX}
        preserveAspectRatio="xMidYMid meet"
        className="mx-auto block h-auto w-full max-w-[420px]"
        aria-hidden="true"
        focusable="false"
      >
        {/* Tier 1 — Dropflow metadata & auth (obsidian). */}
        <path d={TIER_DROPFLOW_FRONT} fill="#18181B" stroke="#27272A" strokeWidth={1} />
        <path d={TIER_DROPFLOW_TOP} fill="#18181B" stroke="#27272A" strokeWidth={1} />
        <path d={TIER_DROPFLOW_TOP} stroke="#FFFFFF" strokeOpacity="0.08" strokeWidth={1} fill="none" />
        <text x={LABEL_DROPFLOW_MAIN.x} y={LABEL_DROPFLOW_MAIN.y} textAnchor="middle" fill="#F4F4F5" fontFamily="var(--font-geist-sans)" fontSize={12} fontWeight={600}>
          Dropflow metadata &amp; auth
        </text>
        <text x={LABEL_DROPFLOW_MONO.x} y={LABEL_DROPFLOW_MONO.y} textAnchor="middle" fill="#E4E4E7" fontFamily="var(--font-geist-mono)" fontSize={11}>
          project keys, upload state
        </text>

        {/* Tier 2 — Customer-owned storage bucket (white). */}
        <path d={TIER_STORAGE_FRONT} fill="#FFFFFF" stroke="#E4E4E7" strokeWidth={1} />
        <path d={TIER_STORAGE_TOP} fill="#FFFFFF" stroke="#E4E4E7" strokeWidth={1} />
        <path d={TIER_STORAGE_TOP} stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth={1} fill="none" />
        <text x={LABEL_STORAGE_MAIN.x} y={LABEL_STORAGE_MAIN.y} textAnchor="middle" fill="#09090B" fontFamily="var(--font-geist-sans)" fontSize={12} fontWeight={600}>
          Customer-owned storage bucket
        </text>
        <text x={LABEL_STORAGE_MONO.x} y={LABEL_STORAGE_MONO.y} textAnchor="middle" fill="#52525B" fontFamily="var(--font-geist-mono)" fontSize={11}>
          100% Customer Custody
        </text>

        {/* Explicit architectural isolation plane between the tiers. */}
        <motion.path
          d={ISOLATION_LINE}
          stroke="#27272A"
          strokeOpacity="0.6"
          strokeWidth={1}
          strokeDasharray="6 8"
          fill="none"
        />
        <text x={LABEL_ISOLATION.x} y={LABEL_ISOLATION.y} textAnchor="middle" fill="#52525B" fontFamily="var(--font-geist-sans)" fontSize={12}>
          Isolation plane
        </text>
      </svg>
      <div className="mt-5 space-y-3 text-center">
        <p className="text-base font-semibold text-df-tab">
          Your files stay in your storage.
        </p>
        <p className="mx-auto max-w-lg text-sm leading-relaxed text-df-slate">
          Dropflow&rsquo;s control plane holds your project keys, upload state and
          asset records &mdash; not the files. Raw bytes go straight from your
          application to the bucket, on AWS S3 or Cloudflare R2. That bucket is
          yours: 100% Customer Custody.
        </p>
      </div>
    </div>
  );
}
