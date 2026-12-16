# Model Quality Tiers

Every model in `src/lib/models.ts` is assigned a task-specific quality tier (`frontier`, `mid`, or `small`) across all six task types (`chat`, `classification`, `summarisation`, `code`, `rag`, `agentic`).

## Public Benchmark & Documentation Sources
- **LMSYS Chatbot Arena (LMArena):** https://lmarena.ai/ — Human preference Elo ratings for multi-turn chat, instruction following, and general Q&A.
- **Artificial Analysis Intelligence & Speed Index:** https://artificialanalysis.ai/ — Composite intelligence, latency, throughput, and price-per-task comparisons across closed and open-weight models.
- **SWE-bench Verified / Pro Leaderboard:** https://www.swebench.com/ — Autonomous software engineering & multi-file code resolution benchmarks.
- **Provider Model Cards:**
  - OpenAI Models & Pricing: https://openai.com/api/pricing/
  - Anthropic Claude Docs: https://www.anthropic.com/pricing
  - Google Gemini Developer Docs: https://ai.google.dev/gemini-api/docs/pricing
  - Mistral AI Models: https://mistral.ai/pricing
  - DeepSeek API Docs: https://api-docs.deepseek.com/quick_start/pricing
  - Together AI Serverless Catalog: https://www.together.ai/pricing

## Quality Tier Placement by Task Type

| Model | Chat | Classification | Summarisation | Code | RAG | Agentic | Basis |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **GPT-5.4** | frontier | frontier | frontier | frontier | frontier | frontier | LMArena & SWE-bench top tier; OpenAI flagship |
| **GPT-5.4 mini** | mid | frontier | mid | mid | mid | mid | Artificial Analysis speed/intelligence trade-off |
| **GPT-5 nano** | small | mid | small | small | small | small | High-throughput extraction/routing tier |
| **Claude Opus 5.5** | frontier | frontier | frontier | frontier | frontier | frontier | SWE-bench & LMArena coding/reasoning leader |
| **Claude Sonnet 5.5** | frontier | frontier | frontier | frontier | mid | mid | SWE-bench near-frontier coding; mid cost/RAG tier |
| **Claude Haiku 5.5** | mid | mid | mid | small | mid | small | Strong structured JSON / fast extraction |
| **Gemini 4 Carbon** | frontier | frontier | frontier | frontier | frontier | frontier | Artificial Analysis reasoning & long-context leader |
| **Gemini 3.8 Flash** | frontier | frontier | frontier | mid | frontier | mid | High-speed long-context RAG & chat |
| **Gemini 2.5 Flash-Lite** | small | mid | mid | small | small | small | Lightweight classification/summarisation |
| **Mistral Large 4** | frontier | frontier | frontier | mid | frontier | mid | LMArena top multilingual tier |
| **Mistral Small 4** | mid | mid | mid | small | mid | small | Mid-tier general & RAG tasks |
| **Ministral 3 (3B)** | small | small | small | small | small | small | Edge-scale tagging/classification |
| **DeepSeek V4 Pro (Peak)** | frontier | frontier | frontier | frontier | frontier | frontier | SWE-bench & LMArena top open-weight contender |
| **DeepSeek V4.1 Flash (Peak)** | mid | mid | mid | mid | mid | mid | Artificial Analysis cost-efficiency tier |
| **DeepSeek V4.1 Flash (Off-Peak)** | mid | mid | mid | mid | mid | small | Identical weights, off-peak SLA penalty for agents |
| **Llama 3.3 70B (Together)** | mid | frontier | mid | mid | mid | small | Open-weight 70B generalist; weaker multi-step tool chains |
| **Llama 3.1 8B (Together)** | small | mid | small | small | small | small | Fast open-weight classification & routing |
| **Llama 3.2 3B (Together)** | small | small | small | small | small | small | Minimal-cost binary/category extraction |

## Where Engineering Judgment Was Required
1. **Why DeepSeek uses Peak vs. Off-Peak tiers:** DeepSeek unified its API into two active model lines (`deepseek-v4-pro` and `deepseek-flash`) with 50% lower pricing during off-peak UTC windows. Rather than inventing a fake third model, we modeled `V4 Pro (Peak)`, `V4.1 Flash (Peak)`, and `V4.1 Flash (Off-Peak)`, downgrading `agentic` to `small` for off-peak since interactive multi-step agents rarely run strictly inside off-peak UTC windows.
2. **Why Together AI represents open-weight Llama instead of Groq:** Groq lists Meta Llama 3.3 70B and 3.1 8B production tiers as "Contact Sales" on its public pricing grid, whereas Together AI publishes transparent per-1M token rates for 70B (`$0.88`), 8B (`$0.18`), and 3B (`$0.06`).
3. **Conservative Gemini 3.8 Flash pricing:** Google lists an introductory `$0.75/$3.75` promotional rate through Dec 31, 2026 alongside the `$1.50/$7.50` standard list rate. We used the standard `$1.50/$7.50` rate so teams budgeting for 2027 do not get surprised by a sudden 2× bill increase.
4. **Why `code` and `agentic` disable 50/50 routing:** Easy/hard query routing works well for independent single-turn `chat`, `rag`, `classification`, and `summarisation` requests, whereas multi-step coding/agentic loops compound small-model errors across turns.
