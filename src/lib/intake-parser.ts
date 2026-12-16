import { MODELS, getModelById } from "@/lib/models";
import { IntakeResponseSchema, type IntakeResponse, type ProviderId } from "@/lib/types";

export const MAX_INTAKE_INPUT_CHARS = 1500;

export const INTAKE_SYSTEM_PROMPT = `You extract structured LLM API workload specifications from a plain-English user description.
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

Supported modelId values:
${MODELS.map((m) => `- ${m.id} (provider: ${m.provider}, ${m.name}, tier: ${m.tier})`).join("\n")}

Rules:
- Map generic names like "GPT-4" or "GPT-4o" to "gpt-5.4", "Claude Opus" to "claude-opus-5.5", "Claude Sonnet" to "claude-sonnet-5.5", "Claude Haiku" to "claude-haiku-5.5", "Gemini Pro" to "gemini-4-carbon", "Gemini Flash" to "gemini-3.8-flash", "Llama 70B" to "llama-3.3-70b-together".
- If token lengths, system prompt share, or batchability are omitted, infer conservative defaults (e.g., chat: 1200 in / 300 out; classification: 500 in / 30 out; long system prompt: repeatedPrefixPct 60; nightly/cron job: batchWaitPct 100) AND list every estimated field in "inferredFields".
- Never compute prices or dollar totals.`;

const MODEL_ALIAS_MAP: Record<string, { provider: ProviderId; modelId: string }> = {
  "gpt-4": { provider: "openai", modelId: "gpt-5.4" },
  "gpt-4o": { provider: "openai", modelId: "gpt-5.4" },
  "gpt-4-turbo": { provider: "openai", modelId: "gpt-5.4" },
  "gpt-4o-mini": { provider: "openai", modelId: "gpt-5.4-mini" },
  "gpt-4.1": { provider: "openai", modelId: "gpt-5.4" },
  "gpt-4.1-mini": { provider: "openai", modelId: "gpt-5.4-mini" },
  "gpt-4.1-nano": { provider: "openai", modelId: "gpt-5-nano" },
  "claude-opus": { provider: "anthropic", modelId: "claude-opus-5.5" },
  "claude-3-opus": { provider: "anthropic", modelId: "claude-opus-5.5" },
  "claude-sonnet": { provider: "anthropic", modelId: "claude-sonnet-5.5" },
  "claude-3.5-sonnet": { provider: "anthropic", modelId: "claude-sonnet-5.5" },
  "claude-haiku": { provider: "anthropic", modelId: "claude-haiku-5.5" },
  "gemini-pro": { provider: "google", modelId: "gemini-4-carbon" },
  "gemini-2.5-pro": { provider: "google", modelId: "gemini-4-carbon" },
  "gemini-flash": { provider: "google", modelId: "gemini-3.8-flash" },
  "gemini-2.5-flash": { provider: "google", modelId: "gemini-3.8-flash" },
  "gemini-flash-lite": { provider: "google", modelId: "gemini-2.5-flash-lite" },
  "deepseek-chat": { provider: "deepseek", modelId: "deepseek-flash-peak" },
  "deepseek-reasoner": { provider: "deepseek", modelId: "deepseek-v4-pro-peak" },
  "llama-3.3-70b": { provider: "together", modelId: "llama-3.3-70b-together" },
};

/** Validates and normalizes raw LLM JSON output against IntakeResponseSchema. */
export function validateAndNormalizeIntake(raw: unknown): IntakeResponse {
  if (!raw || typeof raw !== "object") {
    throw new Error("Intake payload is not an object.");
  }

  const candidate = structuredClone(raw) as { lines?: Array<Record<string, unknown>>; notes?: string };
  if (Array.isArray(candidate.lines)) {
    candidate.lines = candidate.lines.map((line, index) => {
      const rawModelId = String(line.modelId ?? "").toLowerCase().trim();
      const direct = getModelById(rawModelId);
      const aliased = MODEL_ALIAS_MAP[rawModelId];
      const resolved = direct
        ? { provider: direct.provider, modelId: direct.id }
        : aliased ?? null;

      return {
        ...line,
        id: typeof line.id === "string" && line.id.trim() ? line.id : `line-${index + 1}`,
        provider: resolved ? resolved.provider : line.provider,
        modelId: resolved ? resolved.modelId : line.modelId,
      };
    });
  }

  const parsed = IntakeResponseSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new Error(`Invalid intake schema: ${parsed.error.issues[0]?.message ?? "unknown error"}`);
  }

  // Ensure every modelId actually exists in our deterministic catalog
  for (const line of parsed.data.lines) {
    if (!getModelById(line.modelId)) {
      throw new Error(`Unsupported modelId returned by intake: ${line.modelId}`);
    }
  }

  return parsed.data;
}

export function stripMarkdownJsonFences(text: string): string {
  return text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
}
