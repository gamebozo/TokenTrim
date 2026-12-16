export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-sm font-bold text-white"
            >
              T
            </span>
            <span className="text-base font-bold tracking-tight">TokenTrim</span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              by Meterline
            </span>
          </div>
          <span className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
            Day 1 Foundation
          </span>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-10 focus:outline-none"
      >
        <section className="space-y-3 text-center">
          <p className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
            Free • No login required • Deterministic cost engine
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Stop Overpaying for Frontier LLM APIs
          </h1>
          <p className="mx-auto max-w-2xl text-base text-zinc-600 dark:text-zinc-400">
            Describe your AI workloads in plain English. See cheaper models,
            caching, and batch savings in seconds using verified provider
            pricing.
          </p>
        </section>

        <section
          aria-labelledby="day1-status-heading"
          className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h2 id="day1-status-heading" className="text-sm font-semibold">
            Next Steps in Build Sprint (Days 2–6)
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
            <li>
              <strong>Day 2:</strong> Implement deterministic cost engine across
              6 providers × 3 tiers with non-double-counting unit tests.
            </li>
            <li>
              <strong>Day 3:</strong> Build multi-line workload form and
              plain-English <code>/api/intake</code> with Zod + $5/day spend
              cap.
            </li>
            <li>
              <strong>Day 4:</strong> Build results dashboard, Postgres lead
              capture, Resend email, and public <code>/report/[id]</code> OG
              card.
            </li>
            <li>
              <strong>Days 5–6:</strong> Complete customer interviews, GTM,
              unit economics, Lighthouse audit, and demo video.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
