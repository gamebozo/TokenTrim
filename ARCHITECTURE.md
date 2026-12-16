# Architecture

## System Diagram

```mermaid
flowchart LR
  User["Visitor (No Login)"] -->|"1. Plain-English text"| IntakeAPI["POST /api/intake (Server)"]
  IntakeAPI -->|"Rate limit + $5/day cap"| LLM["OpenAI / Gemini JSON Mode"]
  LLM -->|"JSON"| Zod["Zod Schema + Alias Normalizer"]
  Zod -->|"Editable lines + Inferred tags"| UI["Workload Form (localStorage)"]
  IntakeAPI -.->|"Fallback on error/cap/off"| UI
  UI -->|"2. Pure TS calculation"| Engine["Deterministic Cost Engine"]
  Engine -->|"Results + Charts + Conditional CTA"| Results["Results Dashboard"]
  Results -->|"3. Email + optional metadata"| ReportsAPI["POST /api/reports"]
  ReportsAPI -->|"Recompute + Persist"| DB[("Postgres (or local .data fallback)")]
  ReportsAPI -->|"Transactional email"| Resend["Resend API"]
  DB -->|"PII stripped"| PublicPage["/report/[id] + opengraph-image.tsx"]
```

## Data Flow (Plain-English Input → Final Report)
1. **Client Intake & Persistence:** The user types a workload description or uses presets. Draft form lines persist automatically in `localStorage` (`tokentrim_workloads_v1`) so page reloads never lose progress.
2. **Server-Side AI Extraction (`POST /api/intake`):** Enforces a 1,500-character limit, per-IP sliding-window rate limit (10 req / 15 min), and hard `$5/day` UTC spend cap. Calls `gpt-4.1-mini` (or `gemini-2.5-flash`) with an 8s timeout, strips code fences, normalizes legacy model aliases, and validates strictly with `IntakeResponseSchema`. Any failure returns `fallbackToManual: true` so the user edits manually without interruption.
3. **Deterministic Cost Engine (`src/lib/cost-engine.ts`):** Runs purely in TypeScript across 18 verified models (6 providers × 3 tiers). Applies levers sequentially (`Model Downgrade → 50/50 Routing → Prompt Caching → 24h Batch → Meterline 20%`) so savings never double-count.
4. **Lead Capture & Public Sharing (`POST /api/reports` & `/report/[id]`):** Server re-runs `analyzeWorkloads()` to prevent client tampering, stores the record in Postgres (`pg`), dispatches a Resend email, and serves a PII-stripped public page with a dynamically rendered `1200×630` Open Graph PNG (`opengraph-image.tsx`).

## Why This Stack
- **Next.js App Router + TypeScript:** Single deployment unit on Vercel for UI, server-side API routes (keeping keys off the client), SSR public report metadata, and built-in `next/og` image generation.
- **Tailwind CSS (no dashboard templates):** Fast initial load, minimal JS bundle, and full control over responsive layout and WCAG AA contrast for Lighthouse mobile targets.
- **Postgres (`pg`) + Resend REST:** Zero ORM overhead, works cleanly on Supabase or Neon free tier, and uses standard `fetch` for Resend with an automatic local `.data/` fallback when `DATABASE_URL` is unset.

## Bounding LLM Cost and Latency
- **Cost:** Only `POST /api/intake` calls an LLM; `max_tokens: 900`, `1,500`-char input cap, per-IP rate limiting, and a hard `$5.00/day` spend tracker that cuts off AI calls and falls back to the manual form.
- **Latency:** Uses lightweight fast models (`gpt-4.1-mini` / `gemini-2.5-flash`) with `AbortSignal.timeout(8000)`, while all cost recalculations happen synchronously in `<1ms` on the client/server.

## Scaling to 10,000 Reports per Day
1. **Shared Rate Limit & Spend Store:** Move the in-memory `rateStore` and `dailySpend` counter in `src/lib/rate-limit.ts` into Redis (Upstash) or a Postgres `rate_limits` / `daily_spend` table so limits stay consistent across serverless instances.
2. **Async Email Queue:** Offload Resend HTTP calls onto a queue (e.g., QStash or Inngest) with retries so slow email responses never block `POST /api/reports`.
3. **Caching & Read Replicas:** Cache public `/report/[id]` pages and generated OG PNGs at the CDN edge (`Cache-Control: public, max-age=3600, s-maxage=86400`) since saved reports are immutable.
4. **Automated Pricing Sync:** Store the model catalog in Postgres with a scheduled daily check against provider pricing feeds and automated price-drop alert emails.
