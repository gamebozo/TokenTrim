# LLM Prompts & Schema

The LLM is used in **exactly one place**: `POST /api/intake` (`src/app/api/intake/route.ts`), which converts a user's plain-English workload description into structured workload lines. All cost math and model recommendations run in deterministic TypeScript (`src/lib/cost-engine.ts`).

## System Prompt (`INTAKE_SYSTEM_PROMPT` in `src/lib/intake-parser.ts`)

```text
You extract structured LLM API workload specifications from a plain-English user description.
Return ONLY valid JSON matching this exact shape (no markdown fences, no prose):
{
  "lines": [
    {
      "id": "line-1",
      "label": "Short descriptive workload name",
      "provider": "openai" | "anthropic" | "google" | "mistral" | "deepseek" | "together",
      "modelId": "<one of the supported model IDs below>",
      "requestsPerMonth": integer >= 1,
      "avgInputTokens": integer >= 1,
      "avgOutputTokens": integer >= 1,
      "taskType": "chat" | "classification" | "summarisation" | "code" | "rag" | "agentic",
      "qualityRequirement": "frontier" | "good_enough" | "cheapest",
      "repeatedPrefixPct": number 0..100,
      "batchWaitPct": number 0..100,
      "inferredFields": ["array of field names you had to estimate because the user did not state them"]
    }
  ],
  "notes": "optional brief note on assumptions"
}
```

*(Followed by the 18 supported `modelId` values, legacy alias mapping rules such as `"GPT-4o"` → `"gpt-5.4"`, default inference rules, and `"Never compute prices or dollar totals."`)*

## Output Validation Schema (`src/lib/types.ts`)
- Validated strictly with `IntakeResponseSchema` (Zod):
  - `lines`: array of `1..10` `WorkloadLineSchema` objects
  - Bounded ranges: `requestsPerMonth` (`1..1,000,000,000`), `avgInputTokens` (`1..2,000,000`), `avgOutputTokens` (`1..500,000`), `repeatedPrefixPct` (`0..100`), `batchWaitPct` (`0..100`)
  - `validateAndNormalizeIntake()` also verifies that every returned `modelId` exists in `MODELS` (`src/lib/models.ts`).

## Design Rationale & What Didn't Work
1. **Why legacy aliases are normalized in code:** Early prompt tests showed LLMs frequently return `"gpt-4o"` or `"claude-3.5-sonnet"` even when given a newer model list. Rather than rejecting valid user intent, `MODEL_ALIAS_MAP` deterministically maps common aliases to our verified catalog before Zod validation.
2. **Why `temperature: 0.1` + JSON mode + fence stripping:** Even with `response_format: { type: "json_object" }`, occasional responses wrap JSON in ```` ```json ```` fences. `stripMarkdownJsonFences()` cleans wrappers before `JSON.parse`, while invalid JSON or hallucinated IDs trigger an immediate fallback to the manual form.
3. **Why `inferredFields` is explicit:** Users trust estimates only when they can tell what came from their text versus what the parser guessed (such as `avgInputTokens` when they only wrote `"long system prompt"`).
