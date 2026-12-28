import { Race } from "./Excursions";
import { useState } from "react";
import { Play, Download, RotateCcw } from "lucide-react";
import { compare, defaults, names } from "./simulation";
export function Lab({ race = false }: { race?: boolean } = {}) {
  const [cfg, set] = useState(defaults),
    [run, save] = useState(() => ({
      cfg: defaults,
      rows: compare(defaults),
      id: 0,
    })),
    [active, select] = useState(0);
  const [play, start] = useState(false);
  const [hover, show] = useState(24);
  const result = run.rows[active],
    point = result.points[hover],
    max = Math.max(...result.points.map((p) => p.ok + p.lost));
  function execute(c = cfg) {
    start(false);
    show(59);
    save({ cfg: c, rows: compare(c), id: run.id + 1 });
  }
  function field(
    title: string,
    n: number,
    change: (n: number) => void,
    min = 1,
    max = 500,
  ) {
    return (
      <label>
        {title}
        <input
          type="number"
          required
          min={min}
          max={max}
          value={n || ""}
          onChange={(e) => change(+e.target.value)}
        />
      </label>
    );
  }
  return (
    <>
      {race && (
        <Race
          rows={run.rows}
          second={hover}
          seek={show}
          play={play}
          start={start}
          active={active}
          select={select}
        />
      )}
      <div className="lab">
        <form
          className="labcontrols"
          onSubmit={(e) => {
            e.preventDefault();
            execute();
          }}
        >
          <div className="between">
            <h3>Workload</h3>
            <button
              type="button"
              onClick={() => {
                set(defaults);
                execute(defaults);
                select(0);
              }}
            >
              <RotateCcw size={14} />
              Reset
            </button>
          </div>
          <div className="cols">
            {field(
              "Requests / s",
              cfg.rate,
              (rate) => set({ ...cfg, rate }),
              1,
              40,
            )}
            {field(
              "Burst ×",
              cfg.burst,
              (burst) => set({ ...cfg, burst }),
              1,
              10,
            )}
            {field(
              "Seed",
              cfg.seed,
              (seed) => set({ ...cfg, seed }),
              1,
              999999,
            )}
            <label>
              Reset every
              <select
                value={cfg.reset}
                onChange={(e) => set({ ...cfg, reset: +e.target.value })}
              >
                {[10, 15, 20, 30, 60].map((t) => (
                  <option key={t} value={t}>
                    {t}s
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Groq incident · 12–36s
            <select
              value={cfg.incident}
              onChange={(e) => set({ ...cfg, incident: e.target.value })}
            >
              {["Outage", "Rate limit", "None"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <div className="micro">Capacity / window · latency</div>
          {names.map((n, i) => (
            <div className="cols" key={n}>
              {field(
                n,
                cfg.capacity[i],
                (x) =>
                  set({
                    ...cfg,
                    capacity: cfg.capacity.map((v, j) => (j === i ? x : v)),
                  }),
                1,
                5000,
              )}
              {field(
                n + " ms",
                cfg.latency[i],
                (x) =>
                  set({
                    ...cfg,
                    latency: cfg.latency.map((v, j) => (j === i ? x : v)),
                  }),
                1,
                3000,
              )}
            </div>
          ))}
          <button type="submit" className="btn primary">
            <Play size={15} /> Run simulation
          </button>
        </form>
        <div className="readout">
          <div className="between">
            <span className="micro" aria-live="polite">
              {JSON.stringify(cfg) !== JSON.stringify(run.cfg)
                ? "Changes pending"
                : "Run " +
                  String(run.id + 1).padStart(2, "0") +
                  " / Seed " +
                  run.cfg.seed}{" "}
              · {result.total} requests
            </span>
            <a
              download="quotapilot-run.json"
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(run, null, 2))
              }
            >
              <Download size={15} /> Export
            </a>
          </div>
          <div className="tabs">
            {run.rows.map((r, i) => (
              <button
                type="button"
                key={r.name}
                aria-pressed={active === i}
                onClick={() => select(i)}
              >
                {r.name}
              </button>
            ))}
          </div>
          <div className="between">
            <div>
              <strong className="big">{result.rate}%</strong>
              <p>Successfully routed</p>
            </div>
            <div className="readlegend">
              <span>● Delivered {result.success}</span>
              <span className="orange">● Rejected {result.rejected}</span>
            </div>
          </div>
          <div className="bars" key={run.id + "-" + active}>
            <input
              type="range"
              aria-label="Inspect second"
              min="0"
              max="59"
              value={hover}
              aria-valuetext={
                hover + "s, " + point.ok + " delivered, " + point.lost + " lost"
              }
              onChange={(e) => {
                start(false);
                show(+e.target.value);
              }}
            />
            {result.points.map((p, i) => (
              <div
                key={"time-" + String(i)}
                className={i === hover ? "hot" : ""}
                style={{ animationDelay: i * 6 + "ms" }}
              >
                <i style={{ height: (100 * p.lost) / max + "%" }} />
                <b style={{ height: (100 * p.ok) / max + "%" }} />
              </div>
            ))}
          </div>
          <div className="between micro">
            <span>0s</span>
            <span>
              +{hover}s · {point.ok} delivered / {point.lost} lost
            </span>
            <span>60s</span>
          </div>
          <section
            // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need to scroll wide tables on narrow displays.
            tabIndex={0}
            className="tablewrap"
            aria-label="Simulation results table"
          >
            <table>
              <thead>
                <tr>
                  <th>Strategy</th>
                  <th>Success</th>
                  <th>Lost</th>
                  <th>Calls</th>
                  <th>Retries</th>
                  <th>p50</th>
                  <th>p95</th>
                  <th>Used</th>
                </tr>
              </thead>
              <tbody>
                {run.rows.map((r, i) => (
                  <tr key={r.name} className={i === active ? "accent" : ""}>
                    <td>{r.name}</td>
                    <td>{r.rate}%</td>
                    <td>{r.rejected}</td>
                    <td>{r.calls}</td>
                    <td>{r.retries}</td>
                    <td>{r.p50 ?? "–"}</td>
                    <td>{r.p95 ?? "–"}</td>
                    <td>{r.utilization}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <p>
            {names.map((n, i) => n + " " + result.byProvider[i]).join("  /  ")}{" "}
            · requests delivered
          </p>
          <details>
            <summary>How the comparison works</summary>
            <p>
              Same 60 seconds, budgets and seeded traffic. The burst runs from
              20s to 30s. Each accepted request costs 1–3 simulated units.
              Success uses all arrivals. Used measures units consumed across all
              windows. Latency percentiles include retries on successful
              requests, in ms. Calls count attempts, retries count extra
              attempts.
            </p>
            <p>
              Round robin rotates once per arrival. Reactive tries providers in
              order. QuotaPilot ranks headroom, burn rate and speed, skipping
              known shortfalls and cooling down on errors. All strategies have a
              ceiling of three attempts. Try low traffic with no incident to
              compare latency.
            </p>
          </details>
        </div>
      </div>
    </>
  );
}
