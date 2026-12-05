import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { ASSET_RESPONSE_CODE, CodeBlock, SDK_PREVIEW_CODE } from "@/components/marketing/CodeBlock";
import { CapabilitiesGrid } from "@/components/marketing/CapabilitiesGrid";
import { Footer } from "@/components/marketing/Footer";
import { Hero } from "@/components/marketing/Hero";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { SectionHeading } from "@/components/marketing/section";
import { StorageOwnershipIsomorphic } from "@/components/marketing/StorageOwnershipIsomorphic";

export const metadata: Metadata = {
  title:
    "File uploads and asset management, without building the infrastructure",
  description:
    "One SDK for validation, direct-to-storage uploads, progress and asset management. Dropflow handles the plumbing so you can keep building.",
};

export default function HomePage() {
  return (
    <>
      <Hero />

      {/* How It Works (Point 4) — 3-step horizontal flow, monospace indices. */}
      <HowItWorks />

      {/* Developer Integration Preview (Point 5): 5 cols prose / 7 cols code block. */}
      <section className="border-t border-df-light-border py-[88px]">
        <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
          <SectionHeading
            eyebrow="Developer integration"
            title="A few lines. That's the integration."
            description="Initialize once, upload anywhere, and read the resulting URL straight from the response."
            align="center"
          />
          <div className="mt-10 grid gap-[32px] lg:grid-cols-[5_fr_7_fr]">
            <div className="min-w-0">
              <ul className="mt-6 flex flex-col gap-3 text-sm leading-relaxed text-df-slate">
                <li>Initialize the client once with your project&rsquo;s public key.</li>
                <li>Call <code className="rounded border border-df-dark-border bg-df-dark-elevated px-1.5 py-0.5 font-mono text-[12px] text-df-accent-alt">dropflow.upload(file)</code> — Dropflow handles the PUT to your bucket.</li>
                <li>Listen to <code className="rounded border border-df-dark-border bg-df-dark-elevated px-1.5 py-0.5 font-mono text-[12px] text-df-accent-alt">onProgress</code> for a real upload bar, or poll nothing.</li>
              </ul>
              <Link
                href="/docs#quickstart"
                className="mt-5 inline-flex items-center gap-2 font-medium text-df-accent transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent"
              >
                Read the quickstart
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="min-w-0 space-y-6">
              <CodeBlock
                code={SDK_PREVIEW_CODE}
                filename="upload.ts"
                language="typescript"
              />
              <CodeBlock
                code={ASSET_RESPONSE_CODE}
                filename="asset.json"
                language="json"
              />
            </div>
          </div>
        </div>
      </section>

      <CapabilitiesGrid />

      {/* Storage Ownership Trust Section (Point 7): obsidian container + 2-tier isolation diagram. */}
      <section className="border-t border-df-light-border py-[88px]">
        <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
          <div className="max-w-3xl">
            <SectionHeading
              eyebrow="Storage ownership"
              title="Your files stay in your bucket"
              description="Dropflow&rsquo;s control plane never takes custody of your data — here is the isolation, on the diagram."
              align="center"
            />
          </div>
          <div className="mt-8">
            <StorageOwnershipIsomorphic />
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
