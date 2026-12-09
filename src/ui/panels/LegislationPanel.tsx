import { useState } from "react";
import { Paper, Bar } from "./Paper";
import { useGame, useSim, content } from "../store";
import { STAGE_NAMES, memberTag } from "../format";
import { committeeName, chairOf, reportChance } from "../../sim/congress/legislature";
import { whipCount, type WhipCategory } from "../../sim/congress/voteModel";
import { leversOf } from "../../sim/policy/levers";
import { leverAppeal } from "../../sim/opinion/blocs";
import { formatDate } from "../../sim/core/clock";
import type { Bill } from "../../sim/types";

const CAT_LABEL: Record<WhipCategory, string> = { yea: "Yea", lean_yea: "Leaning yea", undecided: "Undecided", lean_nay: "Leaning nay", nay: "Nay" };

export function LegislationPanel() {
  const s = useSim();
  const { focusBillId, openBill } = useGame();
  const [drafting, setDrafting] = useState(false);
  const bill = focusBillId ? s.bills[focusBillId] : undefined;
  const all = Object.values(s.bills).sort((a, b) => b.createdWeek - a.createdWeek);
  const live = all.filter((b) => b.stage !== "law" && b.stage !== "dead");
  const done = all.filter((b) => b.stage === "law" || b.stage === "dead");

  return (
    <Paper title="Legislation" subject="Bills before Congress and on your desk." wide aside={
      <div>
        <button className="btn primary" onClick={() => { setDrafting(true); openBill(null); }}>Draft a new bill</button>
        <h2>In play</h2>
        {live.length === 0 && <p className="small">Nothing before Congress. Draft a bill to start.</p>}
        <ul className="billlist">
          {live.map((b) => (
            <li key={b.id}>
              <button className={`linkish ${b.stage === "president" ? "urgent" : ""}`} onClick={() => { setDrafting(false); openBill(b.id); }}>{b.title}</button>
              <div className="small">{STAGE_NAMES[b.stage]}{b.origin === "congress" ? ", from Congress" : ""}</div>
            </li>
          ))}
        </ul>
        <h2>Laws and dead bills</h2>
        <ul className="billlist">
          {done.map((b) => (
            <li key={b.id}>
              <button className="linkish" onClick={() => { setDrafting(false); openBill(b.id); }}>{b.title}</button>
              <div className="small">{b.stage === "law" ? "Law" : "Dead"}</div>
            </li>
          ))}
        </ul>
      </div>
    }>
      {drafting || !bill ? <Drafting onDone={(id) => { setDrafting(false); openBill(id); }} /> : <BillView bill={bill} />}
    </Paper>
  );
}

function Drafting(props: { onDone: (id: string) => void }) {
  const s = useSim();
  const act = useGame((g) => g.act);
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState("");
  const enacted = new Set(s.laws.flatMap((l) => l.provisions.filter((p) => !l.struck.includes(p))));
  const provisions = Object.values(content.provisions);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const lv = leversOf(picked, content);

  const submit = () => {
    const before = new Set(Object.keys(s.bills));
    const r = act({ type: "introduceBill", title: name || "Administration Bill", provisions: picked });
    if (r.ok) {
      const id = Object.keys(s.bills).find((k) => !before.has(k));
      setPicked([]);
      setName("");
      if (id) props.onDone(id);
    }
  };

  return (
    <div>
      <h2>Draft a bill</h2>
      <p className="small">Choose the clauses. Bigger bills move policy further, which wins some members and loses others. Sending a bill to Congress costs 3 capital.</p>
      <label className="block">Short title <input className="field wide" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Emergency Relief Act" /></label>
      <div className="clauses">
        {provisions.map((p) => (
          <label key={p.id} className={`clause ${picked.includes(p.id) ? "on" : ""}`}>
            <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
            <span>
              <strong>{p.name}</strong>{enacted.has(p.id) ? <em> (already law)</em> : null}
              <span className="small block">{p.summary}</span>
              <span className="small block">Committee: {committeeName(p.committee, "house")}{Object.values(p.risk).some((r) => (r ?? 0) >= 0.4) ? ". Vulnerable in court." : ""}</span>
            </span>
          </label>
        ))}
      </div>
      {picked.length > 0 && (
        <div className="reaction">
          <h2>How the country would take it</h2>
          <table className="ledger compact">
            <tbody>
              {content.blocs.map((b) => {
                const a = leverAppeal(b, lv);
                return <tr key={b.id}><td>{b.name}</td><td><Bar value={a} min={-2} max={2} /> {a > 0.3 ? "pleased" : a < -0.3 ? "angry" : "indifferent"}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      )}
      <button className="btn primary" disabled={picked.length === 0} onClick={submit}>Send to Congress</button>
    </div>
  );
}

function BillView({ bill }: { bill: Bill }) {
  const s = useSim();
  const act = useGame((g) => g.act);
  const openMember = useGame((g) => g.openMember);
  const live = bill.stage !== "law" && bill.stage !== "dead";
  const chamber = bill.stage.startsWith("senate") || bill.stage === "conference" ? "senate" : "house";
  const whip = live ? whipCount(bill, chamber, s, content, bill.stage === "override" ? "override" : "passage") : null;
  const committeeStage = bill.stage === "house_committee" || bill.stage === "senate_committee";
  const chair = committeeStage ? chairOf(s, chamber, bill.committee) : undefined;
  const sponsor = bill.sponsorId ? s.members[bill.sponsorId] : undefined;

  return (
    <div>
      <h2>{bill.title}</h2>
      <p className="small">
        {bill.origin === "administration" ? "Sent up by your administration" : `Introduced by ${sponsor ? `${sponsor.name} (${memberTag(sponsor)})` : "a member"}`}, {formatDate(bill.createdWeek)}.
        Stage: <strong>{STAGE_NAMES[bill.stage]}</strong>{bill.deadReason ? `. ${bill.deadReason}` : ""}
      </p>
      <ul className="plain">
        {bill.provisions.map((p) => <li key={p}><strong>{content.provisions[p]?.name}</strong>: {content.provisions[p]?.summary}</li>)}
      </ul>

      {bill.stage === "president" && (
        <div className="desk-decision">
          <p>The bill is on your desk. If you do nothing it becomes law in ten days while Congress sits, or dies by pocket veto if Congress has gone home.</p>
          <button className="btn primary" onClick={() => act({ type: "sign", billId: bill.id })}>Sign into law</button>
          <button className="btn danger" onClick={() => act({ type: "veto", billId: bill.id })}>Veto</button>
        </div>
      )}

      {live && bill.stage !== "president" && (
        <div className="toolbar">
          <span>White House position:</span>
          <div className="seg">
            {(["support", "neutral", "oppose"] as const).map((p) => (
              <button key={p} className={bill.adminPosition === p ? "on" : ""} onClick={() => act({ type: "setPosition", billId: bill.id, position: p })}>{p === "support" ? "Support" : p === "oppose" ? "Oppose" : "No position"}</button>
            ))}
          </div>
          {bill.adminPosition === "support" && (
            <>
              <button className="btn" onClick={() => act({ type: "pushBill", billId: bill.id, amount: 5 })}>Lean on Congress (5 capital)</button>
              <button className="btn" onClick={() => act({ type: "fireside", billId: bill.id })}>Take it to the people by radio</button>
            </>
          )}
        </div>
      )}

      {chair && (
        <p className="small">In the {committeeName(bill.committee, chamber)} Committee. Chairman <button className="linkish" onClick={() => openMember(chair.id)}>{chair.name} ({memberTag(chair)})</button> controls the schedule. Chance it reaches the floor this week: {(reportChance(s, content, bill, chamber) * 100).toFixed(0)}%.</p>
      )}

      {whip && (
        <>
          <h2>Whip count, {chamber === "senate" ? "Senate" : "House"}</h2>
          <p className="small">Expected yeas {whip.expectedYea.toFixed(0)} of {whip.total}; {whip.needed} needed{bill.stage === "override" ? " to override" : ""}.</p>
          <div className="whip">
            {(Object.keys(CAT_LABEL) as WhipCategory[]).map((c) => (
              <div key={c} className={`whipcol ${c}`}>
                <div className="whipnum">{whip.categories[c]}</div>
                <div className="small">{CAT_LABEL[c]}</div>
              </div>
            ))}
          </div>
          <h2>Persuadable</h2>
          <table className="ledger compact">
            <tbody>
              {whip.members.filter((x) => x.cat === "undecided" || x.cat === "lean_nay").slice(0, 14).map((x) => {
                const m = s.members[x.id]!;
                return (
                  <tr key={x.id} className="clickable" onClick={() => openMember(m.id)}>
                    <td>{m.name}</td><td>{memberTag(m)}</td><td><Bar value={x.p} /> {(x.p * 100).toFixed(0)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      {bill.rollCalls.length > 0 && (
        <>
          <h2>Roll calls</h2>
          <table className="ledger compact">
            <tbody>
              {bill.rollCalls.map((rc, i) => <tr key={i}><td>{formatDate(rc.week)}</td><td>{rc.question}</td><td>{rc.yea}–{rc.nay}</td><td>{rc.passed ? "carried" : "failed"}</td></tr>)}
            </tbody>
          </table>
        </>
      )}
      <h2>Record</h2>
      <ul className="plain small">
        {bill.log.map((l, i) => <li key={i}>{formatDate(l.week)}: {l.text}</li>)}
      </ul>
    </div>
  );
}
