"use client";

import * as React from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy } from "lucide-react";
import { motion } from "motion/react";

import { cn } from "@/lib/utils";

/**
 * Realistic Dropflow SDK integration snippet, built from the verified
 * `@dropflow/sdk` contract (see dropflow-js-sdk/src/client/dropflow.ts):
 * `new Dropflow({ publicKey })`, `dropflow.upload(file, options)`.
 */
export const SDK_PREVIEW_CODE = `import { Dropflow } from "@dropflow/sdk";

const dropflow = new Dropflow({ publicKey: "df_public_…" });

async function uploadAsset(file: File) {
  const asset = await dropflow.upload(file, {
    onProgress: ({ loaded, total }) =>
      setProgress((loaded / total) * 100),
  });
  return asset;
}`;

/** Realistic JSON asset response, shaped per the SDK's verified `Asset` type. */
export const ASSET_RESPONSE_CODE = `{
  "id": "ast_89f2k19a",
  "projectId": "prj_3s1a",
  "url": "https://cdn.example.com/prj_3s1a/avatar.webp",
  "originalFilename": "avatar.webp",
  "mimeType": "image/webp",
  "sizeBytes": 248000,
  "status": "completed",
  "createdAt": "2026-11-23T12:00:00Z"
}`;

const KEYWORDS = new Set([
  "import",
  "from",
  "export",
  "default",
  "const",
  "let",
  "var",
  "new",
  "await",
  "async",
  "function",
  "return",
  "type",
  "interface",
  "as",
  "true",
  "false",
  "null",
  "undefined",
  "void",
  "if",
  "else",
]);

function tokenClass(token: string): string {
  if (/^["'`]/.test(token)) return "text-df-accent-alt"; // strings
  if (/^\d/.test(token)) return "text-df-accent-alt"; // numbers
  if (KEYWORDS.has(token)) return "text-df-slate"; // keywords
  return "text-df-card";
}

function highlight(code: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|[A-Za-z_$][\w$]*\b)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(code)) !== null) {
    if (match.index > lastIndex) nodes.push(code.slice(lastIndex, match.index));
    nodes.push(
      <span key={match.index} className={tokenClass(match[0])}>
        {match[0]}
      </span>,
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < code.length) nodes.push(code.slice(lastIndex));
  return nodes;
}

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  linkHref?: string;
  linkLabel?: string;
  className?: string;
}

/**
 * Spec-styled code block (Obsidian Control Surfaces): obsidian container
 * (`#09090B` base / `#18181B` header), `1px solid #27272A` hairline borders,
 * top-edge light catch, language badge, mono code, copy-to-clipboard
 * animation, optional `/docs#quickstart`-style deep link footer.
 */
export function CodeBlock({
  code,
  language = "typescript",
  filename,
  linkHref,
  linkLabel,
  className,
}: CodeBlockProps) {
  const [copied, setCopied] = React.useState(false);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard permission denied — the button simply stays at rest.
    }
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-df-dark-border bg-df-dark",
        className,
      )}
      style={{ boxShadow: "inset 0 1px 0 0 rgba(255, 255, 255, 0.08)" }}
    >
      <div className="flex items-center justify-between gap-3 border-b border-df-dark-border bg-df-dark-elevated px-4 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-df-dark-border" />
            <span className="size-2.5 rounded-full bg-df-dark-border" />
            <span className="size-2.5 rounded-full bg-df-dark-border" />
          </div>
          {filename && (
            <span className="truncate font-mono text-xs text-df-muted">
              {filename}
            </span>
          )}
          <span className="rounded-md border border-df-dark-border bg-df-dark px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-df-muted">
            {language}
          </span>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.985 }}
          onClick={copy}
          aria-label="Copy code to clipboard"
          className="inline-flex h-7 shrink-0 items-center gap-1.5 cursor-pointer rounded-md px-2 text-xs font-medium text-df-slate transition-colors hover:bg-white/5 hover:text-df-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent"
        >
          {copied ? (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.15 }}
            >
              <Check className="size-3.5 text-df-accent-alt" aria-hidden="true" />
              Copied
            </motion.span>
          ) : (
            <>
              <Copy className="size-3.5" aria-hidden="true" />
              Copy
            </>
          )}
        </motion.button>
      </div>
      <div className="bg-df-dark px-4 py-4 sm:px-5">
        <pre className="overflow-x-auto font-mono text-[12px] leading-[20px] text-df-card max-phone:text-[12px]">
          <code>{highlight(code)}</code>
        </pre>
      </div>
      {linkHref && (
        <div className="border-t border-df-dark-border px-4 py-3">
          <Link
            href={linkHref}
            className="inline-flex items-center gap-2 font-mono text-[12px] font-medium text-df-accent transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-df-accent"
          >
            {linkLabel}
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}
