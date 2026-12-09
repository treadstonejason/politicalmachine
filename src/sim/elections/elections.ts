/**
 * Elections: primaries (incl. presidential "purges"), House, Senate,
 * governors, and the 1936 presidential race via the Electoral College.
 */
import type { Content } from "../core/content";
import type { Rng } from "../core/rng";
import type { ElectionResult, GameState, Member, Party } from "../types";
import { stateApproval, stateDemShare } from "../opinion/blocs";
import { log } from "../core/log";
import { clamp, logit, round, sigmoid } from "../util";
import { makeMember, makePerson, drawIdeology } from "../gen/person";
import { yearOf } from "../core/clock";

const emptyTally = (): Record<Party, number> => ({ D: 0, R: 0, FL: 0, P: 0 });

/** Statewide swing (logit) relative to 1932, plus third-party drag. */
export function stateSwing(state: GameState, content: Content, code: string, midterm: boolean): number {
  const s = content.stateBy[code]!;
  const share = stateDemShare(state.states[code]!, s, content);
  return logit(share) - logit(s.dem1932) - (midterm ? 0.05 : 0);
}

function runPrimary(state: GameState, content: Content, rng: Rng, m: Member, year: number): Member | null {
  if (m.party !== "D") return null;
  const purged = state.flags[`purge:${m.id}`] ? 1 : 0;
  const approvalHome = stateApproval(state.states[m.state]!, content);
  // Base risk, more for members far from their own voters; purges depend on popularity at home.
  let pLose = 0.03 + (m.traits.includes("corrupt") ? 0.03 : 0);
  if (purged) pLose += 0.45 * clamp((approvalHome - 0.45) * 3, 0, 1) * (content.stateBy[m.state]!.jimCrow ? 0.5 : 1);
  if (!rng.chance(pLose)) {
    if (purged) {
      m.stance = clamp(m.stance - 0.5);
      log(state, "election", `Purge fails: ${m.name} (${m.party}-${m.state}) survives the President's attempt to unseat him in the primary.`, 3, `${m.name.split(" ").pop()!.toUpperCase()} BEATS WHITE HOUSE PURGE`);
    }
    return null;
  }
  const pull = purged ? state.protagonist.ideal : undefined;
  const challenger = makeMember(rng, state, content, {
    chamber: m.chamber, party: "D", code: m.state, district: m.district, seatLean: m.seatLean, year,
    termEnds: m.chamber === "house" ? year + 2 : year + 6, pull, stance: purged ? 0.6 : 0.2,
  });
  log(state, "election", `${m.name} (${m.party}-${m.state}) loses the Democratic primary to ${challenger.name}${purged ? ", the President's choice" : ""}.`, purged ? 3 : 2);
  return challenger;
}

function seatContest(
  state: GameState, content: Content, rng: Rng, m: Member, year: number, swing: number, result: ElectionResult, midterm: boolean,
) {
  let incumbent: Member = m;
  const primaryWinner = runPrimary(state, content, rng, m, year);
  if (primaryWinner) {
    result.primaryLosses.push(m.id);
    incumbent = primaryWinner;
  }
  const incumbency = incumbent === m ? 0.25 : 0.08;
  const partySign = incumbent.party === "D" ? 1 : -1;
  const base = m.chamber === "house" ? logit(m.seatLean) : logit(content.stateBy[m.state]!.dem1932);
  let z = base + swing + partySign * incumbency + rng.normal(0, m.chamber === "house" ? 0.2 : 0.15);
  if (incumbent.party === "FL" || incumbent.party === "P") z = rng.chance(0.65 + swing * 0.2) ? -1 : z; // third-party incumbents run on their own base
  const demWins = z > 0;
  const keep = incumbent.party === "FL" || incumbent.party === "P" ? z < 0 : demWins === (incumbent.party === "D");
  m.inOffice = false;
  const termEnds = m.chamber === "house" ? year + 2 : year + 6;
  if (keep) {
    incumbent.inOffice = true;
    incumbent.termEnds = termEnds;
    if (incumbent !== m) {
      // inherit seniority slot (chairs go by seniority later)
      incumbent.committees = m.committees;
    } else {
      m.inOffice = true;
    }
    state.members[incumbent.id] = incumbent;
    result[m.chamber][incumbent.party]++;
  } else {
    const party: Party = incumbent.party === "D" ? "R" : "D";
    const winner = makeMember(rng, state, content, {
      chamber: m.chamber, party, code: m.state, district: m.district,
      seatLean: m.chamber === "house" ? sigmoid(logit(m.seatLean) + swing) : sigmoid(logit(content.stateBy[m.state]!.dem1932) + swing),
      year, termEnds, stance: party === "D" ? 0.35 : -0.35,
    });
    winner.committees = m.committees;
    state.members[winner.id] = winner;
    result.defeated.push(incumbent.id);
    result[m.chamber][party]++;
  }
  if (midterm) void 0;
}

function governorContest(state: GameState, content: Content, rng: Rng, code: string, year: number, swing: number, result: ElectionResult) {
  const govId = state.states[code]!.governorId;
  const g = state.governors[govId];
  if (!g || g.termEnds !== year) {
    if (g) result.governors[g.party]++;
    return;
  }
  const z = logit(content.stateBy[code]!.dem1932) + swing + rng.normal(0, 0.25) + (g.party === "D" ? 0.1 : -0.1);
  const party: Party = g.party === "FL" ? (rng.chance(0.6) ? "FL" : z > 0 ? "D" : "R") : z > 0 ? "D" : "R";
  if (party === g.party && rng.chance(0.7)) {
    g.termEnds = year + 2;
  } else {
    const p = makePerson(rng, state, content, code, "g");
    const { origin: _o, ...person } = p;
    state.governors[p.id] = { ...person, party, ideal: drawIdeology(rng, "senate", party === "FL" ? "D" : party, content.stateBy[code]!), stance: party === "D" ? 0.3 : -0.3, termEnds: year + 2, bio: `Elected governor of ${content.stateBy[code]!.name} in ${year}.` };
    state.states[code]!.governorId = p.id;
  }
  result.governors[party]++;
}

export function runGeneralElection(state: GameState, content: Content, rng: Rng, kind: "midterm" | "presidential"): ElectionResult {
  const year = yearOf(state.week);
  const midterm = kind === "midterm";
  const result: ElectionResult = { week: state.week, kind, house: emptyTally(), senate: emptyTally(), governors: emptyTally(), defeated: [], primaryLosses: [] };
  const swings = Object.fromEntries(content.states.map((s) => [s.code, stateSwing(state, content, s.code, midterm)]));
  for (const m of Object.values(state.members)) {
    if (!m.inOffice) continue;
    if (m.chamber === "house" || m.termEnds === year) seatContest(state, content, rng, m, year, swings[m.state]!, result, midterm);
    else result.senate[m.party]++;
  }
  for (const s of content.states) governorContest(state, content, rng, s.code, year, swings[s.code]!, result);
  for (const k of Object.keys(state.flags)) if (k.startsWith("purge:")) delete state.flags[k];
  reassignChairs(state);

  if (kind === "presidential") presidential(state, content, rng, result);

  state.elections.push(result);
  const h = result.house;
  const s = result.senate;
  log(state, "election", `${year} elections: House ${h.D} D, ${h.R} R, ${h.FL + h.P} other; Senate ${s.D} D, ${s.R} R, ${s.FL + s.P} other.`, 3,
    kind === "midterm" ? (h.D >= 313 ? "VOTERS ENDORSE PRESIDENT IN MIDTERMS" : h.D < 218 ? "REPUBLICANS SEIZE HOUSE" : "DEMOCRATS LOSE GROUND IN MIDTERMS") : undefined);
  return result;
}

function presidential(state: GameState, content: Content, rng: Rng, result: ElectionResult) {
  // Strongest hostile movement may run a third-party ticket
  const third = Object.values(state.movements).filter((mv) => mv.thirdParty && mv.strength > 0.12).sort((a, b) => b.strength - a.strength)[0];
  let ev = { dem: 0, rep: 0, other: 0 };
  let popD = 0;
  let popAll = 0;
  const stateResults: Record<string, number> = {};
  for (const s of content.states) {
    let dem = stateDemShare(state.states[s.code]!, s, content, rng.normal(0, 0.06));
    let otherShare = 0;
    if (third) {
      otherShare = third.strength * 0.55 * (third.leader.state === s.code ? 2.5 : 1) * (s.jimCrow && third.kind !== "share_wealth" ? 0.3 : 1);
      otherShare = clamp(otherShare, 0, 0.45);
      dem = dem * (1 - otherShare) - otherShare * 0.15;
    }
    const rep = 1 - dem - otherShare;
    const votes = s.pop;
    popD += dem * votes;
    popAll += votes;
    stateResults[s.code] = round(dem, 3);
    const evs = s.houseSeats + 2;
    if (dem > rep && dem > otherShare) ev.dem += evs;
    else if (rep > otherShare) ev.rep += evs;
    else ev.other += evs;
  }
  result.electoral = ev;
  result.popularDem = round(popD / popAll, 3);
  result.stateResults = stateResults;
  const won = ev.dem >= 266;
  log(state, "election", `Presidential election: the President ${won ? "is re-elected" : "is defeated"} with ${ev.dem} electoral votes to ${ev.rep}${ev.other ? ` (${third?.name ?? "third party"}: ${ev.other})` : ""}; ${(result.popularDem * 100).toFixed(1)}% of the popular vote.`, 3,
    won ? "PRESIDENT RE-ELECTED" : "PRESIDENT DEFEATED");
  state.over = { reason: won ? `Re-elected with ${ev.dem} electoral votes.` : `Defeated: ${ev.dem} electoral votes.`, week: state.week };
}

/** Committee chairs: most senior majority-party member on each committee. */
export function reassignChairs(state: GameState) {
  const counts = { house: { D: 0, R: 0 }, senate: { D: 0, R: 0 } } as Record<string, Record<string, number>>;
  for (const m of Object.values(state.members)) if (m.inOffice && (m.party === "D" || m.party === "R")) counts[m.chamber]![m.party]!++;
  for (const chamber of ["house", "senate"] as const) {
    const majority: Party = counts[chamber]!.D! >= counts[chamber]!.R! ? "D" : "R";
    const pool = Object.values(state.members).filter((m) => m.inOffice && m.chamber === chamber);
    for (const m of pool) delete m.chairOf;
    const committees = ["banking", "agriculture", "ways_means", "appropriations", "labor", "commerce", "judiciary", "military", "foreign"] as const;
    const senior = pool.filter((m) => m.party === majority).sort((a, b) => a.firstElected - b.firstElected || a.born - b.born);
    for (const c of committees) {
      const chair = senior.find((m) => m.committees.includes(c) && !m.chairOf) ?? senior.find((m) => !m.chairOf);
      if (chair) chair.chairOf = c;
    }
    // Leadership roles go to the most senior non-chairs if vacated
    for (const role of chamber === "house" ? ["Speaker", "Majority Leader", "Majority Whip"] : ["Majority Leader", "Majority Whip"]) {
      if (!pool.some((m) => m.role === role && m.party === majority)) {
        for (const m of pool) if (m.role === role) delete m.role;
        const pick = senior.find((m) => !m.chairOf && !m.role);
        if (pick) pick.role = role;
      }
    }
  }
}
