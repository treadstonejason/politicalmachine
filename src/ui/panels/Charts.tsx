// Seat charts: a parliament hemicycle for each chamber, the Supreme Court bench, and a doctrine vote grid.
import { useMemo, useState } from "react";
import type { Doctrine, Justice, Member, Party } from "../../sim/types";
import { FACTION_NAMES, memberTag, partyName, stanceWord } from "../format";

export const PARTY_COLOR: Record<Party, string> = { D: "#2b4a7a", R: "#9e2b25", FL: "#3e6b48", P: "#c08a2a" };
const PARTY_ORDER: Party[] = ["FL", "P", "D", "R"];

export const WING_COLOR: Record<Member["startFaction"], string> = {
  radical: "#3e6b48",
  agrarian: "#8a9a3c",
  machine: "#5b7fb4",
  regular_d: "#2b4a7a",
  bourbon: "#6a4a8a",
  progressive_r: "#d08a5a",
  old_guard: "#9e2b25",
};

/** red (−1) → parchment (0) → green (+1) */
export function stanceColor(v: number): string {
  const lerp = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round(x + (b[i]! - x) * t));
  const neg = [158, 43, 37], mid = [214, 205, 182], pos = [62, 107, 72];
  const c = v < 0 ? lerp(mid, neg, Math.min(1, -v)) : lerp(mid, pos, Math.min(1, v));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** red (strict limits on federal power) ↔ navy (lenient) */
export function strictColor(v: number): string {
  const lerp = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round(x + (b[i]! - x) * t));
  const lo = [43, 74, 122], mid = [214, 205, 182], hi = [158, 43, 37];
  // the bench spans roughly 0.25..0.75, so stretch that range across the scale
  const t = Math.min(1, Math.max(0, (v - 0.25) / 0.5));
  const c = t < 0.5 ? lerp(lo, mid, t / 0.5) : lerp(mid, hi, (t - 0.5) / 0.5);
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

interface Seat { x: number; y: number; angle: number; r: number }

/** Classic parliament layout: concentric rows, seat counts proportional to row length, filled by angle. */
function seatLayout(n: number, W: number): { seats: Seat[]; dot: number; R: number; r0: number } {
  const rows = Math.max(3, Math.round(Math.sqrt(n) * 0.56));
  const R = W / 2 - 6;
  const r0 = R * 0.36;
  const radii = Array.from({ length: rows }, (_, i) => r0 + ((R - r0) * i) / (rows - 1));
  const total = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map((r) => Math.max(1, Math.round((n * r) / total)));
  counts[rows - 1]! += n - counts.reduce((a, b) => a + b, 0);
  const seats: Seat[] = [];
  radii.forEach((r, i) => {
    const k = counts[i]!;
    for (let j = 0; j < k; j++) {
      const angle = k === 1 ? Math.PI / 2 : Math.PI - (Math.PI * j) / (k - 1);
      seats.push({ x: W / 2 + r * Math.cos(angle), y: R + 4 - r * Math.sin(angle), angle, r });
    }
  });
  seats.sort((a, b) => b.angle - a.angle || a.r - b.r);
  const rowGap = (R - r0) / (rows - 1);
  const arcGap = Math.min(...radii.map((r, i) => (Math.PI * r) / Math.max(1, counts[i]! - 1)));
  return { seats, dot: Math.min(rowGap, arcGap) * 0.42, R, r0 };
}

export type SeatMode = "party" | "stance" | "wing";

export function Hemicycle(props: { members: Member[]; mode: SeatMode; onPick?: (id: string) => void; width?: number; label: string }) {
  const W = props.width ?? 620;
  const [hover, setHover] = useState<Member | null>(null);
  const ordered = useMemo(
    () => [...props.members].sort((a, b) => PARTY_ORDER.indexOf(a.party) - PARTY_ORDER.indexOf(b.party) || a.ideal.econ - b.ideal.econ),
    [props.members],
  );
  const { seats, dot, R, r0 } = useMemo(() => seatLayout(ordered.length, W), [ordered.length, W]);
  const H = R + 6;
  const fill = (m: Member) => (props.mode === "party" ? PARTY_COLOR[m.party] : props.mode === "stance" ? stanceColor(m.stance) : WING_COLOR[m.startFaction]);
  const majority = Math.floor(ordered.length / 2) + 1;

  return (
    <figure className="hemi">
      <svg viewBox={`${-dot - 2} ${-dot - 2} ${W + 2 * dot + 4} ${R + 2 * dot + 10}`} role="img" aria-label={props.label} onMouseLeave={() => setHover(null)}>
        {ordered.map((m, i) => {
          const p = seats[i]!;
          return (
            <circle
              key={m.id}
              cx={p.x}
              cy={p.y}
              r={dot}
              fill={fill(m)}
              stroke={hover?.id === m.id ? "#1c1a17" : "rgba(28,26,23,0.25)"}
              strokeWidth={hover?.id === m.id ? 2 : 0.6}
              className={props.onPick ? "seat clickable" : "seat"}
              onMouseEnter={() => setHover(m)}
              onClick={() => props.onPick?.(m.id)}
            />
          );
        })}
        <line x1={W / 2} x2={W / 2} y1={R + 4 - r0 + dot + 2} y2={-2} stroke="#1c1a17" strokeDasharray="3 3" strokeWidth={1} opacity={0.5} />
        <text x={W / 2} y={R + 4} textAnchor="middle" className="hemi-center">{ordered.length}</text>
        <text x={W / 2} y={R - 30} textAnchor="middle" className="hemi-sub">majority {majority}</text>
      </svg>
      <figcaption className="hemi-cap">
        {hover ? (
          <>
            <strong>{hover.name}</strong> · {memberTag(hover)} · {FACTION_NAMES[hover.startFaction]} · {stanceWord(hover.stance)} toward you
          </>
        ) : (
          <span className="muted">Point at a seat to see who holds it{props.onPick ? "; click to call him" : ""}.</span>
        )}
      </figcaption>
    </figure>
  );
}

export function SeatLegend({ members, mode }: { members: Member[]; mode: SeatMode }) {
  if (mode === "party") {
    return (
      <div className="legend">
        {PARTY_ORDER.map((p) => {
          const n = members.filter((m) => m.party === p).length;
          return n ? <span key={p}><i style={{ background: PARTY_COLOR[p] }} />{partyName[p]}s <b>{n}</b></span> : null;
        })}
      </div>
    );
  }
  if (mode === "wing") {
    return (
      <div className="legend">
        {(Object.keys(WING_COLOR) as Member["startFaction"][]).map((f) => {
          const n = members.filter((m) => m.startFaction === f).length;
          return n ? <span key={f}><i style={{ background: WING_COLOR[f] }} />{FACTION_NAMES[f]} <b>{n}</b></span> : null;
        })}
      </div>
    );
  }
  const groups: [string, (v: number) => boolean, number][] = [
    ["devoted", (v) => v > 0.5, 0.8],
    ["friendly", (v) => v > 0.2 && v <= 0.5, 0.35],
    ["neutral", (v) => v > -0.1 && v <= 0.2, 0],
    ["cool", (v) => v > -0.4 && v <= -0.1, -0.3],
    ["hostile", (v) => v <= -0.4, -0.8],
  ];
  const n = members.length || 1;
  return (
    <div>
      <div className="stancebar" role="img" aria-label="Members by attitude toward the President">
        {groups.map(([label, f, c]) => {
          const k = members.filter((m) => f(m.stance)).length;
          return k ? <span key={label} style={{ width: `${(k / n) * 100}%`, background: stanceColor(c) }} title={`${label}: ${k}`}>{k / n > 0.06 ? k : ""}</span> : null;
        })}
      </div>
      <div className="legend">
        {groups.map(([label, , c]) => <span key={label}><i style={{ background: stanceColor(c) }} />{label}</span>)}
      </div>
    </div>
  );
}

// ---------------- the Court ----------------

export const DOCTRINES: [Doctrine, string][] = [
  ["commerce", "Commerce clause"],
  ["contract", "Liberty of contract"],
  ["delegation", "Delegation of powers"],
  ["taxing", "Taxing and spending"],
];

export const strictness = (j: Justice) => DOCTRINES.reduce((a, [d]) => a + j.doctrine[d], 0) / DOCTRINES.length;
const isChief = (j: Justice) => /^Chief Justice/.test(j.bio);
const surname = (n: string) => n.replace(/,? (Jr\.|Sr\.|III|II)$/, "").split(" ").pop()!;

export function Bench({ justices, year, selected, onSelect }: { justices: Justice[]; year: number; selected: string | null; onSelect: (id: string) => void }) {
  const order = [...justices].sort((a, b) => strictness(a) - strictness(b));
  const W = 860, H = 262, x0 = 60, span = 740, base = 196, lift = 120;
  const at = (t: number) => ({ x: x0 + t * span, y: base - lift * Math.sin(Math.PI * t) });
  const curve = (dy: number) => Array.from({ length: 41 }, (_, k) => at(k / 40)).map((p, k) => `${k ? "L" : "M"} ${p.x.toFixed(1)} ${(p.y + dy).toFixed(1)}`).join(" ");
  return (
    <svg className="bench" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="The Supreme Court bench, from most lenient to most strict">
      <path d={curve(-46)} fill="none" stroke="#b8913a" strokeWidth={2} opacity={0.55} />
      <path d={curve(62)} fill="none" stroke="#b8913a" strokeWidth={1} opacity={0.4} />
      <text x={8} y={base + 50} className="bench-end">lenient</text>
      <text x={W - 8} y={base + 50} textAnchor="end" className="bench-end">strict</text>
      {order.map((j, i) => {
        const { x, y } = at((i + 0.5) / order.length);
        const on = selected === j.id;
        return (
          <g key={j.id} className="clickable" onClick={() => onSelect(j.id)} transform={`translate(${x} ${y})`}>
            <title>{`${j.name}: strictness ${(strictness(j) * 100).toFixed(0)}`}</title>
            <circle r={30} fill={strictColor(strictness(j))} stroke={on ? "#1c1a17" : "#f4efe2"} strokeWidth={on ? 3 : 2} />
            {isChief(j) && <circle r={35} fill="none" stroke="#b8913a" strokeWidth={2} />}
            <text y={5} textAnchor="middle" className="bench-age">{Math.floor(year - j.born)}</text>
            <text y={48} textAnchor="middle" className="bench-name">{surname(j.name)}</text>
            {j.pressureSensitivity > 0.5 && <text y={-38} textAnchor="middle" className="bench-swing">swing</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function DoctrineGrid({ justices }: { justices: Justice[] }) {
  return (
    <table className="dgrid">
      <thead>
        <tr><th>If a law stretches…</th><th>Votes to strike it down</th><th>Outlook</th></tr>
      </thead>
      <tbody>
        {DOCTRINES.map(([d, label]) => {
          const vals = justices.map((j) => j.doctrine[d]).sort((a, b) => b - a);
          const strict = vals.filter((v) => v > 0.6).length;
          const swing = vals.filter((v) => v >= 0.4 && v <= 0.6).length;
          const need = Math.floor(justices.length / 2) + 1;
          const verdict = strict >= need ? "would strike" : strict + swing >= need ? "hangs on the swing" : "would uphold";
          return (
            <tr key={d}>
              <td>{label}</td>
              <td>
                <span className="dgrid-row">
                  {vals.map((v, i) => (
                    <i key={i} className={v > 0.6 ? "s" : v >= 0.4 ? "w" : "l"} title={(v * 100).toFixed(0)} />
                  ))}
                  {justices.length >= need && <b className="dgrid-maj" style={{ left: `${need * 20 - 3}px` }} />}
                </span>
              </td>
              <td className={verdict === "would strike" ? "bad" : verdict === "would uphold" ? "good" : ""}>{verdict}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
