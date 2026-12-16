# Unit Economics

## Value of a Converted Meterline Customer (LTV Assumptions)
- **Target customer spend:** A qualifying high-savings team spends **$5,000/month** (`$60,000/year`) on LLM APIs before optimization and **$3,000/month** (`$36,000/year`) after model right-sizing, caching, and batching.
- **Meterline revenue model:** Meterline sells committed-use API capacity at a 20% discount off list (`$2,400/month` billed to customer) by aggregating volume commitments and routing traffic efficiently.
- **Assumed Meterline gross margin:** **15%** net spread on routed/committed spend = **$360/month** gross profit per customer (**$4,320/year**).
- **Assumed retention:** **18-month** average contract lifetime → **LTV = $6,480** gross profit per converted customer.

## Customer Acquisition Cost (CAC) by Organic Channel
Using founder/intern time valued conservatively at **$40/hour** (zero paid ad spend):
1. **Show HN / X Teardowns:** ~12 hours creating teardowns & replying = **$480** effort → ~60 calculations → ~2 customers → **~$240 CAC**.
2. **Discord / Reddit Community Audit Posts:** ~8 hours/month = **$320** effort → ~25 calculations → ~1 customer → **~$320 CAC**.
3. **Meterline CRM / Existing Pipeline Loop:** ~2 hours/month emailing existing prospects = **$80** effort → ~15 high-spend calculations → ~2 customers → **~$40 CAC**.
4. **Blended organic CAC:** **~$180–$240 per closed customer**, plus negligible infra cost (`$0–$20/mo` Vercel/Postgres/Resend + `<$5/day` LLM intake cap), yielding an **LTV:CAC ratio > 25:1**.

## Funnel Conversion Math (Report → Call → Customer)
Suppose **1,000 monthly visitors** arrive via organic channels:
- **45% run a calculation** → **450 calculations/month**
- **20% save/email their report** → **90 leads/month**
- **25% of leads have `>$1,000/mo` savings** → **22 high-savings SQLs/month**
- **30% book a Meterline call** → **~7 calls/month**
- **30% close rate on calls** → **~2 new paying customers/month**
At **2 customers/month** (`$360/mo` gross profit each, `$480` total channel effort), monthly gross profit from new cohorts is **$720/mo recurring**, paying back the entire month's organic acquisition cost in **under 3 weeks**.

## What Must Be True to Drive $1M ARR in 18 Months
- Define Meterline ARR as **net revenue (gross margin) = $1,000,000/year** (`$83,333/mo`)—or at `$360/mo` (`$4,320/yr`) per customer, Meterline needs **~232 active paying customers** by Month 18 (~13 net new customers/month on average).
- To reach 13 customers/month from TokenTrim alone (at `45% calc × 20% email × 25% high-spend × 30% call × 30% close = 0.2%` visitor-to-customer), TokenTrim would need **~6,500 monthly visitors** (or **3,250 visitors/month** if enterprise deal sizes average `$10k/mo` pre-optimization instead of `$5k/mo`, doubling LTV to `$8,640/yr` and cutting the required customer count to **116**).
- Key levers: (1) improving report-to-call conversion via a 1-click usage CSV import, and (2) viral `/report/[id]` OG card sharing inside engineering teams.
