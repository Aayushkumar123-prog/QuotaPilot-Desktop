import type { ReactNode } from "react";
import { ArrowUpRight, Telescope, ChevronDown } from "lucide-react";
import { Field } from "./air/Field";
import { Fold } from "./air/Flight";
import type { State } from "./Console";
export function Chapter({
  night,
  index,
  children,
}: {
  night: boolean;
  index: number;
  children: ReactNode;
}) {
  return (
    <div className="heading chapter">
      <section className="letterhead" aria-hidden="true">
        <Field night={night} banner index={index} />
        <svg
          viewBox="0 0 500 200"
          className="ink-route"
          fill="none"
          aria-hidden="true"
        >
          <path
            stroke="#fff4d7"
            strokeWidth="1.8"
            strokeDasharray="5 5"
            d="M-10 220 Q12 105 191 115 C350 124 212 210 209 146 S305 98 408 65"
          />
        </svg>
        <div className="letter-plane">
          <Fold />
        </div>
      </section>
      {children}
    </div>
  );
}
export function QuickLinks({ data }: { data: State }) {
  return (
    <section className="module manifest">
      <div className="module-title">
        <h3>Quick access</h3>
        <Telescope size={22} />
      </div>
      <a href="#playground">
        <span>01</span>Playground
        <ArrowUpRight size={17} />
      </a>
      <a href="#simulator">
        <span>02</span>Simulation lab
        <ArrowUpRight size={17} />
      </a>
      <a href="#providers">
        <span>03</span>Providers
        <ArrowUpRight size={17} />
      </a>
      <a href="#settings">
        <span>04</span>Routing settings<small>{data.policy.priority}</small>
        <ArrowUpRight size={17} />
      </a>
      <div className="ticket-end">
        <div className="barcode" />
        <a href="#docs">
          Documentation <ChevronDown size={14} />
        </a>
      </div>
    </section>
  );
}
