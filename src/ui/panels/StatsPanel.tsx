import { useState } from "react";
import { Paper, Tabs } from "./Paper";
import { Hemicycle, SeatLegend } from "./Charts";
import { content, useSim } from "../store";
import { dateOfWeek } from "../../sim/core/clock";
import { fiscal } from "../../sim/economy/model";
import type { GameState } from "../../sim/types";
import { bn, pct, stanceWord } from "../format";

const INK = "#23262E";
const GRID = "#CFC6B0";

/** Period-style line chart: one series, labelled axis, years along the bottom. */
export function LineChart(props: { data: number[]; weeks?: number[]; min: number; max: number; unit?: string; label: string; color?: string; ref0?: number; height?: number; digits?: number }) {
  const W = 360;
  const H = props.height ?? 130;
  const padL = 34;
  const padB = 18;
  const iw = W - padL - 6;
  const ih = H - padB - 6;
  const n = props.data.length;
  const x = (i: number) => padL + (n <= 1 ? 0 : (i / (n - 1)) * iw);
  const y = (v: number) => 6 + ih - ((Math.max(props.min, Math.min(props.max, v)) - props.min) / (props.max - props.min)) * ih;
  const ticks = [props.min, (props.min + props.max) / 2, props.max];
  const last = props.data[n - 1];
  const years: { i: number; y: number }[] = [];
  if (props.weeks) props.weeks.forEach((w, i) => { const d = dateOfWeek(w); if (d.getUTCMonth() === 0 || i === 0) years.push({ i, y: d.getUTCFullYear() }); });
  return (
    <figure className="chart">
      <figcaption>{props.label}: <strong>{last !== undefined ? `${last.toFixed(props.digits ?? 1)}${props.unit ?? ""}` : "no data yet"}</strong></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${props.label} chart`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - 6} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
            <text x={padL - 4} y={y(t) + 4} textAnchor="end" className="axis">{Math.round(t)}</text>
          </g>
        ))}
        {props.ref0 !== undefined && <line x1={padL} x2={W - 6} y1={y(props.ref0)} y2={y(props.ref0)} stroke={INK} strokeDasharray="3 3" strokeWidth="1" />}
        {years.map((t) => <text key={t.y} x={x(t.i)} y={H - 4} className="axis" textAnchor={t.i === 0 ? "start" : "middle"}>{t.y}</text>)}
        {n >= 2 && <polyline points={props.data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} fill="none" stroke={props.color ?? INK} strokeWidth="2.5" strokeLinejoin="round" />}
        {n >= 1 && last !== undefined && <circle cx={x(n - 1)} cy={y(last)} r="3.5" fill={props.color ?? INK} />}
      </svg>
    </figure>
  );
}

export function MiniChart(props: { data: number[]; min: number; max: number; label: string }) {
  return <LineChart data={props.data} min={props.min} max={props.max} label={props.label} height={90} digits={0} />;
}

type Tab = "economy" | "opinion" | "congress" | "budget";

export function StatsPanel() {
  const s = useSim();
  const [tab, setTab] = useState<Tab>("economy");
  return (
    <Paper title="Statistics" file="Statistics" from="The Bureau of the Budget and the Census" wide subject="Monthly figures since the inauguration.">
      <Tabs<Tab> tabs={[["economy", "Economy"], ["opinion", "Public opinion"], ["congress", "Congress"], ["budget", "Budget and capital"]]} value={tab} onChange={setTab} />
      {tab === "economy" && <EconomyTab s={s} />}
      {tab === "opinion" && <OpinionTab s={s} />}
      {tab === "congress" && <CongressTab s={s} />}
      {tab === "budget" && <BudgetTab s={s} />}
    </Paper>
  );
}

function EconomyTab({ s }: { s: GameState }) {
  const h = s.economy.history;
  const wk = h.map((x) => x.week);
  const e = s.economy;
  return (
    <>
      <p className="small">Output {e.gdp.toFixed(1)} and industry {e.industrialProd.toFixed(0)} (1929 = 100). Strikes {e.strikes > 0.4 ? "widespread" : e.strikes > 0.2 ? "frequent" : "few"}. People on federal work relief count as employed.</p>
      <div className="charts">
        <LineChart label="Unemployment" data={h.map((x) => x.unemployment)} weeks={wk} unit="%" min={0} max={40} color="#9E2B25" />
        <LineChart label="Real output (1929 = 100)" data={h.map((x) => x.gdp)} weeks={wk} min={40} max={120} ref0={100} />
        <LineChart label="Farm prices (1929 = 100)" data={h.map((x) => x.farm ?? 45)} weeks={wk} min={20} max={120} ref0={100} color="#6B5A1E" />
        <LineChart label="Price level (1929 = 100)" data={h.map((x) => x.prices)} weeks={wk} min={50} max={130} ref0={100} />
        <LineChart label="Dow average" data={h.map((x) => x.dow)} weeks={wk} min={0} max={200} />
        <LineChart label="Exports (1929 = 100)" data={h.map((x) => x.exports ?? 50)} weeks={wk} min={20} max={110} ref0={100} color="#2B4A7A" />
      </div>
    </>
  );
}

function OpinionTab({ s }: { s: GameState }) {
  const h = s.economy.history;
  const wk = h.map((x) => x.week);
  return (
    <>
      <div className="charts">
        <LineChart label="Your approval" data={h.map((x) => x.approval * 100)} weeks={wk} unit="%" min={20} max={90} ref0={50} color="#2B4A7A" />
        <LineChart label="Reported in the polls" data={s.polls.map((p) => p.reported * 100)} weeks={s.polls.map((p) => p.week)} unit="%" min={20} max={90} ref0={50} />
      </div>
      <h2>The voting blocs</h2>
      <p className="small">How each bloc feels about you, from −100 (bitterly opposed) to +100 (devoted). The dashed line is indifference.</p>
      <div className="charts small-multiples">
        {content.blocs.map((b) => (
          <LineChart key={b.id} label={b.name} data={h.map((x) => (x.blocs?.[b.id] ?? 0) * 100)} weeks={wk} min={-100} max={100} ref0={0} height={100} digits={0} />
        ))}
      </div>
    </>
  );
}

function CongressTab({ s }: { s: GameState }) {
  const members = Object.values(s.members).filter((m) => m.inOffice);
  const count = (ch: "house" | "senate") => {
    const ms = members.filter((m) => m.chamber === ch);
    return { D: ms.filter((m) => m.party === "D").length, R: ms.filter((m) => m.party === "R").length, O: ms.filter((m) => m.party !== "D" && m.party !== "R").length, total: ms.length };
  };
  const votes = members.reduce((a, m) => a + m.totalVotes, 0);
  const agree = members.reduce((a, m) => a + m.agreeVotes, 0);
  return (
    <>
      <div className="hemi-pair">
        {(["house", "senate"] as const).map((ch) => {
          const c = count(ch);
          return (
            <div key={ch} className="chamber">
              <h2>{ch === "house" ? "House" : "Senate"}: {c.D} D, {c.R} R{c.O ? `, ${c.O} others` : ""}</h2>
              <Hemicycle members={members.filter((m) => m.chamber === ch)} mode="party" width={ch === "house" ? 520 : 420} label={`Seats in the ${ch}`} />
            </div>
          );
        })}
      </div>
      <SeatLegend members={members} mode="party" />
      <h2>Toward you, both chambers</h2>
      <SeatLegend members={members} mode="stance" />
      <p className="small">Members have voted your way {votes ? pct(agree / votes) : "–"} of the time on roll calls where the White House took a side.</p>
      <h2>Blocs in Congress</h2>
      <p className="small">Recomputed monthly from how members vote and how they feel about you. Names come from the press.</p>
      <table className="ledger">
        <thead><tr><th>Bloc</th><th>Members</th><th>Economics</th><th>Toward you</th></tr></thead>
        <tbody>
          {[...s.factions].sort((a, b) => b.memberIds.length - a.memberIds.length).map((f) => (
            <tr key={f.id}><td>{f.name}</td><td>{f.memberIds.length}</td><td className="small">{f.center.econ < -0.3 ? "reformist" : f.center.econ < 0.1 ? "moderate" : "conservative"}</td><td>{stanceWord(f.stance)}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function BudgetTab({ s }: { s: GameState }) {
  const h = s.economy.history;
  const wk = h.map((x) => x.week);
  const f = fiscal(s.economy, s.levers);
  return (
    <>
      <p className="small">Outlays {bn(f.outlays)} a year against receipts of {bn(f.receipts)}; national debt {bn(s.economy.debt)}.</p>
      <div className="charts">
        <LineChart label="Deficit ($bn a year)" data={h.map((x) => x.deficit ?? 2.6)} weeks={wk} min={0} max={10} color="#9E2B25" />
        <LineChart label="Political capital" data={h.map((x) => x.capital ?? 60)} weeks={wk} min={0} max={100} color="#6B5A1E" digits={0} />
        <LineChart label="World tension (0 to 100)" data={h.map((x) => (x.tension ?? 0.2) * 100)} weeks={wk} min={0} max={100} digits={0} />
      </div>
    </>
  );
}
