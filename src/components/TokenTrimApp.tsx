"use client";

import Link from "next/link";
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { analyzeWorkloads } from "@/lib/cost-engine";
import {
  MODELS,
  PROVIDER_LABELS,
  TASK_TYPE_LABELS,
  getModelsByProvider,
} from "@/lib/models";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/types";

const STORAGE_KEY = "tokentrim_workloads_v1";
const STORAGE_EVENT = "tokentrim-workloads-change";

const DEFAULT_WORKLOADS: WorkloadLine[] = [
  {
    id: "line-1",
    label: "Customer Support Bot",
    provider: "openai",
    modelId: "gpt-5.4",
    requestsPerMonth: 150_000,
    avgInputTokens: 1_800,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 60,
    batchWaitPct: 0,
    inferredFields: ["avgInputTokens", "avgOutputTokens", "repeatedPrefixPct"],
  },
  {
    id: "line-2",
    label: "Nightly Ticket Tagger",
    provider: "openai",
    modelId: "gpt-5.4",
    requestsPerMonth: 250_000,
    avgInputTokens: 650,
    avgOutputTokens: 40,
    taskType: "classification",
    qualityRequirement: "cheapest",
    repeatedPrefixPct: 30,
    batchWaitPct: 100,
    inferredFields: ["avgInputTokens", "avgOutputTokens", "batchWaitPct"],
  },
];

const PRESETS: Array<{ id: string; label: string; text: string; lines: WorkloadLine[] }> = [
  {
    id: "support",
    label: "Support Bot + Nightly Tagger",
    text: "We run a customer support bot on GPT-5.4 doing about 150k chats a month with a long system prompt, plus a nightly job that tags 250k tickets.",
    lines: DEFAULT_WORKLOADS,
  },
  {
    id: "rag",
    label: "RAG Legal + Code Copilot",
    text: "RAG policy assistant on Claude Opus 5.5 handling 80k queries/month with long shared policy docs, plus 90k code generation calls that must stay frontier.",
    lines: [
      {
        id: "rag-1",
        label: "RAG Policy Assistant",
        provider: "anthropic",
        modelId: "claude-opus-5.5",
        requestsPerMonth: 80_000,
        avgInputTokens: 3_200,
        avgOutputTokens: 400,
        taskType: "rag",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 70,
        batchWaitPct: 0,
        inferredFields: ["avgInputTokens", "avgOutputTokens", "repeatedPrefixPct"],
      },
      {
        id: "code-1",
        label: "Code Copilot",
        provider: "openai",
        modelId: "gpt-5.4",
        requestsPerMonth: 90_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 550,
        taskType: "code",
        qualityRequirement: "frontier",
        repeatedPrefixPct: 35,
        batchWaitPct: 0,
        inferredFields: ["avgInputTokens", "avgOutputTokens"],
      },
    ],
  },
  {
    id: "lean",
    label: "Already Lean Setup (<$50/mo)",
    text: "Small internal email classifier on Llama 3.2 3B (Together AI) running 25k short tags per month.",
    lines: [
      {
        id: "lean-1",
        label: "Internal Email Tagger",
        provider: "together",
        modelId: "llama-3.2-3b-together",
        requestsPerMonth: 25_000,
        avgInputTokens: 400,
        avgOutputTokens: 30,
        taskType: "classification",
        qualityRequirement: "cheapest",
        repeatedPrefixPct: 0,
        batchWaitPct: 0,
        inferredFields: [],
      },
    ],
  },
];

function fmtUsd(value: number): string {
  if (value > 0 && value < 10) {
    return "$" + value.toFixed(2);
  }
  return "$" + Math.round(value).toLocaleString("en-US");
}

function makeLineId(): string {
  return `line-${Math.random().toString(36).slice(2, 7)}`;
}

const DEFAULT_WORKLOADS_JSON = JSON.stringify(DEFAULT_WORKLOADS);

function subscribeWorkloads(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function getWorkloadsSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || DEFAULT_WORKLOADS_JSON;
  } catch {
    return DEFAULT_WORKLOADS_JSON;
  }
}

function getWorkloadsServerSnapshot(): string {
  return DEFAULT_WORKLOADS_JSON;
}

export function TokenTrimApp() {
  const baseId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resultsRef = useRef<HTMLElement>(null);

  const rawWorkloadsJson = useSyncExternalStore(
    subscribeWorkloads,
    getWorkloadsSnapshot,
    getWorkloadsServerSnapshot
  );

  const workloads = useMemo<WorkloadLine[]>(() => {
    try {
      const parsed = JSON.parse(rawWorkloadsJson) as WorkloadLine[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // Fallback to defaults if localStorage is malformed
    }
    return DEFAULT_WORKLOADS;
  }, [rawWorkloadsJson]);

  const setWorkloads = useCallback(
    (updater: WorkloadLine[] | ((prev: WorkloadLine[]) => WorkloadLine[])) => {
      const next = typeof updater === "function" ? updater(workloads) : updater;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event(STORAGE_EVENT));
      } catch {
        // Ignore storage quota errors
      }
    },
    [workloads]
  );

  const [plainInput, setPlainInput] = useState(PRESETS[0].text);
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeBanner, setIntakeBanner] = useState<{
    tone: "success" | "warning";
    text: string;
  } | null>(null);

  const [showResults, setShowResults] = useState(false);
  const [leadEmail, setLeadEmail] = useState("");
  const [leadCompany, setLeadCompany] = useState("");
  const [leadRole, setLeadRole] = useState("");
  const [leadBand, setLeadBand] = useState<"" | "<500" | "500-2500" | "2500-10000" | "10000+">("");
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [savedReport, setSavedReport] = useState<{
    id: string;
    publicUrl: string;
    emailSent: boolean;
    emailNote: string | null;
  } | null>(null);

  const report = useMemo(() => analyzeWorkloads(workloads), [workloads]);

  async function handleAiIntake(e: FormEvent) {
    e.preventDefault();
    if (!plainInput.trim()) {
      setIntakeBanner({
        tone: "warning",
        text: "Describe your workload above or fill out the manual form below.",
      });
      return;
    }

    setIntakeLoading(true);
    setIntakeBanner(null);

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: plainInput }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        data?: { lines: WorkloadLine[]; notes?: string };
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.data) {
        setIntakeBanner({
          tone: "warning",
          text:
            payload.error ||
            "AI intake is unavailable right now. Please review or edit the manual workload form below.",
        });
        return;
      }

      setWorkloads(payload.data.lines);
      setShowResults(false);
      setIntakeBanner({
        tone: "success",
        text: `Extracted ${payload.data.lines.length} workload line(s). Fields marked "Inferred" were estimated—review and edit below before calculating.`,
      });
    } catch {
      setIntakeBanner({
        tone: "warning",
        text: "Network error reaching AI intake. Switched cleanly to the manual form below.",
      });
    } finally {
      setIntakeLoading(false);
    }
  }

  function applyPreset(preset: (typeof PRESETS)[number]) {
    setPlainInput(preset.text);
    setWorkloads(preset.lines);
    setShowResults(false);
    setIntakeBanner({
      tone: "success",
      text: `Loaded "${preset.label}" sample workload. Review the fields below or calculate immediately.`,
    });
  }

  function updateLine<K extends keyof WorkloadLine>(
    id: string,
    field: K,
    value: WorkloadLine[K]
  ) {
    setWorkloads((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        const nextInferred = line.inferredFields.filter((f) => f !== field);
        return { ...line, [field]: value, inferredFields: nextInferred };
      })
    );
  }

  function updateProvider(id: string, provider: ProviderId) {
    const firstModel = getModelsByProvider(provider)[0];
    setWorkloads((prev) =>
      prev.map((line) =>
        line.id === id
          ? {
              ...line,
              provider,
              modelId: firstModel ? firstModel.id : line.modelId,
            }
          : line
      )
    );
  }

  function addWorkloadLine() {
    setWorkloads((prev) => [
      ...prev,
      {
        id: makeLineId(),
        label: `Workload ${prev.length + 1}`,
        provider: "anthropic",
        modelId: "claude-sonnet-5.5",
        requestsPerMonth: 50_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 250,
        taskType: "summarisation",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 20,
        batchWaitPct: 0,
        inferredFields: [],
      },
    ]);
  }

  function removeWorkloadLine(id: string) {
    setWorkloads((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  }

  function handleCalculate() {
    setShowResults(true);
    requestAnimationFrame(() => {
      resultsRef.current?.focus();
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function openLeadDialog() {
    setLeadError(null);
    setSavedReport(null);
    dialogRef.current?.showModal();
  }

  async function handleSaveReport(e: FormEvent) {
    e.preventDefault();
    setLeadSaving(true);
    setLeadError(null);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: leadEmail,
          companyName: leadCompany,
          role: leadRole,
          monthlySpendBand: leadBand,
          workloads,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        id?: string;
        publicUrl?: string;
        emailSent?: boolean;
        emailNote?: string | null;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.id || !data.publicUrl) {
        setLeadError(data.error || "Could not save report. Please check your email.");
        return;
      }

      setSavedReport({
        id: data.id,
        publicUrl: data.publicUrl,
        emailSent: Boolean(data.emailSent),
        emailNote: data.emailNote ?? null,
      });
    } catch {
      setLeadError("Network error while saving report. Please try again.");
    } finally {
      setLeadSaving(false);
    }
  }

  const leverBars = [
    { label: "Model Downgrade", value: report.levers.downgrade, color: "bg-emerald-600" },
    { label: "Easy/Hard Routing (50/50)", value: report.levers.routing, color: "bg-teal-600" },
    { label: "Prompt Caching", value: report.levers.caching, color: "bg-sky-600" },
    { label: "Batch 24h Pricing", value: report.levers.batch, color: "bg-indigo-600" },
    { label: "Meterline Committed (20%)", value: report.levers.meterline, color: "bg-amber-600" },
  ];
  const maxLeverValue = Math.max(1, ...leverBars.map((b) => b.value));

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-sm font-bold text-white"
            >
              T
            </span>
            <div>
              <span className="text-base font-bold tracking-tight">TokenTrim</span>
              <span className="ml-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                by Meterline
              </span>
            </div>
          </div>
          <nav aria-label="Primary" className="flex items-center gap-4 text-xs font-medium">
            <a href="#intake" className="hover:underline">
              Calculator
            </a>
            <a href="#faq" className="hover:underline">
              FAQ
            </a>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 focus:outline-none"
      >
        {/* Hero */}
        <section className="mx-auto max-w-2xl space-y-3 text-center">
          <p className="inline-block rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            Free • No login required • Deterministic pricing math
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Stop Overpaying for Frontier LLM APIs
          </h1>
          <p className="text-base text-zinc-700 dark:text-zinc-300">
            Describe your AI workloads in plain English. See cheaper models, caching, and batch
            savings in seconds using verified provider pricing.
          </p>
        </section>

        {/* Feature 2: Plain-English Intake */}
        <section
          id="intake"
          aria-labelledby={`${baseId}-intake-heading`}
          className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id={`${baseId}-intake-heading`} className="text-base font-bold">
                1. Describe Your Workload in Plain English (Optional)
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                We extract structured fields and mark estimates as Inferred so you can verify them
                before calculating.
              </p>
            </div>
            <span className="rounded bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              Only step using an LLM
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-zinc-600 dark:text-zinc-400">Try sample:</span>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className="min-h-[36px] cursor-pointer rounded-full border border-zinc-300 bg-zinc-50 px-3 py-1 font-medium text-zinc-800 hover:border-emerald-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                {p.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAiIntake} className="mt-3 space-y-3">
            <div>
              <label
                htmlFor={`${baseId}-plain-input`}
                className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200"
              >
                Workload description
              </label>
              <textarea
                id={`${baseId}-plain-input`}
                name="description"
                rows={3}
                maxLength={1500}
                value={plainInput}
                onChange={(e) => setPlainInput(e.target.value)}
                aria-describedby={`${baseId}-plain-help`}
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white p-3 text-base text-zinc-900 focus-visible:outline-2 focus-visible:outline-emerald-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                placeholder='e.g. "We run a support bot on GPT-4, ~40k chats/month with a long system prompt, plus a nightly job that tags 200k tickets."'
              />
              <p id={`${baseId}-plain-help`} className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                {plainInput.length} / 1,500 characters. Hard $5/day cap protects the AI endpoint;
                manual editing below always works offline.
              </p>
            </div>

            {intakeBanner && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-lg border p-3 text-xs ${
                  intakeBanner.tone === "success"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
                    : "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100"
                }`}
              >
                {intakeBanner.text}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="submit"
                disabled={intakeLoading}
                className="min-h-[44px] cursor-pointer rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {intakeLoading ? "Parsing Workload…" : "Parse with AI →"}
              </button>
            </div>
          </form>
        </section>

        {/* Feature 1: Multi-Line Workload Form */}
        <section
          aria-labelledby={`${baseId}-form-heading`}
          className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <div>
              <h2 id={`${baseId}-form-heading`} className="text-base font-bold">
                2. Review &amp; Edit Workload Lines
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                6 providers × 3 tiers supported. Changes persist automatically across reloads.
              </p>
            </div>
            <button
              type="button"
              onClick={addWorkloadLine}
              className="min-h-[44px] cursor-pointer rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-xs font-semibold hover:border-emerald-600 dark:border-zinc-700 dark:bg-zinc-800"
            >
              + Add Workload Line
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {workloads.map((wl, idx) => {
              const providerModels = getModelsByProvider(wl.provider);
              const isInferred = (f: string) => wl.inferredFields.includes(f);

              return (
                <fieldset
                  key={wl.id}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <legend className="px-2 text-xs font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                    Workload Line {idx + 1}
                  </legend>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex-1 min-w-[200px]">
                      <label
                        htmlFor={`${wl.id}-label`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Workload Name
                      </label>
                      <input
                        id={`${wl.id}-label`}
                        type="text"
                        value={wl.label}
                        onChange={(e) => updateLine(wl.id, "label", e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    {workloads.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeWorkloadLine(wl.id)}
                        className="mt-5 min-h-[44px] cursor-pointer rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/50"
                      >
                        Remove Line {idx + 1}
                      </button>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label
                        htmlFor={`${wl.id}-provider`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Provider
                      </label>
                      <select
                        id={`${wl.id}-provider`}
                        value={wl.provider}
                        onChange={(e) => updateProvider(wl.id, e.target.value as ProviderId)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        {PROVIDERS.map((p) => (
                          <option key={p} value={p}>
                            {PROVIDER_LABELS[p]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`${wl.id}-model`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Current Model
                      </label>
                      <select
                        id={`${wl.id}-model`}
                        value={wl.modelId}
                        onChange={(e) => updateLine(wl.id, "modelId", e.target.value)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        {providerModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.tier}) — ${m.inputPer1M}/${m.outputPer1M}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`${wl.id}-task`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Task Type
                      </label>
                      <select
                        id={`${wl.id}-task`}
                        value={wl.taskType}
                        onChange={(e) => updateLine(wl.id, "taskType", e.target.value as TaskType)}
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        {TASK_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {TASK_TYPE_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`${wl.id}-quality`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Quality Requirement
                      </label>
                      <select
                        id={`${wl.id}-quality`}
                        value={wl.qualityRequirement}
                        onChange={(e) =>
                          updateLine(
                            wl.id,
                            "qualityRequirement",
                            e.target.value as QualityRequirement
                          )
                        }
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-base dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        {QUALITY_REQUIREMENTS.map((q) => (
                          <option key={q} value={q}>
                            {q === "frontier"
                              ? "Must stay frontier"
                              : q === "good_enough"
                                ? "Good enough is fine"
                                : "Cheapest that works"}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <div>
                      <label
                        htmlFor={`${wl.id}-reqs`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Requests / Month
                      </label>
                      <input
                        id={`${wl.id}-reqs`}
                        type="number"
                        min={1}
                        value={wl.requestsPerMonth}
                        onChange={(e) =>
                          updateLine(
                            wl.id,
                            "requestsPerMonth",
                            Math.max(1, Number(e.target.value) || 1)
                          )
                        }
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`${wl.id}-in`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Avg Input Tokens{" "}
                        {isInferred("avgInputTokens") && (
                          <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                            Inferred
                          </span>
                        )}
                      </label>
                      <input
                        id={`${wl.id}-in`}
                        type="number"
                        min={1}
                        value={wl.avgInputTokens}
                        onChange={(e) =>
                          updateLine(
                            wl.id,
                            "avgInputTokens",
                            Math.max(1, Number(e.target.value) || 1)
                          )
                        }
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`${wl.id}-out`}
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Avg Output Tokens{" "}
                        {isInferred("avgOutputTokens") && (
                          <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                            Inferred
                          </span>
                        )}
                      </label>
                      <input
                        id={`${wl.id}-out`}
                        type="number"
                        min={1}
                        value={wl.avgOutputTokens}
                        onChange={(e) =>
                          updateLine(
                            wl.id,
                            "avgOutputTokens",
                            Math.max(1, Number(e.target.value) || 1)
                          )
                        }
                        className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`${wl.id}-prefix`}
                        className="flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        <span>
                          Repeated Prefix{" "}
                          {isInferred("repeatedPrefixPct") && (
                            <span className="rounded bg-amber-100 px-1 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                              Inferred
                            </span>
                          )}
                        </span>
                        <span className="font-mono font-semibold">{wl.repeatedPrefixPct}%</span>
                      </label>
                      <input
                        id={`${wl.id}-prefix`}
                        type="range"
                        min={0}
                        max={95}
                        step={5}
                        value={wl.repeatedPrefixPct}
                        onChange={(e) =>
                          updateLine(wl.id, "repeatedPrefixPct", Number(e.target.value))
                        }
                        className="mt-3 w-full accent-emerald-700"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`${wl.id}-batch`}
                        className="flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        <span>
                          Can Wait 24h{" "}
                          {isInferred("batchWaitPct") && (
                            <span className="rounded bg-amber-100 px-1 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                              Inferred
                            </span>
                          )}
                        </span>
                        <span className="font-mono font-semibold">{wl.batchWaitPct}%</span>
                      </label>
                      <input
                        id={`${wl.id}-batch`}
                        type="range"
                        min={0}
                        max={100}
                        step={10}
                        value={wl.batchWaitPct}
                        onChange={(e) => updateLine(wl.id, "batchWaitPct", Number(e.target.value))}
                        className="mt-3 w-full accent-emerald-700"
                      />
                    </div>
                  </div>
                </fieldset>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {MODELS.length} verified models • Zero LLM math • Sequential non-double-counted levers
            </p>
            <button
              type="button"
              onClick={handleCalculate}
              className="min-h-[48px] cursor-pointer rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Calculate Cost Breakdown →
            </button>
          </div>
        </section>

        {/* Feature 4: Results Page */}
        {showResults && (
          <section
            ref={resultsRef}
            tabIndex={-1}
            aria-labelledby={`${baseId}-results-heading`}
            className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm focus:outline-none dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id={`${baseId}-results-heading`} className="text-xl font-bold tracking-tight">
                  3. Your LLM Cost Breakdown
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  All numbers computed deterministically from verified provider list rates.
                </p>
              </div>
              <button
                type="button"
                onClick={openLeadDialog}
                className="min-h-[44px] cursor-pointer rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                Save &amp; Share Report →
              </button>
            </div>

            {/* Big Headline KPIs */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Current Monthly Spend
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums">
                  {fmtUsd(report.currentMonthlySpend)}
                  <span className="text-sm font-normal text-zinc-500">/mo</span>
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Optimised Monthly Spend
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {fmtUsd(report.optimizedMonthlySpend)}
                  <span className="text-sm font-normal text-zinc-500">/mo</span>
                </p>
              </div>
              <div className="rounded-xl border-2 border-emerald-600 bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
                <p className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                  Total Annual Savings ({Math.round(report.savingsPct)}% off)
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
                  {fmtUsd(report.totalAnnualSavings)}
                  <span className="text-sm font-normal">/yr</span>
                </p>
              </div>
            </div>

            {/* Conditional CTAs (>$1,000/mo vs <$50/mo) */}
            {report.ctaMode === "meterline" && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-emerald-600 bg-emerald-50 p-4 dark:bg-emerald-950/40">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wide text-emerald-900 dark:text-emerald-300">
                    High-Savings Opportunity ({fmtUsd(report.totalMonthlySavings)}/mo)
                  </p>
                  <p className="text-sm font-bold">
                    Lock in Meterline&apos;s 20% committed discount + automated model routing
                  </p>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300">
                    Save your report to book a 15-minute architecture review with Meterline.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openLeadDialog}
                  className="min-h-[44px] cursor-pointer rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  Book Meterline Call →
                </button>
              </div>
            )}

            {report.ctaMode === "already_efficient" && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-300 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                    Already Lean ({fmtUsd(report.totalMonthlySavings)}/mo potential)
                  </p>
                  <p className="text-sm font-semibold">
                    Your setup is already efficient—we won&apos;t invent fake savings.
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Want us to email you only when model prices drop for your stack?
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openLeadDialog}
                  className="min-h-[44px] cursor-pointer rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900"
                >
                  Tell Me When Prices Drop →
                </button>
              </div>
            )}

            {/* Lever Contribution Chart + Order */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              <div className="rounded-xl border border-zinc-200 p-4 lg:col-span-3 dark:border-zinc-800">
                <h3 className="text-sm font-bold">Monthly Savings by Lever</h3>
                <div className="mt-3 space-y-3">
                  {leverBars.map((bar) => (
                    <div key={bar.label} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium">{bar.label}</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {fmtUsd(bar.value)}/mo
                        </span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                        <div
                          className={`h-full rounded-full ${bar.color}`}
                          style={{
                            width: `${Math.min(100, Math.round((bar.value / maxLeverValue) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 p-4 lg:col-span-2 dark:border-zinc-800">
                <h3 className="text-sm font-bold">Why Levers Aren&apos;t Double-Counted</h3>
                <ul className="mt-2.5 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                  {report.leverOrderExplanation.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Per-Line Breakdown & Top 3 Comparison */}
            <div className="space-y-4">
              {report.lineResults.map((lr, idx) => (
                <article
                  key={lr.lineId}
                  className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                        Line {idx + 1} • {TASK_TYPE_LABELS[lr.taskType]} •{" "}
                        {lr.requestsPerMonth.toLocaleString("en-US")} req/mo
                      </p>
                      <h3 className="text-base font-bold">{lr.label}</h3>
                      <p className="text-xs text-zinc-700 dark:text-zinc-300">
                        {lr.oneSentenceReason}
                      </p>
                      {lr.routingAssumedSplit && (
                        <p className="text-xs text-teal-800 dark:text-teal-300">
                          {lr.routingAssumedSplit}
                        </p>
                      )}
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <p>
                        Current: <strong>{fmtUsd(lr.currentMonthlyCost)}/mo</strong> (
                        {lr.currentModel.name})
                      </p>
                      <p>
                        Optimised:{" "}
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {fmtUsd(lr.optimizedMonthlyCost)}/mo
                        </strong>{" "}
                        ({lr.recommendedModel.name})
                      </p>
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">
                        Saves {fmtUsd(lr.monthlySavings)}/mo
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <caption className="sr-only">
                        Top 3 model options for {lr.label}
                      </caption>
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                          <th scope="col" className="py-2 pr-3">
                            Top 3 Model Options
                          </th>
                          <th scope="col" className="py-2 pr-3">
                            Task Tier
                          </th>
                          <th scope="col" className="py-2 pr-3">
                            Base Monthly Price
                          </th>
                          <th scope="col" className="py-2">
                            Trade-off
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {lr.topThreeOptions.map((opt, optIdx) => (
                          <tr
                            key={opt.modelId}
                            className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/70"
                          >
                            <td className="py-2 pr-3 font-semibold">
                              {optIdx === 0 ? "★ " : ""}
                              {opt.providerLabel} — {opt.modelName}
                            </td>
                            <td className="py-2 pr-3 capitalize">{opt.tierLabel}</td>
                            <td className="py-2 pr-3 font-mono tabular-nums">
                              {fmtUsd(opt.baseMonthlyCost)}/mo
                            </td>
                            <td className="py-2 text-zinc-600 dark:text-zinc-400">
                              {opt.tradeoff}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Social Proof (explicitly labeled Mocked) & FAQ */}
        <section
          id="faq"
          aria-labelledby={`${baseId}-faq-heading`}
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Engineering Teams Using TokenTrim</h2>
              <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                Mocked Social Proof
              </span>
            </div>
            <div className="mt-3 space-y-3 text-xs">
              <blockquote className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                &ldquo;Our nightly tagging cron was burning over $2k/mo on a flagship model. Switching
                to Flash + Batch took one afternoon.&rdquo;
                <footer className="mt-1 font-semibold text-zinc-600 dark:text-zinc-400">
                  — Head of Engineering, Series A SaaS (Mocked)
                </footer>
              </blockquote>
              <blockquote className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                &ldquo;Ordering model downgrade before caching kept us from double-counting savings
                when presenting to finance.&rdquo;
                <footer className="mt-1 font-semibold text-zinc-600 dark:text-zinc-400">
                  — CTO, Seed FinTech Startup (Mocked)
                </footer>
              </blockquote>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 id={`${baseId}-faq-heading`} className="text-sm font-bold">
              Frequently Asked Questions
            </h2>
            <div className="mt-3 space-y-2 text-xs">
              <details className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800" open>
                <summary className="cursor-pointer font-semibold">Is my data stored?</summary>
                <p className="mt-1.5 text-zinc-600 dark:text-zinc-400">
                  Draft workloads stay only in your browser&apos;s localStorage. We store a report
                  in Postgres only when you submit your email to save/share it, and public share
                  links strip your email and company name.
                </p>
              </details>
              <details className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <summary className="cursor-pointer font-semibold">How accurate is this?</summary>
                <p className="mt-1.5 text-zinc-600 dark:text-zinc-400">
                  Token rates, cache read/write multipliers, and batch discounts trace directly to
                  official provider pricing pages listed in PRICING_SOURCES.md, and savings levers
                  never double-count.
                </p>
              </details>
              <details className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <summary className="cursor-pointer font-semibold">
                  Do I need an account or API key to try it?
                </summary>
                <p className="mt-1.5 text-zinc-600 dark:text-zinc-400">
                  No login and no API key required. Email is optional and asked only after you see
                  your results.
                </p>
              </details>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white py-5 text-center text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        TokenTrim by Meterline • Deterministic LLM Cost Optimizer
      </footer>

      {/* Native Accessible Lead Capture Modal */}
      <dialog
        ref={dialogRef}
        aria-labelledby={`${baseId}-modal-title`}
        className="m-auto w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-xl backdrop:bg-black/60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
      >
        <div className="flex items-center justify-between">
          <h2 id={`${baseId}-modal-title`} className="text-base font-bold">
            Save &amp; Email Your Report
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close modal"
            className="min-h-[36px] min-w-[36px] cursor-pointer rounded-lg border border-zinc-300 text-xs font-bold dark:border-zinc-700"
          >
            ✕
          </button>
        </div>

        <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
          Get your permanent link via email and a PII-stripped public URL to share with your team.
        </p>

        <form onSubmit={handleSaveReport} className="mt-4 space-y-3 text-xs">
          <div>
            <label htmlFor={`${baseId}-email`} className="block font-semibold">
              Work Email *
            </label>
            <input
              id={`${baseId}-email`}
              name="email"
              type="email"
              required
              autoComplete="email"
              value={leadEmail}
              onChange={(e) => setLeadEmail(e.target.value)}
              placeholder="alex@company.com"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${baseId}-company`} className="block font-semibold">
                Company (optional)
              </label>
              <input
                id={`${baseId}-company`}
                name="companyName"
                type="text"
                autoComplete="organization"
                value={leadCompany}
                onChange={(e) => setLeadCompany(e.target.value)}
                placeholder="Acme AI"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-role`} className="block font-semibold">
                Role (optional)
              </label>
              <input
                id={`${baseId}-role`}
                name="role"
                type="text"
                autoComplete="organization-title"
                value={leadRole}
                onChange={(e) => setLeadRole(e.target.value)}
                placeholder="CTO / Lead Eng"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${baseId}-band`} className="block font-semibold">
              Monthly LLM Spend Band (optional)
            </label>
            <select
              id={`${baseId}-band`}
              name="monthlySpendBand"
              value={leadBand}
              onChange={(e) => setLeadBand(e.target.value as typeof leadBand)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">Prefer not to say</option>
              <option value="<500">Under $500 / mo</option>
              <option value="500-2500">$500 – $2,500 / mo</option>
              <option value="2500-10000">$2,500 – $10,000 / mo</option>
              <option value="10000+">$10,000+ / mo</option>
            </select>
          </div>

          {leadError && (
            <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2.5 text-red-900">
              {leadError}
            </p>
          )}

          <button
            type="submit"
            disabled={leadSaving}
            className="min-h-[48px] w-full cursor-pointer rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {leadSaving ? "Saving Report…" : "Save Report & Create Public Link"}
          </button>
        </form>

        {savedReport && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 space-y-2 rounded-lg border border-emerald-400 bg-emerald-50 p-3 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
          >
            <p className="font-bold">Report saved!</p>
            <p>
              {savedReport.emailSent
                ? "Confirmation email sent via Resend."
                : `Share link ready (${savedReport.emailNote ?? "email skipped in local mode"}).`}
            </p>
            <Link
              href={`/report/${savedReport.id}`}
              className="inline-block rounded bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800"
            >
              Open Public Report →
            </Link>
          </div>
        )}
      </dialog>
    </div>
  );
}
