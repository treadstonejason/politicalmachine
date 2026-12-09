/**
 * Voter blocs per state: composition from 1930 census figures, satisfaction
 * with the President, and the resulting approval / vote shares.
 */
import type { Content } from "../core/content";
import type { BlocDef, BlocId, BlocState, GameState, Levers, StateBase, StateSim } from "../types";
import { clamp, logit, sigmoid } from "../util";

export const BLOC_IDS: BlocId[] = ["farmers", "southern_whites", "black_americans", "workers", "catholic_ethnics", "jewish", "middle_class", "business"];

export function blocShares(s: StateBase): Record<BlocId, number> {
  const black = s.blackPct / 100;
  const jewish = s.jewishPct / 100;
  const out: Record<BlocId, number> = { farmers: 0, southern_whites: 0, black_americans: black, workers: 0, catholic_ethnics: 0, jewish, middle_class: 0, business: 0 };
  if (s.jimCrow) {
    out.business = 0.04;
    out.catholic_ethnics = (s.catholicPct / 100) * 0.8;
    out.southern_whites = Math.max(0, 1 - black - jewish - out.business - out.catholic_ethnics);
  } else {
    const cath = (s.catholicPct / 100) * 0.85;
    out.catholic_ethnics = cath;
    out.business = 0.05;
    out.farmers = (s.farmPct / 100) * (1 - cath * 0.5) * (1 - black);
    const rest = Math.max(0, 1 - black - jewish - cath - out.farmers - out.business);
    out.workers = rest * (0.3 + 0.4 * (s.urbanPct / 100));
    out.middle_class = rest - out.workers;
  }
  const total = Object.values(out).reduce((a, b) => a + b, 0);
  for (const k of BLOC_IDS) out[k] = out[k] / total;
  return out;
}

export function effectiveTurnout(s: StateBase, bloc: BlocDef): number {
  if (s.jimCrow && bloc.id === "black_americans") return 0.03;
  if (s.region === "border" && bloc.id === "black_americans") return bloc.turnout * 0.7;
  if (s.jimCrow) return bloc.turnout * 0.8;
  return bloc.turnout;
}

/** Sat → shift in Democratic vote logit. Small: party loyalty is sticky (1932→1936 real swing ≈ +0.25 logit). */
export const SAT_TO_VOTE = 0.7;
/** Sat → approval logit */
export const SAT_TO_APPROVAL = 1.3;

/** Democratic two-party share in a state given bloc satisfactions. */
export function stateDemShare(sim: StateSim, s: StateBase, content: Content, extraLogit = 0): number {
  let num = 0;
  let den = 0;
  for (const b of content.blocs) {
    const bs = sim.blocs[b.id];
    if (!bs || bs.share <= 0) continue;
    const w = bs.share * bs.turnout;
    const p = sigmoid(logit(b.demLean) + sim.demOffset + SAT_TO_VOTE * bs.sat + extraLogit);
    num += w * p;
    den += w;
  }
  return den > 0 ? num / den : 0.5;
}

/** Calibrate a state's offset so the baseline (sat=0) reproduces its 1932 result. */
export function calibrateOffset(sim: StateSim, s: StateBase, content: Content): number {
  let lo = -6;
  let hi = 6;
  const saved = Object.fromEntries(Object.entries(sim.blocs).map(([k, v]) => [k, v.sat]));
  for (const b of Object.values(sim.blocs)) b.sat = 0;
  for (let i = 0; i < 50; i++) {
    sim.demOffset = (lo + hi) / 2;
    if (stateDemShare(sim, s, content) < s.dem1932) lo = sim.demOffset;
    else hi = sim.demOffset;
  }
  for (const [k, v] of Object.entries(saved)) sim.blocs[k as BlocId].sat = v;
  return sim.demOffset;
}

export function initStateSims(content: Content, governorByState: Record<string, string>): Record<string, StateSim> {
  const out: Record<string, StateSim> = {};
  for (const s of content.states) {
    const shares = blocShares(s);
    const blocs = {} as Record<BlocId, BlocState>;
    for (const b of content.blocs) blocs[b.id] = { share: shares[b.id], sat: 0, turnout: effectiveTurnout(s, b) };
    const sim: StateSim = { code: s.code, blocs, demOffset: 0, governorId: governorByState[s.code] ?? "", unrest: 0.2 };
    calibrateOffset(sim, s, content);
    for (const b of content.blocs) blocs[b.id].sat = 0.12; // inaugural honeymoon
    out[s.code] = sim;
  }
  return out;
}

/** Approval among one bloc (probability a member approves). */
export function blocApproval(bloc: BlocDef, sat: number): number {
  return sigmoid(logit(clamp(bloc.demLean + 0.05, 0.05, 0.95)) + SAT_TO_APPROVAL * sat);
}

export function stateApproval(sim: StateSim, content: Content): number {
  let num = 0;
  let den = 0;
  for (const b of content.blocs) {
    const bs = sim.blocs[b.id];
    num += bs.share * blocApproval(b, bs.sat);
    den += bs.share;
  }
  return num / den;
}

export function nationalApproval(state: GameState, content: Content): number {
  let num = 0;
  let den = 0;
  for (const s of content.states) {
    num += s.pop * stateApproval(state.states[s.code]!, content);
    den += s.pop;
  }
  return num / den;
}

/** National average satisfaction of one bloc (population-weighted). */
export function nationalBlocSat(state: GameState, content: Content, bloc: BlocId): number {
  let num = 0;
  let den = 0;
  for (const s of content.states) {
    const bs = state.states[s.code]!.blocs[bloc];
    num += s.pop * bs.share * bs.sat;
    den += s.pop * bs.share;
  }
  return den > 0 ? num / den : 0;
}

/** How much a bloc likes a set of levers (used for constituency pressure and satisfaction). */
export function leverAppeal(bloc: BlocDef, levers: Partial<Levers>): number {
  let s = 0;
  for (const [l, v] of Object.entries(levers)) s += (bloc.leverPrefs[l as keyof Levers] ?? 0) * (v ?? 0);
  return s;
}
