import { MODELS, TASK_TYPE_LABELS, type ModelSpec, type TaskQualityTier } from "@/lib/models";
import type { QualityRequirement, TaskType, WorkloadLine } from "@/lib/types";

export const METERLINE_COMMITTED_DISCOUNT = 0.2;
export const ROUTING_EASY_TRAFFIC_SHARE = 0.5;
export const CACHE_HIT_RATE = 0.9;

const TIER_RANK: Record<TaskQualityTier, number> = {
  small: 1,
  mid: 2,
  frontier: 3,
};

const REQUIRED_TIER_RANK: Record<QualityRequirement, number> = {
  cheapest: 1,
  good_enough: 2,
  frontier: 3,
};

const ROUTABLE_TASKS: ReadonlySet<TaskType> = new Set([
  "chat",
  "classification",
  "summarisation",
  "rag",
]);

export interface LeverBreakdown {
  downgrade: number;
  routing: number;
  caching: number;
  batch: number;
  meterline: number;
}

export interface TopModelOption {
  modelId: string;
  providerLabel: string;
  modelName: string;
  tierLabel: TaskQualityTier;
  baseMonthlyCost: number;
  tradeoff: string;
}

export interface LineCostResult {
  lineId: string;
  label: string;
  taskType: TaskType;
  requestsPerMonth: number;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routedEasyModel: ModelSpec | null;
  routingAssumedSplit: string | null;
  currentMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  levers: LeverBreakdown;
  oneSentenceReason: string;
  topThreeOptions: TopModelOption[];
}

export interface FullCostReport {
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsPct: number;
  levers: LeverBreakdown;
  lineResults: LineCostResult[];
  ctaMode: "meterline" | "standard" | "already_efficient";
  leverOrderExplanation: string[];
}

/** Calculates raw monthly list-price spend for a workload on a specific model. */
export function calculateRawMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  const inputTokensM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputTokensM = (requestsPerMonth * avgOutputTokens) / 1_000_000;
  return inputTokensM * model.inputPer1M + outputTokensM * model.outputPer1M;
}

function modelMeetsQuality(
  model: ModelSpec,
  taskType: TaskType,
  qualityRequirement: QualityRequirement
): boolean {
  return TIER_RANK[model.taskTiers[taskType]] >= REQUIRED_TIER_RANK[qualityRequirement];
}

function calculateCacheSavingsForModel(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  repeatedPrefixPct: number,
  trafficShare: number
): number {
  if (model.cacheReadPer1M === null || repeatedPrefixPct <= 0 || trafficShare <= 0) {
    return 0;
  }

  const prefixFraction = Math.min(1, Math.max(0, repeatedPrefixPct / 100));
  const cachedInputM =
    ((requestsPerMonth * trafficShare * avgInputTokens) / 1_000_000) * prefixFraction;

  const standardInputCost = cachedInputM * model.inputPer1M;
  const effectiveCacheCost =
    cachedInputM *
    (CACHE_HIT_RATE * model.cacheReadPer1M +
      (1 - CACHE_HIT_RATE) * model.inputPer1M * model.cacheWriteMultiplier);

  return Math.max(0, standardInputCost - effectiveCacheCost);
}

/**
 * Computes deterministic, sequential, non-double-counted savings for a single workload line.
 *
 * Order of operations:
 * 1. Model Downgrade (baseline -> cheapest eligible model)
 * 2. Easy/Hard Routing (only when keeping frontier on routable tasks: 50% easy -> small/mid)
 * 3. Prompt Caching (applied strictly to post-downgrade/post-routing active model slices)
 * 4. Batch 24h Pricing (applied only to remaining post-cache cost)
 * 5. Meterline Committed Capacity (flat 20% off optimized run rate)
 */
export function analyzeWorkloadLine(line: WorkloadLine): LineCostResult {
  const currentModel = MODELS.find((m) => m.id === line.modelId) ?? MODELS[0];
  const currentMonthlyCost = calculateRawMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  const eligibleSorted = MODELS.filter((m) =>
    modelMeetsQuality(m, line.taskType, line.qualityRequirement)
  )
    .map((m) => ({
      model: m,
      cost: calculateRawMonthlyCost(
        m,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens
      ),
    }))
    .sort((a, b) => a.cost - b.cost);

  const cheapestEligible = eligibleSorted[0];
  const recommendedModel =
    cheapestEligible && cheapestEligible.cost < currentMonthlyCost
      ? cheapestEligible.model
      : currentModel;

  // 1. Model Downgrade
  const afterDowngradeCost = calculateRawMonthlyCost(
    recommendedModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );
  const downgradeSavings = Math.max(0, currentMonthlyCost - afterDowngradeCost);

  // 2. Routing (only when user requires frontier on a routable task)
  let routedEasyModel: ModelSpec | null = null;
  let routingAssumedSplit: string | null = null;
  let routingSavings = 0;

  const isRoutable =
    line.qualityRequirement === "frontier" && ROUTABLE_TASKS.has(line.taskType);

  if (isRoutable) {
    const minEasyRank =
      line.taskType === "classification" || line.taskType === "summarisation" ? 1 : 2;
    const easyCandidates = MODELS.filter(
      (m) =>
        TIER_RANK[m.taskTiers[line.taskType]] >= minEasyRank &&
        m.id !== recommendedModel.id
    )
      .map((m) => ({
        model: m,
        cost: calculateRawMonthlyCost(
          m,
          line.requestsPerMonth,
          line.avgInputTokens,
          line.avgOutputTokens
        ),
      }))
      .sort((a, b) => a.cost - b.cost);

    const bestEasy = easyCandidates[0];
    if (bestEasy && bestEasy.cost < afterDowngradeCost) {
      const blendedCost =
        (1 - ROUTING_EASY_TRAFFIC_SHARE) * afterDowngradeCost +
        ROUTING_EASY_TRAFFIC_SHARE * bestEasy.cost;
      routingSavings = Math.max(0, afterDowngradeCost - blendedCost);
      routedEasyModel = bestEasy.model;
      routingAssumedSplit = `Assumed 50% easy / 50% hard split: routine ${TASK_TYPE_LABELS[line.taskType].toLowerCase()} queries route to ${bestEasy.model.name} while complex edge cases stay on ${recommendedModel.name}.`;
    }
  }

  const afterRoutingCost = Math.max(0, afterDowngradeCost - routingSavings);

  // 3. Prompt Caching (strictly on post-downgrade/post-routing active model slices)
  const hardShare = routedEasyModel ? 1 - ROUTING_EASY_TRAFFIC_SHARE : 1;
  const easyShare = routedEasyModel ? ROUTING_EASY_TRAFFIC_SHARE : 0;

  const hardSliceBase = calculateRawMonthlyCost(
    recommendedModel,
    line.requestsPerMonth * hardShare,
    line.avgInputTokens,
    line.avgOutputTokens
  );
  const easySliceBase = routedEasyModel
    ? calculateRawMonthlyCost(
        routedEasyModel,
        line.requestsPerMonth * easyShare,
        line.avgInputTokens,
        line.avgOutputTokens
      )
    : 0;

  const hardCacheSavings = Math.min(
    hardSliceBase,
    calculateCacheSavingsForModel(
      recommendedModel,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.repeatedPrefixPct,
      hardShare
    )
  );
  const easyCacheSavings = routedEasyModel
    ? Math.min(
        easySliceBase,
        calculateCacheSavingsForModel(
          routedEasyModel,
          line.requestsPerMonth,
          line.avgInputTokens,
          line.repeatedPrefixPct,
          easyShare
        )
      )
    : 0;

  const cachingSavings = Math.max(0, hardCacheSavings + easyCacheSavings);
  const afterCachingCost = Math.max(0, afterRoutingCost - cachingSavings);

  // 4. Batch 24h Pricing (applied only to remaining post-cache cost per slice)
  const batchFraction = Math.min(1, Math.max(0, line.batchWaitPct / 100));
  const hardPostCache = Math.max(0, hardSliceBase - hardCacheSavings);
  const easyPostCache = Math.max(0, easySliceBase - easyCacheSavings);

  const batchSavings = Math.max(
    0,
    batchFraction *
      (hardPostCache * recommendedModel.batchDiscount +
        (routedEasyModel ? easyPostCache * routedEasyModel.batchDiscount : 0))
  );
  const afterBatchCost = Math.max(0, afterCachingCost - batchSavings);

  // 5. Meterline flat 20% committed capacity discount on remaining spend
  const meterlineSavings = Math.max(0, afterBatchCost * METERLINE_COMMITTED_DISCOUNT);
  const optimizedMonthlyCost = Math.max(0, afterBatchCost - meterlineSavings);
  const monthlySavings = Math.max(0, currentMonthlyCost - optimizedMonthlyCost);

  const topThreeOptions: TopModelOption[] = eligibleSorted
    .slice(0, 3)
    .map(({ model, cost }) => ({
      modelId: model.id,
      providerLabel: model.providerLabel,
      modelName: model.name,
      tierLabel: model.taskTiers[line.taskType],
      baseMonthlyCost: cost,
      tradeoff: model.tradeoff,
    }));

  let oneSentenceReason = "";
  if (recommendedModel.id !== currentModel.id) {
    oneSentenceReason = `Switching ${TASK_TYPE_LABELS[line.taskType].toLowerCase()} from ${currentModel.name} to ${recommendedModel.name} preserves your quality requirement while cutting token rates${batchSavings > 1 ? " with 24h batching stacked on top" : ""}.`;
  } else if (routedEasyModel) {
    oneSentenceReason = `Keep ${recommendedModel.name} for the hard 50% of queries and route routine 50% to ${routedEasyModel.name} alongside caching and Meterline committed pricing.`;
  } else {
    const parts: string[] = [];
    if (cachingSavings > 0) parts.push("prompt caching");
    if (batchSavings > 0) parts.push("24h batch pricing");
    parts.push("Meterline's 20% committed capacity discount");
    const joined =
      parts.length === 1
        ? parts[0]
        : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
    oneSentenceReason = `${currentModel.name} already fits your quality tier; savings come from ${joined}.`;
  }

  return {
    lineId: line.id,
    label: line.label,
    taskType: line.taskType,
    requestsPerMonth: line.requestsPerMonth,
    currentModel,
    recommendedModel,
    routedEasyModel,
    routingAssumedSplit,
    currentMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    levers: {
      downgrade: downgradeSavings,
      routing: routingSavings,
      caching: cachingSavings,
      batch: batchSavings,
      meterline: meterlineSavings,
    },
    oneSentenceReason,
    topThreeOptions,
  };
}

/** Aggregates deterministic savings across all workload lines. */
export function analyzeWorkloads(lines: WorkloadLine[]): FullCostReport {
  const lineResults = lines.map(analyzeWorkloadLine);

  const levers: LeverBreakdown = {
    downgrade: 0,
    routing: 0,
    caching: 0,
    batch: 0,
    meterline: 0,
  };

  let currentMonthlySpend = 0;
  let optimizedMonthlySpend = 0;

  for (const res of lineResults) {
    currentMonthlySpend += res.currentMonthlyCost;
    optimizedMonthlySpend += res.optimizedMonthlyCost;
    levers.downgrade += res.levers.downgrade;
    levers.routing += res.levers.routing;
    levers.caching += res.levers.caching;
    levers.batch += res.levers.batch;
    levers.meterline += res.levers.meterline;
  }

  const totalMonthlySavings = Math.max(0, currentMonthlySpend - optimizedMonthlySpend);
  const totalAnnualSavings = totalMonthlySavings * 12;
  const savingsPct =
    currentMonthlySpend > 0 ? (totalMonthlySavings / currentMonthlySpend) * 100 : 0;

  const ctaMode =
    totalMonthlySavings > 1000
      ? "meterline"
      : totalMonthlySavings < 50
        ? "already_efficient"
        : "standard";

  return {
    currentMonthlySpend,
    optimizedMonthlySpend,
    totalMonthlySavings,
    totalAnnualSavings,
    savingsPct,
    levers,
    lineResults,
    ctaMode,
    leverOrderExplanation: [
      "1. Model Downgrade runs first against your task type and quality floor.",
      "2. Easy/Hard Routing (50/50 split) runs only when you require frontier quality on chat, RAG, classification, or summarisation.",
      "3. Prompt Caching (90% assumed cache-hit rate) applies strictly to the post-downgrade/post-routing model rates—never to a replaced model.",
      "4. Batch 24h Pricing applies only to remaining post-cache spend on providers that offer a Batch API.",
      "5. Meterline Committed Capacity applies a flat 20% off the already-optimized run rate.",
    ],
  };
}
