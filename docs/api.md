# HTTP API v1

Base URL http://127.0.0.1:8000. The server exposes an OpenAPI schema at /openapi.json. Management endpoints require an administrator when QP_ADMIN is set. Chat and models accept an admin or gateway key. Supply Authorization with the Bearer scheme. A default local demo allows anonymous calls. Never put a secret in a URL.

## First request

```sh
curl -i http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Prefer: wait=2" \
  -d '{"model":"pilot-text","messages":[{"role":"user","content":"Hello"}],"max_tokens":128}'
```

In PowerShell

```powershell
$body = @{model='pilot-text';messages=@(@{role='user';content='Hello'});max_tokens=128} | ConvertTo-Json -Depth 4
Invoke-RestMethod -Uri http://127.0.0.1:8000/v1/chat/completions -Method Post -ContentType application/json -Body $body
```

| Route | Contract |
|---|---|
| GET /health | Public process status, mode and admin-lock flag. No upstream probe. |
| GET /v1/models | OpenAI-style list of configured text aliases. pilot-text allows the approved pool. Lowercase provider aliases pin a lane. |
| POST /v1/chat/completions | JSON with model, messages, optional max_tokens (default 256) and optional stream=false and workload (routine or important). Returns id, created, model, choices, usage, mode and provider. Usage can be null. |
| GET /api/flights | Active routing attempts or updates since a cursor. Same authorization as /api/state. |
| GET /api/state | Current provider lanes, day, policy, public key prefixes, newest 50 traces. |
| GET /api/requests?offset=0&limit=50 | Newest first. Offset 0–10,000,000. Limit 1–100. Filter by ID on the client. |
| POST /api/route-preview | Management access. Same body as chat. Returns rule, workload, estimate, selected alias or null and candidate decisions. No dispatch, reservation or history entry. |
| PUT /api/day | Management access. Replace the complete day.plan object, keeping all pool names. Returns the updated day object. |
| PUT /api/settings | Send the entire policy from state. Each provider requires enabled, rpm 1–10,000 and tpm 1–10,000,000 for explicit configuration. Priority is Balanced, Capacity or Latency. Attempts 1–3. |
| POST /api/keys | Send {} as JSON. Returns 201 with key shown once. Up to 20 per mode. |
| DELETE /api/keys/{id} | Revoke by public prefix. Idempotent. |

Example policy for demo mode

```json
{"providers":{"Groq":{"enabled":true,"rpm":20,"tpm":12000},"Gemini":{"enabled":true,"rpm":26,"tpm":16000},"Cerebras":{"enabled":true,"rpm":32,"tpm":20000}},"priority":"Balanced","attempts":2}
```

Requests require Content-Length, a JSON body of at most 64 KiB and 1–32 messages. Each message has role system, assistant or user and text content of length 1–16,000. Use 1–4,096 max_tokens. Unsupported fields, tools, streaming, image parts, functions and sampling options are rejected. No other OpenAI endpoints are implemented.

### Select a provider key

On a keyed route, requests to `/api/route-preview` and `/v1/chat/completions` can specify a one-based integer `key_slot`, for example `"model":"groq","key_slot":2`. This pins the request to one key without retries. Missing slots, keyless routes and pins with `pilot-text` return 422. Omit the field for automatic rotation. The preview, completion and individual trace attempts include `key_slot` (null for a keyless route). No key value is returned. The administrator state lists session `key_stats` per route with slot, attempts, failures, tokens, last_status and cooldown in seconds. Token totals include only reported usage.

The optional Prefer header accepts wait=0 through wait=5. If all eligible lanes are temporarily blocked and the suggested delay fits, the server waits once before the first dispatch, rechecks credentials and re-evaluates capacity. This occupies one of 16 slots. It creates no durable job. The browser sends X-QP-Mode to reject stale mode changes.

The application returns X-Request-ID and includes the ID in handled errors, for example

```json
{"error":{"message":"Capacity unavailable","type":"gateway_error","code":429},"request_id":"qp-example"}
```

400 means rejected upstream input, 401 invalid credentials, 403 denied origin, 404 unknown alias, 409 key cap or stale mode, 413 size or framing, 415 wrong content type, 422 invalid fields, 429 budget or cooldown, 502 upstream failure, 503 no route or concurrency saturation. Follow Retry-After for 429 or 503. Invalid input and auth failures do not trigger blind upstream retries. Request IDs correlate metadata and do not deduplicate calls.


## Flight updates

Call `GET /api/flights` for the active snapshot, then `GET /api/flights?after=N&wait=true` using the previous cursor. A long poll returns on the next update or after eight seconds. This endpoint shares admin authentication with the other management routes. In demo mode without an admin token it is available on the local gateway.

Each response contains a cursor, a reset flag and a list of updates. Replace active flights on reset. Otherwise merge by request ID in sequence order. Each update contains only the generated ID, sequence, provider steps with status and milliseconds, and final status and duration. Null status means the request is in progress. A status of 499 marks an interrupted execution in the feed. Completed requests are recorded in history. A rejection before entering the routing engine has no flight.

The last 384 updates live in memory on the local worker. Stale cursors trigger a fresh snapshot. The cockpit shows up to 12 aircraft together and retains the latest 50 recorded requests in the tracker. After a restart or a long disconnection use history for completed work. The offline preview mirrors events in memory without contacting the server.


## Daily controls

Read `GET /api/state` and edit `day.plan`. Send only that object to `PUT /api/day`. For example, the default demo accepts this plan.

```json
{
  "rule": "no_paid",
  "pools": {
    "Groq": {"tier":"free","cap":100,"reserve":15},
    "Gemini": {"tier":"free","cap":60,"reserve":5},
    "Cerebras": {"tier":"paid","cap":0,"reserve":0}
  }
}
```

Rules are `standard`, `free_first`, `no_paid` and `local_only`. A tier is `free`, `paid`, `unknown` or a server-detected `local`. Each cap is an integer from 0 to 10,000,000. Zero disables the cap except for free pools, which require a positive cap. The reserve ranges from zero through cap. The optional X-QP-Mode header guards against changing modes while editing.

The day object includes members mapping aliases to shared pools, usage by pool (used, first and last), and the server clock and reset as Unix seconds. Missing usage means zero. Editing caps does not clear prior use. Candidate day_left is null for uncapped pools. The protected field gives remaining reserved capacity just before an attempt.

Requests default to `"workload":"routine"`. Send `"workload":"important"` to use protected slots. On a locked gateway only the administrator can do this. Ordinary application keys receive 403 for important requests. Keep admin credentials out of app code. A daily capacity block returns 429 with a retry delay when no alternative is available. A rule excluding every route returns 503. A preview is a snapshot and an actual send rechecks capacity.
