import { describe, expect, it } from "vitest";
import {
  stripMarkdownJsonFences,
  validateAndNormalizeIntake,
} from "@/lib/intake-parser";
import {
  canSpendLlm,
  getDailySpendStatus,
  recordLlmSpend,
  resetDailySpendForTests,
} from "@/lib/rate-limit";

describe("LLM Intake Validation & Cost Cap", () => {
  it("normalizes common legacy model aliases and preserves inferredFields", () => {
    const rawJson = JSON.parse(
      stripMarkdownJsonFences(`\`\`\`json
      {
        "lines": [
          {
            "id": "1",
            "label": "Support Bot",
            "provider": "openai",
            "modelId": "gpt-4o",
            "requestsPerMonth": 40000,
            "avgInputTokens": 1500,
            "avgOutputTokens": 300,
            "taskType": "chat",
            "qualityRequirement": "good_enough",
            "repeatedPrefixPct": 60,
            "batchWaitPct": 0,
            "inferredFields": ["avgInputTokens", "avgOutputTokens", "repeatedPrefixPct"]
          }
        ]
      }
      \`\`\``)
    );

    const validated = validateAndNormalizeIntake(rawJson);
    expect(validated.lines).toHaveLength(1);
    expect(validated.lines[0]?.modelId).toBe("gpt-5.4");
    expect(validated.lines[0]?.inferredFields).toContain("avgInputTokens");
  });

  it("rejects hallucinated model IDs or malformed schema payloads", () => {
    expect(() =>
      validateAndNormalizeIntake({
        lines: [
          {
            id: "1",
            label: "Bad Model",
            provider: "openai",
            modelId: "gpt-99-ultra-fake",
            requestsPerMonth: 1000,
            avgInputTokens: 500,
            avgOutputTokens: 100,
            taskType: "chat",
            qualityRequirement: "frontier",
            repeatedPrefixPct: 0,
            batchWaitPct: 0,
          },
        ],
      })
    ).toThrow(/Unsupported modelId/);

    expect(() => validateAndNormalizeIntake({ lines: "not-an-array" })).toThrow();
  });

  it("enforces the hard $5/day LLM spend cap", () => {
    resetDailySpendForTests();
    expect(canSpendLlm(0.05)).toBe(true);

    recordLlmSpend(4.98);
    expect(getDailySpendStatus().remainingUsd).toBeCloseTo(0.02, 4);
    expect(canSpendLlm(0.05)).toBe(false);
    expect(canSpendLlm(0.01)).toBe(true);
    resetDailySpendForTests();
  });
});
