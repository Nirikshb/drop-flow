# Dropflow — Market Opportunities

_Date: 2026-11-20. Labels: **FACT** = verified from repo or vendor source; **EST** = estimate/assumption; **HYP** = hypothesis to validate. No market-size statistics are quoted because no credible primary source was verified in this pass._

## 1. Evaluation framework

Each opportunity is scored 1–5 (5 = best) on: problem severity, frequency, willingness to pay, acquisition difficulty (inverted: 5 = easy), competitive intensity (inverted: 5 = weak competition), fit with existing architecture, operational complexity (inverted: 5 = simple). "Fit" measures how much of Dropflow's current implementation can serve it unchanged.

## 2. Segment A — General developer infrastructure

### A1. Indie hackers / side projects
- Problem: need uploads, hate wiring S3 + auth + validation. **FACT** (category exists).
- Frequency: one-off per project. WTP: low (free tier expectation). Acquisition: easy (communities). Competition: extreme (Supabase/Firebase free tiers).
- Fit: 5/5. **Verdict: poor standalone business; good top-of-funnel only.**

### A2. Early-stage startups / SaaS
- Problem: need reliable uploads with progress, quotas, per-env projects.
- WTP: medium ($29–99/mo plausible). Acquisition: medium. Competition: high.
- Fit: 5/5. **Verdict: viable but crowded; must differentiate on private delivery or DX.**

### A3. Development agencies (multi-client)
- Problem: run uploads for many client projects; need per-project keys, isolation, usage attribution, client handover.
- Frequency: recurring. WTP: medium-high (agencies bill clients). Acquisition: medium (partner/community). Competition: low-medium (no focused product).
- Fit: 5/5 — the org → projects → keys model maps directly.
- **Verdict: strong niche candidate.**

### A4. Mobile app developers
- Problem: resumable uploads, background retry, progress.
- Competition: Firebase strong. Fit: 3/5 (no resumable/multipart).
- **Verdict: weak for now.**

## 3. Segment B — Business document infrastructure

### B1. KYC / onboarding document collection
- Problem: collect IDProof/address documents securely; must stay private; audit trail; retention policy.
- Frequency: per-customer, high value. WTP: **high** (compliance-driven).
- Alternatives: Filestack (virus detection/OCR), generic S3 builds, specialized KYC vendors.
- Fit: 4/5 — private bucket + signed URLs + project isolation is right; lacks retention policy tooling, audit logs, DPA.
- Acquisition: hard (sales-led, compliance review). Competition: medium.
- **Verdict: highest WTP; requires trust/compliance work.**

### B2. Contracts / invoices / financial documents
- Problem: private document exchange, expiry links, per-deal rooms.
- WTP: medium-high. Frequency: recurring. Competition: low-medium (no focused upload product; DocuSign/PDF tools adjacent).
- Fit: 4/5 (private delivery + expiry is a feature, not a bug).
- **Verdict: strong positioning candidate.**

### B3. Customer support attachments
- Problem: tickets need file attachments; privacy matters.
- Competition: high (helpdesk tools bundle uploads). Fit: 3/5.
- **Verdict: weak alone; possible integration play.**

### B4. Healthcare administration
- Problem: PHI-adjacent document flows. WTP: very high. Requirements: HIPAA BAA, audit logs, encryption, access controls.
- Fit: 1/5 today (no compliance artifacts). Acquisition: very hard.
- **Verdict: not addressable now; do not target.**

### B5. Logistics / operations documents
- Problem: proof-of-delivery, shipping docs, customs paperwork.
- WTP: medium. Frequency: high. Competition: low-medium.
- Fit: 4/5. Acquisition: medium (vertical outreach).
- **Verdict: plausible vertical; needs domain partnerships.**

## 4. Segment C — E-commerce infrastructure

### C1. Customer-uploaded files for custom products
- Problem: buyers upload artwork/engraving files at checkout; must persist, be private, survive order lifecycle.
- Frequency: per-order. WTP: medium-high (merchants pay for reliability).
- Competition: medium (Filestack, UploadThing, Shopify apps).
- Fit: 5/5 for private file capture; **no transforms** is acceptable here.
- **Verdict: strong candidate; integrate via storefront checkouts.**

### C2. Seller/vendor document verification (marketplaces)
- Problem: vendors upload registration, GST/tax, bank documents; must be private and auditable.
- WTP: high (marketplace operators). Frequency: per-vendor onboarding.
- Competition: medium (KYC vendors, Filestack).
- Fit: 4/5 (needs audit/retention).
- **Verdict: strong B2B2C candidate.**

### C3. Returns / warranty attachments
- Problem: photo evidence on returns. WTP: low-medium. Competition: high (helpdesk/returns tools).
- Fit: 3/5. **Verdict: weak alone.**

### C4. Private business documents (invoices to customers)
- Problem: send signed, expiring download links instead of email attachments.
- WTP: medium. Competition: low. Fit: 5/5 (expiry + private bucket is core).
- **Verdict: good wedge for a document-delivery positioning.**

## 5. Segment D — Other discovered opportunities

### D1. AI/agent applications
- Problem: agents generate and store files (PDFs, images, datasets) per user; need per-workspace isolation and usage metering.
- WTP: medium-high (AI startups burn cash on infra). Frequency: per-user.
- Competition: medium (Cloudflare ecosystem, S3).
- Fit: 4/5 (project/key isolation + usage).
- **Verdict: promising; aligns with API-first model.**

### D2. Education / course platforms
- Problem: assignment submissions, private per-student files.
- WTP: low-medium. Competition: high (LMS bundles).
- Fit: 3/5. **Verdict: weak.**

### D3. Real estate / listings
- Problem: property documents (disclosures, contracts) shared privately.
- WTP: medium. Competition: low-medium. Fit: 4/5.
- **Verdict: plausible vertical partner play.**

## 6. Opportunity ranking (evidence-based)

| Rank | Opportunity | Fit | WTP | Competition | Verdict |
|---|---|---|---|---|---|
| 1 | B1/B2 Private document infrastructure (KYC, contracts, invoices) | 4 | High | Medium | Target first |
| 2 | C2 Marketplace seller document verification | 4 | High | Medium | Strong B2B2C |
| 3 | A3 Agency multi-client operations | 5 | Med-High | Low-Med | Best product fit |
| 4 | C1 Custom-product uploads | 5 | Med-High | Medium | E-commerce wedge |
| 5 | D1 AI app file storage | 4 | Med-High | Medium | Emerging |
| 6 | B5 Logistics documents | 4 | Medium | Low-Med | Partner-led |
| 7 | A2 Startup SaaS uploads | 5 | Medium | High | Crowded |
| 8 | C4 Private invoice delivery | 5 | Medium | Low | Wedge |
| 9 | B4 Healthcare | 1 | Very high | Hard | Not now |
| 10 | A1 Indie/A4 Mobile/B3/C3/D2 | 3–5 | Low | Very high | Avoid as primary |

## 7. What the existing architecture can serve with limited change

- Private document capture + expiring links: **today**.
- Per-client project isolation + usage attribution: **today**.
- Marketplace seller onboarding flows: **today + audit logs**.
- Custom-product checkout uploads: **today + webhooks (missing)**.
- AI app file storage: **today + webhooks/usage alerts (missing)**.
- Everything requiring transforms, public CDN, compliance certifications, or mobile resumability: **not today**.

## 8. Demand hypotheses to test (not evidence)

- H1: "Private by default" is a buying reason, not just a technical detail.
- H2: Teams will pay $29–99/mo to avoid building S3 + keys + dashboard themselves.
- H3: Agencies will pay for per-client project isolation and usage attribution.
- H4: Marketplaces will pay for vendor document collection with auditability.
- H5: Free egress (R2) is a decisive advantage in deal conversations.

These are **hypotheses**. The validation programme in `CUSTOMER_VALIDATION.md` is designed to convert or kill them cheaply.
