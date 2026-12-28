# Decisions
1. One FastAPI process serves a Vite React build. This keeps sessions, API and UI same-origin and removes a second runtime from deployment. No server rendering requirement. Use native CSS, SVG, GSAP and projected land geometry to avoid requiring a GPU.
2. SQLite with versioned SQL files for local persistence. One in-memory reservation ledger per process. No shared-store claims.
3. Presets use fixed hosts. Custom destinations require an explicit operator configuration. Only approved aliases can be requested. Demo is a process-level mode, never a silent fallback from live.
4. Run the deterministic lab in TypeScript on the client for immediate replay and offline inspection. No credentials or gateway budget enter this engine.
5. Offer an optional one-time wait of at most five seconds before any dispatch. Keep a fast rejection path by default.
6. Provide an offline HTML edition for judging without a running server. It simulates the console and reuses the lab. It cannot access real providers.
7. Keep public licensing undecided until the project owner chooses a distribution license.
