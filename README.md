# QuotaPilot Desktop · 1.2.0 beta

**See which AI provider has room for your next request, why it won and what happens if it goes offline.**

QuotaPilot is a local, single-operator AI gateway. It reserves capacity before dispatch, forecasts depletion from recent traffic and explains each decision. A separate lab replays the same workload across three routing policies.

![Flight deck with simulated traffic](screenshots/console.png)

## Start here

**[Try the public cockpit](https://quotapilot-flight-deck.linedfoam16.chatgpt.site)** with simulated traffic, no install and no API keys.

The Windows x64 installer and Apple silicon disk image bundle Python and the built interface. They are unsigned beta builds. Open **Setup**, choose a service, find a model and approve the route. Use **Day planner** to protect capacity. The paper plane in the notification area or menu bar reopens the cockpit after closing a tab.

Read the [desktop guide](docs/desktop.md) for setup, VS Code and Cursor commands, the OpenCode MCP tool, update downloads and instructions for running from source. The instructions below also cover the original terminal launcher.

## Use several keys for one model

In Desktop **Setup**, choose a provider, enter the first key and use **Add another key** for up to eight authorized keys on that route. Select one model available to all the keys and approve the destinations. Automatic routing takes turns across ready keys. The route keeps its existing request and token limits, and the daily cap still counts every attempt.

Open **Playground** and pick the model alias. Leave **Provider key** on Auto or pin one key for a single attempt. Previewing shows which key would run without consuming a turn. Check **Quota analytics → Key activity** for session totals, errors and cooldowns. A provider rate limit pauses the destination across keys. For the headless gateway see [configuration](docs/deployment.md).

## Plan the day

Open **QuotaPilot-Planner.html** for a self-contained simulation with sample traffic, or run the app below and open [Day planner](http://127.0.0.1:8000/#planner) from **All tools**. The original mountain intro is in **QuotaPilot-Preview.html**.

1. Enter the number of routine and important requests you expect. The ticket estimates what fits in the remaining free allowance. If you need a bigger reserve, use the draft button. It distributes the increase across enabled free pools in proportion to available capacity. Review the individual caps and reserves before saving.
2. Choose **Block paid** to accept only routes labelled free and loopback endpoints. **Free first** allows a paid or unclassified fallback after free and local options. **Local only** restricts the gateway to loopback. The default **Standard** rule scores every eligible route, including paid ones.
3. For a quick experiment, give one demo pool a daily cap of 100 and a reserve of 15. Once 85 attempts have been used, routine traffic must go elsewhere. The operator can still send important requests until the cap is reached. Pick **Save plan** and open **Playground**. Pin that provider and compare **Preview route** for both workloads. The preview sends the input to your gateway for evaluation and makes no provider call.
4. Click **Send request** to dispatch. Check History for the rule, workload and individual decisions. Every dispatched attempt counts, including failures and retries. Daily counters and the plan survive server restarts with the same database. The counters reset at midnight UTC. Standalone HTML changes disappear on reload.

Live cloud routes start unclassified. Check your account pricing and actual remaining allowance before assigning free capacity. All models sharing a preset share its label and daily budget. Each custom alias has a separate budget. A local server may forward traffic elsewhere. Usage outside this gateway is invisible, and labels cannot guarantee a zero bill. See the [API guide](docs/api.md) and [limitations](docs/limitations.md).

## Make your first API request

Extract the whole ZIP. Open a terminal in the **quotapilot** folder containing **start.py**. With Python 3.12 installed, choose the command for your system.

| Platform | Command |
|---|---|
| Windows PowerShell | `py -3.12 start.py` |
| macOS or Linux | `python3.12 start.py` |

The first launch needs internet to install pinned dependencies into `.venv-qp`. The full release ZIP includes the compiled frontend. A Git checkout or GitHub source archive also requires Node.js 24 and npm at first launch. The launcher runs npm ci and builds the frontend when the compiled files are missing. Subsequent starts reuse the environment until the dependency manifest changes. The launcher opens [Developer](http://127.0.0.1:8000/#developer). Leave the terminal running while you work. To use another port, append `--port 8010`. To stop the server, press Ctrl+C.

1. Look for **4 aliases verified**. This checks the gateway and its list of model names. No upstream request is made.
2. Leave **pilot-text** selected for automatic routing or pin a provider. Choose **Send demo request** and expand **Inspect routing decision**.
3. Try **Python**, **Node.js**, **cURL** or **PowerShell**. Select **Download** and run the displayed command from the download folder in another terminal. Python uses its standard library. Node.js was tested with version 24, cURL uses a POSIX shell, and PowerShell was tested with version 7.4. If your system blocks downloaded scripts, review the example and use an approved workflow.
4. Match the printed request ID to **History** in the cockpit. For cURL, use the X-Request-ID response header. Each execution creates a separate request. The clients send a short fixed test message. Edit the downloaded file to use your own input.

Without --connect the launcher starts one worker on 127.0.0.1 with simulated providers and a separate `developer-demo.sqlite` file. It ignores the project .env file. There is no charge or provider account required. If you already exported `QP_ADMIN`, unlock with that token. Use **API keys** to issue a gateway key for your app and pass it through the environment variable `QP_GATEWAY_KEY`. Do not embed keys in source or use the admin token in client apps.

**Offline preview** — Open **QuotaPilot-Developer.html** for a simulation with downloadable examples. This file cannot start a local server. Its examples target port 8000. Use the served Developer page to generate examples for another port. To edit the frontend or configure approved live models, see the source setup below and [deployment guide](docs/deployment.md).

## Connect your own providers

The Developer page has a **Connect providers** button. Choose services and copy the command. Stop the demo with Ctrl+C and run the new command in the same folder. For example, on Windows you could run

```powershell
py -3.12 start.py --connect OpenAI Anthropic OpenRouter
```

For a local-only session, start your model server first and choose only local routes. On macOS or Linux, for example

```sh
python3.12 start.py --connect Ollama LMStudio
```

- **Cloud presets** include OpenAI, Anthropic (Claude), Gemini, Groq, Mistral, DeepSeek, Cerebras, Together, OpenRouter and Hugging Face. Each uses a fixed destination.
- **Local presets** use Ollama on port 11434 and LM Studio on port 1234. Enter an installed model ID. The model server runs separately.
- **Custom** accepts a trusted OpenAI-compatible Chat Completions base URL. For example, `http://127.0.0.1:8080/v1`. You can also use a compatible proxy for a provider that requires a different API.

Enter a model ID, then the provider key at the hidden prompt. Only loopback endpoints can omit keys. Model IDs and aliases are visible in diagnostics. Never paste a key into the model field. Review destinations and type CONNECT. Choose a separate, high-entropy console token of at least 32 printable ASCII characters. Use this token to unlock the browser. Secrets entered at hidden prompts are passed to the server process for this session. The launcher writes no provider credentials to disk.

Pin the first test to a specific provider and check the result. To integrate your own app, issue a **gateway key** in API keys and use a generated client. For automatic routing, choose `pilot-text`. A request can be retried on a different approved destination. Only combine providers that may process the same data and whose models serve the same purpose. Live calls may incur costs. No provider is contacted during setup.

Specify up to 32 routes. Repeat a preset to connect multiple models with the same credential, for example `--connect Ollama Ollama` produces aliases `ollama` and `ollama2`. Repeat Custom to use different URLs or separate credentials. The cockpit, map and quota scenes show three routes at a time. **Visible routes** changes the display only. Use Providers to adjust budgets, which are local per alias. Multiple aliases may consume the same upstream allowance.

See [deployment and explicit configuration](docs/deployment.md) and [compatibility limits](docs/limitations.md). This release supports non-streaming chat text. Verify your account, model, endpoint and token parameters before use.

## Explore the cockpit

Open **QuotaPilot-Detour.html** in the unpacked folder for the original mountain intro and runway. Choose **Enter cockpit**, then **Run demo traffic**. The offline batch sends 12 simulated requests. The third encounters a simulated HTTP 429 and changes course if retries are allowed and another route has room. The first batch on a fresh page gives you QP 043 as the retry example. Sending the optional opening request first moves that example to QP 044.

- Click a gauge for the quota and latest routing decision. The needle follows the smaller of the remaining request and token percentages. Unavailable providers show **Closed**.
- Click a moving plane, the right-hand readout or **Flight tracker** beside the radar. Choose a flight to see all its attempts and timings. **Replay route** redraws them over the valley without sending anything. **Decision details** opens the full candidate comparison.
- On the scope, the three bearings represent the three provider positions. White points are pending, green points recently succeeded and amber points failed. Visual flight time is stretched for readability. The readout shows the recorded duration.
- **Traffic report** collapses the scene. **Show landscape** restores it. Pause motion for static routes and use the tracker list to inspect them.

### Tracking a local gateway

For incoming requests from other apps, start the included single-worker server as described below and open its **#console** view. The standalone file is offline. The server demo starts without provider keys. Live mode requires operator-approved models and credentials.


## Try the interactive demo

Open **QuotaPilot-Detour.html** in your browser. The original Alpine Express paper plane flies over the mountains and banks into the illustrated route. Choose **Skip intro** or press Escape to skip it. The **Intro** button in the header replays the arrival and resets the route to its starting point. With reduced motion enabled, the demo opens directly on the route.

Press **Send test request** or drag and release the plane. One simulated request hits a rate limit on Groq and succeeds on Gemini. Select a stop on the ticket to pause there. With reduced motion on, the send button goes straight to the result and the ticket lets you inspect each step.

Choose **View in cockpit** and open **Gemini · 331 ms** in the flight recorder. Look for `sample-QP041` and its two attempts. The animation takes 6.8 seconds so you can follow the route. The simulated timings are 46 ms and 285 ms. Replaying the flight keeps a single history entry. Reload to clear it. The example is local and uses no keys or live providers.

To skip the example, choose **Enter cockpit** before sending. For the separate Alpine Express landing page, open **QuotaPilot-Preview.html** or append `#home` to the Detour address. This opening is available only in the offline demo.

## Alpine Express

The included **QuotaPilot-Preview.html** opens the original Express landing page and the updated cockpit. It works offline. Add `#console` to the address to go straight to the workspace. To generate the same preview from this repository, build the frontend and run `node frontend/preview.mjs`.

On a fresh visit, the paper plane flies over the mountains. The same plane becomes draggable as it banks into position. A small cream paper plane follows the mouse and turns orange over controls. Touchscreens keep direct touch navigation. Scroll to fly down the illuminated runway, or choose **Enter cockpit** for an automatic landing. Scroll back to reverse course before entry. Press Escape during automatic flight to skip ahead. The reduced motion setting gives you direct entry.

![Mountain approach](screenshots/landing.png)

### Take a flight

Press **Fly route** on the flight deck. Move your mouse across the valley, drag on a touchscreen or use the arrow keys to bank the plane. Home recentres it when the timeline does not have focus. The route advances automatically over the river. Use the speaker for wind and music and the moon for a night flight.

The three rings mark route selection, dispatch and arrival. These labels use the record selected in **Flight recorder**. A flight lasts 18 seconds regardless of the recorded latency. Steering changes the view only. Replay is local and sends no traffic. With an empty history the button opens a scenic tour instead.

Drag the lower timeline to pause at a moment, or focus it and use the arrow keys. Choose **Request details** for the original record. Press Escape to return. Reduced motion opens the flight paused. Without WebGL 2 the flight uses the illustrated valley and the same controls. The terrain is fictional.

![A recorded request crossing the valley](screenshots/crossing.jpg)

### Connect your own providers

The Developer page has a **Connect providers** button. Choose services and copy the command. Stop the demo with Ctrl+C and run the new command in the same folder. For example, on Windows you could run

```powershell
py -3.12 start.py --connect OpenAI Anthropic OpenRouter
```

For a local-only session, start your model server first and choose only local routes. On macOS or Linux, for example

```sh
python3.12 start.py --connect Ollama LMStudio
```

- **Cloud presets** include OpenAI, Anthropic (Claude), Gemini, Groq, Mistral, DeepSeek, Cerebras, Together, OpenRouter and Hugging Face. Each uses a fixed destination.
- **Local presets** use Ollama on port 11434 and LM Studio on port 1234. Enter an installed model ID. The model server runs separately.
- **Custom** accepts a trusted OpenAI-compatible Chat Completions base URL. For example, `http://127.0.0.1:8080/v1`. You can also use a compatible proxy for a provider that requires a different API.

Enter a model ID, then the provider key at the hidden prompt. Only loopback endpoints can omit keys. Model IDs and aliases are visible in diagnostics. Never paste a key into the model field. Review destinations and type CONNECT. Choose a separate, high-entropy console token of at least 32 printable ASCII characters. Use this token to unlock the browser. Secrets entered at hidden prompts are passed to the server process for this session. The launcher writes no provider credentials to disk.

Pin the first test to a specific provider and check the result. To integrate your own app, issue a **gateway key** in API keys and use a generated client. For automatic routing, choose `pilot-text`. A request can be retried on a different approved destination. Only combine providers that may process the same data and whose models serve the same purpose. Live calls may incur costs. No provider is contacted during setup.

Specify up to 32 routes. Repeat a preset to connect multiple models with the same credential, for example `--connect Ollama Ollama` produces aliases `ollama` and `ollama2`. Repeat Custom to use different URLs or separate credentials. The cockpit, map and quota scenes show three routes at a time. **Visible routes** changes the display only. Use Providers to adjust budgets, which are local per alias. Multiple aliases may consume the same upstream allowance.

See [deployment and explicit configuration](docs/deployment.md) and [compatibility limits](docs/limitations.md). This release supports non-streaming chat text. Verify your account, model, endpoint and token parameters before use.

## Explore the cockpit

- **Flight recorder** plays the latest 50 recorded requests or all available entries if there are fewer. Press Play, drag the strip or use its arrow keys. Select the provider and time beside the strip or press Enter on the strip to open the selected trace. Playback makes no additional API calls. Bar heights compare response times within this set. The selected duration is shown in milliseconds.
- **Flight deck** marks the selected destination or final attempt with a beacon in the valley. Positions are illustrative. The quota labels show current balances, including during replay. Drag the paper plane to a provider, click its name or focus the plane and use the arrow keys and Enter. Each route has an optional chime. Use the speaker button beside Play to enable or mute the sounds. Playback is silent by default.
- **Overview** starts with 40 sample requests in the standalone preview. The server reads your local history, which is empty on a new installation. Choose the last 12, 25 or 50 requests. The totals and activity chart follow this selection. The provider balances always reflect the current quota window.
- **Run demo traffic** sends twelve simulated requests. Live mode offers a link to Playground instead. Live calls can be billable.
- **Request activity** switches between latency and total tokens. Each point is a request in chronological order. Hover to inspect values, click to open a trace or use the arrow keys and Enter. Recent requests also opens the same details.
- **Quota remaining** shows the tighter of the request and token limits. Click a provider to see both balances, time to reset and the latest decision for that route.
- **Inspect a provider** by dragging the plane onto its name or clicking its marker. The percentage beside each name is the tighter of the two remaining budgets. Keyboard users can focus the plane, choose a route with Left or Right and press Enter. **Route map** opens the geographic illustration.
- **Ctrl+K or Cmd+K** opens command search. Press Escape to dismiss details or return to Overview from a tool. The question mark opens the console guide. The moon switches the valley between daylight and dusk. Use **All tools** or the three-line menu to reach every page. Use **Traffic report** to bring the charts to the top. Choose **Show landscape** to return. The browser remembers the compact view when local storage is available.

![Night flight](screenshots/moonlight.jpg)

## Inside the cockpit

- **Quota analytics** shows a cable car for each provider. Switch between Requests and Tokens to see which budget is tight. Overall shows the lower remaining percentage. Choose a cabin to see both counts, reset time and the forecast.
- **Request history** plots the filtered page in chronological order. Drag over the peaks or use the arrow keys to move the plane. Switch between latency and token usage. Enter opens or closes the decision details. **Fly this request** replays the selected record without sending it again.
- **Playground** pairs a message card with an airship. Choose Auto or select a provider under the airship. The reservation estimate changes as you type. Budget checks use the current local snapshot. Only sending a request starts dispatch. In live mode this may incur costs.
- **Simulation lab** compares three strategies on identical traffic. Play the race or seek to a second. Each plane tracks cumulative deliveries as a fraction of all arrivals in the full minute. Select a lane for the detailed report. Its chart shows individual seconds and the summary covers the entire run.
- **Providers** switches each tower on or off as you edit the local budgets. **Routing settings** redraws the compass when you change priority. Save changes to apply either draft.

![Remaining budgets by route](screenshots/express.jpg)

Use the opening **Menu** to explore the route demo, routing film, simulation lab or setup instructions separately. The front-page outage control affects the illustration only.

The standalone preview uses an in-memory approximation of the gateway and resets on reload. It cannot call providers or create credentials. The lab is the same calculation in both editions.

## Build from source

For frontend development, install **Python 3.12** and **Node.js 24** with npm. From the extracted project folder in PowerShell on Windows, run

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -m uvicorn backend.main:create_app --factory --no-access-log
```

On Linux or macOS, run

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm --prefix frontend ci
npm --prefix frontend run build
python -m uvicorn backend.main:create_app --factory --no-access-log
```

Open [the gateway](http://127.0.0.1:8000) and check [health](http://127.0.0.1:8000/health). No keys, .env file or database service are needed for demo mode. SQLite migrates automatically. Keep one server worker. Stop with Ctrl+C. Rebuild after client changes.

## A route you can inspect

1. Launch the console and run twelve simulated requests. The overview starts empty on a new database.
2. Open a request to see each candidate, its score, quota, forecast and reason. Check **Quota analytics** for the provider breakdown.
3. Disable the last winner in **Providers**, save, then send a pilot-text message in **Playground**. Look for the disabled route in the trace. Restore it afterwards.
4. Choose **Simulation lab**. Change the burst and incident, compare calls, success and latency, then export JSON. These runs consume zero gateway capacity.

![Route map with demo flights](screenshots/map.png)

## Why this demo matters

A lower retry count can coexist with fewer successful requests. On the included simulated seed 117 at default settings, 400 arrivals produce the following results.

| Strategy | Delivered | Calls | Retries | Successful p95 |
|---|---:|---:|---:|---:|
| QuotaPilot | 287 | 292 | 4 | 258 ms |
| Round robin | 287 | 400 | 0 | 258 ms |
| Reactive | 309 | 887 | 487 | 513 ms |

Reactive tries every provider in order, reaching more jobs at a higher attempt cost. The dashboard lets you test a different incident or budget. Results are simulated and make no prediction about a real account. [Read the model assumptions](docs/architecture.md).

![Comparison lab](screenshots/lab.png)

## What ships

- FastAPI, HTTPX, Pydantic and SQLite. A text-only OpenAI-compatible subset, model pinning, three priority profiles, locked reservations, rolling forecast, cooldowns, optional short scheduling and bounded fallback.
- Twelve presets, native Anthropic Messages support and custom Chat Completions URLs. Contract tests use mock responses and local HTTP stubs. The console shows configured local budgets and separates available upstream evidence. [Live setup](docs/deployment.md) requires operator approval of each model and can incur costs.
- React, TypeScript and Vite. An illustrated landscape, draggable plane and scroll-controlled 3D film, responsive console, filtered request history, quota analytics, provider settings, playground and revocable API keys.
- Browser-based seeded lab with round-robin, reactive and proactive strategies. Provider names in the route demo and lab illustrate synthetic conditions.
- Automated tests, CI workflow, SQL migration, Docker setup and Chromium screenshots. [Verification record](docs/test-results.md) · [Known limits](docs/limitations.md).

## Developer checks

In an activated Python environment after the normal setup

```sh
python -m pip install -r requirements-dev.txt
ruff check backend tests start.py connect.py
python -m pytest -q
npm --prefix frontend run lint
npm --prefix frontend run build
node tests/lab.mjs
python -m playwright install chromium --only-shell
python tests/browser.py
node frontend/preview.mjs
node frontend/preview.mjs --detour
node frontend/preview.mjs --developer
node frontend/preview.mjs --planner
python tests/planner.py
python -m tests.desktop_browser
python -m tests.editor_bridge
python tests/developer.py
python tests/routes.py
python tests/offline.py
python tests/detour.py
python -c "import runpy; runpy.run_path('tests/cockpit.py', run_name='__main__')"
```

The browser suite starts its own temporary demo server on port 8231 and refreshes screenshots. Set CHROMIUM to an existing compatible executable if needed. Regenerate the HTML preview after client changes.

### Optional automated accessibility checks

After generating the preview and installing Chromium, run the commands below from the project root. Use npm.cmd on Windows PowerShell if script execution is restricted.

```sh
npm --prefix frontend install --no-save --package-lock=false axe-core@4.14.1
python tests/accessibility.py
python tests/detour.py
```

Alternatively set AXE_SCRIPT to a local axe.min.js and run the Python script. It scans the offline preview at desktop and phone sizes. The script only prints page names, rule IDs and violation counts. For manual testing, use Tab to enter the cockpit, move between providers with the arrow keys, open one with Enter and close with Escape. Try landscape collapse and reloading. Check the same controls on a touchscreen and with assistive technology before publishing.

## Project guide

[API](docs/api.md) · [Architecture and schema](docs/architecture.md) · [Deployment](docs/deployment.md) · [90-second walkthrough](docs/demo-script.md) · [Competitive analysis](docs/competitive-analysis.md) · [Design research](docs/design-research.md) · [Decision log](docs/decisions.md) · [Design system](DESIGN.md) · [Third-party notices](docs/notices.txt)

No public license has been selected for the original code. Review LICENSE and third-party terms before distribution.

## Working on the interface

The interactive illustrations and their data mappings live in [Excursions.tsx](frontend/src/Excursions.tsx) and [excursions.css](frontend/src/excursions.css).

The interactive 3D landscape needs no downloaded models or separate asset service. [Relief.ts](frontend/src/air/Relief.ts) builds a deterministic terrain mesh. [Atmosphere.ts](frontend/src/air/Atmosphere.ts) draws the sky, water, geometry and lights with WebGL 2. [Crossing.tsx](frontend/src/air/Crossing.tsx) connects the camera path and keyboard, pointer, touch and playback controls to the selected record. [Glider.ts](frontend/src/air/Glider.ts) projects folded wings in camera space and provides the local Web Audio score.

[Airfield.tsx](frontend/src/Airfield.tsx) contains the recorder, audio, drag controls and flight paths. [Field.tsx](frontend/src/air/Field.tsx) combines the landscape, tower, cable car and flock. [field.css](frontend/src/field.css) styles the cockpit and tool headers. The flight deck and landing page share the same folded SVG plane.

The WebP layers come from [Valley.ts](frontend/src/air/Valley.ts). They are already included. To regenerate them after editing the artwork, install the development requirements and Playwright Chromium, then run `python motion/render-field.py` with Node 24 on your path. Set CHROMIUM for a custom browser. Rebuild the frontend and run `node frontend/preview.mjs` afterwards.

The landing page lives in [Landing.tsx](frontend/src/Landing.tsx). The hero illustration, input handling, film components, style sheet, locally hosted fonts and original WebM are in [src/air](frontend/src/air/). [Approach.tsx](frontend/src/air/Approach.tsx) coordinates the scroll transition. [Panorama.tsx](frontend/src/Panorama.tsx) composes each tool header and the quick access menu. [Console.tsx](frontend/src/Console.tsx) handles cockpit navigation and [Atlas.tsx](frontend/src/Atlas.tsx) draws the route chart. The landing page’s simulated provider states are separate from console settings.

The mountain intro plays when you open the homepage, including a fresh load at #home. Playback waits until the tab is visible. Select Intro in the header to replay, or use Menu → Watch intro. Escape and Skip intro dismiss it. Reduced motion and direct links to tools bypass automatic playback. The opening runs independently of browser media playback. You can pause decorative motion to disable the short cursor trail. Drag the plane on a touchscreen or with a mouse. Use Tab to focus it and the arrow keys to steer. Enter returns it to the centre. The pause control stops decorative movement and switches the film to manual chapter selection. System reduced motion also disables automatic decorative animation.

The 3.51-second [opening flight](frontend/src/air/Opening.tsx) animates the interactive SVG directly using browser keyframes. It follows the arc in the supplied clip, with a narrower course for portrait screens. The earlier video and animated WebP remain in the source as references. Neither loads at runtime. [Pointer.tsx](frontend/src/air/Pointer.tsx) draws a fading trail on the home and cockpit screens. The native cursor uses two local SVGs with the hotspot on the nose. [Runway.ts](frontend/src/air/Runway.ts) draws the runway. [Instruments.tsx](frontend/src/Instruments.tsx) holds the tool headings, charts and quota dials. [Deck.tsx](frontend/src/Deck.tsx) renders the overview. [ops.css](frontend/src/ops.css) provides the base layouts. [alpine.css](frontend/src/alpine.css) controls the new typography, themes, navigation, landscape and report.

The separate six-second routing film is bundled. No C++ build is required for normal use. To edit the shot, change the camera, tile field or lighting in [motion/flight.cpp](motion/flight.cpp). On Linux with g++ supporting OpenMP and FFmpeg with libvpx-vp9 and WebP support, run `sh motion/render.sh` from this folder. Rebuild with `npm --prefix frontend run build` followed by `node frontend/preview.mjs`. This last step creates the single-file HTML.

![Inside the gateway](screenshots/engine.png)
