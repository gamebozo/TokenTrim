# Build Log

## Day 1 — 2026-12-16
**Hours worked:** 2
**Shipped today:** Scaffolded the Next.js (App Router) + TypeScript + Tailwind project (`tokentrim`), configured Vitest and GitHub Actions CI (`.github/workflows/ci.yml`), created core Zod workload schemas (`src/lib/types.ts`) with initial schema tests (`src/lib/types.test.ts`), and set up starter documentation skeletons (`PRICING_SOURCES.md`, `MODEL_TIERS.md`, `TESTS.md`, `.env.example`).
**Learned:** On Windows PowerShell, `npm.cmd` and `npx.cmd` bypass execution-policy restrictions, and `create-next-app` requires a lowercase URL-safe package name when the parent folder contains spaces/uppercase letters.
**Stuck on:** Need to verify live per-token, caching, and batch pricing across all 6 providers directly from official pricing pages before coding the cost engine.
**Tomorrow:** Verify and lock all 18 model prices in `PRICING_SOURCES.md`, define quality tiers in `MODEL_TIERS.md`, implement the deterministic cost engine (`src/lib/cost-engine.ts`), and add 5+ unit tests proving levers are never double-counted.
