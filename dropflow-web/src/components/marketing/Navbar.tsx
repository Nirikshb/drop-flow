"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";

interface NavLink {
  href: string;
  label: string;
}

const desktopLinks: NavLink[] = [
  { href: "/#capabilities", label: "Product" },
  { href: "/docs", label: "Documentation" },
  { href: "/about", label: "About" },
];

const drawerLinks: NavLink[] = [
  { href: "/", label: "Home" },
  { href: "/#capabilities", label: "Product" },
  { href: "/docs", label: "Documentation" },
  { href: "/about", label: "About" },
];

const drawerSecondaryLinks: NavLink[] = [
  { href: "/docs#quickstart", label: "Quickstart" },
  { href: "/login", label: "Login" },
  { href: "/signup", label: "Get started" },
];

function isActive(href: string, pathname: string): boolean {
  if (href === "/#capabilities") {
    return pathname === "/" || pathname === "/#capabilities";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** L-shaped corner brackets — the reference design's technical framing detail. */
function CornerBrackets({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-2", className)}
    >
      <span className="absolute left-0 top-0 h-3 w-3 border-l border-t border-df-muted/70" />
      <span className="absolute right-0 top-0 h-3 w-3 border-r border-t border-df-muted/70" />
      <span className="absolute bottom-0 left-0 h-3 w-3 border-b border-l border-df-muted/70" />
      <span className="absolute bottom-0 right-0 h-3 w-3 border-b border-r border-df-muted/70" />
    </div>
  );
}

/** Bold, wide-tracked uppercase wordmark with a small emerald accent dot. */
function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-sans text-[13px] font-black uppercase tracking-[0.18em] text-df-tab">
        Dropflow
      </span>
      <span className="size-1.5 rounded-full bg-df-accent" aria-hidden="true" />
    </span>
  );
}

/** Two-line hamburger that animates into an X when the menu is open. */
function TwoLineMenuIcon({ open }: { open: boolean }) {
  return (
    <span aria-hidden="true" className="relative block h-4 w-6">
      <motion.span
        className="absolute left-0 top-0 block h-px w-6 origin-center bg-df-tab"
        animate={open ? { rotate: 45, y: 6 } : { rotate: 0, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
      />
      <motion.span
        className="absolute left-0 bottom-0 block h-px w-6 origin-center bg-df-tab"
        animate={open ? { rotate: -45, y: -6 } : { rotate: 0, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
      />
    </span>
  );
}

export function Navbar() {
  const [open, setOpen] = React.useState(false);
  const [drawerHeight, setDrawerHeight] = React.useState(0);
  const drawerRef = React.useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();

  // Measure the inner content's full height after layout has flushed. The
  // inner content hasn't laid out during the synchronous useLayoutEffect pass
  // (which is why offsetHeight read ~1px and the panel never slid). A double
  // requestAnimationFrame waits for the browser to compute the real height.
  React.useEffect(() => {
    if (!open) return;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (drawerRef.current) {
          setDrawerHeight(drawerRef.current.scrollHeight);
        }
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const closeMenu = () => setOpen(false);

  return (
    <header className="sticky relative top-0 z-40 w-full border-b border-df-dark-border bg-df-dark h-[64px] max-phone:h-[60px]">
      <CornerBrackets />
      <div className="relative mx-auto flex h-full max-w-[1200px] items-center justify-between gap-4 px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6">
        <Link
          href="/"
          aria-label="Dropflow home"
          className="shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent"
        >
          <Wordmark />
        </Link>

        <nav
          aria-label="Main navigation"
          className="max-phone:hidden flex items-center gap-x-6"
        >
          {desktopLinks.map((link) => {
            const active = isActive(link.href, pathname);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "text-[11px] font-medium uppercase tracking-[0.14em] text-df-muted transition-colors hover:text-df-tab focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent",
                  active && "text-df-tab",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="max-phone:hidden flex items-center gap-5">
          <Link
            href="/login"
            className="text-[11px] font-semibold uppercase tracking-[0.14em] text-df-tab transition-colors hover:text-df-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent"
          >
            Login
          </Link>
          <Link
            href="/signup"
            className="text-[11px] font-semibold uppercase tracking-[0.14em] text-df-tab transition-colors hover:text-df-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent"
          >
            Get started
          </Link>
        </div>

        <motion.button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="dropflow-mobile-nav"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-sm text-df-tab transition-opacity hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent"
        >
          <TwoLineMenuIcon open={open} />
        </motion.button>
      </div>

      {/* Full-width dark menu panel with corner brackets (reference design). */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="mobile-nav"
            id="dropflow-mobile-nav"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: drawerHeight, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={
              prefersReduced
                ? { duration: 0.01 }
                : { duration: 0.22, ease: "easeOut" }
            }
            className="absolute inset-x-0 top-full overflow-hidden border-b border-df-dark-border bg-df-dark"
          >
            <CornerBrackets />
            <div
              ref={drawerRef}
              className="relative mx-auto max-w-[1200px] px-4 min-tablet:px-6 min-laptop:px-8 min-desktop:px-6"
            >
              <div className="flex flex-col gap-8 py-8">
                <nav
                  aria-label="Mobile navigation"
                  className="flex flex-col gap-5"
                >
                  {drawerLinks.map((link, index) => {
                    const active = isActive(link.href, pathname);
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        aria-current={active ? "page" : undefined}
                        onClick={closeMenu}
                        className={cn(
                          "group flex items-baseline gap-3 text-2xl font-light tracking-[-0.02em] text-df-tab transition-colors hover:text-df-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent",
                          active && "text-df-accent",
                        )}
                      >
                        <span className="font-mono text-[11px] tracking-widest text-df-muted/70">
                          {String(index + 1).padStart(2, "0")} //
                        </span>
                        <span>{link.label}</span>
                      </Link>
                    );
                  })}
                </nav>

                <div className="flex flex-col gap-3 border-t border-df-dark-border pt-6">
                  {drawerSecondaryLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={closeMenu}
                      className="text-base font-light text-df-muted transition-colors hover:text-df-tab focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
