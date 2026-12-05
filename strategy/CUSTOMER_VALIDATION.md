# Dropflow — Customer Validation Programme

_Date: 2026-11-20. Everything in this document is a **plan**, not evidence. Targets are proposals, not proof of demand. Labels: **HYP** = hypothesis; **EST** = estimate; **FACT** = verified._

## 1. Why validate before building

Dropflow has real technology but **zero validated willingness to pay**. `PROJECT_STATUS.md` says pricing is illustrative and no payment provider is wired. The cheapest path is conversations + a landing page + a prototype, not billing infrastructure.

## 2. Hypotheses to test

- **H1:** Teams will pay $29–99/mo for private, expiring, project-scoped file uploads without building S3 themselves.
- **H2:** "Private by default" (no public CDN) is a buying reason for document-heavy workflows.
- **H3:** Agencies will pay for per-client project isolation + usage attribution.
- **H4:** Marketplaces will pay for vendor document collection with auditability.
- **H5:** Free egress (R2) is decisive in comparisons against Cloudinary/Filestack/S3.
- **H6:** Current Supabase/Firebase users are dissatisfied enough to switch for upload-specific needs.

## 3. Target customer profiles (20)

Build a list of 20 named or anonymized profiles across:

**Agencies (5)**
1. Web dev agency with 10+ client sites, handles client asset uploads.
2. Digital marketing agency collecting ad creatives from clients.
3. Video production agency delivering large files to clients.
4. E-commerce agency managing product image uploads for merchants.
5. No-code agency shipping client apps with upload features.

**B2B document workflows (6)**
6. KYC/onboarding startup collecting ID documents.
7. Legal tech handling contracts/disclosures.
8. Accounting/finance app sharing invoices and statements.
9. Marketplace operator verifying seller documents.
10. Logistics company collecting POD/customs documents.
11. HR tech handling resumes and signed offer letters.

**E-commerce (4)**
12. Custom-product store (apparel/merch) needing buyer artwork uploads.
13. Print-on-demand service.
14. Marketplace with seller onboarding.
15. Luxury/collectibles seller needing authenticated photo uploads.

**Developer/SaaS (5)**
16. Early SaaS with user profile/attachment uploads.
17. AI app generating PDFs/images per user.
18. EdTech with assignment submissions.
19. Support tool with attachment intake.
20. Internal-tools team at a mid-size company.

## 4. Where to find them

- **Reddit:** r/webdev, r/SaaS, r/startups, r/ecommerce, r/shopify, r/nocode, r/IndieHackers-adjacent subs.
- **Hacker News:** "Show HN" commenters with upload features; the /show archive.
- **Indie Hackers:** founders posting about infrastructure pain.
- **Discord/Slack:** T3 discord, Supabase discord, Cloudinary community, Filestack community, e-commerce dev servers, Latenode/n8n communities.
- **LinkedIn:** agency founders, marketplace ops leads, KYC ops, e-commerce managers (search + localized Indian groups given INR focus).
- **X/Twitter:** build-in-public community; search "upload thing", "s3 uploads", "file upload api".
- **GitHub:** repos with S3 presign/upload code; open issues about upload pain.
- **Local (India):** WhatsApp/Telegram dev groups, college startup cells, Razorpay/Stripe developer communities, YourStory/Inc42 networks, TiE chapters.
- **Events:** business-meetup.com / Meetup.com SaaS and e-commerce groups; webinars.

## 5. Outreach strategy

1. **Warm-first:** people who already follow the project or were referred.
2. **Value-first cold:** comment on their HN/Reddit/LinkedIn post about uploads, then DM with a specific observation, not a pitch.
3. **Question-first message template (HYP to test):**
   > "Saw you're handling [X uploads]. How are you doing it today — S3 presign, Supabase, something else? I'm researching what teams hate about it; happy to share notes."
4. **No demos in the first message.** Offer a 15-minute call.
5. **Track** every conversation in a spreadsheet: profile, current solution, pain, WTP signal, next step.

## 6. Interview questions (15–20 min)

**Current state**
1. Walk me through how a file gets from your user to storage today.
2. What tools/services do you use? What do you pay monthly?
3. Who owns this in the team, and how much time does it take?

**Pain**
4. What broke or annoyed you most in the last 3 months?
5. Have you had security/privacy reviews? What did they require?
6. Do you need public CDN delivery, or are private/expiring links fine?
7. How do you handle per-client or per-project separation?

**Willingness to pay**
8. If this worked perfectly, what would it save you per month (time/money/risk)?
9. What would you expect to pay? $0 / $29 / $99 / $299 / custom?
10. Would you pay annually? Would you need an invoice (India GST / US)?
11. What would stop you from switching? (data migration, integrations, compliance)

**Competitor switching**
12. What do you like about [Supabase/Firebase/Cloudinary/Filestack/UploadThing]?
13. What's the one thing you'd change?
14. If you left, what would trigger it?

**Dropflow-specific**
15. If I had a private-bucket upload API + dashboard + SDK with expiring links and no public CDN, what's missing for you?
16. How important are: webhooks, bulk delete, image transforms, mobile resumable uploads, audit logs, SOC2?

## 7. Pricing validation questions

- Show the 3-tier table from `BUSINESS_MODEL.md` and ask: "Which feels right? Which feels cheap/expensive? Why?"
- Ask for a **commitment signal**: "If we launched at $29/50 GB next month, would you start a paid trial? Would you put a card down?"
- Ask about **annual prepay** and **overage comfort**.
- Ask what would make them **reject** the price outright.

## 8. Landing page / positioning experiments

Build a one-page site (no billing) with 3 variants, run small paid/organic traffic:

- **V1 (generic):** "File upload API for developers — direct-to-storage, signed URLs, dashboard."
- **V2 (private docs):** "Private file uploads for teams handling customer documents. No public CDN. Expiring links."
- **V3 (agency):** "Run uploads for every client from one dashboard — per-project keys, usage, isolation."

Metrics: click-through to "get early access", email capture rate, reply quality. Cheap channels: HN, Reddit, Indie Hackers, LinkedIn posts, dev newsletters.

## 9. Demo requirements (minimum credible)

- A working sandbox with: signup → create project → get keys → upload a file via SDK → see it in the dashboard → open signed link → delete.
- A docs page with quickstart in <10 minutes.
- A clear privacy statement (private bucket, signed URLs, R2).
- Not required for validation: billing, transforms, compliance certs.

## 10. Validation targets and decision rules

**Proposed targets (not evidence):**
- 20 conversations completed.
- 5 serious product evaluations (beyond polite interest).
- 3 potential paying design partners (verbal or LOI-level commitment to a paid pilot).

**Continue if:** ≥3 of 5 evaluations convert to "would pay at $29+" and at least one design partner signs a paid pilot.
**Pivot if:** pain is real but WTP clusters at $0–9/mo, or everyone demands transforms/CDN (different product).
**Stop if:** after 20 conversations, no one can name a current monthly cost or time cost, and no one commits to a pilot.

## 11. What would invalidate the plan

- "Love it, but Supabase is free and good enough." → positioning must shift to private/compliance or die.
- "We need image resizing/video." → that's Cloudinary's market; do not follow unless evidence is overwhelming.
- "We'd need SOC2/HIPAA first." → enterprise motion; expensive, slow, not a micro-SaaS start.

## 12. Sequence

1. Week 1–2: build list of 20; send 30–40 outreach messages; publish V1 landing page.
2. Week 2–4: run 20 interviews; run V2/V3 landing variants.
3. Week 5: synthesize; decide continue/pivot/stop; if continue, sign 1–3 design partners with a paid pilot offer.

**Rule:** do not write billing code until at least one design partner has committed to pay.
