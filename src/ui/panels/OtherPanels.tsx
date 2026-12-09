import { useState } from "react";
import { Paper, Bar } from "./Paper";
import { Bench, DoctrineGrid, DOCTRINES } from "./Charts";
import { useGame, useSim, content, VERSION_LABEL, type BriefingMode } from "../store";
import { USMap, heatColor, partisanColor } from "../USMap";
import { blocApproval, nationalBlocSat, stateApproval, stateDemShare } from "../../sim/opinion/blocs";
import { doctrineName } from "../../sim/court/court";
import { formatDate } from "../../sim/core/clock";
import { fiscal } from "../../sim/economy/model";
import { directiveBlocked } from "../../sim/cabinet/cabinet";
import { COSTS } from "../../sim/core/actions";
import { bn, memberTag, pct, stanceWord } from "../format";
import type { LogEntry } from "../../sim/types";

// ---------------- Dossier ----------------
export function DossierPanel() {
  const s = useSim();
  const act = useGame((g) => g.act);
  return (
    <Paper title="For the President" file="Dossier" from="The Executive Office" subject={s.decisions.length ? "Matters awaiting your decision. If you let one lapse, your staff will take the first course." : "Nothing awaits your decision."}>
      {s.decisions.map((d) => (
        <article key={d.id} className="matter">
          <h2>{d.title}</h2>
          <p>{d.text}</p>
          <p className="small">Raised {formatDate(d.week)}; lapses {formatDate(d.expires)}.</p>
          <div className="options">
            {d.options.map((o) => (
              <button key={o.id} className="btn option" onClick={() => act({ type: "decide", decisionId: d.id, optionId: o.id })}>
                {o.label}
                {o.hint && <span className="small block">{o.hint}</span>}
              </button>
            ))}
          </div>
        </article>
      ))}
    </Paper>
  );
}

// ---------------- Map ----------------
type Layer = "approval" | "vote" | "unrest" | "result";
export function MapPanel() {
  const s = useSim();
  const [layer, setLayer] = useState<Layer>("approval");
  const [sel, setSel] = useState<string | null>("OH");
  const last = [...s.elections].reverse().find((e) => e.stateResults);
  const value = (code: string) => {
    const sim = s.states[code]!;
    const st = content.stateBy[code]!;
    if (layer === "approval") return stateApproval(sim, content);
    if (layer === "vote") return stateDemShare(sim, st, content);
    if (layer === "result") return last?.stateResults?.[code] ?? st.dem1932;
    return sim.unrest;
  };
  const fill = (code: string) => (layer === "unrest" ? heatColor(value(code)) : partisanColor(layer === "approval" ? value(code) : 0.5 + (value(code) - 0.5) * 1.6));
  const st = sel ? content.stateBy[sel] : undefined;
  const sim = sel ? s.states[sel] : undefined;
  const gov = sim ? s.governors[sim.governorId] : undefined;
  const delegation = sel ? Object.values(s.members).filter((m) => m.inOffice && m.state === sel) : [];

  return (
    <Paper title="The forty-eight states" wide aside={st && sim ? (
      <div>
        <h2>{st.name}</h2>
        <p className="small">{(st.pop / 1000).toFixed(2)} million people, {st.urbanPct}% in towns and cities, {st.houseSeats + 2} electoral votes.</p>
        <table className="ledger compact">
          <tbody>
            <tr><th>Your approval</th><td>{pct(stateApproval(sim, content))}</td></tr>
            <tr><th>Democratic vote today</th><td>{pct(stateDemShare(sim, st, content))} (1932: {pct(st.dem1932)})</td></tr>
            <tr><th>Unrest</th><td><Bar value={sim.unrest} /></td></tr>
            {gov && <tr><th>Governor</th><td>{gov.name} ({gov.party}), {stanceWord(gov.stance)}</td></tr>}
          </tbody>
        </table>
        <h2>Who lives here</h2>
        <table className="ledger compact">
          <tbody>
            {content.blocs.filter((b) => sim.blocs[b.id].share > 0.01).map((b) => (
              <tr key={b.id}><td>{b.name}</td><td>{pct(sim.blocs[b.id].share)}</td><td>{pct(blocApproval(b, sim.blocs[b.id].sat))} approve</td></tr>
            ))}
          </tbody>
        </table>
        <h2>Delegation</h2>
        <ul className="plain small">{delegation.map((m) => <li key={m.id}>{m.chamber === "senate" ? "Sen." : "Rep."} {m.name} ({memberTag(m)})</li>)}</ul>
      </div>
    ) : null}>
      <div className="seg">
        {([["approval", "Approval"], ["vote", "Vote if held today"], ["result", "Last presidential result"], ["unrest", "Unrest"]] as [Layer, string][]).map(([k, l]) => (
          <button key={k} className={layer === k ? "on" : ""} onClick={() => setLayer(k)}>{l}</button>
        ))}
      </div>
      <svg viewBox="0 0 900 560" className="bigmap" role="img" aria-label="Map of the states">
        <USMap width={900} height={560} fill={fill} onSelect={setSel} selected={sel} label={(c) => `${content.stateBy[c]!.name}: ${pct(value(c))}`} />
      </svg>
    </Paper>
  );
}

// ---------------- Treasury: ledger left, actions right ----------------
export function TreasuryPanel() {
  const s = useSim();
  const { act, openDept } = useGame();
  const e = s.economy;
  const lv = s.levers;
  const f = fiscal(e, lv);
  const rows: [string, string][] = [
    ["Relief", bn(lv.reliefSpending)],
    ["Public works", bn(lv.publicWorks)],
    ["Farm programs", bn(0.6 * lv.farmSupport)],
    ["Pensions and insurance", bn(0.4 * lv.oldAgePensions)],
    ["Veterans", bn(2 * lv.veteransBonus)],
    ["Work camps, power and mortgage programs", bn(0.3 * lv.youthCorps + 0.3 * lv.publicPower + 0.3 * lv.mortgageRelief)],
    ["Economies (cuts)", bn(-lv.spendingCuts)],
  ];
  return (
    <Paper title="The Treasury" file="Ledger" from="The Bureau of the Budget" subject="Federal accounts at an annual rate, and the levers the executive can pull without Congress." wide aside={
      <div className="action-column">
        <h2>Treasury orders</h2>
        {content.directives.filter((d) => d.dept === "treasury").map((d) => {
          const why = directiveBlocked(s, d);
          return <button key={d.id} className="btn" disabled={!!why} title={why ?? d.summary} onClick={() => act({ type: "directive", id: d.id })}>{d.name}{d.cost ? ` (${d.cost} capital)` : ""}</button>;
        })}
        <button className="btn ghost" onClick={() => openDept("treasury")}>The Secretary of the Treasury →</button>
        <h2>Congress</h2>
        <button className="btn" onClick={() => act({ type: "callSpecialSession" })}>Call a special session ({COSTS.special} capital)</button>
        <p className="small">Patronage pool: {(s.flags["patronagePool"] ?? 0).toFixed(0)} jobs’ worth. Relief programs refill it.</p>
      </div>
    }>
      <table className="ledger big">
        <thead><tr><th>Spending</th><th>per year</th></tr></thead>
        <tbody>
          <tr><td>Ordinary government</td><td>{bn(4.0)}</td></tr>
          {rows.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}
          <tr className="total"><td>Total outlays</td><td>{bn(f.outlays)}</td></tr>
        </tbody>
      </table>
      <table className="ledger big">
        <thead><tr><th>Income</th><th>per year</th></tr></thead>
        <tbody>
          <tr><td>Taxes and duties</td><td>{bn(f.receipts)}</td></tr>
          <tr className="total"><td>Deficit</td><td>{bn(f.outlays - f.receipts)}</td></tr>
          <tr><td>National debt</td><td>{bn(e.debt)}</td></tr>
        </tbody>
      </table>
      <table className="ledger big">
        <thead><tr><th>Money and banks</th><th></th></tr></thead>
        <tbody>
          <tr><td>Gold standard</td><td>{e.goldStandard ? "maintained" : "suspended"}</td></tr>
          <tr><td>Money supply (1929 = 100)</td><td>{e.moneySupply.toFixed(0)}</td></tr>
          <tr><td>Price level (1929 = 100)</td><td>{e.priceLevel.toFixed(0)}</td></tr>
          <tr><td>Soundness of the banks</td><td><Bar value={e.bankHealth} /></td></tr>
          <tr><td>Business confidence</td><td><Bar value={e.confidence} /></td></tr>
        </tbody>
      </table>
    </Paper>
  );
}

// ---------------- Radio & news ----------------
function NewsList(props: { entries: LogEntry[] }) {
  return (
    <ul className="plain news">
      {props.entries.map((l, i) => <li key={i} className={`imp${l.importance}`}><span className="small">{formatDate(l.week)}</span> {l.text}</li>)}
    </ul>
  );
}
export function RadioPanel() {
  const s = useSim();
  const act = useGame((g) => g.act);
  const since = s.week - s.protagonist.lastFiresideWeek;
  return (
    <Paper title="The radio" subject="Speak to the nation directly, and hear what the country is hearing." aside={
      <div>
        <h2>Fireside chat</h2>
        <p className="small">{since >= 6 ? "The networks will give you the air whenever you want it." : `Too soon: the country heard you ${since} week${since === 1 ? "" : "s"} ago.`} Tie a talk to a bill from the Bills panel to rally pressure behind it.</p>
        <button className="btn primary" disabled={since < 6} onClick={() => act({ type: "fireside" })}>Go on the air</button>
      </div>
    }>
      <NewsList entries={[...s.log].reverse().filter((l) => l.kind !== "action").slice(0, 40)} />
    </Paper>
  );
}

// ---------------- Press ----------------
export function PressPanel() {
  const s = useSim();
  const heads = [...s.log].reverse().filter((l) => l.headline).slice(0, 8);
  const polls = [...s.polls].reverse().slice(0, 8);
  return (
    <Paper title="The press" subject="Front pages and the polls. Straw polls before late 1935 over-sample telephone and automobile owners." aside={
      <div>
        <h2>Polls</h2>
        <table className="ledger compact">
          <tbody>{polls.map((p, i) => <tr key={i}><td>{formatDate(p.week)}</td><td>{p.pollster}</td><td>{pct(p.reported)}</td></tr>)}</tbody>
        </table>
        <h2>Mood of the blocs</h2>
        <table className="ledger compact">
          <tbody>{content.blocs.map((b) => { const v = nationalBlocSat(s, content, b.id); return <tr key={b.id}><td>{b.name}</td><td><Bar value={v} min={-1} max={1} /></td></tr>; })}</tbody>
        </table>
      </div>
    }>
      <div className="frontpage">
        <div className="fp-mast">The Capital Ledger</div>
        {heads.length === 0 && <p>No news fit to print yet.</p>}
        {heads.map((h, i) => (
          <article key={i} className={i === 0 ? "lead" : ""}>
            <h3>{h.headline}</h3>
            <p><span className="small">{formatDate(h.week)}. </span>{h.text}</p>
          </article>
        ))}
      </div>
    </Paper>
  );
}

// ---------------- Court ----------------
export function CourtPanel() {
  const s = useSim();
  const justices = Object.values(s.justices).filter((j) => j.active).sort((a, b) => a.appointed - b.appointed);
  const year = 1933 + s.week / 52;
  const [sel, setSel] = useState<string | null>(null);
  const j = sel ? s.justices[sel] : undefined;
  return (
    <Paper title="The Supreme Court" subject="Each justice weighs how far a law strays under each doctrine. Swing justices read the newspapers." wide aside={
      <div>
        <h2>Cases</h2>
        {s.cases.length === 0 && <p className="small">No challenges yet. Laws that stretch federal power will draw them.</p>}
        <ul className="plain small">
          {[...s.cases].reverse().map((c) => (
            <li key={c.id}><strong>{c.name}</strong>: {content.provisions[c.provisionId]?.name}, under the {doctrineName(c.doctrine)}. {c.status === "pending" ? `Decision expected ${formatDate(c.decideWeek)}.` : c.status === "struck" ? "Struck down." : "Upheld."}</li>
          ))}
        </ul>
      </div>
    }>
      <Bench justices={justices} year={year} selected={sel} onSelect={(id) => setSel(sel === id ? null : id)} />
      <p className="small center">Seated from the most lenient toward federal power (blue) to the most strict (red). The number is each justice's age; the gold ring marks the Chief Justice.</p>
      {j ? (
        <div className="justice-card">
          <h2>{j.name}, {Math.floor(year - j.born)}</h2>
          <p>{j.bio}</p>
          <table className="ledger compact">
            <tbody>
              {DOCTRINES.map(([d, label]) => <tr key={d}><th>{label}</th><td><Bar value={j.doctrine[d]} color="#8A2E2A" /> {j.doctrine[d] > 0.6 ? "strict" : j.doctrine[d] >= 0.4 ? "open to argument" : "lenient"}</td></tr>)}
              <tr><th>Moved by opinion</th><td><Bar value={j.pressureSensitivity} /> {j.pressureSensitivity > 0.5 ? "a swing vote" : "fixed in their views"}</td></tr>
              <tr><th>On the Court since</th><td>{j.appointed}</td></tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="small center muted">Click a justice to read the file.</p>
      )}
      <h2>How the Court would rule</h2>
      <DoctrineGrid justices={justices} />
      <p className="small">Each square is one justice: red will strike, amber could go either way, blue will uphold. The line marks a majority.</p>
    </Paper>
  );
}

// ---------------- Party ----------------
export function PartyPanel() {
  const s = useSim();
  const act = useGame((g) => g.act);
  const [name, setName] = useState(s.protagonist.programName);
  return (
    <Paper title="The party and the country" subject="Machines deliver votes for jobs; movements rise when people feel ignored." wide aside={
      <div>
        <h2>Your program</h2>
        <p className="small">What the papers call your agenda. Factions in Congress will form around it.</p>
        <input className="field wide" value={name} onChange={(e) => setName(e.target.value)} aria-label="Program name" />
        <button className="btn" onClick={() => act({ type: "renameProgram", name })}>Rename the program</button>
        <h2>Elections</h2>
        {s.elections.length === 0 && <p className="small">Midterms on November 6, 1934. To unseat a Democrat in his primary, open him from the Congress roster.</p>}
        {s.elections.map((e, i) => (
          <p key={i} className="small">{formatDate(e.week)}: House {e.house.D} D, {e.house.R} R; Senate {e.senate.D} D, {e.senate.R} R{e.electoral ? `; electoral votes ${e.electoral.dem}–${e.electoral.rep}` : ""}.</p>
        ))}
      </div>
    }>
      <h2>Machines</h2>
      <table className="ledger">
        <thead><tr><th>Boss</th><th>Organization</th><th>Power</th><th>Toward you</th><th></th></tr></thead>
        <tbody>
          {Object.values(s.bosses).map((b) => (
            <tr key={b.id}>
              <td>{b.name}{b.nickname ? ` “${b.nickname}”` : ""}<div className="small">{b.bio}</div></td>
              <td>{b.machine}, {b.city}</td>
              <td><Bar value={b.power} /></td>
              <td>{stanceWord(b.stance)}</td>
              <td>{b.party === "D" && <button className="btn" onClick={() => act({ type: "grantPatronage", bossId: b.id })}>Route jobs through him</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Movements</h2>
      <table className="ledger">
        <thead><tr><th>Movement</th><th>Leader</th><th>Strength</th><th>Toward you</th></tr></thead>
        <tbody>
          {Object.values(s.movements).map((m) => (
            <tr key={m.id}>
              <td>{m.name}{m.thirdParty ? <strong> (running a ticket)</strong> : null}</td>
              <td>{m.leader.name}<div className="small">{m.leader.bio}</div></td>
              <td><Bar value={m.strength} max={0.5} /></td>
              <td>{stanceWord(m.stance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Paper>
  );
}

// ---------------- Menu ----------------
export function SystemPanel() {
  const { open, setScreen, briefingMode, setBriefingMode, newGame } = useGame();
  return (
    <Paper title="Menu" file="Menu" subject={`Political Machine, ${VERSION_LABEL}. Every system is live; the written story comes next.`}>
      <div className="options">
        <button className="btn primary" onClick={() => open(null)}>Return to the desk</button>
        <button className="btn" onClick={() => open("saves")}>Save or load a game</button>
        <button className="btn" onClick={() => { open(null); setScreen("title"); }}>Title screen</button>
        <button className="btn danger" onClick={() => { if (confirm("Start a new administration? Unsaved progress will be lost.")) newGame(); }}>New game</button>
      </div>
      <h2>Morning report</h2>
      <div className="seg">
        {([["important", "When something important happens"], ["always", "Every week"], ["never", "Never"]] as [BriefingMode, string][]).map(([k, l]) => (
          <button key={k} className={briefingMode === k ? "on" : ""} onClick={() => setBriefingMode(k)}>{l}</button>
        ))}
      </div>
      <HowToPlay />
    </Paper>
  );
}

export function HowToPlay() {
  return (
    <>
      <h2>How to play</h2>
      <ul className="plain">
        <li><strong>Time.</strong> Turn the desk calendar (Space) to advance a week, or a month at a time. Congress, the economy, the Court, the world and the voters all move each week.</li>
        <li><strong>The dossier</strong> holds decisions only you can make. If you let one lapse, your staff take the first course.</li>
        <li><strong>Laws</strong> are drafted with the pen (L) and won by telephone, patronage, radio and pressure.</li>
        <li><strong>The Cabinet</strong> (K, or the telephone) runs ten departments. Each can issue directives without Congress. Keep your secretaries loyal or replace them.</li>
        <li><strong>The globe</strong> (G) is foreign affairs: trade, neutrality, the dictators.</li>
        <li><strong>To win,</strong> hold Congress in the 1934 midterms and win re-election on November 3, 1936.</li>
      </ul>
      <h2>Keys</h2>
      <p className="small">Space next week · C Congress · L bills · D dossier · K Cabinet · G globe · M map · T Treasury · S statistics · R radio · P press · U Court · A party · B morning report · 1–0 departments · Esc back to the desk</p>
    </>
  );
}
