# QuotaPilot Desktop 1.2.0 beta

## First use

Try the [public demo](https://quotapilot-flight-deck.linedfoam16.chatgpt.site) in any modern browser. It has synthetic traffic. It accepts no real provider keys, and reloading clears simulated changes.

The desktop app runs a single gateway on your own computer. Quit an older copy before installing. The Windows build is for x64. The Mac build needs Apple silicon and macOS 14 or later. Both include the runtime and compiled cockpit. They are unsigned, and the Mac app has not been notarized. If your OS blocks the beta, use the source instructions below.

1. Windows users can open **QuotaPilot-Setup.exe**. It installs for the current account, creates Start and desktop shortcuts and opens the cockpit. On Mac, open **QuotaPilot-Mac.dmg**, copy **QuotaPilot** to Applications, then launch it.
2. Choose **Explore demo** to try the cockpit, or select a provider in **Setup**. For Ollama or LM Studio start your local model server first. For cloud providers paste a provider key. For Custom use only a trusted base URL. A request to Find models sends that key to the selected provider.
3. Choose **Find models** or type a text model ID. The list is the first page of IDs, capped at 2,000 results. Providers can list models incompatible with text chat. No model is approved automatically. Use **Add another key** to rotate between authorized keys for this model, or **Add another route** for a different model.
4. Approve destinations only if they can all receive the same text. Choose **Connect routes**. This loads the session without testing the key or sending prompts. Label routes and set caps in **Day planner** before your first send. Unclassified routes may be billable under Standard and Free first.
5. In **Playground** enter a message and choose **Preview route** before sending. The preview uses the local gateway only. An actual send and any retries may incur costs.
6. Close the tab to keep running. Reopen from the paper plane icon in the Windows notification area or Mac menu bar. Reloading locks that tab. Choose **Disconnect all** to switch back to demo, or quit from the icon to stop the server.

## Key rotation

Enter up to eight distinct keys on one route. Choose keys that may all receive the same prompts and use the same model. **Find models** checks only the first key. The others start untested and are used in setup order. The gateway stores the keys in memory until you replace the session, disconnect or quit.

Choose a model alias in **Playground** to see **Provider key**. Auto takes turns among available keys. Pin a key to send once without fallback or advancing the automatic order. **Preview route** is a snapshot. Concurrent traffic can change the choice before sending.

**Quota analytics → Key activity** shows attempts, failures, reported tokens, last HTTP status and seconds until retry. Counters reset on connection. Slot numbers in history refer to the setup order at the time of each request. Replacing keys on the same route set preserves daily counts and existing gateway access. Revoke old editor keys before changing who can use a route.

The normal attempt limit applies to retries. A rejected key (401) can fail over to another approved key on the same route. A denial (403) stops the request. Rate limits (429) and explicit backoff pause the destination across its keys and model aliases. With pilot-text another eligible destination may take over. More keys do not increase the provider account’s allowance.

## Editors

Setup includes downloads for these clients. Create a separate editor key for each editor and keep provider keys out of project files. Copy the gateway key before leaving Setup. Revoke it in **API keys** if lost. Replacing a session can change which keys work.

- In VS Code or a compatible Cursor build, open **Extensions → Install from VSIX** and pick the downloaded file. Use **QuotaPilot: Set gateway key**, then **QuotaPilot: Ask**. Choose a route and type your question. The command sends only that text. Replies open as unsaved documents. Use **QuotaPilot: Forget gateway key** to remove the local copy.
- For OpenCode, use Node 22+ and extract the integration at your project root. Merge the supplied configuration if one exists. Use the v2 MCP server format or move the entry directly under mcp for v1. Supply QUOTAPILOT_KEY in the launching process environment privately. Ask OpenCode to use the quotapilot tool. Review tool permissions before enabling external providers. See [OpenCode MCP documentation](https://opencode.ai/docs/mcp-servers/).

The connectors add text commands and an MCP tool. Native agent replacement, streaming and codebase indexing are outside this beta.

## Local state

The app binds to 127.0.0.1 on port 8000. Opening from the tray creates a one-use pairing code valid for 60 seconds. The browser removes the fragment and exchanges the code with the local app. Closing or reloading the tab discards its in-memory administrator credential. Treat the tray, unlocked desktop and paired tabs as trusted. The app is designed for a single operator.

Provider keys are held in memory. Enter them again on launch. No provider password store is included. History metadata, gateway key digests, budgets and the optional update preference remain under %LOCALAPPDATA%/QuotaPilot/Data on Windows or ~/Library/Application Support/QuotaPilot on macOS. The app creates a separate database per approved route set. A different route set has separate counts. Returning to an identical setup restores its data. Removing the app leaves this folder intact.

## Releases

Update checks are disabled initially. The optional daily check and **Check and download now** contact GitHub Releases in Aayushkumar123-prog/QuotaPilot-Desktop. For a newer stable vMAJOR.MINOR.PATCH tag the app downloads the platform file to Downloads. The asset must have the exact name above and a matching size and SHA-256 digest from GitHub. This verifies transfer integrity only. No installer is automatically executed. Distribution requires a published GitHub release and access to its files. The check handles an unavailable repository or an absent release without interrupting the gateway.

## From source

Use Python 3.12 in a virtual environment. For a Git checkout first run `npm --prefix frontend ci` and `npm --prefix frontend run build` with Node 24. The packaged source ZIP already includes this build.

```sh
python -m pip install -r requirements-desktop.txt
python desktop_app.py
```

For command-line access with no tray, run `python start.py` instead. See the main README for the separate CLI provider workflow. The desktop workflow file builds unsigned candidates on native runners. The workflow only produces artifacts. Publishing a release and code signing are separate steps.
