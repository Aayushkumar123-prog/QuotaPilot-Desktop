import { rules } from "./day";
import { Connections } from "./Connections";
import { Clipboard } from "./Clipboard";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Download,
  RefreshCw,
  Send,
  Terminal,
  KeyRound,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import { api, Inspect, send, type State } from "./Console";
import { offline } from "./Landing";
import {
  example,
  exampleFiles,
  languages,
  type Language,
  testMessage,
} from "./examples";
import { Fold } from "./air/Flight";

const local = "http://127.0.0.1:8000";
const origin =
  offline || !["127.0.0.1", "localhost"].includes(location.hostname)
    ? local
    : location.origin;
const windows = /Win/i.test(navigator.platform);
type Checkup = { locked: boolean; aliases: string[] };
function Source({ source }: { source: string }) {
  return (
    <section
      className="dev-pre"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: enable keyboard scrolling for the client example.
      tabIndex={0}
      aria-label="Client source code"
    >
      <code>
        {source
          .trimEnd()
          .split("\n")
          .map((line, i) => (
            <span key={String(i + 1)} className="dev-line" data-number={i + 1}>
              {line
                .split(
                  /("[^"]*"|'[^']*'|\b(?:const|import|from|with|as|if|await|def|throw|raise|set|curl|true|false)\b|\b\d+\b)/g,
                )
                .map((word, j) =>
                  j % 2 === 0 ? (
                    word
                  ) : (
                    <span
                      key={String(j + 1)}
                      className={
                        word[0] === '"' || word[0] === "'"
                          ? "dev-literal"
                          : "dev-keyword"
                      }
                    >
                      {word}
                    </span>
                  ),
                )}
              {"\n"}
            </span>
          ))}
      </code>
    </section>
  );
}
export function Developer({
  data,
  refresh,
}: {
  data: State;
  refresh: () => Promise<void>;
}) {
  const [language, choose] = useState<Language>("Python");
  const [model, pick] = useState("pilot-text");
  const [limit, cap] = useState(128);
  const [win, os] = useState(windows);
  const [check, set] = useState<Checkup>();
  const [error, fail] = useState("");
  const [retry, again] = useState(0);
  const [sending, busy] = useState(false);
  const [receipt, stamp] = useState<{
    id: string;
    provider?: string;
    message?: string;
  }>();
  const resultNode = useRef<HTMLElement>(null);
  useEffect(() => {
    if (receipt && !sending)
      resultNode.current?.scrollIntoView({ block: "nearest" });
  }, [receipt, sending]);
  const [approve, allow] = useState(false);
  const [lockedPreview, previewKey] = useState(false);
  const live = data.mode === "live";
  const auth = check?.locked || lockedPreview || live || (!offline && !check);
  const ready = check?.aliases.includes(model);
  const trace = data.history.find((t) => t.id === receipt?.id);
  const found = data.providers.find((p) => p.name.toLowerCase() === model);
  const launch = win ? "py -3.12 start.py" : "python3.12 start.py";
  const filename = exampleFiles[language];
  const run =
    {
      Python: win ? "py -3.12 " : "python3.12 ",
      "Node.js": "node ",
      cURL: "sh ",
      PowerShell: "./",
    }[language] + filename;
  const code = example(language, origin, model, limit, data.mode, auth);
  const status = offline
    ? "Offline demo"
    : error
      ? "Check connection"
      : !check
        ? "Checking gateway"
        : live
          ? "Live · billable"
          : "Demo gateway";
  useEffect(() => {
    let valid = true;
    set(undefined);
    fail("");
    allow(false);
    if (offline) {
      set({
        locked: false,
        aliases: [
          "pilot-text",
          ...data.providers.map((p) => p.name.toLowerCase()),
        ],
      });
      return;
    }
    Promise.all([
      api<{ mode: string; locked: boolean }>("/health"),
      api<{ data: { id: string }[] }>("/v1/models"),
    ])
      .then(([health, models]) => {
        if (!valid) return;
        if (health.mode !== data.mode)
          throw Error("Gateway mode changed. Refresh the page.");
        const aliases = models.data.map((m) => m.id);
        if (!aliases.includes("pilot-text"))
          throw Error("Model list incomplete. Check the gateway.");
        set({ locked: health.locked, aliases });
      })
      .catch(() => {
        if (valid)
          fail(
            "Could not verify the gateway. Check the local server and your session.",
          );
      });
    return () => {
      valid = false;
    };
  }, [data.mode, retry]);
  function download() {
    const url = URL.createObjectURL(
      new Blob([code], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.download = filename;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  async function test() {
    if (sending || !ready || (live && !approve)) return;
    busy(true);
    stamp(undefined);
    allow(false);
    try {
      const result = await send(testMessage, model, limit, data.mode);
      stamp({ id: result.id, provider: result.provider });
    } catch (e) {
      const err = e as Error & { rid?: string };
      stamp({ id: err.rid ?? "", message: err.message });
    } finally {
      await refresh();
      busy(false);
    }
  }
  return (
    <div className="dev-station">
      <div className="dev-left">
        <section className="dev-block">
          <div className="dev-title">
            <span>01</span>
            <h2>{offline ? "Start locally" : "Connection"}</h2>
          </div>
          {offline ? (
            <>
              <p>
                Extract the ZIP and run Python 3.12 from the{" "}
                <code>quotapilot</code> folder.
              </p>
              <div className="dev-os">
                {[true, false].map((w) => (
                  <button
                    key={String(w)}
                    type="button"
                    aria-pressed={win === w}
                    onClick={() => os(w)}
                  >
                    {w ? "Windows" : "macOS / Linux"}
                  </button>
                ))}
              </div>
              <div className="dev-command">
                <code>{launch}</code>
                <Clipboard label="Copy launch command" value={launch} />
              </div>
              <p className="dev-note">
                First launch needs internet to install packages. No key
                required.
              </p>
              <a
                className="dev-external"
                href={local + "/#developer"}
                target="_blank"
                rel="noreferrer"
              >
                Open local gateway <ArrowUpRight size={14} />
              </a>
            </>
          ) : (
            <>
              <p>
                {live
                  ? "Live requests may incur provider charges."
                  : "The local gateway uses simulated providers."}
              </p>
              <div className="dev-command">
                <code>{origin}/v1</code>
                <Clipboard label="Copy base URL" value={origin + "/v1"} />
              </div>
              <div className="dev-probe">
                <span>
                  {check
                    ? check.aliases.length + " aliases verified"
                    : error
                      ? "Check failed"
                      : "Checking…"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    again(retry + 1);
                    void refresh();
                  }}
                >
                  <RefreshCw size={14} /> Check again
                </button>
              </div>
              {error && <p role="alert">{error}</p>}
            </>
          )}
          {data.desktop ? (
            <a className="dev-external" href="#setup">
              Connect providers & editors <ArrowRight size={15} />
            </a>
          ) : (
            <Connections launch={launch} />
          )}
        </section>
        <section className="dev-block">
          <div className="dev-title">
            <span>02</span>
            <h2>Choose a route</h2>
          </div>
          <div className="dev-controls">
            <label>
              Model alias
              <select
                disabled={sending}
                value={model}
                onChange={(e) => {
                  pick(e.target.value);
                  allow(false);
                  stamp(undefined);
                }}
              >
                {[
                  "pilot-text",
                  ...data.providers.map((p) => p.name.toLowerCase()),
                ].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Max tokens
              <select
                disabled={sending}
                value={limit}
                onChange={(e) => {
                  cap(Number(e.target.value));
                  allow(false);
                  stamp(undefined);
                }}
              >
                {[32, 64, 128, 256, 512, 1024, 2048, 4096].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="dev-note">
            {found
              ? found.eligible
                ? "Pinned to " + found.name + ". No automatic failover."
                : found.name + " is unavailable. " + found.reason + "."
              : "Automatic routing · " +
                data.policy.priority +
                " · up to " +
                data.policy.attempts +
                " attempts"}
          </p>
          {data.day && (
            <a className="dev-external" href="#planner">
              Day planner · {rules[data.day.plan.rule][0]}{" "}
              <ArrowRight size={15} />
            </a>
          )}
        </section>
        <section className="dev-block">
          <div className="dev-title">
            <span>03</span>
            <h2>First flight</h2>
          </div>
          <p>
            {offline
              ? "Simulate a request in this tab."
              : "Test this route and inspect the result."}
          </p>
          {live && (
            <label className="dev-consent">
              <input
                type="checkbox"
                checked={approve}
                onChange={(e) => allow(e.target.checked)}
              />
              I agree to send one potentially billable request.
            </label>
          )}
          <button
            type="button"
            className="dev-send"
            onClick={test}
            disabled={!ready || sending || (live && !approve)}
          >
            <Send size={16} />
            {sending
              ? "Routing…"
              : offline
                ? "Simulate request"
                : live
                  ? "Send live request"
                  : "Send demo request"}
          </button>
          <a className="dev-open" href="#playground">
            Playground <ChevronRight size={15} />
          </a>
        </section>
        {receipt && (
          <section ref={resultNode} className="dev-receipt" aria-live="polite">
            <div className="dev-plane">
              <Fold />
            </div>
            <b>
              {receipt.message
                ? "Request failed"
                : "Delivered via " + receipt.provider}
            </b>
            <p>
              {receipt.message ||
                (offline ? "Simulated" : "Gateway") +
                  " · HTTP 200" +
                  (trace ? " · " + trace.ms + " ms" : "")}
            </p>
            {!!receipt.id && (
              <div className="dev-command">
                <code>{receipt.id}</code>
                <Clipboard label="Copy request ID" value={receipt.id} />
              </div>
            )}
            {trace && (
              <details>
                <summary>Inspect routing decision</summary>
                <Inspect trace={trace} />
              </details>
            )}
            <a className="dev-external" href="#requests">
              Request history <ArrowRight size={15} />
            </a>
          </section>
        )}
      </div>
      <section className="dev-right">
        <div className="dev-terminal">
          <div className="dev-filename">
            <span>
              <Terminal size={18} />
              {filename}
            </span>
            <span className="dev-signal">
              <i />
              {status}
            </span>
          </div>
          <div className="dev-tabs">
            {languages.map((name) => (
              <button
                type="button"
                aria-pressed={language === name}
                key={name}
                onClick={() => choose(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <Source key={language} source={code} />
          <div className="dev-bottom">
            <Clipboard label="Copy client code" value={code} />
            <button type="button" onClick={download}>
              <Download size={15} />
              Download
            </button>
          </div>
        </div>
        <div className="dev-run">
          <b>Run the downloaded file</b>
          <div className="dev-command">
            <code>{run}</code>
            <Clipboard label="Copy run command" value={run} />
          </div>
          <p className="dev-note">
            {language === "cURL"
              ? "Use a POSIX shell. Look for X-Request-ID in the response headers."
              : (language === "Node.js" ? "Use Node.js 24. " : "") +
                "The example prints the request ID and provider. The response text is available in " +
                (language === "PowerShell" ? "$reply." : "reply.")}
          </p>
          {(offline || (check && !check.locked && !live)) && (
            <label className="dev-consent">
              <input
                type="checkbox"
                checked={lockedPreview}
                onChange={(e) => previewKey(e.target.checked)}
              />
              Read the gateway key from the environment
            </label>
          )}
          {auth && (
            <p className="dev-note">
              <KeyRound size={13} /> Set <code>QP_GATEWAY_KEY</code> in your app
              environment. Use a gateway key from{" "}
              {offline ? "the local console" : <a href="#keys">API keys</a>}.
              Keep admin and provider secrets on the server.
            </p>
          )}
          {live && (
            <p className="dev-note">
              To permit the billable example, set <code>QP_ALLOW_LIVE=yes</code>{" "}
              in your terminal.
            </p>
          )}
          <a href="#docs" className="dev-external">
            Read the flight manual <ArrowUpRight size={14} />
          </a>
        </div>
      </section>
    </div>
  );
}
