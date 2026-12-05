# Dropflow — Product Roadmap (Prioritised by Business Impact)

_Date: 2026-11-20. Labels: **FACT** = exists; **EST** = effort estimate; **HYP** = hypothesis. Complexity: S (<1 week), M (1–3 weeks), L (1–2 months), XL (>2 months). "Essential?" = required for the recommended path in `FINAL_RECOMMENDATION.md`.

## 1. Guiding principles

1. Nothing new is built until validation (see `CUSTOMER_VALIDATION.md`) produces ≥3 paying-intent signals.
2. Commercial plumbing before product breadth.
3. No transforms/CDN/DAM until there is proven pull — those markets are dominated.
4. Every item must trace to a validated customer problem or a launch blocker.

## 2. P0 — Required before commercial launch

| # | Item | Business justification | Technical work | Complexity | Deps | Essential? |
|---|---|---|---|---|---|---|
| P0.1 | **Billing + subscriptions** | Cannot collect revenue; core blocker | Stripe (US/global) + Razorpay (IN) or one provider; plans, invoices, proration, dunning, webhook handling | L | P0.2 | Yes |
| P0.2 | **Single source of truth for plans/limits** | Marketing page and `PLAN_LIMITS` disagree; no enforcement state machine | Resolve one table; enforce in uploads/assets; admin override | M | — | Yes |
| P0.3 | **Production R2 configuration + failover behaviour** | Startup throws without `R2_*`; unknown behaviour if R2 is briefly down | Env runbook, bucket policies, monitoring, retry on storage errors | S–M | — | Yes |
| P0.4 | **Email delivery provider** | Verification/reset links are logged in dev; unusable for real signups | Provider integration (SES/Resend/Postmark), templates, DKIM | S–M | — | Yes |
| P0.5 | **Published pricing + legal** | Pricing page is explicitly illustrative; privacy/terms are DRAFT | Finalize prices, DPA, privacy, terms, acceptable use | S | P0.2 | Yes |
| P0.6 | **Support channel + runbook** | No ticketing/SLA; churn risk | Email/queue, macros, incident runbook, status page (minimal) | S–M | — | Yes |
| P0.7 | **Onboarding emails + docs quickstart** | Time-to-first-upload is the conversion metric | Transactional templates; docs: quickstart, API reference, SDK | M | P0.4 | Yes |
| P0.8 | **Spend caps / overage controls** | Flat plans with unbounded usage = margin risk | Overage metering + caps + alerts | M | P0.1, P0.2 | Yes |

## 3. P1 — Required to acquire initial paying customers

| # | Item | Justification | Work | Complexity | Deps | Essential? |
|---|---|---|---|---|---|---|
| P1.1 | **Webhooks** (upload completed/failed/deleted) | B2B buyers need server-side events; polling is a dealbreaker in interviews (HYP) | Event table, endpoint mgmt, signing, retries, dashboard | M–L | P0.1 | Yes |
| P1.2 | **Multipart / large-file uploads** | Reliability for documents/video; mobile and desktop | SDK + API orchestration, resumable sessions | L | — | Yes for some segments |
| P1.3 | **Usage alerts (80% thresholds)** | Prevents bill shock; standard expectation | Email + in-dashboard alerts | S | P0.4, P0.2 | Yes |
| P1.4 | **Audit log for admin/enterprise** | B2B procurement requirement | Event log, retention, export | M | P0.5 | Yes for B2B |
| P1.5 | **Asset retention policy controls** | KYC/document workflows require auto-expiry | Per-project retention settings + sweeper | M | P0.2 | Yes for documents niche |
| P1.6 | **Better dashboard onboarding** (empty states, first-upload guide) | Activation | UX + copy | S–M | — | Yes |

## 4. P2 — Retention and differentiation

| # | Item | Justification | Work | Complexity | Deps | Essential? |
|---|---|---|---|---|---|---|
| P2.1 | **Agency features** (client handover, per-project usage export, roles) | Agency niche is the best product fit (see opportunities) | Roles/permissions refinement, CSV export, client view | M–L | P0.1 | Optional (niche) |
| P2.2 | **Bulk operations** (delete/list export) | Ops teams ask; low strategic value | UI + API batching | M | — | Optional |
| P2.3 | **Image transformations (resize/format only)** | Frequently requested; but enters Cloudinary market | Integrate a transform service (Cloudflare Images/imgproxy) | L–XL | Storage/egress review | Optional; do not start without demand |
| P2.4 | **Public bucket/CDN mode** | Unlocks media use cases; contradicts private-by-default positioning | Signed-URL policy switch, CDN config, cache semantics | L | P0.5 | Optional; positioning decision |
| P2.5 | **Marketplace/plugin ecosystem** (Shopify, Woo, Next.js) | Distribution | Partner engineering | XL | Traction | Optional |

## 5. P3 — Longer-term expansion

| # | Item | Justification | Work | Complexity |
|---|---|---|---|---|
| P3.1 | Video transcoding | Only if verticals demand it | XL | 
| P3.2 | OCR/document intelligence | Adjacent to Filestack; partner instead | L (partner) |
| P3.3 | Compliance certifications (SOC2, ISO, HIPAA) | Enterprise revenue | XL + audit cost |
| P3.4 | Multi-cloud storage (S3/GCS) | Enterprise data-residency demands | L |
| P3.5 | Reseller/white-label | Agency channel at scale | XL |

## 6. Explicitly NOT recommended now

- **Generic "better uploads for everyone" feature race** against UploadThing/Supabase — no differentiation, no distribution.
- **Building transforms to "match Cloudinary"** — capital-intensive, undifferentiated, and conflicts with the private-by-default niche.
- **Mobile-first resumable uploads before web docs are validated** — premature.
- **Healthcare HIPAA positioning** — no compliance foundation.
- **Marketplace plugins before core retention** — distribution without product-market fit.
- **Bulk/enterprise admin features before first 10 customers.**

## 7. Sequencing (recommended)

1. **Validate first (weeks 1–5):** interviews + landing variants; no billing code until paid-pilot commitment.
2. **If validated (weeks 6–14):** P0.1–P0.8 in parallel where possible; ship paid pilot to 1–3 design partners.
3. **Weeks 15–24:** P1.1–P1.6 based on design-partner feedback; first 10 customers.
4. **Beyond:** P2 by evidence; P3 only with revenue.

## 8. Dependencies and risks

- Billing depends on final pricing; pricing depends on validation.
- R2 and email are hard launch blockers; solve early, they are cheap.
- Webhooks and retention are likely B2B requirements; interview evidence will confirm.
- Every P2/P3 item is a potential distraction; require a named customer before scheduling.

## 9. Success metrics per phase

- Validation: 20 interviews, 5 evaluations, 3 paid-pilot intents.
- Launch: 10 paying customers, <5% monthly churn, ≥90% gross margin maintained.
- Growth: MRR trajectory, activation (% accounts with ≥1 upload in 7 days), support tickets per customer.
