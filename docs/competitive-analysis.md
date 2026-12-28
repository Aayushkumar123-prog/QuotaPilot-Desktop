# Competitive review · 17 December 2026
| Evidence | Overlap and implications |
|---|---|
| [LiteLLM router](https://docs.litellm.ai/docs/routing) and [repository](https://github.com/BerriAI/litellm) | Usage and latency routing, retries and cooldowns already exist. Tracking usage across deployments can add overhead. Our single-process limits make the tradeoff visible. |
| [Portkey fallbacks](https://portkey.ai/docs/product/ai-gateway/fallbacks) and [repository](https://github.com/Portkey-AI/gateway) | Status filters, nested targets and tracing already support complex recovery. This project narrows the policy to compatible alternatives and exposes rejected candidates before the first call. |
| [OpenRouter](https://openrouter.ai/docs/guides/routing/provider-selection) | Provider ordering, latency preferences and cost controls make simple model selection an established feature. We focus on operator-supplied local budgets and depletion risk. |

The demonstration connects a before-dispatch forecast, a capacity reservation, a per-attempt explanation and an identical-input replay lab. A judge can change one assumption and test whether the result survives. These are verifiable properties of this build. This review does not establish exclusive features or production superiority.

## Adapter research
[Groq compatibility](https://console.groq.com/docs/openai), [limits](https://console.groq.com/docs/rate-limits), [chat fields](https://console.groq.com/docs/api-reference) and [Gemini compatibility](https://ai.google.dev/gemini-api/docs/openai) inform the included adapters. Groq request hints are daily and token hints per minute. Local limits stay separate. Reviewed [Cerebras](https://inference-docs.cerebras.ai/resources/openai), [NVIDIA](https://docs.api.nvidia.com/nim/reference/llm-apis) and [OpenRouter](https://openrouter.ai/docs/quickstart) as future integrations. No free tier or availability is assumed.
