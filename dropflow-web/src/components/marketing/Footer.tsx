"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** Verified internal routes only (Section 5 of the master spec). */
const footerLinks = [
  { href: "/signup", label: "Get started" },
  { href: "/docs", label: "Documentation" },
  { href: "/about", label: "About" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

export function Footer() {
  return (
    <>
      {/* Final conversion banner (Point 8). */}
      <section className="border-t border-df-light-border py-[88px]">
        <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
          <div className="flex flex-col gap-4 rounded-xl border border-df-light-border bg-df-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div className="max-w-xl">
              <h2 className="text-[22px] font-semibold tracking-tight text-df-ink sm:text-[28px]">
                Ship uploads this week
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-df-slate">
                Create a project, install the SDK, and make your first upload.
                No infrastructure to provision.
              </p>
            </div>
            <Link
              href="/signup"
              className="inline-flex h-[44px] shrink-0 items-center gap-2 rounded-md bg-df-cta px-5 text-sm font-semibold text-white transition-colors hover:bg-df-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Get started
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Minimal developer footer (Point 8) — verified internal routes only. */}
      <footer className="border-t border-df-light-border py-[88px]">
        <div className="mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12px] text-df-muted">
              Dropflow · File upload infrastructure for developers
            </p>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap gap-x-5 gap-y-2"
            >
              {footerLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-[13px] text-df-slate transition-colors hover:text-df-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </footer>
    </>
  );
}
