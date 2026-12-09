/**
 * Laws act on the world only through levers. Each tick the lever vector is
 * recomputed from active (not struck-down) provisions, ramped in over time.
 * Struck-down provisions therefore stop acting immediately.
 */
import type { Content } from "../core/content";
import type { GameState, Ideology, Levers, ProvisionDef } from "../types";
import { AXES, LEVERS } from "../types";
import { clamp, emptyLevers } from "../util";

const ONE_TIME_WEEKS = 26;

export function provisionStrength(p: ProvisionDef, weeksSince: number): number {
  if (weeksSince < 0) return 0;
  const ramp = Math.min(1, (weeksSince + 1) / p.ramp);
  if (p.tags?.includes("one_time") && weeksSince > p.ramp + ONE_TIME_WEEKS) return 0;
  return ramp;
}

export function computeLevers(state: GameState, content: Content): Levers {
  const lv = emptyLevers();
  for (const law of state.laws) {
    const since = state.week - law.enactedWeek;
    for (const pid of law.provisions) {
      if (law.struck.includes(pid)) continue;
      const p = content.provisions[pid];
      if (!p) continue;
      const k = provisionStrength(p, since);
      for (const [lever, v] of Object.entries(p.levers)) lv[lever as keyof Levers] += (v ?? 0) * k;
    }
  }
  for (const [lever, v] of Object.entries(state.executive)) lv[lever as keyof Levers] += v ?? 0;
  for (const t of state.timed) if (t.until > state.week) lv[t.lever] += t.amount;
  // Bounded levers (fractions) cap at 1.5 so stacking can't explode
  for (const l of LEVERS) {
    if (!["reliefSpending", "publicWorks", "spendingCuts", "taxHike"].includes(l)) lv[l] = Math.min(lv[l], 1.5);
  }
  return lv;
}

/** Sum of ideological shifts of a set of provisions. */
export function shiftOf(provisionIds: readonly string[], content: Content): Ideology {
  const d = { econ: 0, race: 0, foreign: 0, culture: 0 };
  for (const id of provisionIds) {
    const p = content.provisions[id];
    if (!p) continue;
    for (const a of AXES) d[a] += p.lean[a] ?? 0;
  }
  return d;
}

/** Levers a bill would add at full strength. */
export function leversOf(provisionIds: readonly string[], content: Content): Partial<Levers> {
  const out: Partial<Levers> = {};
  for (const id of provisionIds) {
    const p = content.provisions[id];
    if (!p) continue;
    for (const [l, v] of Object.entries(p.levers)) out[l as keyof Levers] = (out[l as keyof Levers] ?? 0) + (v ?? 0);
  }
  return out;
}

/** How far the status quo moves per unit of enacted shift. */
export const POLICY_INERTIA = 0.22;

export function applyPolicyShift(state: GameState, shift: Ideology, sign = 1) {
  for (const a of AXES) state.policy[a] = clamp(state.policy[a] + sign * POLICY_INERTIA * shift[a], -1.2, 1.2);
}
