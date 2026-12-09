import { AXES, LEVERS, type Ideology, type Levers } from "./types";
import { hashString } from "./core/rng";

export const clamp = (x: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, x));
export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
export const logit = (p: number) => {
  const q = clamp(p, 1e-6, 1 - 1e-6);
  return Math.log(q / (1 - q));
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const round = (x: number, d = 3) => Math.round(x * 10 ** d) / 10 ** d;

export function emptyLevers(): Levers {
  return Object.fromEntries(LEVERS.map((l) => [l, 0])) as Levers;
}

export function zeroIdeology(): Ideology {
  return Object.fromEntries(AXES.map((a) => [a, 0])) as Ideology;
}

/**
 * Deterministic pseudo-normal from a string key. Used for the stable
 * "private conviction" component of a member's view of a specific bill,
 * so whip counts don't flicker from week to week.
 */
export function hashNormal(key: string): number {
  const h1 = hashString(key);
  const h2 = hashString(key + "#");
  const u = (h1 + 1) / 4294967297;
  const v = (h2 + 1) / 4294967297;
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function sum<T>(xs: readonly T[], f: (x: T) => number): number {
  let s = 0;
  for (const x of xs) s += f(x);
  return s;
}
