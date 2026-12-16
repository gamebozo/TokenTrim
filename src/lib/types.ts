import { z } from "zod";

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const;

export type ProviderId = (typeof PROVIDERS)[number];

export const MODEL_TIERS = ["flagship", "mid", "smallest"] as const;
export type ModelTier = (typeof MODEL_TIERS)[number];

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "frontier",
  "good_enough",
  "cheapest",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const WorkloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(120),
  provider: z.enum(PROVIDERS),
  modelId: z.string().min(1).max(80),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(500_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixPct: z.number().min(0).max(100),
  batchWaitPct: z.number().min(0).max(100),
  inferredFields: z.array(z.string()).default([]),
});

export type WorkloadLine = z.infer<typeof WorkloadLineSchema>;

export const IntakeResponseSchema = z.object({
  lines: z.array(WorkloadLineSchema).min(1).max(10),
  notes: z.string().max(400).optional(),
});

export type IntakeResponse = z.infer<typeof IntakeResponseSchema>;

export const LeadCaptureSchema = z.object({
  email: z.string().trim().email().max(180),
  companyName: z.string().trim().max(120).optional().default(""),
  role: z.string().trim().max(100).optional().default(""),
  monthlySpendBand: z
    .enum(["", "<500", "500-2500", "2500-10000", "10000+"])
    .optional()
    .default(""),
  workloads: z.array(WorkloadLineSchema).min(1).max(10),
});

export type LeadCaptureInput = z.infer<typeof LeadCaptureSchema>;
