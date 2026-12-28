# A 90-second judge walkthrough

Start in server demo mode with the default budgets. Let the paper plane fly in, or choose Skip intro. For a laptop without Python use the standalone preview and explain that it starts with 40 sample requests. Avoid entering real secrets.

**0–15 seconds · Remove a route.** “This flight shows synthetic quota. Groq has the most room. What if it stops answering?” Choose Take Groq offline. Watch the plane and point out the new route via Gemini. Menu → Route demo opens the ticket with its reset button.

**15–35 seconds · Explain one decision.** Scroll down the runway into the cockpit. Choose Run demo traffic. Press Play in Flight recorder. Scrub to a request and press Enter to inspect the decision. Drag the plane onto a provider to see its current quota. “These scores combine spare capacity, forecast, latency and reliability. The gateway reserves a slot before sending anything.” Open Quotas to show time to reset and confidence.

**35–55 seconds · Force an exclusion.** Open All tools → Providers. Disable the winning provider and save. In Playground choose Use example and send a pilot-text request. “The disabled model is excluded even if it is fast.” Point to the trace. Restore the provider afterwards.

**55–80 seconds · Challenge the strategy.** Choose All tools → Simulation lab. Reset to seed 117. “These are the same 400 simulated arrivals. Reactive completes 22 extra jobs, but needs 887 calls versus 292. Which matters more under your budget?” Change the incident to None, set rate and burst to 1, then run again. Compare p95 and success. Export if desired.

**80–90 seconds · Show the integration.** Open Documentation. “One endpoint accepts text requests. The connection picker covers 12 presets and a custom Chat Completions URL. Live traffic requires approved models and keys.” End on the request example.
