# Run and deployment notes

Follow the [local setup](../README.md) first. The demo binds to loopback, runs one process and creates quota.sqlite in the working directory. Keep the database outside the served frontend/dist directory. No public deployment was performed.

## Container demo

With Docker Compose installed run `docker compose up --build`. Visit http://127.0.0.1:8000. The Compose service uses demo mode, a non-root user, a loopback port binding and a named data volume. Stop with `docker compose down`. The Docker build and runtime were not verified in this environment.

## Choose a connection method

Use the interactive [launcher](../README.md#connect-your-own-providers) for temporary connections. It ignores .env, asks for keys at hidden prompts and limits the session to the routes you select. Gateway key digests, settings and request metadata persist in a local connected-*.sqlite file per ordered route configuration. Reusing that configuration reactivates its gateway keys. Revoke old gateway keys before changing accounts. Protect the data files.

## Explicit server configuration

For a repeatable installation, run the single-worker Uvicorn command in the source setup after defining QP_MODE=live and a strong QP_ADMIN in the server environment. Set QP_ROUTES to a JSON array of approved destinations. The following .env example uses placeholders. Replace the model ID and supply credentials privately before launching.

```dotenv
QP_ROUTES='[{"provider":"Ollama","model":"YOUR_LOCAL_MODEL","alias":"Local"},{"provider":"Custom","alias":"Lab","base_url":"http://127.0.0.1:8080/v1","model":"YOUR_LAB_MODEL","token_field":"max_tokens"}]'
```

- Use the preset names in [catalog.py](../backend/catalog.py) with exact casing. For example, OpenAI uses OPENAI_API_KEY and Anthropic uses ANTHROPIC_API_KEY. All cloud presets require the uppercased name plus _API_KEY. Local services can optionally use OLLAMA_API_KEY or LMSTUDIO_API_KEY.
- Custom reads QP_ plus the uppercase route alias plus _API_KEY. The example uses QP_LAB_API_KEY. Only HTTP loopback or HTTPS endpoints are allowed. Use the base URL without the final /chat/completions, credentials, query or fragment. The server sends a bearer token when configured. Endpoints are operator-controlled and must be trusted.
- For multiple keys on one route, add `"key_count":2` to the route object and supply both the regular key variable and the same name with suffix `_2`. For example, a Groq route reads `GROQ_API_KEY` and `GROQ_API_KEY_2`. A Custom alias Lab reads `QP_LAB_API_KEY` and `QP_LAB_API_KEY_2`. The default count is one. You may request up to eight distinct nonempty keys on the same route. Only configure credentials authorized for that model. Use the desktop form or this explicit configuration for rotation. The interactive terminal wizard uses one key.
- Choose max_tokens or max_completion_tokens for compatible models. Presets default to max_tokens except Groq and OpenAI. Anthropic uses its own Messages format with max_tokens. Multiple aliases have independent local budgets. A manual deployment should isolate the database when changing trust boundaries.
- The server does not discover destinations from incoming requests. An explicit QP_ROUTES list replaces legacy discovery. Restart after changes. A successful /health or /v1/models check does not verify an external account.

## Legacy Groq and Gemini environment setup

1. Copy .env.example to .env in the project root. Protect file permissions. Create a fresh random admin token locally with `python -c "import secrets;print(secrets.token_urlsafe(40))"`. Put it in QP_ADMIN. Set QP_MODE=live. Keep the admin token outside client source, URLs, logs and screenshots.
2. Set GROQ_API_KEY and GROQ_MODEL or GEMINI_API_KEY and GEMINI_MODEL using currently available text models in the corresponding provider account. Set both pairs only if you approve both providers for the same data and interchangeable text tasks. Changes require a restart. Omit a pair to leave it out. Check provider quotas, data terms, model suitability, billing and spending controls before sending live requests.
3. Start the single worker with the README command. Check /health for live mode and locked=true. Unlock using the admin token. Adjust local limits in Providers. Set maximum attempts to one if duplicate billing is a concern. Pin the provider alias if the prompt may only go to one service.
4. Create a gateway key for scripts. Copy the secret immediately, use it as a Bearer token and revoke the key when finished. The app retains only its digest and public prefix. Use a new key and revoke the old one for rotation. Switching to demo leaves stored live keys intact but inactive there.
5. Close the browser or lock the console after use. Keep the database private. Back it up with SQLite's backup API before upgrades. To restore, stop the worker and replace the database with a known compatible copy. After restoration review active keys and settings.

## Deployment boundary

This release targets one trusted operator on localhost. Do not expose an unlocked demo to the internet. For remote trials, prefer an authenticated private tunnel to loopback. Public deployment would require per-user authorization, ingress authentication, HTTPS, origin and host configuration, per-client limiting, auditing, secret management, retention policies and distributed quota coordination before adding replicas. Never put provider secrets in Vite environment variables. This server has a localhost host allowlist and does not enable cross-origin API access.
