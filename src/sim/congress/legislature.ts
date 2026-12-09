/**
 * Bill lifecycle: committee → House floor → Senate committee → Senate floor
 * (filibuster / cloture) → conference → President (sign / veto / pocket veto)
 * → override → law.
 */
import type { Content } from "../core/content";
import type { Rng } from "../core/rng";
import type { Bill, BillStage, Chamber, CommitteeId, GameState, Law, Member, RollCall } from "../types";
import { formatDate, inRegularSession, KEY_WEEKS } from "../core/clock";
import { applyPolicyShift, shiftOf } from "../policy/levers";
import { memberUtility, type Question, yeaProbability } from "./voteModel";
import { log } from "../core/log";
import { clamp } from "../util";

export function inSession(state: GameState): boolean {
  return inRegularSession(state.week) || state.specialSession;
}

export function newId(state: GameState, prefix: string): string {
  return `${prefix}${state.nextId++}`;
}

export function mainCommittee(provisions: string[], content: Content): CommitteeId {
  const counts: Partial<Record<CommitteeId, number>> = {};
  for (const id of provisions) {
    const c = content.provisions[id]?.committee;
    if (c) counts[c] = (counts[c] ?? 0) + 1;
  }
  return (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] as CommitteeId) ?? "judiciary";
}

export function introduceBill(
  state: GameState,
  content: Content,
  opts: { title: string; provisions: string[]; origin: Bill["origin"]; sponsorId?: string; adminPosition: Bill["adminPosition"] },
): Bill {
  const provisions = [...new Set(opts.provisions)].filter((p) => content.provisions[p]);
  if (provisions.length === 0) throw new Error("A bill needs at least one valid provision");
  const bill: Bill = {
    id: newId(state, "bill"),
    title: opts.title,
    provisions,
    origin: opts.origin,
    sponsorId: opts.sponsorId,
    adminPosition: opts.adminPosition,
    stage: "house_committee",
    stageSince: state.week,
    createdWeek: state.week,
    committee: mainCommittee(provisions, content),
    pushed: 0,
    rollCalls: [],
    log: [{ week: state.week, text: `Introduced and referred to the ${committeeName(mainCommittee(provisions, content), "house")} Committee.` }],
  };
  state.bills[bill.id] = bill;
  const sponsor = opts.sponsorId ? state.members[opts.sponsorId] : undefined;
  log(state, "vote", `${bill.title} introduced${sponsor ? ` by ${sponsor.name} (${sponsor.party}-${sponsor.state})` : " at the President's request"}.`, 1);
  return bill;
}

export function committeeName(c: CommitteeId, chamber: Chamber): string {
  const names: Record<CommitteeId, string> = {
    banking: "Banking and Currency", agriculture: "Agriculture", ways_means: chamber === "house" ? "Ways and Means" : "Finance",
    appropriations: "Appropriations", labor: "Labor", commerce: chamber === "house" ? "Interstate Commerce" : "Commerce",
    judiciary: "Judiciary", military: "Military Affairs", foreign: chamber === "house" ? "Foreign Affairs" : "Foreign Relations",
  };
  return names[c];
}

export function chairOf(state: GameState, chamber: Chamber, c: CommitteeId): Member | undefined {
  return Object.values(state.members).find((m) => m.inOffice && m.chamber === chamber && m.chairOf === c);
}

function setStage(bill: Bill, stage: BillStage, week: number, text: string) {
  bill.stage = stage;
  bill.stageSince = week;
  bill.log.push({ week, text });
}

function kill(state: GameState, bill: Bill, reason: string, importance: 1 | 2 | 3 = 2) {
  setStage(bill, "dead", state.week, reason);
  bill.deadReason = reason;
  log(state, "vote", `${bill.title}: ${reason}`, importance);
}

export function rollCall(state: GameState, content: Content, rng: Rng, bill: Bill, chamber: Chamber, question: Question): RollCall {
  const ms = Object.values(state.members).filter((m) => m.inOffice && m.chamber === chamber);
  const votes: Record<string, boolean> = {};
  let yea = 0;
  for (const m of ms) {
    let p = yeaProbability(m, bill, state, content, question);
    if (question === "cloture" && m.ideal.race > 0.5) p *= 0.6; // Southern senators defend unlimited debate
    const v = rng.next() < p;
    votes[m.id] = v;
    if (v) yea++;
    if (bill.adminPosition !== "neutral" && question !== "cloture") {
      m.totalVotes++;
      if (v === (bill.adminPosition === "support")) m.agreeVotes++;
    }
  }
  const nay = ms.length - yea;
  const required: RollCall["required"] = question === "passage" ? "majority" : question === "cloture" ? "cloture" : "two_thirds";
  const passed = required === "majority" ? yea > nay : yea >= Math.ceil((2 / 3) * ms.length);
  const rc: RollCall = { week: state.week, chamber, question: questionText(question, chamber), yea, nay, passed, votes, required };
  bill.rollCalls.push(rc);
  return rc;
}

function questionText(q: Question, chamber: Chamber) {
  const ch = chamber === "house" ? "House" : "Senate";
  return q === "passage" ? `${ch} passage` : q === "override" ? `${ch} veto override` : "Cloture";
}

/** Chance per week that a committee reports a bill. */
export function reportChance(state: GameState, content: Content, bill: Bill, chamber: Chamber): number {
  const chair = chairOf(state, chamber, bill.committee);
  const pChair = chair ? yeaProbability(chair, bill, state, content) : 0.5;
  const emergency = bill.provisions.some((p) => content.provisions[p]?.emergency);
  let base = pChair > 0.5 ? 0.45 : pChair > 0.3 ? 0.15 : 0.03;
  if (emergency && state.economy.bankHealth < 0.4) base = 0.95;
  if (chair?.traits.includes("dealmaker")) base *= 1.15;
  return clamp(base + 0.015 * bill.pushed, 0, 0.98);
}

/** Does a determined Senate minority filibuster? */
export function filibusterBloc(state: GameState, content: Content, bill: Bill): Member[] {
  // Filibusters were rare and mostly about race; otherwise only truly bitter opposition talks a bill to death.
  const raceBill = Math.abs(shiftOf(bill.provisions, content).race) > 0.1;
  const threshold = raceBill ? -2.5 : -6;
  return Object.values(state.members).filter((m) => {
    if (!m.inOffice || m.chamber !== "senate") return false;
    return memberUtility(m, bill, state, content).total < threshold;
  });
}

/** Emergency measures in a crisis can clear several stages in one week (the real banking bill passed in a day). */
function fastTrack(state: GameState, content: Content, bill: Bill): boolean {
  return bill.provisions.some((p) => content.provisions[p]?.emergency) && state.economy.bankHealth < 0.4 && bill.adminPosition === "support";
}

export function stepLegislature(state: GameState, content: Content, rng: Rng) {
  for (const bill of Object.values(state.bills)) {
    const steps = fastTrack(state, content, bill) ? 6 : 1;
    for (let i = 0; i < steps; i++) {
      const before = bill.stage;
      stepBill(state, content, rng, bill);
      if (bill.stage === before || bill.stage === "president") break;
    }
  }
}

function stepBill(state: GameState, content: Content, rng: Rng, bill: Bill) {
  const sitting = inSession(state);
  {
    if (bill.stage === "law" || bill.stage === "dead") return;
    if (state.week === KEY_WEEKS.congress74Opens && bill.createdWeek < KEY_WEEKS.congress74Opens) {
      kill(state, bill, "Died with the end of the 73rd Congress.", 1);
      return;
    }
    const waited = state.week - bill.stageSince;
    switch (bill.stage) {
      case "drafting":
        break;
      case "house_committee":
      case "senate_committee": {
        if (!sitting) break;
        const chamber: Chamber = bill.stage === "house_committee" ? "house" : "senate";
        if (rng.next() < reportChance(state, content, bill, chamber)) {
          setStage(bill, chamber === "house" ? "house_floor" : "senate_floor", state.week, `Reported favorably by the ${committeeName(bill.committee, chamber)} Committee.`);
        } else if (waited === 8) {
          const chair = chairOf(state, chamber, bill.committee);
          if (chair) log(state, "vote", `${bill.title} is stuck in committee; Chairman ${chair.name} (${chair.party}-${chair.state}) refuses to schedule hearings.`, 2);
        }
        break;
      }
      case "house_floor": {
        if (!sitting) break;
        const rc = rollCall(state, content, rng, bill, "house", "passage");
        if (rc.passed) setStage(bill, "senate_committee", state.week, `Passed the House ${rc.yea}–${rc.nay}.`);
        else kill(state, bill, `Defeated in the House ${rc.yea}–${rc.nay}.`);
        if (rc.passed) log(state, "vote", `House passes ${bill.title}, ${rc.yea}–${rc.nay}.`, 2);
        break;
      }
      case "senate_floor": {
        if (!sitting) break;
        const bloc = filibusterBloc(state, content, bill);
        if (bloc.length >= 6 && !state.flags[`filibuster:${bill.id}`]) {
          state.flags[`filibuster:${bill.id}`] = 1;
          bill.log.push({ week: state.week, text: `Filibuster led by ${bloc[0]!.name} (${bloc[0]!.party}-${bloc[0]!.state}) and ${bloc.length - 1} others.` });
          log(state, "vote", `Filibuster! ${bloc.length} senators hold the floor against ${bill.title}.`, 3);
          break;
        }
        if (state.flags[`filibuster:${bill.id}`]) {
          const cl = rollCall(state, content, rng, bill, "senate", "cloture");
          if (!cl.passed) {
            if (waited >= 3 && bill.pushed < 20) kill(state, bill, `Talked to death: cloture failed ${cl.yea}–${cl.nay}; leadership pulls the bill.`, 3);
            else bill.log.push({ week: state.week, text: `Cloture fails ${cl.yea}–${cl.nay}. The filibuster continues.` });
            break;
          }
          bill.log.push({ week: state.week, text: `Cloture invoked ${cl.yea}–${cl.nay}.` });
          delete state.flags[`filibuster:${bill.id}`];
        }
        const rc = rollCall(state, content, rng, bill, "senate", "passage");
        if (rc.passed) {
          setStage(bill, "conference", state.week, `Passed the Senate ${rc.yea}–${rc.nay}.`);
          log(state, "vote", `Senate passes ${bill.title}, ${rc.yea}–${rc.nay}.`, 2);
        } else kill(state, bill, `Defeated in the Senate ${rc.yea}–${rc.nay}.`);
        break;
      }
      case "conference":
        setStage(bill, "president", state.week, "Enrolled and sent to the President.");
        log(state, "vote", `${bill.title} is on the President's desk.`, 3);
        break;
      case "president":
        // Ten days (Sundays excepted): after 2 weeks it becomes law without signature, or is pocket-vetoed if Congress has gone home.
        if (waited >= 2) {
          if (sitting) enact(state, content, bill, "Became law without the President's signature.");
          else kill(state, bill, "Pocket veto: Congress adjourned while the bill sat unsigned.", 2);
        }
        break;
      case "override": {
        if (!sitting) break;
        const h = rollCall(state, content, rng, bill, "house", "override");
        if (!h.passed) {
          kill(state, bill, `Veto sustained: House override vote ${h.yea}–${h.nay} falls short of two-thirds.`, 3);
          state.protagonist.capital = clamp(state.protagonist.capital + 4, 0, 100);
          break;
        }
        const s = rollCall(state, content, rng, bill, "senate", "override");
        if (s.passed) {
          enact(state, content, bill, `Enacted over the President's veto (House ${h.yea}–${h.nay}, Senate ${s.yea}–${s.nay}).`);
          state.protagonist.capital = clamp(state.protagonist.capital - 10, 0, 100);
          log(state, "law", `Congress overrides the President's veto of ${bill.title}.`, 3);
        } else {
          kill(state, bill, `Veto sustained: Senate override vote ${s.yea}–${s.nay}.`, 3);
          state.protagonist.capital = clamp(state.protagonist.capital + 4, 0, 100);
        }
        break;
      }
    }
  }
}

export function enact(state: GameState, content: Content, bill: Bill, text: string): Law {
  setStage(bill, "law", state.week, text);
  const law: Law = { id: newId(state, "law"), billId: bill.id, title: bill.title, provisions: [...bill.provisions], enactedWeek: state.week, struck: [] };
  state.laws.push(law);
  applyPolicyShift(state, shiftOf(bill.provisions, content));
  if (bill.provisions.includes("industrial_codes")) state.flags["codesWeek"] = state.week;
  const pat = bill.provisions.reduce((s, p) => s + (content.provisions[p]?.patronage ?? 0), 0);
  state.flags["patronagePool"] = Math.max(0, (state.flags["patronagePool"] ?? 0) + pat * 10);
  log(state, "law", `${bill.title} becomes law (${formatDate(state.week)}).`, 3, `${bill.title.toUpperCase()} IS LAW`);
  return law;
}

export function signBill(state: GameState, content: Content, bill: Bill) {
  if (bill.stage !== "president") throw new Error("Bill is not on the President's desk");
  enact(state, content, bill, "Signed by the President.");
  if (bill.sponsorId && state.members[bill.sponsorId]) state.members[bill.sponsorId]!.stance = clamp(state.members[bill.sponsorId]!.stance + 0.1);
}

export function vetoBill(state: GameState, bill: Bill) {
  if (bill.stage !== "president") throw new Error("Bill is not on the President's desk");
  setStage(bill, "override", state.week, "Vetoed by the President.");
  log(state, "vote", `The President vetoes ${bill.title}.`, 3, "PRESIDENT VETOES " + bill.title.toUpperCase());
  if (bill.sponsorId && state.members[bill.sponsorId]) state.members[bill.sponsorId]!.stance = clamp(state.members[bill.sponsorId]!.stance - 0.25);
  bill.adminPosition = "oppose";
}
