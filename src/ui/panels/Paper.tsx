import type { ReactNode } from "react";
import { useGame, useSim } from "../store";
import { formatDate } from "../../sim/core/clock";

/** Original letterhead mark: a ring of 48 stars around a single star. */
export function Seal(props: { size?: number; color?: string }) {
  const n = 48;
  const size = props.size ?? 54;
  const c = props.color ?? "currentColor";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className="seal">
      <circle cx="50" cy="50" r="47" fill="none" stroke={c} strokeWidth="2.5" />
      <circle cx="50" cy="50" r="40" fill="none" stroke={c} strokeWidth="1" />
      {Array.from({ length: n }).map((_, i) => {
        const a = (i / n) * Math.PI * 2;
        return <circle key={i} cx={50 + Math.cos(a) * 34} cy={50 + Math.sin(a) * 34} r="1.6" fill={c} />;
      })}
      <path d={starPath(50, 51, 20, 8)} fill={c} />
    </svg>
  );
}

/** A typed White House memorandum that slides over the desk. */
export function Paper(props: {
  title: string;
  subject?: string;
  children: ReactNode;
  wide?: boolean;
  aside?: ReactNode;
  /** Who the memo is from, e.g. "The Secretary of the Treasury" */
  from?: string;
  /** Label on the folder tab */
  file?: string;
  /** "memo" (default) or "telegram" style sheet */
  variant?: "memo" | "telegram" | "report";
}) {
  const s = useSim();
  const close = useGame((g) => g.open);
  return (
    <div className="overlay" onClick={() => close(null)}>
      <section className={`paper ${props.wide ? "wide" : ""} ${props.variant ?? "memo"}`} onClick={(e) => e.stopPropagation()} aria-label={props.title} role="dialog">
        {props.file && <div className="file-tab">{props.file}</div>}
        <button className="close-x" onClick={() => close(null)} aria-label="Close and return to the desk">×</button>
        <header className="letterhead">
          <Seal />
          <div className="lh-text">
            <div className="lh-house">The White House</div>
            <div className="lh-city">Washington</div>
          </div>
          <div className="lh-meta">{formatDate(s.week, true)}</div>
        </header>
        <div className="memo-head">
          <div className="memo-kind">Memorandum for the President</div>
          {props.from && <div className="memo-line"><span>From:</span> {props.from}</div>}
          <div className="memo-line"><span>Subject:</span> <strong>{props.title}</strong></div>
        </div>
        {props.subject && <p className="memo-subject">{props.subject}</p>}
        <div className={props.aside ? "memo-split" : ""}>
          <div className="memo-body">{props.children}</div>
          {props.aside && <aside className="memo-aside">{props.aside}</aside>}
        </div>
        <footer className="memo-foot">Press Esc or click outside the sheet to return to the desk.</footer>
      </section>
    </div>
  );
}

export function Tabs<T extends string>(props: { tabs: [T, string][]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {props.tabs.map(([k, l]) => (
        <button key={k} role="tab" aria-selected={props.value === k} className={props.value === k ? "on" : ""} onClick={() => props.onChange(k)}>{l}</button>
      ))}
    </div>
  );
}

export function Bar(props: { value: number; min?: number; max?: number; color?: string; label?: string }) {
  const min = props.min ?? 0;
  const max = props.max ?? 1;
  const t = Math.max(0, Math.min(1, (props.value - min) / (max - min)));
  return (
    <span className="bar" role={props.label ? "img" : undefined} aria-label={props.label} aria-hidden={props.label ? undefined : true}>
      <span style={{ width: `${t * 100}%`, background: props.color }} />
    </span>
  );
}

/** ▲ / ▼ change marker. `good` says which direction is good news. */
export function Delta(props: { d: number; digits?: number; unit?: string; good?: "up" | "down"; threshold?: number }) {
  const th = props.threshold ?? 0.05;
  if (Math.abs(props.d) < th) return <span className="delta flat">–</span>;
  const up = props.d > 0;
  const good = props.good === undefined ? undefined : (props.good === "up") === up;
  return (
    <span className={`delta ${good === undefined ? "" : good ? "good" : "bad"}`}>
      {up ? "▲" : "▼"} {Math.abs(props.d).toFixed(props.digits ?? 1)}{props.unit ?? ""}
    </span>
  );
}

export function starPath(cx: number, cy: number, R: number, r: number): string {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    d += `${i === 0 ? "M" : "L"} ${(cx + Math.cos(a) * rad).toFixed(2)} ${(cy + Math.sin(a) * rad).toFixed(2)} `;
  }
  return d + "Z";
}
