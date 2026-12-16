import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TASK_TYPE_LABELS } from "@/lib/models";
import { getPublicReportById } from "@/lib/storage";

function fmtUsd(value: number): string {
  if (value > 0 && value < 10) {
    return "$" + value.toFixed(2);
  }
  return "$" + Math.round(value).toLocaleString("en-US");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const record = await getPublicReportById(id);

  if (!record) {
    return { title: "Report Not Found | TokenTrim" };
  }

  const annual = fmtUsd(record.report.totalAnnualSavings);
  const monthlyCurrent = fmtUsd(record.report.currentMonthlySpend);
  const monthlyOpt = fmtUsd(record.report.optimizedMonthlySpend);

  const title = `Save ${annual}/yr on LLM APIs — TokenTrim Report`;
  const description = `Monthly LLM spend reduced from ${monthlyCurrent}/mo to ${monthlyOpt}/mo across ${record.workloads.length} workload(s).`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

async function ReportBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const record = await getPublicReportById(id);
  if (!record) {
    notFound();
  }

  const { report } = record;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Public LLM Cost Report • Personal Info Stripped
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Potential Savings: {fmtUsd(report.totalAnnualSavings)}/year
          </h1>
        </div>
        <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Report ID: {record.id}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Current Monthly</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {fmtUsd(report.currentMonthlySpend)}/mo
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Optimised Monthly</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {fmtUsd(report.optimizedMonthlySpend)}/mo
          </p>
        </div>
        <div className="rounded-xl border-2 border-emerald-600 bg-emerald-50 p-4 dark:bg-emerald-950/30">
          <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
            Monthly Savings ({Math.round(report.savingsPct)}%)
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
            {fmtUsd(report.totalMonthlySavings)}/mo
          </p>
        </div>
      </div>

      <section className="space-y-3" aria-label="Workload Breakdown">
        <h2 className="text-base font-bold">Workload Recommendations</h2>
        {report.lineResults.map((lr) => (
          <div
            key={lr.lineId}
            className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">{lr.label}</h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {TASK_TYPE_LABELS[lr.taskType]} •{" "}
                  {lr.requestsPerMonth.toLocaleString("en-US")} req/mo • {lr.currentModel.name} →{" "}
                  {lr.recommendedModel.name}
                </p>
              </div>
              <span className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                -{fmtUsd(lr.monthlySavings)}/mo
              </span>
            </div>
            <p className="mt-2 text-xs text-zinc-700 dark:text-zinc-300">
              {lr.oneSentenceReason}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700 text-xs font-bold text-white"
            >
              T
            </span>
            <span>TokenTrim</span>
          </Link>
          <Link
            href="/"
            className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Audit Your Own Stack →
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 focus:outline-none"
      >
        <Suspense
          fallback={
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              Loading public report…
            </div>
          }
        >
          <ReportBody params={params} />
        </Suspense>
      </main>
    </div>
  );
}
