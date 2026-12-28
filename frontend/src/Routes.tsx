import { useState } from "react";
import type { State } from "./Console";

// The instruments have three physical positions. Selection affects the display only.
export function useRoutes(data: State, active?: string[]) {
  const [group, choose] = useState(-1);
  const all = data.providers;
  if (all.length <= 3) return { visible: data, switcher: null };
  const groups = Array.from({ length: Math.ceil(all.length / 3) }, (_, i) =>
    all.slice(i * 3, i * 3 + 3),
  );
  const recent = active?.length
    ? active
    : (data.history[0]?.attempts.map((a) => a.provider) ?? []);
  const focus = Array.from(new Set([...recent, ...all.map((p) => p.name)]))
    .map((n) => all.find((p) => p.name === n))
    .filter((p): p is State["providers"][number] => !!p)
    .slice(0, 3);
  const visible = { ...data, providers: groups[group] ?? focus };
  const switcher = (
    <div className="route-switcher">
      <label>
        Visible routes
        <select value={group} onChange={(e) => choose(Number(e.target.value))}>
          <option value={-1}>Follow latest request</option>
          {groups.map((g, i) => (
            <option key={g[0].name} value={i}>
              {g.map((p) => p.name).join(" · ")}
            </option>
          ))}
        </select>
      </label>
      <span>
        Showing {visible.providers.length} of {all.length} · Routing unchanged
      </span>
    </div>
  );
  return { visible, switcher };
}
