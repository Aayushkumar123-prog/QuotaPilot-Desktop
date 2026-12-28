# Multi-key desktop beta 1.2.0 · 28 December 2026

- All 69 Python tests passed. New cases cover locked rotation, preview without usage, manual pins, rejection of duplicate credentials, failover, cooldown recovery, shared limits, trace redaction and daily caps.
- Chromium paired with the desktop gateway and an isolated HTTP stub. Two keys rotated, a manual pin stayed fixed and a rejected key retried successfully on its peer. Setup and key activity passed width checks at 1440, 1024, 768, 390 and 320 pixels. Automated axe scans at 1440 and 390 passed after fixing the mobile live badge contrast.
- On Linux the Python code and compiled frontend extracted from the Windows installer sent nine requests via a mocked Gemini transport. The selected credentials followed slots 1 through 8 and returned to 1.
- Ruff, TypeScript, Biome, Vite, routing lab, browser, planner, editor bridge, developer, route, offline, detour, accessibility and cockpit checks passed. Python dependency and frontend build warnings remain.
- Compared 793 extracted Windows payload files and 1,592 Mac image files with staging. The HFS+ filesystem round-tripped byte for byte and retained launcher and interpreter execute permissions.
- Unsigned beta builds. No native Windows or macOS launch, real provider calls, account billing, public release or third-party editor host was tested in this run.

# Desktop beta verification · 27 December 2026

- All 56 Python tests passed. TypeScript, Biome, Vite, Ruff and the routing lab passed. The existing Python warnings and Lucide notices remain.
- The local desktop server paired a browser through a one-use code. An isolated loopback provider supplied a model list. The browser verified approval, connecting a live session, issuing a scoped key, disconnecting and returning to a locked tab after refresh. Checks and visual review covered 1440, 1024, 768, 390 and 320 pixel widths. Automated axe checks ran on the setup page at 1440 and 390 pixels. The existing intro, cockpit, offline, accessibility, planner, route and developer suites passed.
- The packaged OpenCode bridge completed an MCP tool call and the VS Code command ran against the desktop demo through a mocked editor API. The desktop app served both editor downloads. Update tests checked a mock release, its digest and rejection of modified data.
- The Windows x64 installer passed the NSIS archive test. All 793 extracted payload files matched the staged originals. The Apple silicon disk image round-tripped to the original HFS+ filesystem. All 1,592 files matched, and the launcher and Python executable retained their execute permissions.
- Linux validation covered packaging and local HTTP behavior. Windows and macOS execution, the native tray, OS signatures, physical devices, external providers, real update releases and actual editor hosts remain unverified. PowerShell was unavailable. No hosted CI run was made. The included desktop workflow is for native validation before wider distribution.

# Day Planner verification · 26 December 2026

- All 53 Python tests, Ruff, TypeScript, Biome, Vite and the existing routing lab checks passed. The build retains two Lucide notices and pytest reports two warnings.
- Forty concurrent admission attempts across two aliases shared five daily slots. Exactly five were admitted. Separate tests covered restart, midnight UTC, demo and live isolation, failed attempts, blocked paid retries, pinned routes, admin access and local fallback.
- The offline planner ran at 1440×900, 1024×768, 768×1024, 390×844 and 320×640. The reserve draft raised a total of 20 to 63. A fully reserved plan blocked routine work and admitted important work. Automated axe checks passed on desktop in light and dark mode, on the phone layout and on the preview result. The offline test observed no HTTP traffic.
- A fresh release extraction served the built frontend locally. The Developer link opened the planner. The gateway saved a Block paid plan, rejected routine work in preview, accepted an important preview without spending capacity and counted one dispatch. After restarting, the plan, single attempt and one trace persisted.
- Base browser, offline, developer client, loopback route, accessibility, cockpit and Detour tests passed. During testing a pending focus scroll hid the replay control. The fix cancels that scroll on launch or resume. The retest covered pause, resume, replay, drag launch, runway, manual skip and reduced motion.
- Tests ran on Linux with Chromium 158 and synthetic or local adapters. Python, Node and cURL clients ran with and without authentication. PowerShell was unavailable for this run. No real provider keys, external billing verification, physical devices or production deployment were used.

# Multi-provider verification · 22 December 2026

- All 43 Python tests, Ruff, TypeScript, Vite, Biome and routing lab checks passed. The two Python warnings and existing Lucide build notices remain.
- All twelve preset contracts used mock transports. Tests cover Anthropic message and usage conversion, provider-specific token fields, local keyless requests, credential separation, invalid configuration and fallback. No real upstream model or cloud account was exercised.
- A temporary server sent HTTP requests to seven configured loopback routes. The first returned 429, the second succeeded and a pinned test reached the seventh directly. Chromium checked the cockpit, map, quota, provider, Playground and Developer layouts at 1440, 1024, 768, 390 and 320 pixels. The setup dialog also passed keyboard dismissal and axe scans at these widths.
- A fresh source checkout installed dependencies and built the app before launch. A separate ZIP extraction used the interactive terminal prompts to configure a local stub, unlock the gateway, issue a client key and complete a pinned request.
- The mountain intro, runway, tracker, offline preview, accessibility, client-download and gateway suites passed. Execution environment was Linux, Python 3.12, Node.js 24 and Chromium. Windows, macOS, physical devices, real provider calls, hosted CI and public deployment remain unverified.

# Developer Edition verification · 22 December 2026

- Python 3.12, TypeScript, Vite, Biome, Ruff, all 20 backend tests and routing lab checks passed. The existing Lucide notices and two Python warnings remain.
- Downloaded client files matched the visible examples. Python 3.12, Node.js 24, cURL via sh and PowerShell 7.4 each passed on an open demo and a separate authenticated demo. Each client returned an ID matching a successful simulated Gemini route. Generated files contained neither the temporary admin token nor the gateway key.
- Chromium verified the offline Developer workflow, model selection, simulation, trace, back navigation and absence of HTTP traffic. Automated axe scans passed for the initial page at widths of 1440, 1024, 768, 390 and 320 pixels. The server browser, offline preview, opening, tracker and existing accessibility suites also passed.
- Run `python tests/developer.py` after building the Developer preview. It uses temporary databases. Optional runtimes and axe-core must be available for full coverage. Check the output for skips.
- Testing used Linux and Chromium. No upstream model calls, production hosting, Windows or macOS execution, physical mobile testing or manual assistive technology checks were performed. All simulated responses are local.

# Cockpit verification · 22 December 2026

- The production build, TypeScript, Biome, Ruff, routing lab invariants and all 20 Python tests passed. The build still reports two Lucide directive notices. Python reports two dependency warnings.
- Local demo server browser tests passed at 1440×900, 1024×768, 768×1024 and 390×844. The 320×640 layout was also inspected. The offline preview and mountain intro suites passed. A separate browser check confirmed that the panoramic WebGL surface rendered with software WebGL 2. The instrument panel uses perspective and layered CSS 3D surfaces, with SVG dials.
- A separate HTTP client sent a request to an isolated gateway. The first test adapter paused and returned 429. The cockpit showed a pending flight, both attempts under one request ID and successful delivery through a second demo adapter. The event feed tests also cover authorization, cursor recovery and its metadata allowlist.
- The standalone cockpit test opened gauges and flight lists, followed the third simulated request of a batch, replayed its two legs and verified the decision trace. No network requests occurred in the standalone test.
- Automated axe checks passed on the original 39 console states, eight opening states and four new tracker states. These checks do not certify accessibility. Physical devices, other browser engines, screen readers, public hosting and calls to external model services have not been tested.
- The tour shows the offline demo in Chromium. The route animation can outlast a short request. Read the status and elapsed time on the panel for the recorded result.

# Detour verification · 22 December 2026

The default Detour opening now includes the Alpine Express mountain intro. Chromium passed automatic playback with visible motion, completion, replay, Escape, Skip intro and bypass on reduced motion. Visual checks covered 1440×900, 1024×768, 768×1024, 390×844 and 320×640. On desktop and phone the final animated frame aligned with the interactive plane within one CSS pixel.

This optional opening uses the Alpine Express cockpit. The test request and recorded provider decisions are fixed examples. No provider traffic is involved.

- Chromium 158 passed offline keyboard launch, pause, resume, replay, automatic runway entry, drag launch, mid-flight scroll and reduced-motion entry. The recorder showed 41 requests after replay and the same ID for both attempts.
- Checked the four ticket states at 1440×900, 1024×768, 768×1024, 390×844 and 320×640 without horizontal overflow. Eight axe-core scans passed for the opening at desktop and phone widths. The existing 39 scans, offline suite and four local demo server layouts also passed.
- TypeScript, Vite, Biome lint, Ruff, 18 Python tests and the routing lab invariants passed. The two existing Python warnings and the Lucide build notices remain.
- These are automated Chromium checks and visual reviews. Live calls, manual screen reader testing, other browser engines, physical devices and public deployment remain unverified.

# Alpine Express verification · 21 December 2026

This edition keeps the intro, runway, flight deck and gateway. It adds interactive scenes for the tools. The standalone demo starts with 40 synthetic requests. Refreshing restores the sample state.

- TypeScript, Vite, Biome, Ruff, all 18 Python tests and the simulation invariants passed. The build emitted two Lucide directive notices. Two Python dependency deprecation warnings remain.
- The local FastAPI demo passed the Chromium 158 browser suite at 1440×900, 1024×768, 768×1024 and 390×844 with no console errors. A separate visual check covered eight tool screens across those widths and 320×690. None of the 40 views had horizontal page overflow.
- The offline test passed without network requests. It now selects a provider cabin, changes quota metrics, inspects and replays a history point, verifies the airship route selector and compares delivery counts for all three lanes with their reports after changing the seed. It also covers touch entry, reduced motion and the WebGL fallback.
- All 39 automated axe-core scans passed. They include desktop and phone layouts, desktop dark mode, two lighting states for flight replay, the menu, provider details, token balances and expanded history details. Automated scans do not certify accessibility.
- The silent walkthrough was recorded in the standalone demo at 1360×900. It omits message submission. The 3D flight is an illustrative replay and does not reproduce the original duration.
- No live provider calls, deployment, cross-browser verification, physical device testing or manual screen reader review were performed.

# Alpine Crossing verification · 21 December 2026

The build defaults to an offline demonstration. The included standalone preview has 40 synthetic requests. The server suite ran separately with temporary test budgets and storage.

- The TypeScript, Vite, Biome, Ruff, simulation and Python checks passed. All 18 Python tests passed with two existing dependency warnings. The build retains two Lucide directive notices.
- The temporary FastAPI server passed the Chromium 158 browser suite at 1440×900, 1024×768, 768×1024 and 390×844 with no console errors. The four cockpit captures were inspected visually. An additional check included 320 pixels.
- The standalone browser test passed with no HTTP requests. The new checks cover a flight starting paused, playback, sound, keyboard steering, all three chapters, timeline seeking, light changes, details and return focus. The touch test opens a flight on the phone viewport. With WebGL 2 disabled, the illustrated flight still exposes the timeline and reaches replay. The existing test covers landing, the recorder, charts, traffic, filters, tools and navigation.
- All 35 automated axe-core checks passed after fixing the visible and accessible names of the flight exit. The test includes both flight lighting states at 390 and 1440 pixels. Automated checks alone cannot certify accessibility.
- Flight replay follows one selected record over 18 seconds of animation. The accompanying tour combines a browser recording of the opening and deck with the in-app flight captured frame by frame at 25 fps. The flight score was rendered through the app's Web Audio graph and brought up in volume for the video. Playback performance depends on the device. In a short software-rendered desktop sample, about 73 animation frames ran over three seconds. This is a local observation and does not predict hardware performance.
- No live provider tests, physical device checks, screen-reader evaluation, cross-browser verification, container test, hosted CI run or deployment were performed.

## Earlier editions

# Airmail edition verification · 21 December 2026

The checks below refer to this release. Earlier entries are retained as project history. The standalone preview uses synthetic traffic. The server suite runs an isolated FastAPI demo with temporary local data. Neither suite uses live providers.

- TypeScript, Biome, Vite, Ruff, the simulation lab checks and all 18 Python tests passed. Two dependency warnings in pytest and two Lucide directive notices in the build remain.
- Chromium 158 passed the server suite at 1440×900, 1024×768, 768×1024 and 390×844. No browser console errors were reported. Checked the opening flight, runway, route selection, keyboard details, compact report, history, playground, saved settings, lab and local demo key lifecycle.
- The offline suite passed with no HTTP requests. It covers decoding the layered artwork, replay without new requests, enabling and muting route chimes, timeline keys and Enter, desktop and phone navigation, touch arrival, blocked media and reduced motion. It also checks the flight deck with WebGL 2 disabled.
- All 31 axe-core scans passed for the tested states. These cover nine offline tools, the navigation dialog and provider details at phone and desktop sizes plus the nine desktop tools in dusk lighting. This does not certify conformance.
- Checked the compact view at 320, 390, 768, 1024 and 1440 pixels after fixing vertical clipping. The offline test checks the position of Show landscape. Simultaneous flights were verified with demo traffic.
- The review included additional widths of 320, 830, 1280 and 1920 pixels. No page-level horizontal overflow was measured on the overview at these or the four server widths. Testing used browser emulation. No physical-device, screen-reader, Docker, hosted CI, live provider or public deployment testing was performed.
- The tour uses the offline preview. The recording shows the bundled cursor artwork at the recorded pointer position. The tour is silent.

## Earlier editions

# Orbit edition verification · 21 December 2026

The standalone file starts with 40 synthetic requests. The local FastAPI gateway has an independent history and remains in single-worker demo mode by default. No live provider traffic or public deployment was used.

- The TypeScript checks, Vite production build, Biome, Ruff, 18 Python tests and simulation lab checks passed. Two existing dependency warnings in pytest and two Lucide module directive notices in Vite remain.
- Chromium 158 passed the temporary server suite at 1440×900, 1024×768, 768×1024 and 390×844 without browser console errors. Reviewed the captured layouts at all four sizes. This suite covers the intro and runway, dragging the plane to a provider, keyboard inspection, the report, console tools, settings, history, local demo key issuance and revocation, and navigation.
- The standalone preview passed with HTTP access disabled. The suite exercised playback, pause, stepping, timeline selection with Enter, rotation by keyboard, orientation reset, switching scenes, running a batch, disabled routes, filters and mobile navigation. A separate pass disabled WebGL 2, checked that the fallback image decoded and opened provider details from it.
- Inspected both endpoints of the rotation control at widths of 320, 390, 440, 768, 802, 940, 1024, 1280, 1440 and 1920 pixels. No overlapping bounding boxes among the three labels, plane, overview heading and main action row were found at those endpoints.
- The keyboard test exposed a dialog closing immediately after the Enter key opened it. Preventing the default action keeps the trace open. Fixed accessible names for the reset and trace controls. All 31 automated axe-core scans then passed in the tested states. These cover nine tools, the menu and provider details on desktop and phone, plus the nine tools in desktop night mode. This is not a conformance certification. Physical devices, screen readers, third-party provider calls, hosted CI and deployment were outside these tests.
- The tour records the standalone preview with a copy of its cursor shown at the recorded pointer position. Playback is accelerated. The route sheet uses illustrative positions and the recorder shows relative latency.

# Alpine edition verification · 21 December 2026

The gateway remains single-worker and runs in demo mode by default. The standalone preview includes 40 synthetic traces in memory. The gateway has its own SQLite history. No provider credentials, live calls or deployment were used.

- Rebuilt with the project lockfile. TypeScript, Biome, Vite production build and Ruff passed. Pytest passed 18 tests. The client build still reports two Lucide directive notices, and pytest still reports the two dependency warnings described below.
- The strategy workload, seed, metrics, quota accounting and low-load example passed with `node tests/lab.mjs`.
- Chromium ran `tests/offline.py` without HTTP access. Checked the sample data, 12 and 50 request ranges, twelve simulated dispatches, provider and outcome filters, search, clearing filters, a second page of results, disabled routes, Playground and the isolated lab.
- The phone run exercised Intro, blocked media playback, skipping the runway, automatic entry, a touch swipe, browser Back and return via the navigation drawer. Each arrival opened at the top of the page. The handoff waits for touch release and guards the workspace against remaining momentum.

- The server suite passed on Chromium 158 at 1440×900, 1024×768, 768×1024 and 390×844 with a temporary FastAPI demo server and SQLite database. No browser console errors were reported. The tests cover the opening sequence, two-way routing film seeking, runway handoff, provider inspection by dragging and keyboard, twelve requests, chart selection and Enter, collapsing the panorama, themes, command search, the map, saved settings, Playground, history, quota analytics, demo key issuance and revocation, help and the simulation lab.
- The test harness polls the routing film for the requested chapter and checks the actual playback position. It keeps the server content security policy enabled. The HTML and server suites ran separately with a local Chromium executable provided through the CHROMIUM variable.
- Inspected the standalone tools across 320, 390, 768, 1024, 1280 and 1440 CSS pixels. The overview screenshot uses generated sample data. Browser emulation does not establish compatibility with every physical device.

## Accessibility pass

Chromium ran 31 axe-core 4.14.1 scans using the WCAG 2 A and AA, 2.1 A and AA and 2.2 AA tags. The tests covered nine offline tools in daylight at 1440 and 390 pixels, the nine desktop tools at night, and the menu and provider dialog at both sizes. The final run reported no automated violations in those states. The earlier pass flagged green text contrast, control names, keyboard access to scrolling tables and overlapping route-map targets on a phone. These were corrected. The test does not certify conformance. The live-only key screen, actual screen readers and physical phones were outside the automated accessibility pass.

The three generated Alpine background files add about 953 KiB of WebP images in total. The day or night valley is separate from the three chapter illustrations stored in a single sprite. The initial landing scene still uses its own lightweight vector plane.

## Previous Airfield checks · 18 December 2026

Rebuilt the app with the existing installed packages. The opening now runs without a video decoder. Checked movement and handoff, flight trail cleanup, fresh #home playback, the Intro shortcut with reduced motion, keyboard dismissal, desktop cursor styles and touch navigation with a blocked media player. The following checks passed.

- TypeScript, Biome, Vite production build, Ruff and 18 Python tests. The two existing Python deprecation warnings and the two Lucide directive notices remain.
- Seeded simulation and accounting tests.
- Isolated FastAPI demo server with Chromium at 1440×900, 1024×768, 768×1024 and 390×844. Covered intro playback, automatic handoff, routing video duration, dragging, keyboard steering, forward and backward video seeking, reduced motion, outages, restoring routes, scenario changes, strategy comparisons and the existing console workflows.
- Verified direct entry by scrolling and automatic entry from the hero. Checked the How to fly dialog, quota dials, the response time chart, the Playground example and the policy breakdown. Tested dragging the plane to Cerebras, keyboard control, the provider dialog, the radar and the last request. Tested the keyboard command palette, night palette, expanded map, opening a plane's trace, Escape to dismiss it, and compact navigation.
- Generated the standalone HTML and ran it with HTTP networking disabled. In a 390×844 touch emulation, confirmed that skipping the flight, playing it automatically and swiping into the deck each open the top of the cockpit. Checked browser Back and Back to site.
- Reviewed the offline layout at an additional 320×650 and checked page widths for overflow. Checked the tool layouts at 320, 390, 768, 1024 and 1440 CSS pixels. The walkthrough covers the mountain intro, runway, cockpit, quota analytics, history, Playground, providers, routing settings, simulation lab and map.
- Recorded a 1280×800 offline walkthrough. The recorder omits operating-system cursors, so the tour displays the same SVGs at the recorded pointer coordinates. No live provider testing or deployment.

## Original build record · 17 December 2026

Linux, Python 3.12.16, Node 24.24.0, npm 11.21.3, Chromium 158.0.8127.0. Checked an isolated Python environment and a fresh npm install from the lockfile.

| Command from project root | Result |
|---|---|
| python -m pip install -r requirements-dev.txt | Passed in a new virtual environment, including the runtime requirements |
| npm --prefix frontend ci --no-audit --no-fund | Passed |
| npm --prefix frontend run lint | Strict TypeScript and Biome passed |
| npm --prefix frontend run build | Passed, client JS about 154 kB gzip and CSS about 5 kB gzip |
| ruff check backend tests | Passed |
| python -m pytest -q | 18 passed, two dependency warnings |
| node tests/lab.mjs | Reproducibility, changed seed, identical arrivals, accounting, capacity and low-load latency counterexample passed |
| python tests/browser.py | Passed against an actual temporary FastAPI server at 1440×900, 1024×768, 768×1024 and 390×844. No observed console errors or uncaught page errors |
| node frontend/preview.mjs and python tests/offline.py | Passed with networking disabled and no HTTP requests |

The Playwright browser CDN was unavailable here. Both scripts used the CHROMIUM override pointing to a local Chromium executable provided by the npm package @sparticuz/chromium. The build emitted two Lucide use-client directive notices for a client-only bundle. Pytest reported a pending AnyIO fixture API change and a Starlette TestClient HTTPX deprecation. These did not fail the runs.

## Acceptance checklist

- [x] Clean dependency install, generated SQLite schema, persistent settings and request history across a test restart.
- [x] Reviewed rendered desktop, tablet and phone screenshots. Corrected desktop globe sizing and a collapsed fieldset on mobile. Added geometry checks, compact console navigation and reduced-motion coverage.
- [x] Exercised the hero switch, scenario reset, lab seed and baseline controls, demo traffic, history details, policy changes, disabled provider, playground, key issue/revoke and documentation. Basic keyboard focus and document overflow checks passed.
- [x] Tested alias restrictions, deterministic ties, concurrent last-slot contention, reset boundaries, stale and missing hints, reconciliation, transient fallback, terminal errors, wait scheduling, admin protection, revocation, redaction and both HTTP contracts.
- [x] Recorded original design work, sources, integration guide, deployment boundary and demonstration script. No real credentials or billed requests used.
- [ ] Verify live upstream responses with authorized keys and a budget. No keys supplied.
- [ ] Run Docker and hosted CI separately. No remote push or public deployment.
