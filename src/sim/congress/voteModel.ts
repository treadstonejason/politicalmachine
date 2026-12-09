/**
 * The legislator vote model.
 *
 *   logit P(yea) = ideology + district + party + president + favors + crisis
 *                + relationships + private conviction
 *
 * Ideology is a quadratic spatial model: the bill moves policy from the
 * status quo `sq` by shift `d`; a member gains d·(x − (sq + d/2)) per axis.
 * Axis weights are fitted on real 73rd Congress roll calls (see
 * scripts/calibrate-votes.ts); the other terms are design constants.
 */
import type { Content } from "../core/content";
import type { Bill, GameState, Member, Party } from "../types";
import { AXES } from "../types";
import { leversOf, shiftOf } from "../policy/levers";
import { leverAppeal, stateApproval } from "../opinion/blocs";
import { clamp, hashNormal, sigmoid } from "../util";

export interface UtilityParts {
  ideology: number;
  district: number;
  party: number;
  president: number;
  favors: number;
  crisis: number;
  relations: number;
  conviction: number;
  total: number;
}

export type Question = "passage" | "override" | "cloture";

/** Leadership position of a party on a bill: +1 whip for, −1 against, 0 free vote. */
export function leadershipPosition(state: GameState, bill: Bill, party: Party): number {
  const adminParty: Party = "D";
  const pos = bill.adminPosition === "support" ? 1 : bill.adminPosition === "oppose" ? -1 : 0;
  if (party === adminParty) return pos;
  if (party === "R") return pos === 0 ? 0 : state.approval > 0.62 ? 0 : -pos * 0.6;
  return 0;
}

export function memberUtility(m: Member, bill: Bill, state: GameState, content: Content, question: Question = "passage"): UtilityParts {
  const w = content.weights;
  const d = shiftOf(bill.provisions, content);
  let ideology = 0;
  for (const a of AXES) {
    const mid = state.policy[a] + d[a] / 2;
    ideology += w.ideo[a] * d[a] * (m.ideal[a] - mid);
  }

  // Constituency: what this member's voters think of the bill's levers
  const s = content.stateBy[m.state]!;
  const sim = state.states[m.state]!;
  const lv = leversOf(bill.provisions, content);
  let appeal = 0;
  let wsum = 0;
  for (const b of content.blocs) {
    const bs = sim.blocs[b.id];
    // House members from safe-D seats lean toward D-leaning blocs and vice versa
    const tilt = m.chamber === "house" ? 1 + (m.seatLean - s.dem1932) * (b.demLean - 0.5) * 4 : 1;
    const wt = bs.share * bs.turnout * Math.max(0.1, tilt);
    appeal += wt * leverAppeal(b, lv);
    wsum += wt;
  }
  const district = w.district * Math.tanh(appeal / Math.max(1e-6, wsum));

  // Party leadership
  const lead = leadershipPosition(state, bill, m.party);
  const factionLoyalty = m.startFaction === "bourbon" ? 0.6 : m.startFaction === "progressive_r" || m.startFaction === "radical" ? 0.3 : 1;
  const party = w.party * lead * factionLoyalty * 3;

  // President: popularity back home + personal relationship
  let president = 0;
  const pos = bill.adminPosition === "support" ? 1 : bill.adminPosition === "oppose" ? -1 : 0;
  if (pos !== 0) {
    const homeApproval = stateApproval(sim, content);
    const partyFactor = m.party === "D" ? 1 : m.party === "R" ? 0.35 : 0.6;
    let pull = w.president * partyFactor * ((homeApproval - 0.5) * 2 + m.stance * 0.8 + Math.min(bill.pushed, 30) / 30);
    if (m.traits.includes("independent")) pull *= 0.5;
    if (m.traits.includes("loyal")) pull *= 1.3;
    president = pos * pull;
  }
  if (question === "override") president *= 1.5; // overrides are about the President

  const favors = pos > 0 ? w.favor * Math.min(m.owed, 3) : pos < 0 ? -w.favor * 0.5 * Math.min(m.owed, 3) : 0;

  // Rally effect for emergency measures while the banks are collapsing
  const emergency = bill.provisions.some((p) => content.provisions[p]?.emergency);
  const crisis = emergency ? w.crisis * clamp(0.6 - state.economy.bankHealth, 0, 0.6) * 2 + w.crisis * 0.5 * state.escalation : 0;

  let relations = 0;
  if (bill.sponsorId) {
    for (const r of content.world.history.relations) {
      const pair = (r.a === m.id && r.b === bill.sponsorId) || (r.b === m.id && r.a === bill.sponsorId);
      if (!pair) continue;
      relations += r.kind === "feud" ? -0.6 : 0.5;
    }
  }

  const conviction = hashNormal(`${m.id}:${bill.id}`) * w.noise * (m.traits.includes("stubborn") ? 1.4 : 1);
  const total = ideology + district + party + president + favors + crisis + relations + conviction + w.bias;
  return { ideology, district, party, president, favors, crisis, relations, conviction, total };
}

export function yeaProbability(m: Member, bill: Bill, state: GameState, content: Content, question: Question = "passage"): number {
  return sigmoid(memberUtility(m, bill, state, content, question).total);
}

export type WhipCategory = "yea" | "lean_yea" | "undecided" | "lean_nay" | "nay";
export function whipCategory(p: number): WhipCategory {
  if (p >= 0.85) return "yea";
  if (p >= 0.6) return "lean_yea";
  if (p > 0.4) return "undecided";
  if (p > 0.15) return "lean_nay";
  return "nay";
}

export interface WhipCount {
  chamber: Member["chamber"];
  total: number;
  expectedYea: number;
  needed: number;
  categories: Record<WhipCategory, number>;
  members: { id: string; p: number; cat: WhipCategory }[];
}

export function whipCount(bill: Bill, chamber: Member["chamber"], state: GameState, content: Content, question: Question = "passage"): WhipCount {
  const ms = Object.values(state.members).filter((m) => m.inOffice && m.chamber === chamber);
  const categories: Record<WhipCategory, number> = { yea: 0, lean_yea: 0, undecided: 0, lean_nay: 0, nay: 0 };
  let expectedYea = 0;
  const members = ms.map((m) => {
    const p = yeaProbability(m, bill, state, content, question);
    const cat = whipCategory(p);
    categories[cat]++;
    expectedYea += p;
    return { id: m.id, p, cat };
  });
  const needed = question === "passage" ? Math.floor(ms.length / 2) + 1 : Math.ceil((ms.length * 2) / 3);
  return { chamber, total: ms.length, expectedYea, needed, categories, members: members.sort((a, b) => a.p - b.p) };
}
