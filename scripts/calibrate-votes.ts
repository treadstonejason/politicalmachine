/**
 * Fits the vote-model weights on REAL 73rd Congress roll calls (Voteview),
 * then writes only anonymous statistics:
 *   data/calibration.json      – logit weights for the game's vote model
 *   data/congress73_shape.json – seat counts and ideology distributions by
 *                                state / party / region (no names)
 * Run: npm run calibrate   (needs data/raw/HS073_*.csv)
 */
import { writeFileSync, existsSync } from "node:fs";
import { readCsv, num } from "./lib/csv.ts";
import { fitLogistic, predict } from "./lib/logistic.ts";
import statesJson from "../data/states.json";
import type { StateBase, VoteWeights } from "../src/sim/types.ts";

const states = statesJson as StateBase[];
const regionOf = Object.fromEntries(states.map((s) => [s.code, s.region]));
const RAW = "data/raw";
for (const f of ["HS073_members.csv", "HS073_rollcalls.csv", "HS073_votes.csv"]) {
  if (!existsSync(`${RAW}/${f}`)) throw new Error(`Missing ${RAW}/${f}. Download from voteview.com/static/data/out/`);
}

const PARTY: Record<string, string> = { "100": "D", "200": "R", "537": "FL" };

type M = { icpsr: string; chamber: string; state: string; party: string; d1: number; d2: number };
const members = new Map<string, M>();
for (const r of readCsv(`${RAW}/HS073_members.csv`)) {
  if (r.chamber === "President") continue;
  const d1 = num(r.nominate_dim1);
  const d2 = num(r.nominate_dim2);
  if (!Number.isFinite(d1) || !Number.isFinite(d2)) continue;
  members.set(`${r.chamber}:${r.icpsr}`, {
    icpsr: r.icpsr!,
    chamber: r.chamber!,
    state: r.state_abbrev!,
    party: PARTY[r.party_code!] ?? "OTHER",
    d1,
    d2,
  });
}

type RC = { key: string; mid1: number; mid2: number; sp1: number; sp2: number; roll: number };
const rollcalls = new Map<string, RC>();
for (const r of readCsv(`${RAW}/HS073_rollcalls.csv`)) {
  const yea = num(r.yea_count);
  const nay = num(r.nay_count);
  const minority = Math.min(yea, nay) / Math.max(1, yea + nay);
  const sp1 = num(r.nominate_spread_1);
  const sp2 = num(r.nominate_spread_2);
  if (minority < 0.05 || (!sp1 && !sp2)) continue;
  const key = `${r.chamber}:${r.rollnumber}`;
  rollcalls.set(key, { key, mid1: num(r.nominate_mid_1), mid2: num(r.nominate_mid_2), sp1, sp2, roll: num(r.rollnumber) });
}

type Obs = { rc: RC; m: M; y: number };
const obs: Obs[] = [];
for (const r of readCsv(`${RAW}/HS073_votes.csv`)) {
  const rc = rollcalls.get(`${r.chamber}:${r.rollnumber}`);
  const m = members.get(`${r.chamber}:${r.icpsr}`);
  if (!rc || !m) continue;
  const c = Number(r.cast_code);
  if (c >= 1 && c <= 3) obs.push({ rc, m, y: 1 });
  else if (c >= 4 && c <= 6) obs.push({ rc, m, y: 0 });
}
console.log(`members ${members.size}, contested rollcalls ${rollcalls.size}, votes ${obs.length}`);

// Stage 1: ideology only. Features: [1, sp1*(x1-mid1), sp2*(x2-mid2)]
const ideoFeat = (o: Obs) => [1, o.rc.sp1 * (o.m.d1 - o.rc.mid1), o.rc.sp2 * (o.m.d2 - o.rc.mid2)];
const train = obs.filter((o) => o.rc.roll % 2 === 1);
const test = obs.filter((o) => o.rc.roll % 2 === 0);
const b1 = fitLogistic(train.map(ideoFeat), train.map((o) => o.y));

// Party direction: average stage-1 logit of each party on each rollcall
const partySum = new Map<string, { s: number; n: number }>();
for (const o of obs) {
  const f = ideoFeat(o);
  const z = b1[0]! + b1[1]! * f[1]! + b1[2]! * f[2]!;
  const k = `${o.rc.key}:${o.m.party}`;
  const e = partySum.get(k) ?? { s: 0, n: 0 };
  e.s += z;
  e.n++;
  partySum.set(k, e);
}
const partyDir = (o: Obs) => {
  const e = partySum.get(`${o.rc.key}:${o.m.party}`)!;
  return Math.tanh(e.s / e.n);
};
const fullFeat = (o: Obs) => [...ideoFeat(o), partyDir(o)];
const b2 = fitLogistic(train.map(fullFeat), train.map((o) => o.y));

const acc = (beta: number[], feat: (o: Obs) => number[], set: Obs[]) =>
  set.filter((o) => (predict(beta, feat(o)) >= 0.5 ? 1 : 0) === o.y).length / set.length;

// Naive benchmark: everyone votes with the majority side
const majority = new Map<string, number>();
for (const o of obs) majority.set(o.rc.key, (majority.get(o.rc.key) ?? 0) + (o.y ? 1 : -1));
const naive = test.filter((o) => (majority.get(o.rc.key)! >= 0 ? 1 : 0) === o.y).length / test.length;

const accIdeo = acc(b1, ideoFeat, test);
const accFull = acc(b2, fullFeat, test);
console.log(`stage1 beta ${b1.map((b) => b.toFixed(3)).join(", ")}  held-out acc ${(accIdeo * 100).toFixed(1)}%`);
console.log(`stage2 beta ${b2.map((b) => b.toFixed(3)).join(", ")}  held-out acc ${(accFull * 100).toFixed(1)}%`);
console.log(`naive majority benchmark ${(naive * 100).toFixed(1)}%`);

// Translate to game units. Voteview: yea = mid ± spread, so the game's
// shift d = 2·spread and the game feature d·(x − m) = 2·spread·(x − mid).
// => game coefficient = |beta| / 2.
const econ = Math.abs(b2[1]!) / 2;
const race = Math.abs(b2[2]!) / 2;
const weights: VoteWeights = {
  ideo: { econ, race, foreign: race * 0.8, culture: race * 0.8 },
  party: b2[3]!,
  president: 1.2,
  district: 1.5,
  favor: 0.6,
  crisis: 1.5,
  bias: 0,
  noise: 0.35,
  source: "Fitted on 73rd Congress roll calls (Voteview NOMINATE); foreign/culture, president, district, favor and crisis are design constants.",
  accuracy: accFull,
};
writeFileSync("data/calibration.json", JSON.stringify(weights, null, 2) + "\n");

// ---- Anonymous shape of the real Congress, for the world generator ----
type Agg = { n: number; d1: number[]; d2: number[] };
const groups: Record<string, Agg> = {};
const delegations: Record<string, Record<string, Record<string, number>>> = { House: {}, Senate: {} };
for (const m of members.values()) {
  const key = `${m.chamber}|${m.party}|${regionOf[m.state] ?? "other"}`;
  const g = (groups[key] ??= { n: 0, d1: [], d2: [] });
  g.n++;
  g.d1.push(m.d1);
  g.d2.push(m.d2);
  const del = (delegations[m.chamber]![m.state] ??= {});
  del[m.party] = (del[m.party] ?? 0) + 1;
}
const stats = (xs: number[]) => {
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, xs.length - 1));
  return { mean: +mean.toFixed(3), sd: +Math.max(sd, 0.05).toFixed(3) };
};
const shape = {
  note: "Anonymous aggregates of the real 73rd Congress. Members who served partial terms are included, so delegations can exceed seats; the generator caps to houseSeats / 2 senators.",
  ideology: Object.fromEntries(Object.entries(groups).map(([k, g]) => [k, { n: g.n, d1: stats(g.d1), d2: stats(g.d2) }])),
  delegations,
};
writeFileSync("data/congress73_shape.json", JSON.stringify(shape, null, 2) + "\n");
console.log("wrote data/calibration.json and data/congress73_shape.json");
