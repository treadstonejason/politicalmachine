/**
 * Non-player actors each week: movements grow or fade with unmet demands
 * and bloc discontent; bosses want patronage; legislators' attitudes drift
 * with the President's popularity back home; national escalation rises
 * and falls.
 */
import type { Content } from "../core/content";
import type { Rng } from "../core/rng";
import type { BlocId, GameState, Levers, Movement, MovementKind } from "../types";
import { nationalBlocSat, stateApproval } from "../opinion/blocs";
import { log } from "../core/log";
import { clamp, round } from "../util";

const MOVEMENT_BLOCS: Record<MovementKind, BlocId[]> = {
  share_wealth: ["southern_whites", "farmers", "workers"],
  radio: ["catholic_ethnics", "workers", "farmers"],
  pension: ["middle_class", "farmers"],
  labor: ["workers", "catholic_ethnics"],
  business: ["business", "middle_class"],
  veterans: ["workers", "middle_class"],
  radical: ["workers", "jewish", "black_americans"],
  dry: ["southern_whites", "farmers"],
  farm_strike: ["farmers"],
};

export function unmet(mv: Movement, lv: Levers): number {
  let gap = 0;
  let total = 0;
  for (const [l, want] of Object.entries(mv.demands)) {
    const have = lv[l as keyof Levers];
    const w = want ?? 0;
    total += Math.abs(w);
    // Positive demand: wants at least `w`. Negative demand: wants the lever at zero.
    gap += w > 0 ? Math.max(0, w - have) : Math.min(Math.abs(w), Math.max(0, have));
  }
  return total > 0 ? clamp(gap / total, 0, 1) : 0;
}

function stepMovements(state: GameState, content: Content) {
  for (const mv of Object.values(state.movements)) {
    const blocs = MOVEMENT_BLOCS[mv.kind];
    const discontent = blocs.reduce((s, b) => s + Math.max(0, -nationalBlocSat(state, content, b)), 0) / blocs.length;
    const u = unmet(mv, state.levers);
    const grievance = state.week > 26 ? u : u * (state.week / 26);
    const target = clamp(0.03 + 0.5 * discontent + 0.2 * grievance + (mv.kind === "business" ? 0.25 * (state.levers.laborRights + Math.max(0, state.levers.taxHike)) : 0) - (mv.kind === "dry" ? 0.1 * state.levers.repealProhibition : 0), 0, 0.6);
    mv.strength = round(clamp(mv.strength + (target - mv.strength) * 0.03, 0, 1), 4);
    const stanceTarget = clamp(0.5 - 1.3 * grievance - (mv.kind === "share_wealth" ? 0.3 * Math.min(1, state.week / 52) : 0), -1, 1);
    const before = mv.stance;
    mv.stance = round(clamp(mv.stance + (stanceTarget - mv.stance) * 0.02), 4);
    if (before >= 0 && mv.stance < 0) log(state, "movement", `${mv.leader.name} of the ${mv.name} breaks with the President.`, 3, `${mv.leader.name.split(" ").pop()!.toUpperCase()} TURNS ON WHITE HOUSE`);
    // Hostile, strong movements drag their blocs' opinion
    if (mv.stance < 0 && mv.strength > 0.1) {
      for (const b of blocs) state.flags[`shock:${b}`] = (state.flags[`shock:${b}`] ?? 0) - 0.004 * mv.strength * -mv.stance * 10 * 0.1;
    }
    if (!mv.thirdParty && mv.stance < -0.25 && mv.strength > 0.22 && state.week > 100 && ["share_wealth", "radio", "pension", "farm_strike"].includes(mv.kind)) {
      mv.thirdParty = true;
      log(state, "movement", `${mv.leader.name} announces a third-party challenge for 1936 under the banner of the ${mv.name}.`, 3, "THIRD PARTY LAUNCHED");
    }
    // A movement led by a sitting member pulls that member's stance with it
    const leaderMember = state.members[mv.leaderId];
    if (leaderMember) leaderMember.stance = round(clamp(leaderMember.stance + (mv.stance - leaderMember.stance) * 0.05), 4);
  }
  state.flags["laborMilitancy"] = round(state.movements["mv_labor"]?.strength ?? 0, 4);
}

function stepPoliticians(state: GameState, content: Content) {
  const homeApproval: Record<string, number> = {};
  for (const s of content.states) homeApproval[s.code] = stateApproval(state.states[s.code]!, content);
  for (const b of Object.values(state.bosses)) {
    b.stance = round(clamp(b.stance - 0.004 * b.greed + (state.flags[`patronage:${b.id}`] ? 0.02 : 0)), 4);
    delete state.flags[`patronage:${b.id}`];
  }
  for (const m of Object.values(state.members)) {
    if (!m.inOffice) continue;
    const partyBase = m.party === "D" ? (m.startFaction === "bourbon" ? 0.05 : 0.25) : m.party === "R" ? (m.startFaction === "progressive_r" ? -0.05 : -0.4) : 0.05;
    const ideoGap = Math.abs(m.ideal.econ - state.protagonist.ideal.econ);
    let target = partyBase + (homeApproval[m.state]! - 0.5) * 1.5 - 0.4 * Math.max(0, ideoGap - 0.25);
    const boss = m.bossId ? state.bosses[m.bossId] : undefined;
    if (boss) target = target * 0.6 + boss.stance * 0.4;
    m.stance = round(clamp(m.stance + (target - m.stance) * 0.01), 4);
    m.owed = round(Math.max(0, m.owed * 0.995), 4);
  }
  for (const g of Object.values(state.governors)) {
    const target = (g.party === "D" ? 0.2 : -0.3) + (homeApproval[g.state]! - 0.5) * 1.5;
    g.stance = round(clamp(g.stance + (target - g.stance) * 0.01), 4);
  }
}

function stepEscalation(state: GameState, content: Content) {
  const e = state.economy;
  const hostile = Object.values(state.movements).reduce((s, mv) => s + (mv.stance < 0 ? mv.strength * -mv.stance : 0), 0);
  const target = clamp(
    0.05 + Math.max(0, e.unemployment - 15) / 35 + 0.6 * Math.max(0, 0.45 - state.approval) + 0.25 * e.strikes + 0.6 * hostile +
      0.2 * (state.flags["courtCrisis"] ?? 0) + 0.35 * state.levers.martialPowers + 0.1 * (state.flags["troopsUsed"] ?? 0),
    0, 1,
  );
  state.escalation = round(clamp(state.escalation + (target - state.escalation) * 0.03), 4);
  for (const s of content.states) {
    const sim = state.states[s.code]!;
    const farmDistress = s.farmPct / 100 * Math.max(0, (60 - e.farmPrices) / 60);
    sim.unrest = round(clamp(sim.unrest + (state.escalation * 0.7 + farmDistress * 0.5 - sim.unrest) * 0.05, 0, 1), 4);
  }
}

export function stepActors(state: GameState, content: Content, _rng: Rng) {
  stepMovements(state, content);
  stepPoliticians(state, content);
  stepEscalation(state, content);
}
