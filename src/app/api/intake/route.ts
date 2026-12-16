import { NextResponse } from "next/server";
import {
  INTAKE_SYSTEM_PROMPT,
  MAX_INTAKE_INPUT_CHARS,
  stripMarkdownJsonFences,
  validateAndNormalizeIntake,
} from "@/lib/intake-parser";
import {
  canSpendLlm,
  checkRateLimit,
  extractClientIp,
  getDailySpendStatus,
  recordLlmSpend,
} from "@/lib/rate-limit";

const ESTIMATED_MAX_CALL_USD = 0.005;

async function callOpenAiIntake(description: string): Promise<{ text: string; costUsd: number }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY missing");
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      temperature: 0.1,
      max_tokens: 900,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: INTAKE_SYSTEM_PROMPT },
        { role: "user", content: description },
      ],
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`OpenAI intake error HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const content = json.choices?.[0]?.message?.content ?? "";
  const inTok = json.usage?.prompt_tokens ?? 1200;
  const outTok = json.usage?.completion_tokens ?? 350;
  // gpt-4.1-mini: $0.40/1M in, $1.60/1M out
  const costUsd = (inTok / 1e6) * 0.4 + (outTok / 1e6) * 1.6;
  return { text: content, costUsd };
}

async function callGeminiIntake(description: string): Promise<{ text: string; costUsd: number }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY missing");
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: INTAKE_SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: description }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 900,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini intake error HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const content = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  const inTok = json.usageMetadata?.promptTokenCount ?? 1200;
  const outTok = json.usageMetadata?.candidatesTokenCount ?? 350;
  const costUsd = (inTok / 1e6) * 0.3 + (outTok / 1e6) * 2.5;
  return { text: content, costUsd };
}

export async function POST(request: Request) {
  const ip = extractClientIp(request);
  const rate = checkRateLimit(ip, "intake", 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error: `Rate limit reached for AI parsing. Please fill out the manual form below or retry in ${rate.retryAfterSec}s.`,
      },
      { status: 429 }
    );
  }

  let body: { description?: unknown } = {};
  try {
    body = (await request.json()) as { description?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, fallbackToManual: true, error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (!description) {
    return NextResponse.json(
      { ok: false, fallbackToManual: true, error: "Please describe your workload first." },
      { status: 400 }
    );
  }
  if (description.length > MAX_INTAKE_INPUT_CHARS) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error: `Description exceeds the ${MAX_INTAKE_INPUT_CHARS}-character limit.`,
      },
      { status: 400 }
    );
  }

  if (!canSpendLlm(ESTIMATED_MAX_CALL_USD)) {
    const cap = getDailySpendStatus();
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error: `Daily AI intake safety budget ($${cap.capUsd.toFixed(2)}/day) has been reached. Please use the manual workload form below—all deterministic calculations still work normally.`,
      },
      { status: 429 }
    );
  }

  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  if (!hasOpenAi && !hasGemini) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error:
          "AI intake is currently turned off (no server LLM API key configured). Please enter or adjust your workload manually below.",
      },
      { status: 503 }
    );
  }

  try {
    const llmResult = hasOpenAi
      ? await callOpenAiIntake(description)
      : await callGeminiIntake(description);

    recordLlmSpend(llmResult.costUsd);
    const parsedJson = JSON.parse(stripMarkdownJsonFences(llmResult.text));
    const validated = validateAndNormalizeIntake(parsedJson);

    return NextResponse.json({
      ok: true,
      data: validated,
      spendStatus: getDailySpendStatus(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        error:
          err instanceof Error
            ? `Could not parse workload automatically (${err.message}). Switched to manual form.`
            : "AI intake timed out or returned invalid data. Switched to manual form.",
      },
      { status: 502 }
    );
  }
}
