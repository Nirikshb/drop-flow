# Dropflow — Competitor Analysis

_Date: 2026-11-20. Sources are linked inline. Prices are the vendors' published list prices fetched on 2026-11-20 and may change; all are pre-tax and exclude enterprise negotiations. Labels: **FACT** = vendor-published; **EST** = my calculation/assumption._

## 1. Market map

The "file upload" space is not one market; it splits into four overlapping product categories:

1. **Upload infrastructure / API** — UploadThing, Filestack, Transloadit, AWS S3 (+ presigned URLs).
2. **Storage + CDN + media processing platforms** — Cloudinary, Filestack, Transloadit.
3. **Backend/platform bundles** — Supabase Storage, Firebase Storage (storage is a feature of a larger platform).
4. **Raw object storage** — AWS S3, Cloudflare R2 (infrastructure, not a product).

Dropflow sits at the intersection of (1) and (4): an API/SDK product on top of raw object storage, with a dashboard, but without media processing.

## 2. Competitor profiles

### 2.1 UploadThing
- **Positioning (FACT, from uploadthing.com):** "Better file uploads for developers… Your Auth. Our Bandwidth." Upload happens on their infrastructure; your server runs middleware for auth/metadata.
- **Customers:** web/app developers, especially Next.js/T3 ecosystem.
- **Strengths:** strongest developer experience in the category; typed file router; React components; large creator-led distribution (Theo/T3).
- **Weaknesses:** platform-centric (files route through their service), so it is a different architecture from Dropflow's direct-to-your-bucket model; less control over storage/egress economics.
- **Pricing:** **NOT VERIFIED** — the pricing page rendered as marketing content with no plan table accessible to fetch on 2026-11-20. Do not quote numbers. Model is understood to be free tier + usage-based paid plans (EST, unverified).
- **Distribution:** creator economy, Twitter/X, Discord, GitHub, Next.js ecosystem.

### 2.2 Cloudflare R2
- **Positioning (FACT, developers.cloudflare.com/r2):** S3-compatible object storage with **zero egress fees**.
- **Pricing (FACT):** Standard storage **$0.015/GB-month**; Class A ops **$4.50/million**; Class B ops **$0.36/million**; **egress free**; free tier **10 GB-month, 1M Class A, 10M Class B**.
- **Role for Dropflow:** not a competitor but the **cost foundation** — Dropflow's production storage is R2.
- **Implication:** storage is cheap; egress is free; the real variable cost is operations and support, not bandwidth. This is Dropflow's best structural economics fact.

### 2.3 Supabase Storage
- **Positioning (FACT, supabase.com/pricing):** storage as part of the Supabase backend bundle (Auth, DB, Realtime, Functions).
- **Pricing (FACT):** Free **1 GB** storage, 50 MB max file; Pro **$25/mo** incl. **100 GB** storage then **$0.0213/GB**, cached egress 250 GB then **$0.03/GB**, max file **500 GB**; image transformations **$5 per 1000 origin images**; SOC2/ISO on Team ($599/mo); HIPAA add-on.
- **Strengths:** bundled auth/db/realtime; familiar Postgres ecosystem; strong free tier; self-hostable.
- **Weaknesses:** storage is a feature, not the core; upload API less specialized; transformations limited/expensive.
- **Threat level for Dropflow:** **high** for general developer use cases because the bundle is cheap and good enough.

### 2.4 Cloudinary
- **Positioning (FACT, cloudinary.com/pricing):** image/video platform — upload, transforms, CDN delivery, DAM, AI.
- **Pricing (FACT):** Free **$0**, 3 users/1 account, **25 monthly credits**; Plus **$99/mo** (225 credits); Advanced **$249/mo** (600 credits); Enterprise custom. **1 credit = 1,000 transformations OR 1 GB managed storage OR 1 GB image bandwidth** (2 GB video bandwidth on paid plans).
- **Strengths:** massive transform/CDN capability; mature DAM; enterprise features; huge ecosystem.
- **Weaknesses:** public-CDN-centric; pricing in credits is opaque; overkill/expensive for simple private file storage; not a private-bucket model.
- **Threat level:** high for media-heavy apps; low for private document storage.

### 2.5 Transloadit
- **Positioning (FACT, transloadit.com/pricing):** file processing/automation ("Robots") — encode/resize/convert workflows.
- **Pricing (FACT):** Community free **5 GB/mo** (watermarked images, trimmed A/V, stops at limit); Lite **$29/mo** 15 GB (overage **$2/GB**); Pro **$54/mo** annual (40 GB, overage **$1.80/GB**); Enterprise custom.
- **Strengths:** 17-year-old company; flexible workflows; metered GB model; strong for media processing.
- **Weaknesses:** processing-centric; free tier deliberately degraded; not a private asset management product.
- **Threat level:** medium; competing on media processing, not private storage.

### 2.6 Filestack
- **Positioning (FACT, filestack.com/pricing):** upload + transformations + intelligence (OCR, virus detection, tagging) + CDN/DAM.
- **Pricing (FACT):** Free **1 GB bandwidth, 500 uploads, 1 GB storage, 1,000 transformations**; Start **$69/mo** (75 GB bandwidth, 20k uploads, 50k transforms, 50 GB storage); Grow **$199/mo**; Scale **$379/mo**; Enterprise custom. Overage bandwidth **$0.20/GB** (Start) down to **$0.10/GB** (Scale).
- **Strengths:** broad feature set incl. security (virus detection, OCR); SOC2.
- **Weaknesses:** pricing complexity; CDN-centric; feature-heavy sales motion.
- **Threat level:** medium-high for document workflows (OCR/virus detection).

### 2.7 Firebase Storage
- **Positioning (FACT, firebase.google.com/pricing):** storage inside the Firebase/Google Cloud bundle.
- **Pricing (FACT):** Spark free **5 GB**; Blaze: `*.appspot.com` legacy **$0.026/GB stored**, downloads **$0.12/GB**, upload ops **$0.05/10K**; `*.firebasestorage.app` and additional buckets billed at **Google Cloud Storage rates**.
- **Strengths:** free tier, mobile SDKs, Google ecosystem.
- **Weaknesses:** egress-heavy pricing; storage is a feature; less control.
- **Threat level:** high for mobile apps; medium otherwise.

### 2.8 AWS S3
- **Positioning (FACT, aws.amazon.com/s3/pricing):** the default raw object storage.
- **Pricing (FACT, standard class, US regions):** storage **$0.023/GB-month** (first 50 TB); PUT/COPY/POST/LIST **$0.005/1,000**; GET/SELECT **$0.0004/1,000**; data transfer out **$0.09/GB** (first 10 TB/mo tier) after 100 GB/month free; DELETE free.
- **Role:** the "do it yourself" baseline and the reference customers compare against.
- **Implication:** S3 is **more expensive than R2 on egress**; Dropflow's R2 choice is a real cost advantage if it stays on R2.

## 3. Pricing comparison table (normalized, monthly)

| Product | Entry paid price | Included storage | Egress/bandwidth | Model |
|---|---|---|---|---|
| Supabase Pro | $25 | 100 GB | 250 GB cached egress, then $0.03/GB | platform bundle |
| Transloadit Lite | $29 | 15 GB (processing allowance, not pure storage) | n/a (processing) | $/GB processed |
| Filestack Start | $69 | 50 GB | 75 GB, then $0.20/GB | uploads+bandwidth+transforms |
| Cloudinary Plus | $99 | 225 credits (1 credit ≈ 1 GB storage or 1 GB image BW) | credits | credits |
| Dropflow (illustrative) | $29 Pro / $99 Business | 50 GB / 250 GB | free (R2) | storage + uploads |
| AWS S3 (raw) | pay-as-you-go | $0.023/GB | $0.09/GB | raw infrastructure |
| Cloudflare R2 (raw) | pay-as-you-go | $0.015/GB | free | raw infrastructure |

**Reading:** Dropflow's illustrative $29/50 GB undercuts Filestack/Cloudinary on storage, matches Supabase's entry price with 5× the storage, and — crucially — has **free egress** if it stays on R2, which no CDN-centric competitor can match structurally. That is the single clearest economic differentiator.

## 4. Where competitors are weak (evidence-based only)

- **Supabase/Firebase:** storage is a bundle feature; no specialized upload pipeline, no per-project upload keys with upload-only scope, no private-by-default signed-URL-only delivery model, no upload-specific dashboard/queue.
- **Cloudinary/Filestack/Transloadit:** public-CDN and transformation-centric; not designed for "keep files private, hand out short-lived links, manage per-project uploads" as the primary model; pricing opaque (credits) or processing-based.
- **UploadThing:** routing files through their platform conflicts with "your bucket, your data" requirements and makes egress/storage economics someone else's.
- **Raw S3/R2:** no product at all — no auth, keys, dashboard, SDK, validation, usage metering. This is the "build vs buy" gap Dropflow targets.

## 5. Where competitors are strong (do not underestimate)

- Distribution: UploadThing (creator-led), Supabase/Firebase (platform lock-in and free tiers), Cloudinary (brand + enterprise sales).
- Feature breadth: Cloudinary/Filestack/Transloadit do transforms, video, OCR, moderation — Dropflow does none.
- Compliance: Supabase Team has SOC2/ISO; Filestack advertises SOC2; Dropflow has none.
- Free tiers: Supabase 1 GB, Firebase 5 GB, Transloadit 5 GB degraded, Cloudinary 25 credits — all usable for evaluation.

## 6. Differentiation opportunities (evidence-ranked)

1. **Private-by-default asset management with free egress** (R2): unserved by CDN-first competitors; aligns with documents/KYC/contracts.
2. **Upload-only public keys + per-project scoping**: stronger separation than bundles; good for agencies/multi-app teams.
3. **Usage metering + dashboard**: real and built; bundles show usage but not upload-centric plans.
4. **Direct-to-your-bucket architecture**: control over data residency/egress; UploadThing is the opposite.
5. **Agency/multi-project operations**: org → projects → keys model maps to client work.

## 7. Sources

- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Supabase pricing: https://supabase.com/pricing
- Cloudinary pricing: https://cloudinary.com/pricing
- Transloadit pricing: https://transloadit.com/pricing/
- Filestack pricing: https://www.filestack.com/pricing/
- Firebase pricing: https://firebase.google.com/pricing
- AWS S3 pricing: https://aws.amazon.com/s3/pricing/
- UploadThing (positioning only; pricing not fetchable): https://uploadthing.com/ , https://docs.uploadthing.com
- Dropflow repo: `README.md`, `PROJECT_STATUS.md`, `project-docs/API_CONTRACT.md`, `dropflow-api/src/usage/plan-limits.ts`

## 8. Honest limitations of this analysis

- UploadThing pricing was not verified from a primary source.
- Vendor pricing pages change; enterprise deals are unpublished.
- No customer-review sentiment analysis (G2/Capterra/Trustpilot) was performed in this pass; "customer complaints" claims are therefore limited to product-architecture observations, not review mining.
- Market-size statistics were not obtained from a credible primary source and are deliberately **not** quoted anywhere in this document set.
