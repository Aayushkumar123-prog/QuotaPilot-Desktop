import { useRef, useState } from "react";
import { ArrowRight, Check, Download, Plus, Trash2 } from "lucide-react";
import { api, enterDesk, type State } from "./Console";
import { Clipboard } from "./Clipboard";

export type DeskInfo = {
  version: string;
  providers: string[];
  updates: { status: string; enabled: boolean; busy: boolean };
};
type Route = {
  provider: string;
  key: string;
  extra: { id: number; value: string }[];
  model: string;
  base_url: string;
  id: number;
};
function blank(id: number, provider = "Ollama"): Route {
  return { provider, extra: [], key: "", model: "", base_url: "", id };
}
function local(r: Route) {
  return (
    r.provider === "Ollama" ||
    r.provider === "LMStudio" ||
    (r.provider === "Custom" &&
      /^https?:\/\/(localhost|127\.0\.0\.1)([:/]|$)/.test(r.base_url))
  );
}
function Entry({
  route: r,
  providers,
  onChange,
  remove,
  index,
  disabled,
}: {
  route: Route;
  providers: string[];
  onChange: (v: Route) => void;
  remove?: () => void;
  index: number;
  disabled: boolean;
}) {
  const sequence = useRef(0);
  const populated = [r.key, ...r.extra.map((k) => k.value)].filter(Boolean);
  const duplicate = new Set(populated).size !== populated.length;
  const [models, list] = useState<string[]>([]);
  const [note, tell] = useState("");
  const [busy, wait] = useState(false);
  const refresh = (changes: Partial<Route>) => {
    list([]);
    tell("");
    onChange({ ...r, ...changes, model: "" });
  };
  async function find() {
    wait(true);
    tell("Loading the first page of models…");
    try {
      const result = await api<{ models: string[] }>("/api/desktop/discover", {
        provider: r.provider,
        key: r.key,
        base_url: r.base_url,
      });
      list(result.models);
      tell(
        result.models.length + " found. Choose a text model or enter its ID.",
      );
    } catch (e) {
      tell((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <fieldset className="ds-route" disabled={disabled || busy}>
      <legend>Route {index + 1}</legend>
      <div className="ds-line">
        <label>
          Provider
          <select
            value={r.provider}
            onChange={(e) => refresh(blank(r.id, e.target.value))}
          >
            {providers.map((n) => (
              <option key={n} value={n}>
                {n === "LMStudio" ? "LM Studio" : n}
              </option>
            ))}
          </select>
        </label>
        {remove && (
          <button
            type="button"
            onClick={remove}
            aria-label={"Remove route " + (index + 1)}
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>
      {r.provider === "Custom" && (
        <label>
          Trusted base URL
          <input
            required
            type="url"
            placeholder="https://…/v1"
            value={r.base_url}
            autoComplete="off"
            onChange={(e) =>
              refresh({ base_url: e.target.value, key: "", extra: [] })
            }
          />
        </label>
      )}
      {local(r) && (
        <p>
          Start your local model server first. Check whether it forwards
          requests.
        </p>
      )}
      <label>
        Provider API key{local(r) ? " (optional)" : ""}
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          required={!local(r) || r.extra.length > 0}
          value={r.key}
          placeholder={
            local(r)
              ? "Leave empty for a local server without a key"
              : "Paste key for this session"
          }
          onChange={(e) => refresh({ key: e.target.value.trim() })}
        />
      </label>
      {r.extra.map((entry, i) => (
        <div className="ds-line ds-extra" key={entry.id}>
          <label>
            API key {i + 2} · {r.provider}
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              required
              value={entry.value}
              placeholder="Paste another key"
              onChange={(e) =>
                onChange({
                  ...r,
                  extra: r.extra.map((k) =>
                    k === entry ? { ...k, value: e.target.value.trim() } : k,
                  ),
                })
              }
            />
          </label>
          <button
            type="button"
            aria-label={"Remove API key " + (i + 2)}
            onClick={() =>
              onChange({ ...r, extra: r.extra.filter((k) => k !== entry) })
            }
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      {r.extra.length < 7 && (
        <button
          className="ds-add ds-more"
          type="button"
          onClick={() =>
            onChange({
              ...r,
              extra: [...r.extra, { id: ++sequence.current, value: "" }],
            })
          }
        >
          <Plus size={16} /> Add another key
        </button>
      )}
      {duplicate && (
        <p role="alert">
          This key is already on this route. Remove the duplicate or enter a
          different key.
        </p>
      )}
      {r.extra.length > 0 && (
        <p className="ds-info">
          Requests take turns across ready keys for this model. They share
          limits. Find models uses the first key.
        </p>
      )}
      <div className="ds-line">
        <label>
          Text model ID
          <input
            value={r.model}
            autoComplete="off"
            spellCheck={false}
            required
            maxLength={192}
            placeholder="Enter ID or find models"
            onChange={(e) => onChange({ ...r, model: e.target.value.trim() })}
          />
        </label>
        <button
          className="ds-find"
          type="button"
          disabled={
            (!local(r) && !r.key) || (r.provider === "Custom" && !r.base_url)
          }
          onClick={find}
        >
          {busy ? "Looking…" : "Find models"}
        </button>
      </div>
      {models.length > 0 && (
        <label>
          Available models
          <select
            value={models.includes(r.model) ? r.model : ""}
            onChange={(e) => onChange({ ...r, model: e.target.value })}
          >
            <option value="">Select a model</option>
            {models.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      )}
      <p role="status">{note}</p>
    </fieldset>
  );
}

function Editors() {
  const [tab, set] = useState("VS Code");
  const [key, issue] = useState("");
  const [note, say] = useState("");
  async function generate() {
    try {
      issue((await api<{ key: string }>("/api/keys", {})).key);
      say("Key ready. Copy it now. You can revoke it in API keys.");
    } catch (e) {
      say((e as Error).message);
    }
  }
  const open = tab === "OpenCode";
  return (
    <section className="ds-editors">
      <h3>Connect your editor</h3>
      <div className="ds-tabs">
        {["VS Code", "Cursor", "OpenCode"].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={tab === n}
            onClick={() => set(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <p>
        {open
          ? "Use Node 22+ and OpenCode v2. Extract at your project root, merging any existing config. Set QUOTAPILOT_KEY privately before launch. Ask OpenCode to call the quotapilot tool."
          : "Choose Extensions → Install from VSIX. Then run QuotaPilot: Set gateway key and QuotaPilot: Ask from the Command Palette."}
      </p>
      <a href={open ? "/QuotaPilot-OpenCode.zip" : "/QuotaPilot.vsix"} download>
        <Download size={16} />
        {open ? "OpenCode tool" : "Installable extension"}
      </a>
      <p>
        For text questions only. The editor uses the current gateway session on
        port 8000. Keep QuotaPilot open.
      </p>
      {key ? (
        <div className="ds-line">
          <span>Key created · shown once</span>
          <Clipboard label="Copy editor key" value={key} />
          <button
            type="button"
            onClick={() => {
              issue("");
              say("");
            }}
          >
            Clear
          </button>
        </div>
      ) : (
        <button type="button" className="ds-find" onClick={generate}>
          Create editor key
        </button>
      )}
      <p role="status">{note}</p>
      <a href="#keys">
        Manage API keys <ArrowRight size={14} />
      </a>
    </section>
  );
}

export function Desk({
  data,
  refresh,
}: {
  data: State;
  refresh: () => Promise<void>;
}) {
  const [routes, set] = useState([blank(1)]);
  const seq = useRef(1);
  const [consent, approve] = useState(false);
  const [busy, wait] = useState(false);
  const [note, tell] = useState("");
  const [edit, change] = useState(data.mode !== "live");
  const desk = data.desktop;
  if (!desk)
    return (
      <div className="desk-locked">
        Setup is available in QuotaPilot Desktop.{" "}
        <a href="#developer">Open Developer →</a>
      </div>
    );
  const live = data.mode === "live";
  const update = (next: Route[]) => {
    set(next);
    approve(false);
    tell("");
  };
  async function swap(connect: boolean) {
    if (busy || (connect && !consent)) return;
    wait(true);
    try {
      const r = await api<{ token: string }>(
        "/api/desktop/" + (connect ? "connect" : "disconnect"),
        connect
          ? {
              approved: consent,
              destinations: routes.map(
                ({ provider, key, model, base_url, extra }) => ({
                  additional_keys: extra.map((k) => k.value),
                  provider,
                  key,
                  model,
                  base_url,
                }),
              ),
            }
          : {},
      );
      enterDesk(r.token);
      update([blank(++seq.current)]);
      change(!connect);
      await refresh();
      tell(
        connect
          ? "Live session ready. Review daily limits before sending."
          : "Back in demo mode.",
      );
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (e) {
      tell((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function updates(body: object) {
    try {
      await api("/api/desktop/updates", body);
      await refresh();
    } catch (e) {
      tell((e as Error).message);
    }
  }
  return (
    <div className="desk">
      <div className="ds-primary">
        <div className="ds-line">
          <h3>{live ? "Connected routes" : "Choose your first route"}</h3>
          <span className="ds-badge">{live ? "Live" : "Demo"}</span>
        </div>
        {live && (
          <div className="ds-live">
            {data.providers.map((p) => (
              <div key={p.name}>
                <p>
                  <Check size={15} /> {p.name} · {p.model}
                </p>
                {p.key_stats && (
                  <div className="ds-slots">
                    {p.key_stats.map((k) => (
                      <span key={k.slot} data-paused={k.cooldown > 0}>
                        Key {k.slot} ·{" "}
                        {k.cooldown
                          ? k.cooldown + "s pause"
                          : k.attempts
                            ? "Ready"
                            : "Untested"}
                      </span>
                    ))}
                    <a href="#analytics">Key activity →</a>
                  </div>
                )}
              </div>
            ))}
            <a href="#planner">
              Set limits in Day planner <ArrowRight size={16} />
            </a>
            <div className="ds-line">
              {!edit && (
                <button type="button" onClick={() => change(true)}>
                  Replace routes
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => swap(false)}>
                Disconnect all
              </button>
            </div>
          </div>
        )}
        {edit && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void swap(true);
            }}
          >
            <p>
              {live ? "Saving will replace the whole session. " : ""}Keys stay
              in the running gateway until you disconnect or quit. Find models
              contacts only the chosen service.
            </p>
            {routes.map((r, i) => (
              <Entry
                key={r.id}
                route={r}
                providers={desk.providers}
                disabled={busy}
                index={i}
                onChange={(v) =>
                  update(routes.map((x) => (x.id === r.id ? v : x)))
                }
                remove={
                  routes.length > 1
                    ? () => update(routes.filter((x) => x.id !== r.id))
                    : undefined
                }
              />
            ))}
            <button
              className="ds-add"
              type="button"
              disabled={busy || routes.length >= 32}
              onClick={() => update([...routes, blank(++seq.current, "Groq")])}
            >
              <Plus size={17} /> Add another route
            </button>
            <label className="ds-confirm">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => approve(e.target.checked)}
                required
              />
              I approve these models and keys for the same messages, including
              retries. Live calls may cost money.
            </label>
            <div className="ds-line">
              <button
                disabled={
                  !consent ||
                  busy ||
                  routes.some(
                    (r) =>
                      new Set([r.key, ...r.extra.map((k) => k.value)]).size !==
                      r.extra.length + 1,
                  )
                }
                type="submit"
                className="btn primary"
              >
                {busy ? "Connecting…" : "Connect routes"}
                <ArrowRight size={16} />
              </button>
              {live ? (
                <button
                  type="button"
                  onClick={() => {
                    update([blank(++seq.current)]);
                    change(false);
                  }}
                >
                  Cancel
                </button>
              ) : (
                <a href="#console">Explore demo</a>
              )}
            </div>
          </form>
        )}
        <p role="status">{note}</p>
      </div>
      <div className="ds-side">
        <section className="ds-ticket">
          <div className="ds-line">
            <span>QP / DESKTOP</span>
            <span>v{desk.version}</span>
          </div>
          <h3>{live ? "Ready for takeoff" : "Take a test flight"}</h3>
          <p>
            {live
              ? "Preview the next route before you spend an attempt."
              : "Try a simulated request without connecting a provider."}
          </p>
          <a href="#playground">
            Open Playground <ArrowRight size={18} />
          </a>
        </section>
        <Editors
          key={data.mode + data.providers.map((x) => x.name + x.model).join()}
        />
        <section>
          <h3>Desktop updates</h3>
          <label className="ds-confirm">
            <input
              type="checkbox"
              checked={desk.updates.enabled}
              onChange={(e) => updates({ enabled: e.target.checked })}
            />
            Check GitHub daily and download verified updates. Install manually
            from Downloads.
          </label>
          <button
            type="button"
            className="ds-find"
            disabled={desk.updates.busy}
            onClick={() => updates({ check: true })}
          >
            Check and download now
          </button>
          <p role="status">{desk.updates.status}</p>
          <p>
            Closing the tab leaves the gateway running. Use the paper plane icon
            to reopen the cockpit or quit.
          </p>
        </section>
      </div>
    </div>
  );
}
