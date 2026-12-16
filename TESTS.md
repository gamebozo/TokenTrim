# Automated Tests

Run all tests locally with:

```bash
npm test
```

## Current Test Suite
1. `src/lib/types.test.ts` — Validates `IntakeResponseSchema` and `WorkloadLineSchema` (accepts valid multi-line LLM workloads and rejects out-of-range caching/batch percentages or empty workload arrays).

## Planned (Day 2–3)
- Minimum 5 cost-engine tests in `src/lib/cost-engine.test.ts` (including non-double-counting proof across downgrade → routing → caching → batch → Meterline 20%).
- Additional intake fallback & `$5/day` cap unit tests.
