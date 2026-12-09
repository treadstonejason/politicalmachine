import { useMemo, useState } from "react";
import { Paper, Bar } from "./Paper";
import { Hemicycle, SeatLegend, type SeatMode } from "./Charts";
import { useGame, useSim, content } from "../store";
import { FACTION_NAMES, memberTag, partyName, stanceWord, title } from "../format";
import { stateApproval } from "../../sim/opinion/blocs";
import { committeeName } from "../../sim/congress/legislature";
import { yeaProbability } from "../../sim/congress/voteModel";
import type { Chamber, Member } from "../../sim/types";
import { yearOf } from "../../sim/core/clock";

export function CongressPanel() {
  const s = useSim();
  const openMember = useGame((g) => g.openMember);
  const [chamber, setChamber] = useState<Chamber>("senate");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"state" | "stance" | "seniority">("stance");
  const [mode, setMode] = useState<SeatMode>("party");
  const [roster, setRoster] = useState(false);
  const seated = useMemo(() => Object.values(s.members).filter((m) => m.inOffice && m.chamber === chamber), [s, chamber]);
  const showRoster = roster || query.trim() !== "";

  const members = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(s.members)
      .filter((m) => m.inOffice && m.chamber === chamber)
      .filter((m) => !q || m.name.toLowerCase().includes(q) || m.state.toLowerCase() === q || FACTION_NAMES[m.startFaction].toLowerCase().includes(q))
      .sort((a, b) => (sort === "state" ? a.state.localeCompare(b.state) : sort === "stance" ? b.stance - a.stance : a.firstElected - b.firstElected));
  }, [s, chamber, query, sort]);

  const tally = (p: string) => Object.values(s.members).filter((m) => m.inOffice && m.chamber === chamber && m.party === p).length;

  return (
    <Paper
      title={chamber === "senate" ? "The Senate" : "The House of Representatives"}
      subject={`${tally("D")} Democrats, ${tally("R")} Republicans, ${tally("FL") + tally("P")} others. Click a name to see a member and pick up the telephone.`}
      wide
      aside={<Factions />}
    >
      <div className="toolbar">
        <div className="seg">
          <button className={chamber === "senate" ? "on" : ""} onClick={() => setChamber("senate")}>Senate</button>
          <button className={chamber === "house" ? "on" : ""} onClick={() => setChamber("house")}>House</button>
        </div>
        <div className="seg">
          <button className={mode === "party" ? "on" : ""} onClick={() => setMode("party")}>By party</button>
          <button className={mode === "stance" ? "on" : ""} onClick={() => setMode("stance")}>Toward you</button>
          <button className={mode === "wing" ? "on" : ""} onClick={() => setMode("wing")}>By wing</button>
        </div>
      </div>
      <Hemicycle members={seated} mode={mode} onPick={openMember} width={chamber === "house" ? 680 : 560} label={`Seats in the ${chamber}`} />
      <SeatLegend members={seated} mode={mode} />
      <div className="toolbar roster-bar">
        <button className="btn ghost" onClick={() => setRoster(!roster)}>{showRoster ? "Hide the roster" : `Show the roster (${seated.length} names)`}</button>
        <input className="field" placeholder="Name, state (TX) or faction" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Filter members" />
        <label>
          Sort by{" "}
          <select className="field" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="stance">attitude to you</option>
            <option value="state">state</option>
            <option value="seniority">seniority</option>
          </select>
        </label>
      </div>
      {showRoster && <table className="ledger">
        <thead>
          <tr><th>Member</th><th>Seat</th><th>Wing</th><th>Post</th><th>Toward you</th><th>Owes</th></tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.id} onClick={() => openMember(m.id)} className="clickable">
              <td>{m.name}{m.nickname ? <em> “{m.nickname}”</em> : null}</td>
              <td>{memberTag(m)}</td>
              <td>{FACTION_NAMES[m.startFaction]}</td>
              <td>{m.role ?? (m.chairOf ? `Chair, ${committeeName(m.chairOf, m.chamber)}` : "")}</td>
              <td><Bar value={m.stance} min={-1} max={1} /> {stanceWord(m.stance)}</td>
              <td>{m.owed >= 0.5 ? m.owed.toFixed(1) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>}
    </Paper>
  );
}

function Factions() {
  const s = useSim();
  return (
    <div>
      <h2>Blocs on the Hill</h2>
      <p className="small">Regrouped each month from how members vote and feel about you.</p>
      {s.factions.map((f) => (
        <div key={f.id} className="faction">
          <strong>{f.name}</strong>
          <div className="small">{f.memberIds.length} members, {stanceWord(f.stance)} toward you</div>
          <Bar value={f.stance} min={-1} max={1} />
        </div>
      ))}
    </div>
  );
}

export function MemberPanel() {
  const s = useSim();
  const { focusMemberId, act, open } = useGame();
  const m: Member | undefined = focusMemberId ? s.members[focusMemberId] : undefined;
  if (!m) return null;
  const st = content.stateBy[m.state]!;
  const home = stateApproval(s.states[m.state]!, content);
  const bills = Object.values(s.bills).filter((b) => b.stage !== "law" && b.stage !== "dead" && b.adminPosition === "support");
  const relations = content.world.history.relations.filter((r) => r.a === m.id || r.b === m.id);
  const nameOf = (id: string) => s.members[id]?.name ?? "a former member";
  const rival = content.world.history.conventionRivals[m.id];
  const boss = m.bossId ? s.bosses[m.bossId] : undefined;
  const year = yearOf(s.week);

  return (
    <Paper title={`${title(m)} ${m.name}`} subject={`${partyName[m.party]}, ${st.name}${m.district ? `, district ${m.district}` : ""}. ${FACTION_NAMES[m.startFaction]}.`} aside={
      <div>
        <h2>The telephone</h2>
        <p className="small">One call every four weeks. Appeals cost 2 capital; patronage and projects draw on the patronage pool ({(s.flags["patronagePool"] ?? 0).toFixed(0)} left).</p>
        <button className="btn" onClick={() => act({ type: "callMember", memberId: m.id, approach: "appeal" })}>Make a personal appeal</button>
        <button className="btn" onClick={() => act({ type: "callMember", memberId: m.id, approach: "patronage" })}>Offer federal jobs for his people</button>
        <button className="btn" onClick={() => act({ type: "callMember", memberId: m.id, approach: "project" })}>Promise a project in his district</button>
        {m.party === "D" && (m.chamber === "house" || m.termEnds === year) && (
          <button className="btn danger" onClick={() => act({ type: "purge", memberId: m.id })}>Back a primary challenger (12 capital)</button>
        )}
        <button className="btn ghost" onClick={() => open("congress")}>Back to the roster</button>
      </div>
    }>
      <p>{m.bio}</p>
      <table className="ledger compact">
        <tbody>
          <tr><th>Toward you</th><td><Bar value={m.stance} min={-1} max={1} /> {stanceWord(m.stance)}</td></tr>
          <tr><th>Favors owed</th><td>{m.owed.toFixed(1)}</td></tr>
          <tr><th>Voted with you</th><td>{m.totalVotes ? `${m.agreeVotes} of ${m.totalVotes}` : "no record yet"}</td></tr>
          <tr><th>Your approval in {st.name}</th><td>{(home * 100).toFixed(0)}%</td></tr>
          <tr><th>Committees</th><td>{m.committees.map((c) => committeeName(c, m.chamber)).join(", ")}{m.chairOf ? ` (chairs ${committeeName(m.chairOf, m.chamber)})` : ""}</td></tr>
          <tr><th>In Congress since</th><td>{m.firstElected}; term ends {m.termEnds}</td></tr>
          <tr><th>Character</th><td>{m.traits.join(", ")}</td></tr>
          {boss && <tr><th>Machine</th><td>{boss.machine} ({boss.name})</td></tr>}
          {rival && <tr><th>1932 convention</th><td>Backed {rival}</td></tr>}
        </tbody>
      </table>
      {relations.length > 0 && (
        <>
          <h2>History</h2>
          <ul className="plain">
            {relations.map((r, i) => (
              <li key={i}>{r.kind === "feud" ? "Feud" : r.kind === "ally" ? "Ally" : "Mentor"} with {nameOf(r.a === m.id ? r.b : r.a)} since {r.since}: {r.reason}.</li>
            ))}
          </ul>
        </>
      )}
      {bills.length > 0 && (
        <>
          <h2>How he leans on your bills</h2>
          <table className="ledger compact">
            <tbody>
              {bills.map((b) => {
                const p = yeaProbability(m, b, s, content);
                return <tr key={b.id}><td>{b.title}</td><td><Bar value={p} /> {(p * 100).toFixed(0)}% likely yea</td></tr>;
              })}
            </tbody>
          </table>
        </>
      )}
    </Paper>
  );
}
