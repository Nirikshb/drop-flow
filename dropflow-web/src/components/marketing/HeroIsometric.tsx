"use client";

import type { CSSProperties } from "react";
import { Upload } from "lucide-react";
import { motion } from "motion/react";

import { cn } from "@/lib/utils";

/**
 * True-isometric pipeline diagram (verified against Wikipedia: "the x-axis
 * extends diagonally down-and-right, the y-axis diagonally down-and-left, and
 * z-axis straight up"). Screen mapping:
 *   screenX = (a − b)·cos30°,  screenY = (a + b)·sin30° − z
 */
const COS30 = 0.8660254037844386;
const SIN30 = 0.5;

interface IsoBox {
  a: number; /** Base along the screen-down axis. */
  b: number; /** Base along the screen-down-left axis. */
  w: number; /** Depth along the screen-down-right axis. */
  d: number; /** Depth along the screen-down-left axis. */
  z: number; /** Base height (up). */
  h: number; /** Height. */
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

function boxCenter(box: IsoBox): { x: number; y: number } {
  return iso(box.a + box.w / 2, box.b + box.d / 2, box.z + box.h / 2);
}

/**
 * Stacked isometric planes (bottom → top):
 *   Plane 1 (bottom): Customer Storage Bucket — AWS S3 / Cloudflare R2, raw bytes.
 *   Plane 2 (middle): Dropflow Control Plane — keys, upload state, `ast_89f2k19a`.
 *   Plane 3 (top):    Client Application — `@dropflow/sdk` initiating upload.
 */
const STORAGE: IsoBox = { a: 0, b: 0, w: 190, d: 100, h: 55, z: 0 };
const CONTROL: IsoBox = { a: 0, b: 0, w: 140, d: 80, h: 70, z: STORAGE.z + STORAGE.h + 12 };
const CLIENT: IsoBox = { a: 0, b: 0, w: 100, d: 70, h: 60, z: CONTROL.z + CONTROL.h + 12 };

const STORAGE_FRONT = facePath(STORAGE, STORAGE.z);
const STORAGE_TOP = facePath(STORAGE, STORAGE.z + STORAGE.h);
const CONTROL_FRONT = facePath(CONTROL, CONTROL.z);
const CONTROL_TOP = facePath(CONTROL, CONTROL.z + CONTROL.h);
const CLIENT_FRONT = facePath(CLIENT, CLIENT.z);
const CLIENT_TOP = facePath(CLIENT, CLIENT.z + CLIENT.h);

const STORAGE_C = boxCenter(STORAGE);
const CONTROL_C = boxCenter(CONTROL);
const CLIENT_C = boxCenter(CLIENT);

const CLIENT_TO_CONTROL = `M${CLIENT_C.x} ${CLIENT_C.y}L${CONTROL_C.x} ${CONTROL_C.y}`;
const CONTROL_TO_STORAGE = `M${CONTROL_C.x} ${CONTROL_C.y}L${STORAGE_C.x} ${STORAGE_C.y}`;

/**
 * Spec: Elevated Isometric Planes — `#FFFFFF` fill, `1px solid #E4E4E7`
 * structural border, top-edge inner specular highlight
 * (`inset 0 1px 0 0 rgba(255, 255, 255, 0.9)`), and architectural elevation
 * shadows.
 */
const ELEVATION: CSSProperties = {
  filter:
    "drop-shadow(0 1px 2px rgba(9, 9, 11, 0.04)) drop-shadow(0 8px 24px rgba(9, 9, 11, 0.06))",
};

/** Computes the viewBox from every plane corner, center and label so the
 *  whole diagram is always contained (zero horizontal overflow). */
function computeViewBox(): string {
  const points = [
    ...facePoints(STORAGE, STORAGE.z),
    ...facePoints(STORAGE, STORAGE.z + STORAGE.h),
    ...facePoints(CONTROL, CONTROL.z),
    ...facePoints(CONTROL, CONTROL.z + CONTROL.h),
    ...facePoints(CLIENT, CLIENT.z),
    ...facePoints(CLIENT, CLIENT.z + CLIENT.h),
    STORAGE_C,
    CONTROL_C,
    CLIENT_C,
    iso(50, 35, 249),
    iso(50, 35, 229),
    iso(70, 40, 107),
    iso(70, 40, 91),
    iso(95, 50, 35),
    iso(95, 50, 20),
  ];
  const minX = Math.min(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const maxX = Math.max(...points.map((p) => p.x));
  const maxY = Math.max(...points.map((p) => p.y));
  const pad = 6;
  return `${(minX - pad).toFixed(2)} ${(minY - pad).toFixed(2)} ${(maxX - minX + 2 * pad).toFixed(2)} ${(maxY - minY + 2 * pad).toFixed(2)}`;
}

const VIEW_BOX = computeViewBox();

/** A small glowing dot traveling along a connector line, repeating forever. */
function FlowPulse({
  from,
  to,
  duration,
  color,
  filter,
}: {
  from: { x: number; y: number };
  to: { x: number; y: number };
  duration: number;
  color: string;
  filter: string;
}) {
  return (
    <motion.circle
      r={3.5}
      fill={color}
      filter={filter}
      cx={from.x}
      cy={from.y}
      animate={{ cx: to.x, cy: to.y }}
      transition={{ duration, repeat: Infinity, ease: "linear" }}
    />
  );
}

export function HeroIsometric() {
  return (
    <div
      className={cn(
        "mx-auto w-full overflow-x-clip",
        "max-w-[360px]",
        "min-tablet:max-w-[480px]",
        "min-laptop:max-w-[420px]",
        "min-wide:max-w-[460px]",
        "min-desktop:max-w-[500px]",
      )}
    >
      <svg
        viewBox={VIEW_BOX}
        preserveAspectRatio="xMidYMid meet"
        className="block h-auto w-full"
        focusable="false"
        aria-hidden="true"
      >
        <defs>
          <filter id="df-glow-emerald" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="df-glow-obsidian" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Dashed 4 4 connector lines: Client SDK → Dropflow Control Plane → Customer bucket. */}
        <motion.path
          d={CLIENT_TO_CONTROL}
          stroke="#059669"
          strokeOpacity="0.35"
          strokeWidth={1}
          strokeDasharray="4 4"
          fill="none"
        />
        <motion.path
          d={CONTROL_TO_STORAGE}
          stroke="#18181B"
          strokeOpacity="0.35"
          strokeWidth={1}
          strokeDasharray="4 4"
          fill="none"
        />

        {/* Storage bucket (bottom tier). */}
        <path d={STORAGE_FRONT} fill="#FFFFFF" stroke="#E4E4E7" strokeWidth={1} style={ELEVATION} />
        <path d={STORAGE_TOP} fill="#FFFFFF" stroke="#E4E4E7" strokeWidth={1} />
        <path d={STORAGE_TOP} stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth={1} fill="none" />

        {/* Dropflow control plane (middle tier). */}
        <path d={CONTROL_FRONT} fill="#FFFFFF" stroke="#E4E4E7" strokeWidth={1} style={ELEVATION} />
        <path d={CONTROL_TOP} fill="#FFFFFF" stroke="#E4E4E7" strokeWidth={1} />

        {/* Client application (top tier). */}
        <path d={CLIENT_FRONT} fill="#FFFFFF" stroke="#E4E4E7" strokeWidth={1} style={ELEVATION} />
        <path d={CLIENT_TOP} fill="#FFFFFF" stroke="#E4E4E7" strokeWidth={1} />
        <g transform="translate(5 -144.5)" aria-hidden="true">
          <Upload size={16} className="text-df-accent" />
        </g>

        {/* Plane labels. */}
        <text x={12.99} y={-206.5} textAnchor="middle" fill="#09090B" fontFamily="var(--font-geist-sans)" fontSize={12} fontWeight={600}>
          Client application
        </text>
        <text x={12.99} y={-186.5} textAnchor="middle" fill="#52525B" fontFamily="var(--font-geist-mono)" fontSize={11}>
          @dropflow/sdk
        </text>
        <text x={25.98} y={-52} textAnchor="middle" fill="#09090B" fontFamily="var(--font-geist-sans)" fontSize={12} fontWeight={600}>
          Dropflow control plane
        </text>
        <text x={25.98} y={-36} textAnchor="middle" fill="#52525B" fontFamily="var(--font-geist-mono)" fontSize={11}>
          ast_89f2k19a
        </text>
        <text x={38.97} y={37.5} textAnchor="middle" fill="#09090B" fontFamily="var(--font-geist-sans)" fontSize={12} fontWeight={600}>
          Customer storage bucket
        </text>
        <text x={38.97} y={52.5} textAnchor="middle" fill="#52525B" fontFamily="var(--font-geist-mono)" fontSize={11}>
          AWS S3 / Cloudflare R2
        </text>

        {/* Data packets: Client SDK → Dropflow Control Plane → Customer bucket. */}
        <FlowPulse from={CLIENT_C} to={CONTROL_C} duration={2.4} color="#059669" filter="url(#df-glow-emerald)" />
        <FlowPulse from={CONTROL_C} to={STORAGE_C} duration={2.6} color="#18181B" filter="url(#df-glow-obsidian)" />
      </svg>
    </div>
  );
}
