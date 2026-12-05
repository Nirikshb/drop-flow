import type { Metadata } from "next";
import Link from "next/link";

import { SectionHeading } from "@/components/marketing/section";

export const metadata: Metadata = {
  title: "About Dropflow",
  description:
    "What Dropflow is: a developer-first file upload and asset management layer built on direct-to-storage uploads.",
};

/**
 * About page — factual product truth from the master spec (no invented
 * history, metrics or testimonials).
 */
export default function AboutPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b">
        <div className="absolute inset-0 blueprint-grid" aria-hidden="true" />
        <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
          <div className="grid grid-cols-1 gap-[32px] py-[40px] min-laptop:grid-cols-[7fr_5fr] min-laptop:gap-[32px] min-desktop:gap-[48px] min-desktop:py-[96px] min-wide:py-[80px]">
            <div className="max-w-3xl">
              <SectionHeading
                eyebrow="About Dropflow"
                title="File uploads, without the plumbing"
                description="What Dropflow is, and why it exists."
              />
            </div>
            <div className="min-w-0">
              <p className="mt-8 max-w-3xl text-sm leading-relaxed text-df-slate sm:text-base">
                Dropflow is a developer-first file upload and asset management
                layer. Developers integrate Dropflow via an SDK, while actual
                file bytes are uploaded directly to and stored inside the
                customer&rsquo;s own cloud storage bucket (AWS S3 or Cloudflare
                R2). Dropflow never takes custody of customer files.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-df-light-border py-[88px]">
        <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
          <div className="max-w-3xl">
            <SectionHeading
              eyebrow="The architecture"
              title="Three planes, one contract"
              description="SDK to control plane, then straight to the customer&rsquo;s bucket."
            />
          </div>
          <div className="mt-8 grid gap-[24px] min-tablet:grid-cols-3">
            {[
              {
                title: "Client application",
                description: "Your app, with @dropflow/sdk initialised. One SDK, typed and boring to use.",
              },
              {
                title: "Dropflow control plane",
                description: "Keys, upload state, validation and asset records — your project&rsquo;s metadata lives here, not in your files.",
              },
              {
                title: "Customer storage bucket",
                description: "AWS S3 or Cloudflare R2 — the customer&rsquo;s bucket, holding raw file bytes. 100% customer custody.",
              },
            ].map((item, index) => (
              <div
                key={item.title}
                className="rounded-xl border border-df-light-border bg-df-card p-6"
                style={{ filter: "drop-shadow(0 1px 2px rgba(9, 9, 11, 0.04)) drop-shadow(0 8px 24px rgba(9, 9, 11, 0.06))" }}
              >
                <span className="font-mono text-[12px] text-df-muted uppercase">
                  {String(index + 1).padStart(2, "0")} //
                </span>
                <h3 className="mt-3 text-[17px] font-semibold tracking-tight text-df-ink">
                  {item.title}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-df-slate">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-df-light-border py-[88px]">
        <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
          <SectionHeading
            eyebrow="Building on Dropflow"
            title="Get a project, install the SDK, upload your first file."
            description="No infrastructure to provision. Two lines of code, and your files go straight to your bucket."
            align="center"
          />
          <Link
            href="/signup"
            className="mt-8 inline-flex h-[44px] items-center gap-2 rounded-md bg-df-cta px-5 text-sm font-semibold text-white transition-colors hover:bg-df-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Get started
          </Link>
        </div>
      </section>
    </>
  );
}
