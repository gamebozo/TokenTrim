# Product & Growth Metrics

## North Star Metric
**Qualified High-Savings Reports Saved (`>$1,000/mo` savings + email captured).**

**Why this (and not DAU):** Teams audit their LLM API bill once a quarter or right after a pricing/traffic spike—so Daily Active Users (DAU) is the wrong metric for a few-times-a-year calculator. For Meterline, value is created only when a high-spend engineering team discovers real, defensible savings (`>$1,000/mo`) and leaves an email to receive the breakdown and explore Meterline's 20% committed discount.

## 3 Input Metrics That Drive the North Star
1. **Calculation Completion Rate (`completed_calculations / unique_visitors`):** Measures whether plain-English intake + manual editing feels fast and frictionless before any email gate.
2. **Report Save Rate (`saved_reports / completed_calculations`):** Measures trust in the deterministic numbers—if engineers suspect inflated fake savings, they leave without entering their email.
3. **Public Share Virality (`unique_visitors_from_report_links / saved_reports`):** Measures whether teams share `/report/[id]` links and dynamic OG cards with CTOs, finance, or peers, creating zero-CAC organic growth.

## What I Would Instrument First
1. Server-side event logging inside `POST /api/reports` capturing `ctaMode` (`meterline`, `standard`, `already_efficient`), `totalMonthlySavings`, `lineCount`, and `intakeMethod` (`ai` vs `manual`)—zero third-party cookies required.
2. Lightweight client funnel events on `Calculate Cost Breakdown` click and `Save & Share Report` modal open, plus `?ref=report` query tracking on `"Audit Your Own Stack"` clicks from `/report/[id]`.

## Number That Would Make Me Change Direction
- If **after 200 completed calculations**, the **Report Save Rate is below 8%** *or* **zero `>$1,000/mo` users click `Book Meterline Call`**, I would pivot away from manual/plain-English token estimation toward **direct OpenAI/Anthropic billing CSV upload**, because low save/click rates signal that engineers don't trust estimated token averages enough to act on them.
