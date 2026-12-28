import { CompassDial } from "./Excursions";

import {
  Clock3,
  Check,
  Timer,
  Gauge,
  ShieldCheck,
  MailOpen,
  ArrowRight,
  KeyRound,
} from "lucide-react";
import type { State, Trace } from "./Console";
import { Fold } from "./air/Flight";

const guide: Record<string, [string, string]> = {
  map: ["01", "Select a plane to see why its request took that route."],
  analytics: ["02", "Compare the percentage remaining on each route."],
  requests: ["03", "Drag along the ridge to inspect a request."],
  playground: [
    "04",
    "Choose a destination or let the gateway route your message.",
  ],
  simulator: ["05", "Compare three strategies on the same minute of traffic."],
  providers: ["06", "Choose available routes and set their local limits."],
  settings: ["07", "Choose what matters most when a request takes off."],
  keys: ["08", "Issue and revoke credentials for the local gateway."],
  setup: ["12", "Choose the AI services this computer can use."],
  planner: ["11", "Set daily limits and keep requests for important work."],
  developer: ["10", "Connect your app, test a route and inspect the result."],
  docs: ["09", "Set up the gateway and send your first request."],
  console: ["00", "Connect to the local gateway to open the flight deck."],
};
export function PageIntro({ page, title }: { page: string; title: string }) {
  return (
    <div>
      <span className="sheet-no">QP &nbsp; / &nbsp; {guide[page]?.[0]}</span>
      <h1>{title}</h1>
      {page !== "console" && <p>{guide[page]?.[1]}</p>}
    </div>
  );
}
export function Capacity({
  p,
  max,
}: {
  p: State["providers"][number];
  max: State["policy"]["providers"][string];
}) {
  const pct = Math.round(p.headroom * 100);
  return (
    <article
      className={"forecast limits" + (!p.eligible ? " unavailable" : "")}
    >
      <div className="between">
        <h3>{p.name}</h3>
        <small className="indicator">
          <i />
          {p.eligible ? "Available" : p.reason}
        </small>
      </div>
      <div className="dial-wrap">
        <svg aria-hidden="true" viewBox="0 0 220 134">
          <path
            d="M20 111A90 90 0 0 1 200 111"
            pathLength="100"
            className="base-ring"
          />
          <path
            d="M20 111A90 90 0 0 1 200 111"
            pathLength="100"
            className="sweep"
            strokeDasharray={pct + " 100"}
          />
          {Array.from({ length: 41 }, (_, i) => {
            const a = i * 4.5 - 90;
            return (
              <path
                d={"M110 34v" + (i % 5 === 0 ? "9" : "4")}
                stroke="var(--muted)"
                key={a}
                transform={"rotate(" + a + " 110 111)"}
              />
            );
          })}
          <text x="110" y="99" textAnchor="middle">
            {pct}%
          </text>
          <text x="110" y="120" textAnchor="middle">
            QUOTA LEFT
          </text>
        </svg>
      </div>
      {[
        [p.requests, max.rpm, "Requests"],
        [p.tokens, max.tpm, "Tokens"],
      ].map(([v, capacity, label]) => (
        <div key={label} className="balance">
          <div className="between">
            <span>{label}</span>
            <span>
              <strong>{Number(v).toLocaleString("en-US")}</strong> /{" "}
              {Number(capacity).toLocaleString("en-US")}
            </span>
          </div>
          <div className="rail">
            <i
              style={{
                width:
                  Math.min(100, (Number(v) * 100) / Number(capacity)) + "%",
              }}
            />
          </div>
        </div>
      ))}
      <div className="limit-note">
        <Clock3 size={16} />
        {p.eta === null
          ? "Waiting for usage data"
          : p.eta < p.reset
            ? "Limit in " + p.eta + "s"
            : "Within budget this window"}
      </div>
      <details>
        <summary>Forecast details</summary>
        <p>
          {p.quota} · {p.confidence} confidence ·{" "}
          {p.eta === null ? "Estimate pending" : p.eta + "s to limit"} ·
          upstream {p.upstream}
        </p>
        {Object.values(p.reports).map((r) => (
          <p key={r.scope}>
            {r.scope} · {r.remaining} left · hint expires in {r.expires_in}s
          </p>
        ))}
      </details>
    </article>
  );
}
export function Timeline() {
  return (
    <section className="empty-log panel">
      <div className="empty-plane">
        <Fold />
      </div>
      <div>
        <h3>No requests yet</h3>
        <p>
          Try a message in the Playground to see how the gateway selects a
          provider.
        </p>
        <a href="#playground">
          Open Playground <ArrowRight size={16} />
        </a>
      </div>
    </section>
  );
}
export function Weights({ priority }: { priority: string }) {
  const values =
    priority === "Balanced"
      ? [40, 25, 20, 15]
      : priority === "Latency"
        ? [15, 10, 65, 10]
        : [55, 30, 5, 10];
  return (
    <div className="weights">
      <CompassDial values={values} />
      <h3>How routes are scored</h3>
      <div className="segments">
        {values.map((v, i) => (
          <div
            key={["room", "future", "speed", "reliability"][i]}
            style={{ width: v + "%" }}
          />
        ))}
      </div>
      <div className="factors">
        {[Gauge, Clock3, Timer, ShieldCheck].map((Icon, i) => (
          <div key={["capacity", "forecast", "time", "health"][i]}>
            <Icon size={21} />
            <b>{values[i]}%</b>
            <span>{["Headroom", "Forecast", "Speed", "Reliability"][i]}</span>
            <small>
              {
                [
                  "Capacity left now",
                  "Capacity over time",
                  "Response time",
                  "Past success rate",
                ][i]
              }
            </small>
          </div>
        ))}
      </div>
    </div>
  );
}
export function AccessCard() {
  return (
    <div className="access-card">
      <KeyRound size={30} />
      <div>
        <h3>Gateway access</h3>
        <p>
          Keys allow model listing and chat requests. Provider credentials stay
          on the server.
        </p>
      </div>
    </div>
  );
}
export function Delivery({ trace }: { trace: Trace }) {
  return (
    <div className="delivery-slip">
      <span>
        {trace.status === 200 ? <Check size={17} /> : <MailOpen size={17} />}
        {trace.selected || "Unrouted"}
      </span>
      <span>{trace.ms} ms</span>
      <span>HTTP {trace.status}</span>
    </div>
  );
}
