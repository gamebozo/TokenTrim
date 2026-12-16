import { describe, expect, it } from "vitest";
import { analyzeWorkloads } from "@/lib/cost-engine";
import { getPublicReportById, saveReportRecord } from "@/lib/storage";
import type { WorkloadLine } from "@/lib/types";

describe("Report Storage Privacy", () => {
  it("strips email, companyName, and role from public report reads", async () => {
    const workloads: WorkloadLine[] = [
      {
        id: "wl-privacy",
        label: "Support Chat",
        provider: "openai",
        modelId: "gpt-5.4",
        requestsPerMonth: 50_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 300,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 50,
        batchWaitPct: 0,
        inferredFields: [],
      },
    ];

    const saved = await saveReportRecord({
      email: "secret-founder@acme.io",
      companyName: "Secret Acme Inc",
      role: "CTO",
      monthlySpendBand: "2500-10000",
      workloads,
      report: analyzeWorkloads(workloads),
    });

    const loaded = await getPublicReportById(saved.id);
    expect(loaded).not.toBeNull();
    expect(loaded?.workloads).toHaveLength(1);
    expect((loaded as unknown as Record<string, unknown>).email).toBeUndefined();
    expect((loaded as unknown as Record<string, unknown>).companyName).toBeUndefined();
    expect((loaded as unknown as Record<string, unknown>).role).toBeUndefined();
  });
});
