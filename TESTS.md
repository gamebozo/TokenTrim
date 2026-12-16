# Automated Tests

Run the full test suite locally or in CI with:

```bash
npm test
```

## Test Inventory (12 Tests Total)

### 1. Schema Validation — `src/lib/types.test.ts` (2 tests)
- Accepts a valid multi-line LLM intake payload with `inferredFields`.
- Rejects out-of-range caching percentages (`>100%`) and empty workload arrays.

### 2. Deterministic Cost Engine — `src/lib/cost-engine.test.ts` (6 tests)
- Verifies exact raw monthly cost calculation from per-1M input and output token rates.
- **Non-double-counting proof:** Confirms `currentMonthlyCost - optimizedMonthlyCost` equals the exact sum of all 5 sequential levers, and verifies prompt caching savings are calculated on the *downgraded* model's rate rather than the replaced frontier model's rate.
- Verifies `"must stay frontier"` preserves frontier models and activates the 50/50 easy/hard routing split only on routable tasks (`chat`), leaving `code` unrouted.
- Verifies batch pricing applies strictly to post-cache spend and respects providers without Batch APIs (`DeepSeek`, `Together`).
- Verifies CTA threshold classification (`>$1,000/mo` → `"meterline"`, `<$50/mo` → `"already_efficient"`).
- Verifies Meterline's flat 20% committed discount applies strictly on top of post-batch optimized spend.

### 3. LLM Intake Validation & Abuse Protection — `src/lib/intake-parser.test.ts` (3 tests)
- Strips Markdown code fences, normalizes legacy model aliases (e.g., `"gpt-4o"` → `"gpt-5.4"`), and validates against `IntakeResponseSchema`.
- Rejects hallucinated `modelId` strings and malformed non-array payloads.
- Enforces the hard `$5.00/day` LLM spend cap (`canSpendLlm` / `recordLlmSpend`).

### 4. Privacy & Public Report Storage — `src/lib/storage.test.ts` (1 test)
- Confirms `getPublicReportById()` strips `email`, `companyName`, and `role` from stored report records.
