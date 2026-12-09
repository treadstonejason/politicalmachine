import { useRef, useState } from "react";
import { Bar, Delta, Paper, Tabs } from "./Paper";
import { content, SLOTS, useGame, useSim, VERSION_LABEL, type BriefingMode } from "../store";
import { CABINET_COSTS, DEPT_INFO, candidatesFor, directiveBlocked, directiveUsedWeek, secretaryOf } from "../../sim/cabinet/cabinet";
import { tensionWord } from "../../sim/foreign/world";
import { formatDate } from "../../sim/core/clock";
import { serialize } from "../../sim/core/save";
import { DEPTS, type DeptId, type Ideology, type Secretary } from "../../sim/types";
import { FACTION_NAMES, pct, STAGE_NAMES } from "../format";
import { MiniChart } from "./StatsPanel";

const DEPT_EFFECT: Record<DeptId, string> = {
  state: "Relations abroad, and through them exports. A skilled Secretary wins goodwill faster.",
  treasury: "Business confidence. A hard-money Secretary sours as the deficit grows or the dollar leaves gold.",
  war: "Runs the young men's work camps; more get enrolled under a capable Secretary. Commands the troops if order breaks down.",
  justice: "Argues your laws before the Supreme Court. A strong Attorney General wins close cases.",
  post: "Patronage: how many jobs your programs yield for the party faithful.",
  navy: "The fleet and the shipyards, and the Pacific balance with Japan.",
  interior: "How quickly public-works money turns into jobs.",
  agriculture: "How much the farm programs lift farm prices.",
  commerce: "Business confidence and the industrial codes.",
  labor: "Strikes: a capable Secretary settles them before they spread.",
};

export function econWord(i: Ideology): string {
  const e = i.econ;
  return e < -0.55 ? "radical reformer" : e < -0.25 ? "reformer" : e < 0.1 ? "pragmatist" : e < 0.45 ? "conservative" : "hard-money conservative";
}
export function loyaltyWord(l: number): string {
  return l > 0.75 ? "devoted" : l > 0.55 ? "loyal" : l > 0.35 ? "restless" : l > 0.2 ? "disaffected" : "on the point of resigning";
}
export function skillWord(c: number): string {
  return c > 0.75 ? "outstanding" : c > 0.6 ? "able" : c > 0.45 ? "adequate" : "weak";
}
const loyaltyColor = (l: number) => (l > 0.55 ? "#3E6B48" : l > 0.35 ? "#B8913A" : "#9E2B25");

// ---------------- The Cabinet Room ----------------
export function CabinetPanel() {
  const s = useSim();
  const { openDept, act } = useGame();
  const last = s.flags["cabinetMeeting"];
  const canMeet = last === undefined || s.week - last >= 4;
  // Seats: five down each side of the table, in order of precedence
  const seat = (i: number) => {
    const side = i % 2 === 0 ? -1 : 1;
    const k = Math.floor(i / 2);
    return { x: 230 + k * 120, y: side < 0 ? 62 : 238, side };
  };
  return (
    <Paper title="The Cabinet" file="Cabinet Room" from="The Secretary to the Cabinet" wide
      subject="Ten departments, ten secretaries. Competence decides how well each department works; loyalty decides whether its secretary stays quiet. Pick a seat to open the department."
      aside={
        <div>
          <h2>Cabinet meeting</h2>
          <p className="small">Gather the Cabinet around the long table. Most secretaries leave reassured; the vain and the stubborn may quarrel. Once a month at most.</p>
          <button className="btn primary" disabled={!canMeet} onClick={() => act({ type: "cabinetMeeting" })}>Call a Cabinet meeting</button>
          <h2>Reading the room</h2>
          <ul className="plain small">
            <li><span className="dot" style={{ background: "#3E6B48" }} /> loyal</li>
            <li><span className="dot" style={{ background: "#B8913A" }} /> restless</li>
            <li><span className="dot" style={{ background: "#9E2B25" }} /> disaffected</li>
            <li><span className="dot vacant" /> vacant: an acting official</li>
          </ul>
        </div>
      }>
      <svg viewBox="0 0 900 312" className="cabinet-room" role="group" aria-label="The Cabinet table">
        <rect x="150" y="100" width="640" height="100" rx="50" fill="#5E3821" stroke="#B8913A" strokeWidth="3" />
        <rect x="170" y="116" width="600" height="68" rx="34" fill="none" stroke="#7A4B2C" />
        <circle cx="105" cy="150" r="30" fill="#23262E" />
        <text x="105" y="155" textAnchor="middle" className="seat-head">THE<tspan x="105" dy="11">PRES.</tspan></text>
        {DEPTS.map((d, i) => {
          const p = seat(i);
          const sec = secretaryOf(s, d);
          return (
            <g key={d} className="seat" role="button" tabIndex={0} aria-label={`${DEPT_INFO[d].title}: ${sec ? sec.name : "vacant"}`}
              onClick={() => openDept(d)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDept(d); } }}>
              <circle cx={p.x} cy={p.y} r="26" fill={sec ? loyaltyColor(sec.loyalty) : "none"} stroke={sec ? "#23262E" : "#5A5D66"} strokeDasharray={sec ? undefined : "5 4"} strokeWidth="2" />
              <text x={p.x} y={p.y + 4} textAnchor="middle" className="seat-num">{DEPT_INFO[d].line}</text>
              <text x={p.x} y={p.side < 0 ? p.y - 34 : p.y + 44} textAnchor="middle" className="seat-dept">{DEPT_INFO[d].short}</text>
              <text x={p.x} y={p.side < 0 ? p.y - 50 : p.y + 60} textAnchor="middle" className="seat-name">{sec ? sec.name.split(" ").pop() : "vacant"}</text>
            </g>
          );
        })}
      </svg>
      <table className="ledger">
        <thead><tr><th>Line</th><th>Office</th><th>Secretary</th><th>Views</th><th>Competence</th><th>Loyalty</th></tr></thead>
        <tbody>
          {DEPTS.map((d) => {
            const sec = secretaryOf(s, d);
            return (
              <tr key={d} className="clickable" onClick={() => openDept(d)}>
                <td>{DEPT_INFO[d].line}</td>
                <td>{DEPT_INFO[d].title}</td>
                <td>{sec ? <>{sec.name} <span className="small">({sec.party}-{sec.state})</span></> : <em>Vacant (acting official)</em>}</td>
                <td className="small">{sec ? econWord(sec.ideal) : ""}</td>
                <td>{sec ? <><Bar value={sec.competence} label={`competence ${pct(sec.competence)}`} /> <span className="small">{skillWord(sec.competence)}</span></> : <span className="small">weak</span>}</td>
                <td>{sec ? <><Bar value={sec.loyalty} color={loyaltyColor(sec.loyalty)} label={`loyalty ${pct(sec.loyalty)}`} /> <span className="small">{loyaltyWord(sec.loyalty)}</span></> : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Paper>
  );
}

function PersonnelCard(props: { p: Secretary; dept: DeptId }) {
  const s = useSim();
  const p = props.p;
  const age = Math.floor(1933 + s.week / 52 - p.born);
  return (
    <div className="personnel-card">
      <div className="pc-head">
        <span className="pc-line">Line {DEPT_INFO[props.dept].line}</span>
        <span className="pc-office">{DEPT_INFO[props.dept].title}</span>
      </div>
      <div className="pc-name">{p.name}</div>
      <div className="small">{age} years old · {content.stateBy[p.state]?.name} · {p.party === "D" ? "Democrat" : p.party === "R" ? "Republican" : "Progressive"} · {FACTION_NAMES[p.faction]}</div>
      <p>{p.bio}</p>
      <table className="ledger compact">
        <tbody>
          <tr><th>Competence</th><td><Bar value={p.competence} /> {skillWord(p.competence)}</td></tr>
          <tr><th>Loyalty to you</th><td><Bar value={p.loyalty} color={loyaltyColor(p.loyalty)} /> {loyaltyWord(p.loyalty)}</td></tr>
          <tr><th>Economic views</th><td>{econWord(p.ideal)}</td></tr>
          <tr><th>Character</th><td>{p.traits.join(", ") || "unremarkable"}</td></tr>
          {p.appointedWeek !== undefined && <tr><th>Serving since</th><td>{formatDate(p.appointedWeek)}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

// ---------------- One department ----------------
export function DepartmentPanel() {
  const s = useSim();
  const { act, focusDept: d, openDept } = useGame();
  const sec = secretaryOf(s, d);
  const cands = candidatesFor(s, d);
  const directives = content.directives.filter((x) => x.dept === d);
  const [confirmFire, setConfirmFire] = useState(false);
  const i = DEPTS.indexOf(d);
  return (
    <Paper title={DEPT_INFO[d].name} file={`Line ${DEPT_INFO[d].line}`} from={sec ? `${sec.name}, ${DEPT_INFO[d].title}` : `The acting ${DEPT_INFO[d].title}`} wide
      subject={DEPT_EFFECT[d]}
      aside={
        <div>
          <h2>Personnel</h2>
          {sec ? (
            <>
              <p className="small">Firing a secretary costs {CABINET_COSTS.dismiss} capital and offends his faction in Congress. The department runs on an acting official until the Senate confirms a successor.</p>
              {!confirmFire
                ? <button className="btn danger" onClick={() => setConfirmFire(true)}>Ask for {sec.name.split(" ").pop()}'s resignation</button>
                : <div className="confirm-box"><p className="small">Are you sure? This cannot be undone.</p><button className="btn danger" onClick={() => { act({ type: "dismissSecretary", dept: d }); setConfirmFire(false); }}>Yes, ask him to resign</button><button className="btn" onClick={() => setConfirmFire(false)}>Keep him</button></div>}
            </>
          ) : (
            <>
              <p className="small">The post is vacant. Nominate a successor ({CABINET_COSTS.appoint} capital); the Senate votes at once.</p>
              {cands.map((c) => (
                <div key={c.id} className="candidate">
                  <strong>{c.name}</strong> <span className="small">({c.party}-{c.state})</span>
                  <div className="small">{c.bio}</div>
                  <div className="small">{skillWord(c.competence)}, {econWord(c.ideal)}, {c.traits.join(", ")}</div>
                  <button className="btn" onClick={() => act({ type: "appointSecretary", dept: d, personId: c.id })}>Send his name to the Senate</button>
                </div>
              ))}
            </>
          )}
          <h2>Other departments</h2>
          <div className="dept-nav">
            <button className="btn ghost" onClick={() => openDept(DEPTS[(i + DEPTS.length - 1) % DEPTS.length]!)}>← {DEPT_INFO[DEPTS[(i + DEPTS.length - 1) % DEPTS.length]!].short}</button>
            <button className="btn ghost" onClick={() => openDept(DEPTS[(i + 1) % DEPTS.length]!)}>{DEPT_INFO[DEPTS[(i + 1) % DEPTS.length]!].short} →</button>
          </div>
        </div>
      }>
      {sec ? <PersonnelCard p={sec} dept={d} /> : <div className="personnel-card vacant"><div className="pc-name">Post vacant</div><p>An acting official keeps the department running, without much skill or authority.</p></div>}
      <h2>Directives</h2>
      <p className="small">Orders this department can carry out without Congress. {directives.some((x) => x.scaled) ? "Marked orders work better under a capable secretary." : ""}</p>
      <div className="directives">
        {directives.map((x) => {
          const why = directiveBlocked(s, x);
          const used = directiveUsedWeek(s, x.id);
          return (
            <article key={x.id} className={`directive ${why ? "blocked" : ""}`}>
              <h3>{x.name}{x.scaled ? <span className="scaled" title="Scales with the secretary's competence"> ✦</span> : null}</h3>
              <p className="small">{x.summary}</p>
              <div className="directive-foot">
                <span className="small">{x.cost ? `${x.cost} capital` : "No capital"} · {x.once ? "once" : x.cooldown ? `every ${x.cooldown} weeks` : "repeatable"}{x.weeks ? ` · lasts ${x.weeks} weeks` : ""}{used !== undefined ? ` · last issued ${formatDate(used)}` : ""}</span>
                <button className="btn primary" disabled={!!why} title={why ?? undefined} onClick={() => act({ type: "directive", id: x.id })}>{why ?? "Issue the order"}</button>
              </div>
            </article>
          );
        })}
      </div>
    </Paper>
  );
}

// ---------------- The telephone switchboard ----------------
export function PhonePanel() {
  const s = useSim();
  const { openDept, open } = useGame();
  const extra: [string, string, string, () => void][] = [
    ["11", "Capitol cloakrooms", "Call members of Congress", () => open("congress")],
    ["12", "National Committee", "Machines, movements, primaries", () => open("party")],
    ["13", "Press office", "Headlines and polls", () => open("press")],
    ["14", "Cabinet Room", "All ten secretaries", () => open("cabinet")],
  ];
  return (
    <Paper title="White House switchboard" file="Telephone" from="The chief operator" subject="Dial a line. Keys 1 to 9 and 0 ring the ten departments from anywhere on the desk.">
      <ol className="lines">
        {DEPTS.map((d) => {
          const sec = secretaryOf(s, d);
          return (
            <li key={d}>
              <button className="line-btn" onClick={() => openDept(d)}>
                <span className="line-no">{DEPT_INFO[d].line}</span>
                <span className="line-name">{DEPT_INFO[d].name}</span>
                <span className="line-who small">{sec ? `${sec.name}, ${loyaltyWord(sec.loyalty)}` : "vacant"}</span>
              </button>
            </li>
          );
        })}
        {extra.map(([no, name, who, go]) => (
          <li key={no}>
            <button className="line-btn" onClick={go}>
              <span className="line-no">{no}</span>
              <span className="line-name">{name}</span>
              <span className="line-who small">{who}</span>
            </button>
          </li>
        ))}
      </ol>
    </Paper>
  );
}

// ---------------- The globe ----------------
export function WorldPanel() {
  const s = useSim();
  const openDept = useGame((g) => g.openDept);
  const w = s.world;
  const hist = s.economy.history;
  return (
    <Paper title="The world" file="Foreign affairs" from="The Department of State" wide
      subject={`World tension is ${tensionWord(w.tension)}. You can't stop the dictators; you can choose how America answers, and whom it trades with. Exports stand at ${w.exports.toFixed(0)} (1929 = 100).`}
      aside={
        <div>
          <h2>Tension</h2>
          <TensionGauge value={w.tension} />
          <h2>Exports</h2>
          <MiniChart data={hist.map((h) => h.exports ?? 50)} min={30} max={100} label="Export volume, 1929 = 100" />
          <h2>Act abroad</h2>
          <button className="btn" onClick={() => openDept("state")}>Line 01: Department of State</button>
          <button className="btn" onClick={() => openDept("navy")}>Line 06: Navy Department</button>
          <button className="btn" onClick={() => openDept("war")}>Line 03: War Department</button>
        </div>
      }>
      <table className="ledger">
        <thead><tr><th>Nation</th><th>Government</th><th>Relations</th><th>Share of exports</th></tr></thead>
        <tbody>
          {content.nations.map((n) => {
            const r = w.relations[n.id] ?? 0;
            return (
              <tr key={n.id}>
                <td><strong>{n.name}</strong><div className="small">{n.note}</div></td>
                <td className="small">{n.regime}</td>
                <td><DivergingBar value={r} /> <span className="small">{r > 0.4 ? "warm" : r > 0.1 ? "friendly" : r > -0.15 ? "correct" : r > -0.4 ? "cool" : "hostile"}</span></td>
                <td>{pct(n.trade)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <h2>Cables</h2>
      <ul className="plain news">
        {[...w.timeline].reverse().map((t, i) => <li key={i}><span className="small">{formatDate(t.week)}</span> {t.text}</li>)}
      </ul>
    </Paper>
  );
}

function DivergingBar(props: { value: number }) {
  const v = Math.max(-1, Math.min(1, props.value));
  return (
    <span className="dbar" role="img" aria-label={`relations ${v.toFixed(2)}`}>
      <span className="dbar-mid" />
      <span className="dbar-fill" style={{ left: v < 0 ? `${50 + v * 50}%` : "50%", width: `${Math.abs(v) * 50}%`, background: v < 0 ? "#9E2B25" : "#2B4A7A" }} />
    </span>
  );
}

export function TensionGauge(props: { value: number }) {
  const a = Math.PI * (1 - props.value);
  return (
    <svg viewBox="0 0 200 116" className="gauge" role="img" aria-label={`World tension ${tensionWord(props.value)}`}>
      <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#C9BFA6" strokeWidth="16" />
      <path d="M 20 100 A 80 80 0 0 1 100 20" fill="none" stroke="#8FA38A" strokeWidth="16" opacity="0.6" />
      <path d="M 100 20 A 80 80 0 0 1 156.6 43.4" fill="none" stroke="#C9A34E" strokeWidth="16" opacity="0.7" />
      <path d="M 156.6 43.4 A 80 80 0 0 1 180 100" fill="none" stroke="#9E2B25" strokeWidth="16" opacity="0.7" />
      <line x1="100" y1="100" x2={100 + Math.cos(a) * 70} y2={100 - Math.sin(a) * 70} stroke="#23262E" strokeWidth="3" />
      <circle cx="100" cy="100" r="6" fill="#23262E" />
      <text x="100" y="114" textAnchor="middle" className="gauge-label">{tensionWord(props.value)}</text>
    </svg>
  );
}

// ---------------- The weekly briefing ----------------
export function BriefingPanel() {
  const s = useSim();
  const { briefing, open, openBill, briefingMode, setBriefingMode } = useGame();
  if (!briefing) {
    return <Paper title="Morning report" file="Report" variant="report"><p>No report yet. Turn the calendar to advance time.</p></Paper>;
  }
  const { before: b, after: a } = briefing;
  const weeks = a.week - b.week;
  const rows: [string, string, number, "up" | "down", number, string][] = [
    ["Approval", pct(a.approval), (a.approval - b.approval) * 100, "up", 0, " pts"],
    ["Unemployment", `${a.unemployment.toFixed(1)}%`, a.unemployment - b.unemployment, "down", 1, " pts"],
    ["Output (1929 = 100)", a.gdp.toFixed(1), a.gdp - b.gdp, "up", 1, ""],
    ["Farm prices", a.farm.toFixed(0), a.farm - b.farm, "up", 1, ""],
    ["Dow average", a.dow.toFixed(0), a.dow - b.dow, "up", 1, ""],
    ["Political capital", a.capital.toFixed(0), a.capital - b.capital, "up", 0, ""],
    ["Deficit ($bn a year)", a.deficit.toFixed(1), a.deficit - b.deficit, "down", 1, ""],
    ["World tension", tensionWord(a.tension), (a.tension - b.tension) * 100, "down", 0, ""],
  ];
  const news = [...briefing.entries].sort((x, y) => y.importance - x.importance || y.week - x.week).slice(0, 14);
  return (
    <Paper title={weeks > 1 ? `The last ${weeks} weeks in Washington` : "The week in Washington"} file="Morning report" from="The President's secretary" variant="report" wide
      subject={`${formatDate(b.week, true)} to ${formatDate(a.week, true)}.`}
      aside={
        <div>
          <h2>Figures</h2>
          <table className="ledger compact figures">
            <tbody>{rows.map(([k, v, d, good, dig, unit]) => <tr key={k}><th>{k}</th><td>{v}</td><td><Delta d={d} good={good} digits={dig} unit={unit} threshold={dig === 0 ? 0.5 : 0.05} /></td></tr>)}</tbody>
          </table>
          <h2>Show this report</h2>
          <div className="seg small-seg">
            {([["important", "When it matters"], ["always", "Every week"], ["never", "Never"]] as [BriefingMode, string][]).map(([k, l]) => (
              <button key={k} className={briefingMode === k ? "on" : ""} onClick={() => setBriefingMode(k)}>{l}</button>
            ))}
          </div>
        </div>
      }>
      {briefing.newDecisions.length > 0 && (
        <div className="desk-decision">
          <h2>New in your dossier</h2>
          <ul className="plain">{briefing.newDecisions.map((d) => <li key={d.id}><strong>{d.title}.</strong> <span className="small">Lapses {formatDate(d.expires)}.</span></li>)}</ul>
          <button className="btn primary" onClick={() => open("dossier")}>Open the dossier</button>
        </div>
      )}
      {briefing.billMoves.length > 0 && (
        <>
          <h2>On the Hill</h2>
          <ul className="plain">
            {briefing.billMoves.map((m) => (
              <li key={m.id}><button className="linkish" onClick={() => openBill(m.id)}>{m.title}</button>: {m.from ? `${STAGE_NAMES[m.from]} → ` : "introduced, now in "}<strong className={m.to === "law" ? "good-text" : m.to === "dead" ? "bad-text" : ""}>{STAGE_NAMES[m.to]}</strong></li>
            ))}
          </ul>
        </>
      )}
      <h2>The news</h2>
      {news.length === 0 && <p className="small">A quiet week.</p>}
      <ul className="plain news">{news.map((l, i) => <li key={i} className={`imp${l.importance}`}>{l.headline && <strong className="kicker">{l.headline}. </strong>}{l.text}</li>)}</ul>
      {s.decisions.length > 0 && briefing.newDecisions.length === 0 && <p className="small">{s.decisions.length} older matter{s.decisions.length > 1 ? "s" : ""} still wait in the dossier.</p>}
    </Paper>
  );
}

// ---------------- Save drawers ----------------
export function SavesPanel() {
  const s = useSim();
  const { saveSlot, loadSlot, listSlots, loadFromText } = useGame();
  const [, force] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const slots = listSlots();
  const download = () => {
    const blob = new Blob([serialize(s)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `politicalmachine-${formatDate(s.week).replace(/[ ,]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <Paper title="The file drawers" file="Save & load" from="The executive clerk" subject={`Saves are kept in this browser. The game also files itself in the autosave drawer once a month. ${VERSION_LABEL} cannot read saves from earlier builds.`}>
      <div className="drawers">
        {SLOTS.map((slot) => {
          const m = slots.find((x) => x.slot === slot);
          return (
            <div key={slot} className="drawer">
              <div className="drawer-label">{slot === "auto" ? "Autosave" : `Drawer ${slot}`}</div>
              <div className="small">{m ? <>{m.date}, approval {pct(m.approval)}<br />filed {m.savedAt}</> : "empty"}</div>
              <div>
                {slot !== "auto" && <button className="btn" onClick={() => { saveSlot(slot); force((x) => x + 1); }}>{m ? "Overwrite" : "Save here"}</button>}
                <button className="btn" disabled={!m} onClick={() => loadSlot(slot)}>Load</button>
              </div>
            </div>
          );
        })}
      </div>
      <h2>Save files</h2>
      <button className="btn" onClick={download}>Download this game as a file</button>
      <button className="btn" onClick={() => fileRef.current?.click()}>Open a save file</button>
      <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) loadFromText(await f.text()); }} />
    </Paper>
  );
}
