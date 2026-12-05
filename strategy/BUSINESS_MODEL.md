# Dropflow — Business Model, Pricing & Unit Economics

_Date: 2026-11-20. Labels: **FACT** = verified; **EST** = explicit assumption/estimate; **HYP** = hypothesis. FX assumption: **1 USD ≈ 84 INR (EST)**; all INR figures derive from USD figures at this rate. No market-size statistics are claimed._

## 1. Strategic choice under evaluation

- **Strategy A — profitable micro-SaaS:** lean, bootstrapped or lightly funded, niche ICP, usage-informed flat plans, aim for profitability at <100 customers.
- **Strategy B — venture-scale infrastructure company:** large TAM narrative, PLG at scale, enterprise sales, adjacent services (transforms/CDN/DAM), significant funding.

Both are evaluated below; the recommendation is in `FINAL_RECOMMENDATION.md`.

## 2. Cost structure (EST, based on R2 published pricing)

Per-customer variable costs, assuming production stays on **Cloudflare R2**:

| Cost item | Rate (FACT, R2) | Pro example (50 GB, 100k uploads, 1M downloads/mo) | Business example (250 GB, 1M uploads, 10M downloads/mo) |
|---|---|---|---|
| Storage | $0.015/GB-mo | 50 × 0.015 = **$0.75** | 250 × 0.015 = **$3.75** |
| Class A ops (uploads, completion HEADs) | $4.50/M | 0.1M × 4.50 = **$0.45** | 1M × 4.50 = **$4.50** |
| Class B ops (downloads) | $0.36/M | 1M × 0.36 = **$0.36** | 10M × 0.36 = **$3.60** |
| Egress | $0 | $0 | $0 |
| **Storage-side variable cost** | | **≈ $1.56/mo** | **≈ $11.85/mo** |

Other variable costs (EST): payment processing ~2.9% + $0.30; email ~$0.01–0.03/verification; support time ~$1–3/customer/mo at scale; error monitoring share.

**Key insight:** with R2's free egress, storage is the dominant variable cost and it is **tiny relative to plausible prices**. Gross margins above 85–90% are realistic for a storage-centric plan — **provided** the product stays on R2 and does not add CDN/transcoding.

### Negative-margin traps to avoid (EST)
1. **Leaving R2:** S3 egress at $0.09/GB would make a download-heavy customer cost more than a $29 plan.
2. **Public CDN delivery:** bandwidth-heavy plans priced on storage alone lose money.
3. **Free-tier abuse:** 5 GB × unlimited accounts; need identity/rate controls.
4. **Overage without spend caps:** unbounded usage on flat plans.
5. **Support load:** untiered email support on cheap plans.
6. **Chargebacks/refunds:** no policy today.

## 3. Pricing proposals (EST; not published prices)

Guiding principles: (a) price on **storage + uploads**, not bandwidth (R2 advantage); (b) keep tiers simple; (c) free tier small enough to be safe, large enough to evaluate; (d) annual discount to fund cash flow.

| Tier | Monthly | Annual (per mo) | Storage | Uploads/mo | Projects | Max file | Support |
|---|---|---|---|---|---|---|---|
| Free | $0 | — | 2 GB | 1,000 | 1 | 25 MB | Community |
| Pro | $29 (≈₹2,436) | $24 | 50 GB | 50,000 | 5 | 200 MB | Email |
| Business | $99 (≈₹8,316) | $79 | 250 GB | 300,000 | 25 | 1 GB | Priority |
| Enterprise | Custom | Custom | Custom | Custom | Custom | Custom | SLA |

Overages (EST): storage $0.02/GB-mo; uploads $0.60/1,000 beyond allowance. Overage must be **opt-in with spend caps**, mirroring Supabase's spend-cap model (FACT, Supabase pricing page).

Rationale: undercuts Filestack Start ($69/50 GB) and Cloudinary Plus ($99/225 credits) on pure storage; matches Supabase Pro entry price with 5× storage; keeps Business at a number small teams can expense.

## 4. Financial scenarios (EST)

Assumptions (all EST, stated):
- Blended ARPU: **$29/mo** (mix skews to Pro; some Business).
- Gross margin: **90%** (variable cost ≈ $2–3/customer after R2 + processing).
- Fixed monthly operating cost: **$150/mo** at 10–50 customers (1 VPS + managed Postgres + domain/tools); **$400/mo** at 100; **$1,500/mo** at 500; **$4,000/mo** at 1,000 (adds support hires, monitoring, CI).
- No churn modeled (deliberately); churn of 3–5%/mo would reduce net new MRR materially.

| Customers | MRR (USD) | MRR (INR EST) | Gross profit (90%) | Fixed cost | Net/mo (USD) | Net/mo (INR EST) |
|---|---|---|---|---|---|---|
| 10 | $290 | ₹24,360 | $261 | $150 | **$111** | ₹9,324 |
| 50 | $1,450 | ₹1,21,800 | $1,305 | $150 | **$1,155** | ₹97,020 |
| 100 | $2,900 | ₹2,43,600 | $2,610 | $400 | **$2,210** | ₹1,85,640 |
| 500 | $14,500 | ₹12,18,000 | $13,050 | $1,500 | **$11,550** | ₹9,70,200 |
| 1,000 | $29,000 | ₹24,36,000 | $26,100 | $4,000 | **$22,100** | ₹18,56,400 |

**Break-even:** ~6 Pro customers at $29 cover the $150 fixed base (before processing fees). This is a genuinely low bar — the risk is **acquisition**, not unit economics.

### Sensitivity (EST)
- If ARPU falls to $19 (competitive pressure), break-even ≈ 9 customers and 1,000-customer net ≈ $13,100/mo.
- If gross margin falls to 75% (egress leak/support), 100-customer net ≈ $1,875/mo.
- If churn is 5%/mo, growth must exceed churn by that amount just to stand still; at 1,000 customers, gross profit is still strong but net acquisition spend dominates.

## 5. Strategy A — Profitable micro-SaaS

**ICP:** agencies and B2B teams doing private document collection (KYC/contracts/vendor docs), 5–50 employees, already paying for S3 or Filestack.

**Positioning:** "Private file upload & asset API for teams that can't put customer documents on a public CDN."

**Pricing:** the table above; annual default for Business.

**Acquisition:** dev communities + agency partnerships + SEO on "private file upload API" / "KYC document upload API" (see `GO_TO_MARKET.md`).

**Support:** email only; docs-first; community Discord optional.

**Economics:** break-even <10 customers; 50 customers ≈ $1,155/mo net (EST); 100 ≈ $2,210/mo. Lifestyle-business scale is reachable in 12–24 months with content + niche SEO. Ceiling: likely $10–30k MRR without a sales team.

**Requirements:** billing (Stripe/Razorpay), published pricing, R2 production, email, support queue.

## 6. Strategy B — Venture-scale infrastructure

**The honest case against (EST/HYP):**
- "File upload" is a **feature**, not a standalone market; credible TAM numbers are not verifiable here, and the category is dominated by platform bundles (Supabase, Firebase) and well-funded specialists (UploadThing, Cloudinary, Filestack, Transloadit).
- Competing at scale requires transforms/CDN/DAM — capital-intensive, low differentiation, and directly against Cloudinary.
- Distribution at scale requires brand + sales + integrations; Dropflow has none today.
- Free tiers from incumbents compress pricing power.

**The honest case for (EST/HYP):**
- Free egress (R2) is a structural cost advantage no CDN-native competitor can match.
- Private-by-default is a real enterprise buying criterion (data residency, compliance).
- Usage metering is already built; expansion revenue is plausible.

**Verdict:** venture-scale is **not warranted on current evidence**. It could become warranted only after (a) validated niche dominance, (b) a repeatable inbound motion, and (c) a clear adjacency (e.g., document workflow) with enterprise pull. Revisit at ~$10k MRR.

## 7. Business model risks

| Risk | Severity | Mitigation |
|---|---|---|
| No billing today | Critical | P0 build (Stripe + Razorpay for IN) |
| Incumbent free tiers | High | Niche on private documents; avoid generic "uploads" land-grab |
| Pricing/limits inconsistency | High | Single source of truth; publish once |
| Support overload | Medium | Docs-first, tiered support, spend caps |
| R2 dependency | Medium | Keep storage adapter; never proxy bytes |
| Compliance demands from B2B | High | Privacy/terms, DPA template, audit logs before enterprise deals |
| Solo/team capacity | Medium | Micro-SaaS scope only; no transforms until pull-through |

## 8. Revenue is not profit

All figures above are **gross profit after infrastructure variable costs**, before: payment processing, salaries, taxes, marketing, refunds, and founder opportunity cost. At 10 customers the business is technically cash-positive only if the founder's time is free.
