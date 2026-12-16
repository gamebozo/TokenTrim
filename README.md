# TokenTrim by Meterline

**TokenTrim** is a free, no-login LLM API cost optimizer built for engineering leads and startup founders. Visitors describe their AI workloads in plain English (or manually), see deterministic, non-double-counted savings across 6 providers × 3 model tiers, and save PII-stripped public reports with dynamic Open Graph previews.

- **Live Deployed URL:** `[TODO: Add your Vercel URL after deploying]`
- **Demo Video:** `[TODO: Add your 2–3 min Loom / unlisted YouTube link]`

## Screenshots
- `[TODO: Add 3+ screenshots of Intake, Results Dashboard, and Public Report/OG preview before final submission]`

## Quick Start

### 1. Install & Run Locally
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open `http://localhost:3000`. Note: the calculator, deterministic cost engine, and local report saving work even with zero API keys configured (falling back cleanly to manual workload entry and `.data/reports.json`).

### 2. Environment Variables (`.env.example`)
- `OPENAI_API_KEY` or `GEMINI_API_KEY`: Server-only key for `POST /api/intake` plain-English parsing.
- `LLM_DAILY_CAP_USD`: Hard daily spend cap in USD (capped at `$5.00`).
- `DATABASE_URL`: Postgres connection string (Supabase or Neon) for saved reports and leads.
- `RESEND_API_KEY` & `RESEND_FROM_EMAIL`: Transactional email delivery via Resend.
- `NEXT_PUBLIC_APP_URL`: Canonical deployed URL used in emails and share links.

### 3. Verify & Deploy
```bash
npm run lint
npm run typecheck
npm test
npm run build
```
Deploy directly to **Vercel**, set the environment variables in Vercel Project Settings, and verify Mobile Lighthouse scores (`Performance >= 85`, `Accessibility >= 90`, `Best Practices >= 90`).

## Decisions (5 Trade-offs)
1. **Strict separation of AI intake and deterministic pricing math:** We confined the LLM strictly to `POST /api/intake` (JSON extraction validated by Zod) instead of letting an LLM suggest prices or models. This eliminates hallucinated savings, bounds API cost under `$5/day`, and makes every recommendation auditable and unit-testable.
2. **Sequential waterfall levers instead of independent discounts:** Computing prompt caching and batch discounts on the *original* frontier model alongside model downgrade inflates savings by 2–3×. Ordering `Downgrade → Routing → Caching → Batch → Meterline 20%` gives smaller, completely honest numbers that CFOs and engineering leads trust.
3. **Conservative 90% cache-hit + standard Gemini list pricing:** We avoided assuming 100% cache hit rates (using 90% hit / 10% write) and avoided temporary promotional pricing on Gemini 3.8 Flash (`$0.75/$3.75` promo vs `$1.50/$7.50` standard list) so teams budgeting for 2027 are not surprised when promotions expire.
4. **Together AI for hosted open-weight Llama instead of Groq:** Groq moved production Llama 3.3 70B and 3.1 8B endpoints to "Contact Sales" enterprise pricing, whereas Together AI publishes transparent flat per-1M rates (`$0.88`, `$0.18`, `$0.06`), keeping every cell in `PRICING_SOURCES.md` verifiable.
5. **Dual Postgres + local `.data/` storage adapter (`pg`) instead of a heavy ORM:** Using lightweight `pg` with auto-initialized schema keeps bundle/cold-start overhead tiny on Vercel while still allowing full local offline testing before `DATABASE_URL` is provisioned.
