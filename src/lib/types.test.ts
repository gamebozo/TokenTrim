import { describe, expect, it } from "vitest";
import { IntakeResponseSchema, WorkloadLineSchema } from "@/lib/types";

describe("Workload & Intake Zod Schemas", () => {
  it("accepts a valid multi-line LLM intake payload", () => {
    const validPayload = {
      lines: [
        {
          id: "line-1",
          label: "Support Chat",
          provider: "openai",
          modelId: "gpt-4o",
          requestsPerMonth: 40000,
          avgInputTokens: 1500,
          avgOutputTokens: 350,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 60,
          batchWaitPct: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens"],
        },
      ],
    };

    const parsed = IntakeResponseSchema.safeParse(validPayload);
    expect(parsed.success).toBe(true);
  });

  it("rejects out-of-range percentages or empty lines", () => {
    const invalidLine = WorkloadLineSchema.safeParse({
      id: "line-bad",
      label: "Broken",
      provider: "openai",
      modelId: "gpt-4o",
      requestsPerMonth: 1000,
      avgInputTokens: 500,
      avgOutputTokens: 100,
      taskType: "chat",
      qualityRequirement: "frontier",
      repeatedPrefixPct: 150,
      batchWaitPct: 0,
    });

    expect(invalidLine.success).toBe(false);
    expect(IntakeResponseSchema.safeParse({ lines: [] }).success).toBe(false);
  });
});
