# Model Quality Tiers

> **Day 2 Action Item:** Map each of the 18 models across the 6 task types (`chat`, `classification`, `summarisation`, `code`, `rag`, `agentic`) with public benchmark/leaderboard citations (e.g., Artificial Analysis, SWE-bench, Chatbot Arena, LiveCodeBench, or official provider model cards) and document where human engineering judgment was applied.

## Tier Definitions
- **Frontier (`must stay frontier`):** Top-tier reasoning, multi-step tool calling, and complex code generation.
- **Strong / Mid (`good enough is fine`):** Production-ready quality for general chat, RAG Q&A, and summarisation.
- **Fast / Small (`cheapest that works`):** High-throughput classification, extraction, routing, and simple formatting.

## Citations & Judgment Notes
- Placeholder — populate with exact benchmark links on Day 2 before building `src/lib/cost-engine.ts`.
