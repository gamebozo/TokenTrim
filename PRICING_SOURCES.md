# Pricing Sources

All prices below are in USD per 1 million tokens and were verified on **2026-12-16** against official provider pricing documentation.

## OpenAI
- GPT-5.4 (`gpt-5.4`): input $2.50 / output $15.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- GPT-5.4 mini (`gpt-5.4-mini`): input $0.75 / output $4.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- GPT-5 nano (`gpt-5-nano`): input $0.05 / output $0.40 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Prompt caching: write 1.0x / read $0.25 (GPT-5.4), $0.075 (GPT-5.4 mini), $0.005 (GPT-5 nano) per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Batch API: 50% discount on input and output tokens (24h window) — https://openai.com/api/pricing/ — checked 2026-12-16

## Anthropic
- Claude Opus 5.5 (`claude-opus-5.5`): input $4.00 / output $20.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Claude Sonnet 5.5 (`claude-sonnet-5.5`): input $2.00 / output $10.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Claude Haiku 5.5 (`claude-haiku-5.5`, <=100k prompts): input $0.10 / output $0.50 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Prompt caching: write 1.25x (5m TTL) / read $0.20 (Opus 5.5), $0.10 (Sonnet 5.5), $0.01 (Haiku 5.5 <=100k) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Message Batches API: 50% discount on input, output, and cache rates — https://www.anthropic.com/pricing — checked 2026-12-16

## Google (Gemini)
- Gemini 4 Carbon (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Gemini 3.8 Flash (`gemini-3.8-flash`, standard list rate): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`): input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Context caching: read 90% off standard input ($0.40 Carbon / $0.15 Flash / $0.01 Flash-Lite per 1M tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Batch API: 50% discount on standard input and output tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16

## Mistral
- Mistral Large 4 (`mistral-large-4`): input $1.36 / output $4.18 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Mistral Small 4 (`mistral-small-4`): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Ministral 3 3B (`ministral-3-3b`): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Prompt caching: read 90% off input ($0.136 / $0.015 / $0.01 per 1M tokens) — https://mistral.ai/pricing — checked 2026-12-16
- Batch API: 50% discount on standard synchronous rates — https://mistral.ai/pricing — checked 2026-12-16

## DeepSeek
- DeepSeek V4 Pro Peak (`deepseek-v4-pro-peak`): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- DeepSeek V4.1 Flash Peak (`deepseek-flash-peak`): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- DeepSeek V4.1 Flash Off-Peak (`deepseek-flash-offpeak`): input $0.15 / output $0.60 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Context caching (cache hit): $0.044 (V4 Pro Peak) / $0.006 (Flash Peak) / $0.003 (Flash Off-Peak) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Batch API: Not offered (0% discount; off-peak scheduling acts as DeepSeek's async discount) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16

## Hosted Open-Weight (Together AI)
- Llama 3.3 70B Instruct Turbo (`llama-3.3-70b-together`): input $0.88 / output $0.88 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-16
- Llama 3.1 8B Instruct Turbo (`llama-3.1-8b-together`): input $0.18 / output $0.18 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-16
- Llama 3.2 3B Instruct (`llama-3.2-3b-together`): input $0.06 / output $0.06 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-16
- Prompt caching & Batch API: Not offered on standard serverless endpoints (0% discount) — https://www.together.ai/pricing — checked 2026-12-16
