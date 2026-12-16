# Go-To-Market Plan

## Exact Target User
**Founding Engineer or VP of Engineering at a Seed-to-Series-A B2B SaaS startup (8–40 employees)** running 2+ production LLM features (typically customer-facing chat/RAG plus background classification or extraction jobs) spending **$1,500–$15,000/month** on OpenAI or Anthropic.

## Trigger Moment
They just received their monthly OpenAI/Anthropic invoice—up 35–60% month-over-month after launching a new feature or batch backfill—or their CEO/finance lead asked *"Why did our AI bill double when revenue grew 15%?"* They search Google/Reddit/HN for `"reduce OpenAI API bill"`, `"GPT vs Claude pricing calculator"`, or `"LLM prompt caching savings"`.

## Where They Spend Time Online
- **Hacker News** (`news.ycombinator.com`) and **r/LocalLLaMA**, **r/LLMDevs**, **r/SaaS**
- **Developer Discords:** Latent Space, AI Engineer, LangChain, and Vercel/Next.js communities
- **Newsletters & X lists:** *Latent Space*, *TLDR AI*, *Ben's Bites*, and *Simon Willison's blog*

## Zero-Budget Plan for the First 100 Users in 30 Days
1. **Days 1–5 (Direct Problem-Led Outreach — 20 users):** Post a short, non-promotional teardown in `r/LLMDevs` and AI engineering Discords showing real numbers from anonymised workloads (e.g., why running ticket classification on a flagship model wastes 90% of spend), linking TokenTrim at the bottom.
2. **Days 6–14 (Show HN + X Teardown Thread — 45 users):** Publish a transparent *"Show HN: We built a deterministic LLM cost auditor that refuses to double-count caching & downgrades"* post alongside a 6-tweet X thread showing the waterfall math and open-sourced `PRICING_SOURCES.md`.
3. **Days 15–30 (Benchmark & Changelog Distribution — 35 users):** Whenever OpenAI, Anthropic, Google, or DeepSeek cuts prices, publish a 200-word diff post with a pre-filled TokenTrim preset link showing who saves most. Encourage users to share their PII-stripped `/report/[id]` OG cards in engineering Slack channels.

## One Distribution Channel Only Meterline Could Use
**Meterline's existing cloud-credit & compute buyer waitlist / CRM:** Meterline already talks to startups trying to buy discounted API/GPU capacity. Sending TokenTrim to prospects who say *"our LLM spend isn't big enough yet"* or *"we don't know where our tokens are going"* turns cold/stalled pipeline into quantified audit reports—and brings back high-spend leads automatically.

## What Good Week-1 Numbers Look Like
- **150+ unique visitors** from HN/Discord/X teardowns
- **65+ completed calculations** (`>=40%` visitor-to-calculation rate)
- **15+ saved email reports** (`>=23%` calculation-to-email rate)
- **3–5 reports showing `>$1,000/month` savings** with **1–2 qualified Meterline calls booked**
