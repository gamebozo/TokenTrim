# Landing Page Copy

## Hero Headline (7 words — limit: 10 words)
Stop Overpaying for Frontier LLM APIs

## Subheadline (22 words — limit: 25 words)
Describe your AI workloads in plain English. See cheaper models, caching, and batch savings in seconds using verified provider pricing.

## Primary CTA
Calculate Cost Breakdown →

## Social Proof Block (Mocked — labeled explicitly as mocked)
> "Our nightly tagging cron was burning over $2k/mo on a flagship model. Switching to Flash + Batch took one afternoon."
> — Head of Engineering, Series A SaaS *(Mocked)*

> "Ordering model downgrade before caching kept us from double-counting savings when presenting to finance."
> — CTO, Seed FinTech Startup *(Mocked)*

## FAQ (5 Questions)
1. **Is my data stored?**
   Draft workloads stay only in your browser's `localStorage`. We store a report in Postgres only when you submit your email to save or share it, and public share links strip your email and company name.
2. **How accurate is this?**
   Every input, output, prompt-caching, and batch rate traces directly to official provider pricing pages listed in `PRICING_SOURCES.md`. Savings levers run sequentially in deterministic TypeScript so numbers never double-count.
3. **Do I need an account or API key to use TokenTrim?**
   No login and no API key required. Email is asked only after you see your full cost breakdown if you want to save or share the report.
4. **Why are some extracted values marked "Inferred"?**
   When plain-English descriptions omit token counts, system prompt lengths, or async batch shares, our intake parser estimates conservative defaults and flags them so you can review and adjust them before calculating.
5. **What if the AI parser is unavailable or hits its daily budget?**
   You can always edit or enter workload lines directly in the manual form—all cost calculations run locally without any LLM dependency.
