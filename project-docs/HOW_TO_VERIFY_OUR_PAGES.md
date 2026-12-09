# What was given, what was built, and how to check it

Simple English guide. This file explains the work that was done and the exact steps to check that everything still works.

---

## 1. What was given to us

You gave us two website designs to copy the style and sections from:

1. **InTheWork** — a Framer template for a complete B2B SaaS website. It includes Home, Pricing, Integrations, Careers, Resources/Blog, Legal pages, 404, Contact Sales, About Us, Login and Sign Up.
2. **Nonlinear Calendar** — a dark Framer landing page with a calendar product mockup, statistics, feature tabs, testimonials, blog cards, FAQ and a final call-to-action.

The rules you gave were:

- Do **not** change or break the existing Dropflow pages.
- Keep experimental `*new` routes out of production routing; removed experimental routes are not production pages.
- Make each page look like the design that was given, but use the Dropflow design system and colours where possible.
- Commit and push each page separately.
- Later, replicate the Nonlinear page exactly as a new dark page.

---

## 2. What was built and on which route

Experimental `*new`, `/nonlinearnew`, and `/figmadesign` production rendering are no longer part of the production surface. `/figmadesign` is retained in source but blocked in production; it remains available in development. 

### Legitimate routes

Routes include `/`, `/docs`, `/features`, `/how-it-works`, `/pricing`, `/contact`, `/terms`, `/privacy`, `/about`, `/login`, `/signup`, and `/dashboard/*`. 

### Helpful links

Check only legitimate routes; removed experimental routes are not production pages. 

---

## 3. How to check and verify everything

### Step 1 — Start the project

The project needs three things running: the database, the API, and the web app.

```powershell
# 1. Database (PostgreSQL on port 5434)
& 'C:\Program Files\PostgreSQL\18\bin\pg_isready.exe' -h 127.0.0.1 -p 5434

# 2. API (port 3011) — run from dropflow-api
$env:PORT='3011'; pnpm start

# 3. Web app (port 3000) — run from dropflow-web
pnpm dev
```

If the database is not responding, start it with:

```powershell
powershell -File scripts/start-local-db.ps1
```

Quick check that all three are alive:

```powershell
(Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3011/health).StatusCode   # expect 200
(Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3000).StatusCode      # expect 200
```

> Note: port 3001 is sometimes used by another project on this computer. That is why the API uses port 3011.

### Step 2 — Look at the pages in a browser

Check the legitimate pages, including `/`, `/pricing`, `/docs`, `/features`, `/how-it-works`, `/about`, `/contact`, `/terms`, `/privacy`, `/login`, `/signup`, and `/dashboard`. Confirm removed experimental URLs are not production routes. `/figmadesign` is blocked in production and available in development.

### Step 3 — Run the automatic checks

Run these from the `dropflow` folder:

```powershell
# Full gate — this is the most important check (15 steps)
$env:API_URL='http://127.0.0.1:3011'
powershell -File scripts/verify-all.ps1
```

Expected result at the end:

```
ALL VERIFICATION STEPS PASSED
```

The 15 steps cover: API build, API unit tests, migrations, integration smoke test, authorization checks, security regressions, rate limiting, web typecheck, web unit tests, web build, SDK build/tests/consumer check, and React typecheck/build.

If you only want to check the web pages:

```powershell
cd dropflow-web
pnpm typecheck     # expect no errors
pnpm build         # expect "Compiled successfully"
```

### Step 4 — Check Git

```powershell
cd C:\Users\ASUS\Downloads\Projects\dropflow
git status --short                       # should be empty after a push
git log --oneline -10                    # shows Page Create 1 … 8 and "dropflow"
git ls-remote origin refs/heads/main     # shows the same commit SHA as your local HEAD
```

### Step 5 — What "good" looks like

- Every URL above opens with no error page.
- The monthly/annual toggle, tab selectors, filters and FAQ accordions actually change the page.
- `pnpm typecheck` and `pnpm build` finish without errors.
- `verify-all.ps1` prints **ALL VERIFICATION STEPS PASSED**.
- `git status --short` prints nothing after pushing.

### Known harmless warnings

In development mode, Next.js may show a small "8 Issues" badge. These are accessibility notices from the project's existing shared `Button` component when it renders as a link (`nativeButton` is not set to `false`). They do not stop the build or break the pages, and the production build passes. They can be cleaned up separately if you want the development badge gone.

---

## 4. Where the changes are stored

Everything was committed to GitHub:

```
https://github.com/Nirikshb/drop-flow
```

Branch: `main`

The page commits are named `Page Create 1` through `Page Create 8`, followed by a final commit named `dropflow` that adds this guide.
