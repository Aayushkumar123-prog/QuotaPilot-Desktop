# Architecture

One FastAPI worker serves the bundled client and owns admission. It opens short SQLite connections for metadata. No provider client is available to the browser. A demo process instantiates only the synthetic adapters. A live process requires an admin token and a configured provider.

```mermaid
flowchart TD
    Client[Client] --> Auth[Validate and authenticate]
    Auth --> Rank[Filter and score]
    Rank -->|eligible| Reserve[Reserve under lock]
    Rank -->|unavailable| Wait{Short wait requested?}
    Wait -->|once if feasible| Rank
    Wait -->|otherwise| Fail[429 or 503]
    Reserve --> Dispatch[Call outside lock]
    Dispatch --> Ledger[Reconcile usage and health]
    Ledger -->|transient and alternative left| Rank
    Ledger -->|terminal| Trace[Save metadata]
    Fail --> Trace
    Trace --> Return[Return result or error]
```

## Daily admission

Under the routing lock, the gateway filters on the configured tier, daily cap and reserve. Free first and Block paid compare tier before the existing weighted score. Block paid excludes paid and unknown tiers. Local only accepts loopback adapters. Eligible routes within each tier still compete on the score. Every retry repeats these checks. A dry run returns the same decision before any debit.

[Migration 002](../backend/migrations/002.sql) adds daily counters by mode, UTC day and pool plus one plan per mode. An attempt commits to SQLite before the provider call. If the process stops between commit and dispatch it may count an extra attempt. The single worker keeps a matching in-memory tally and reloads it on startup and date changes.

For the batch estimate, let F be remaining free capacity and R its protected part. Up to min(important, F) important attempts fit. Routine work is limited to the smaller of F minus R and F minus the important allocation. Run that routine allocation first. The draft action only raises reserves and never changes the chosen routing rule. Pace extrapolates the mean interval since the first attempt today after three observations spanning one minute. It hides estimates after an hour of inactivity.

## Admission

A local fixed window starts when the process starts. Each configured provider has one operator-approved model. Local default ceilings (20 requests and 12,000 tokens for the first lane, incremented by 6 and 4,000 thereafter) are examples only. Set your own lower limits. Server timestamps use UTC Unix seconds. Durations and windows use a monotonic clock.

1. Estimate five overhead tokens per message plus the UTF-8 byte count divided by three rounded up per message, then add the entire requested output limit. This is an estimate, especially for code, multilingual text and reasoning models.
2. Skip disabled providers, mismatched aliases, previously attempted route and key combinations, cooldowns, exhausted hints and local shortfalls. A pinned alias never switches providers.
3. Calculate headroom as the smaller remaining fraction of request and token capacity. With at least three reservations in the last 60 seconds, estimate seconds to exhaustion as the smaller of remaining requests divided by the request rate and remaining tokens divided by the token rate. The sampling period starts at the oldest retained reservation and has a floor of one second. The forecast uses observed usage when available. Confidence is low below eight samples and medium otherwise. It is a sample-count label.
4. Forecast safety is min(1, time to depletion / seconds to reset), default 0.5. Speed is 500 / (500 + smoothed milliseconds). Use a 30% update with 500 ms initial live prior or the demo delay. Reliability is (successful attempts + 2) / (attempts + 2).
5. Apply weights below and multiply by 0.85 for live lanes without current reports. Rank descending after rounding to five decimals, then alphabetical name. Latency and failure history reset on restart.

| Policy | Headroom | Safety | Speed | Reliability |
|---|---:|---:|---:|---:|
| Balanced | 40% | 25% | 20% | 15% |
| Capacity | 55% | 30% | 5% | 10% |
| Latency | 15% | 10% | 65% | 10% |

The lock covers both selection and reservation. Never hold it during dispatch. Reconcile usage against the original local window only. Failures and missing usage retain the estimate. Actual use may exceed the estimate. No partial response is retried. After transient HTTP 408, 429, 500, 502, 503, 504 or mapped transport errors, retry an eligible untried route and key combination after 35 ms times 2 to the attempt index plus 0–20 ms jitter. Default two attempts, maximum three. An interrupted upstream request could still be billed. Cooldown lasts at least three seconds, at least 30 after three consecutive errors and at least 60 on 401/403. Honor longer Retry-After seconds or dates by excluding the affected destination. A 429 or 403 also pauses every alias at the same endpoint. A 403 stops retries. A 401 pauses the credential for 60 seconds and allows another slot only on the same route when no backoff is specified. Key selection and cursor advancement share the reservation lock. Previews and manual pins leave the cursor unchanged. The next request after cooldown can try again.

## Provenance and storage

- Configured budgets are operator ceilings. Estimated capacity subtracts local reservations. Simulated mode is separate. Unknown upstream quota leaves a conservative local bound and a score penalty.
- Groq reports are scoped to the configured account/model response. Request hints use RPD and token hints use TPM. They never overwrite local per-minute ceilings. Apply the lower active bound, subtract new reservations conservatively and expire hints on reset or after ten seconds without usable timing. The UI exposes raw reported values, timestamps and expiration. Gemini upstream remaining is unknown. Shared provider pools and traffic outside this process can make any hint stale.
- [Migration 001](../backend/migrations/001.sql) sets up the initial schema. Migrations execute in numeric order inside transactions using SQLite user_version. The traces table stores mode, ID, creation epoch and JSON containing redacted attempts and outcome. Its mode/time index supports history. Settings holds a policy per mode. Access keys hold mode, issue epoch, public prefix and SHA-256 digest of a random bearer token. No prompt, output or upstream error body is stored. Quota windows are memory only. Traces persist until removed by the operator.

## Lab and preview

The TypeScript laboratory precomputes 60 seconds of arrivals with an LCG seed, 1–3 unit jobs and per-provider 0–30 ms jitter. Every strategy starts with identical capacities, conditions and jobs. Resets occur on the configured interval. Bursts cover seconds 20–29. Groq incidents cover seconds 12–35. A rate limit signals an eight-second cooldown and an outage a five-second cooldown for the proactive policy. Only accepted jobs spend simulated capacity. Rejections consume attempt time. Retries occur in the same virtual second. No wall-clock concurrency, tokenization or billing is modeled.

Round robin tries the next provider once. Reactive starts from the first provider and tries each until success. QuotaPilot filters known shortfalls and cooldowns, then uses balanced weights, current-window burn rate, configured latency and equal reliability prior. All strategies can attempt at most three providers. Success divides deliveries by all arrivals. Latency percentiles are nearest-rank over delivered jobs including retries. Used divides spent units by total available units across all windows, including outage capacity. The JSON export contains settings, totals, per-provider deliveries and per-second series.

The paper plane and route ticket share an illustrative scenario that selects the largest displayed quota among available providers. The screen uses three canvas layers and an SVG aircraft. Scroll position selects a chapter and a frame of an original, locally bundled WebM. The offline HTML includes the same UI and lab plus a smaller, in-memory route model using current-window estimates and deterministic provider delays. It omits provider calls, retry failures, secrets, key administration and disk storage.

## Cockpit

The route chart reads the same history as the overview. The operator can replay movement without resending any request. Each aircraft opens the corresponding request trace. The most recent three per provider appear on the map. Their positions are illustrative. The full gateway polls for summary changes, while the standalone file uses local in-memory simulation. The landing page, gateway and simulation lab maintain separate state.
