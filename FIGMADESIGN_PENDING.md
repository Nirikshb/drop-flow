# `/figmadesign` — Pending Items and Next Actions

Status: **implemented and verified** (approval received 2026-11-19).
Last updated: 2026-11-19

Implementation is retained at `dropflow-web/src/app/figmadesign/`. See section C for historical verification evidence. **Production fence:** `dropflow-web/src/app/figmadesign/page.tsx` calls `notFound()` when `NODE_ENV === 'production'`; `/figmadesign` is blocked in production and remains available in development. Implementation, CSS, components, data, and layout are not deleted.

> **Update:** a Figma personal access token was provided. Read-only REST calls succeeded. The full file tree, exact geometry, text styles, colours and rendered frames are now verified. MCP remains unavailable, but it is no longer the blocker.

This document has two parts:

1. **What is pending** — unresolved items and why.
2. **What needs to be done** — the corresponding action for each item, in order.

---

## 1. What is pending

### A. Now verified (no longer assumptions)

| Item | Verified value |
|---|---|
| File | `Dashboard Project Issue Tracker (Community)`, key `Buit8wlRV9OmSfUK1IuU3y`, page `0:1` "Design", version `2423185355455500794` |
| Artboard | `Design` frame `1:64` = **1601 × 966**, background `#f6f6f6` |
| Sidebar | frame `1:65` = **256 × 966**, `#f6f6f6` |
| Header | frame `1:1427` = **1025 × 64**, `#f6f6f6` |
| Content | frame `1:1076` = **1025 × 867**, `#ffffff`, corner radius **8** |
| Table rows | 19 row frames under `1:291`, each **1025 × 48** (15 visible in the render) |
| Details pane | frame `1:970` = **320 × 966**, `#f6f6f6` |
| Fonts | **Inter** (body/UI) and **DM Sans** 13px/600 (small "Setup" labels). Geist is not used in this design. |
| Text styles | Inter 14/542 (nav, titles), 13/500 (row titles), 12/500 and 12/568 (labels/headings), 20/500 (avatar letter); colours `#000000`, `#5b5b5b`, `#7c7c7c`, `#ffffff` |
| Primary | `#7b61ff` (cover `#7b61ff`, active checkbox and accents) |
| Tag text colours | Features `#2eaadc`, Bugs `#dc682e`, Improvements `#3fba57` |
| Row content | 19 tasks, IDs `TSK-8, 20, 22, 6, 6, 10, 40, 12, 18, 12, 12, 22, 14, 27, 18, …` with exact titles, progress, urgency, comment counts and avatar groups |
| Sidebar footer | Trial banner "There are **6 days** left in your trial. Upgrade for unlimited access.", `Upgrade` button, `Settings`, `Help & support` |
| Details pane | Properties, Tags, Attachments (`Client_Proposal.xls`, `PRD.docx`), Discussion (David Lee, Priya Sharma + 2 comments), `Write a comment` input |
| Rendered frame | saved locally as `figma-design-frame.png` (outside the repo) for reference |

### B. Still pending / undecided

| # | Pending item | Why it is pending |
|---|---|---|
| 1 | Figma variables / design tokens | The token lacks the `file_variables:read` scope (`403`). Colours and type styles were extracted from node fills/styles instead, so this is optional unless exact variable names are wanted. |
| 2 | Avatar illustration assets | The design uses Memoji-style images. A REST render exists, but individual source assets were not exported. Decision needed: crop from render, use initials, or supply images. |
| 3 | Motion specification | No MCP motion data; the file appears to be a static design. |
| 4 | Responsive breakpoints | One desktop artboard only. Any mobile behaviour would be an implementation decision. |
| 5 | Prototype scope | Static visual replica vs. interactive demo (search, filters, selection, composer, panel toggle). |
| 6 | Fonts | Resolved: use Inter + DM Sans via `next/font/google`. Confirm that adding two font families is acceptable (no npm dependency, but two font downloads). |
| 7 | Colour token strategy | Route-local overrides (`#7b61ff` etc.) vs. reusing global `--primary`. Route-local recommended to avoid changing the rest of the app. |
| 8 | Implementation approval | The original brief requires explicit approval before any code is written. |
| 9 | Token hygiene | The issued Figma token should be revoked in Figma → Settings → Security once inspection is final. |

### C. Implementation and verification (completed)

| Check | Result |
|---|---|
| Route | `dropflow-web/src/app/figmadesign/page.tsx` renders `/figmadesign`, title "Feature tracker dashboard · Dropflow" |
| Files | `page.tsx`, `figmadesign.css`, `_data/tasks.ts`, `_components/` (issue-tracker, workspace-sidebar, app-header, plan-content, feature-table, task-row, details-panel, primitives) |
| Geometry at 1601×966 | root 1601×966; sidebar 256×966; header 1025×64 @256,0; content 1025×867 @256,64; rows 1025×48; details pane 320×966 — matches the Figma frame exactly |
| Fonts | Inter + DM Sans via `next/font/google`; computed font-family on the page is Inter |
| Interactions | Search filters 15 rows → 1 for "Dark Mode"; New feature adds a row; selection toggling and details toggle wired; no console errors |
| `pnpm exec tsc --noEmit` | No errors in `figmadesign` (two pre-existing SDK errors resolved by building `@dropflow/sdk` locally) |
| `pnpm exec eslint src/app/figmadesign` | Clean |
| `pnpm build` | **Historical (before K-11 production fence):** passes; `/figmadesign` prerendered. **K-11 re-check:** `npx next build`; `/figmadesign` blocked in production, retained in development. |
| `git status` | Only `FIGMADESIGN_PENDING.md` and `dropflow-web/src/app/figmadesign/` are untracked; no other project files modified |

Note: building `@dropflow/sdk` locally generated gitignored `dist/` output and refreshed the web install, which was necessary for the full production build to pass.

---

## 2. What needs to be done

Ordered. Steps 1–7 are complete. **Step 8 (revoke the Figma token) is still outstanding** — please do it in Figma → Settings → Security.

| Step | Action | Addresses | Owner | Depends on |
|---|---|---|---|---|
| 1 | Approve implementation and answer decisions 2, 4, 5, 6, 7 | 5–8 | Product owner | — |
| 2 | Optional: edit the Figma token to add `file_variables:read` if exact variable names are wanted | 1 | Product owner | Step 1 |
| 3 | Add Inter + DM Sans via `next/font/google`; create route-local CSS tokens from the verified values (`#7b61ff`, `#f6f6f6`, `#ffffff`, `#e5e5e5`, `#000000`, `#5b5b5b`, `#7c7c7c`) | 6, 7 | Implementer | Step 1 |
| 4 | Build `src/app/figmadesign/` per the report's component hierarchy: 256px sidebar, 1025px content, 320px details pane, 64px header, 48px rows, radius 8 | 8 | Implementer | Step 3 |
| 5 | Populate the 19 verified tasks, sidebar sections/footer, property rows, tags, attachments and discussion with the exact Figma text | 8 | Implementer | Step 4 |
| 6 | Apply the chosen avatar strategy and interaction scope | 2, 4, 5 | Implementer | Steps 1, 5 |
| 7 | Verify: `pnpm install --frozen-lockfile`, `pnpm exec tsc --noEmit`, `pnpm exec eslint src/app/figmadesign`, open `/figmadesign` in **development** (blocked in production by K-11), check console and layout against `figma-design-frame.png` | all | Implementer | Step 6 |
| 8 | Revoke the Figma personal access token | 9 | Product owner | Step 7 |

Note: `pnpm exec tsc --noEmit` currently has two pre-existing errors in `dropflow-web/src/app/(dashboard)/dashboard/uploads/page.tsx` because the local `@dropflow/sdk` has no built `dist`. These are unrelated to `/figmadesign`.
