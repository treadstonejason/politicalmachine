/** Weekly update of bloc satisfaction, approval and polls. */
import type { Content } from "../core/content";
import type { BlocDef, GameState, Poll } from "../types";
import type { Rng } from "../core/rng";
import { blocApproval, leverAppeal, nationalApproval } from "./blocs";
import { clamp, round } from "../util";
import { isMonthStart, weekOf } from "../core/clock";

export const BASE = { unemployment: 24.9, farmPrices: 45, priceLevel: 75, dow: 55, bankHealth: 0.2 };

export function econTerm(state: GameState, bloc: BlocDef): number {
  const e = state.economy;
  const expectation = 0.5 * Math.min(1, state.week / 80); // voters expect things to get better
  const w = bloc.econ;
  return (
    w.unemployment * ((BASE.unemployment - e.unemployment) / 15 - expectation) +
    w.farmPrices * ((e.farmPrices - BASE.farmPrices) / 40 - expectation * 0.5) +
    w.prices * ((e.priceLevel - BASE.priceLevel) / 30) +
    w.stocks * ((e.dow - BASE.dow) / 60) +
    w.banks * (e.bankHealth - BASE.bankHealth) * 0.8
  );
}

export function blocTarget(state: GameState, content: Content, bloc: BlocDef): number {
  const honeymoon = 0.18 * Math.exp(-state.week / 22);
  // Both terms are bounded: no policy or boom can make a bloc love the President unconditionally.
  const policy = 0.35 * Math.tanh(0.35 * leverAppeal(bloc, state.levers));
  // Losses loom larger than gains: collapse hurts more than recovery helps.
  const raw = econTerm(state, bloc);
  const econ = raw >= 0 ? 0.3 * Math.tanh(raw / 1.5) : 0.75 * Math.tanh(raw / 1.2);
  const personal = (state.flags["firesideGlow"] ?? 0) + (state.protagonist.traits.includes("orator") ? 0.03 : 0);
  const shock = state.flags[`shock:${bloc.id}`] ?? 0;
  return clamp(honeymoon + policy + econ + personal + shock, -1, 1);
}

export function updateOpinion(state: GameState, content: Content, rng: Rng) {
  const targets = Object.fromEntries(content.blocs.map((b) => [b.id, blocTarget(state, content, b)]));
  for (const s of content.states) {
    const sim = state.states[s.code]!;
    const local = state.flags[`local:${s.code}`] ?? 0;
    const home = s.code === state.protagonist.homeState ? 0.05 : 0;
    for (const b of content.blocs) {
      const bs = sim.blocs[b.id];
      const t = clamp(targets[b.id]! + local + home - sim.unrest * 0.1, -1, 1);
      bs.sat = round(bs.sat + (t - bs.sat) * 0.1, 4);
    }
  }
  // decay transient effects
  for (const k of Object.keys(state.flags)) {
    if (k.startsWith("shock:") || k.startsWith("local:") || k === "firesideGlow") {
      state.flags[k] = round(state.flags[k]! * 0.95, 4);
      if (Math.abs(state.flags[k]!) < 0.002) delete state.flags[k];
    }
  }
  state.approval = round(nationalApproval(state, content), 4);
  if (isMonthStart(state.week)) runPoll(state, content, rng);
}

const SCIENTIFIC_POLLS_FROM = weekOf(1935, 10, 1);

function runPoll(state: GameState, content: Content, rng: Rng) {
  const scientific = state.week >= SCIENTIFIC_POLLS_FROM;
  // Straw polls over-sample people with telephones and automobiles
  const bias: Record<string, number> = scientific ? {} : { business: 3, middle_class: 2, farmers: 0.8, workers: 0.5, catholic_ethnics: 0.5, black_americans: 0.2, southern_whites: 0.6 };
  let num = 0;
  let den = 0;
  for (const s of content.states) {
    const sim = state.states[s.code]!;
    for (const b of content.blocs) {
      const w = s.pop * sim.blocs[b.id].share * (bias[b.id] ?? 1);
      num += w * blocApproval(b, sim.blocs[b.id].sat);
      den += w;
    }
  }
  const reported = clamp(num / den + rng.normal(0, scientific ? 0.015 : 0.03), 0, 1);
  const poll: Poll = { week: state.week, pollster: scientific ? "National Opinion Institute" : "The Weekly Digest straw poll", approval: state.approval, reported: round(reported, 3) };
  state.polls.push(poll);
  if (state.polls.length > 60) state.polls.shift();
}
