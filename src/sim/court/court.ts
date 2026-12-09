/**
 * The Supreme Court. Laws with constitutional risk attract challenges; each
 * justice weighs the provision's risk under the relevant doctrine against
 * their strictness, with swing justices sensitive to public pressure and to
 * threats against the Court.
 */
import type { Content } from "../core/content";
import type { Rng } from "../core/rng";
import type { CourtCase, Doctrine, GameState, Justice, Law } from "../types";
import { DOCTRINES } from "../types";
import { applyPolicyShift, shiftOf } from "../policy/levers";
import { log } from "../core/log";
import { clamp, sigmoid } from "../util";
import { makePerson } from "../gen/person";
import { deptMod, skill } from "../cabinet/cabinet";

const CASE_PARTIES = ["Hartfield Poultry Co.", "Ashby Coal & Coke", "the Butler Mills receivers", "Kessler Brewing", "Delahoussaye Sugar Co.", "the Northern Trust Co.", "Moffett Lumber", "Gage Textile Corp.", "Sinnott Dairy", "Calloway Oil", "Tunstall Packing", "Pruitt Hosiery Mills"];

export function scheduleChallenges(state: GameState, content: Content, rng: Rng, law: Law) {
  for (const pid of law.provisions) {
    const p = content.provisions[pid];
    if (!p) continue;
    const [doctrine, risk] = (Object.entries(p.risk) as [Doctrine, number][]).sort((a, b) => b[1] - a[1])[0] ?? ["commerce", 0];
    if (risk < 0.2) continue;
    if (!rng.chance(0.4 + risk)) continue;
    const filed = state.week + rng.int(6, 30);
    const c: CourtCase = {
      id: `case${state.nextId++}`,
      name: `${rng.pick(CASE_PARTIES)} v. United States`,
      lawId: law.id,
      provisionId: pid,
      doctrine,
      filedWeek: filed,
      decideWeek: filed + rng.int(18, 40),
      status: "pending",
    };
    state.cases.push(c);
  }
}

export function strikeProbability(j: Justice, risk: number, doctrine: Doctrine, state: GameState): number {
  const strict = j.doctrine[doctrine];
  const pressure = j.pressureSensitivity * ((state.approval - 0.55) * 3 + (state.flags["courtThreat"] ?? 0) * 1.5);
  // The Attorney General's lawyers: a strong brief helps at the margin
  const advocacy = 0.8 * deptMod(state, "justice") + 0.6 * (state.flags["courtBrief"] ?? 0) * skill(state, "justice");
  return sigmoid(6 * (strict * risk * 1.7 - 0.42) - pressure - advocacy);
}

export function stepCourt(state: GameState, content: Content, rng: Rng) {
  // Decisions
  for (const c of state.cases) {
    if (c.status !== "pending" || state.week < c.decideWeek) continue;
    const law = state.laws.find((l) => l.id === c.lawId);
    const p = content.provisions[c.provisionId];
    if (!law || !p || law.struck.includes(c.provisionId)) {
      c.status = "upheld";
      continue;
    }
    const risk = p.risk[c.doctrine] ?? 0;
    const votes: Record<string, boolean> = {};
    let strike = 0;
    const bench = Object.values(state.justices).filter((j) => j.active);
    for (const j of bench) {
      const s = rng.next() < strikeProbability(j, risk, c.doctrine, state);
      votes[j.id] = !s;
      if (s) strike++;
    }
    c.votes = votes;
    const tally = `${Math.max(strike, bench.length - strike)}–${Math.min(strike, bench.length - strike)}`;
    if (strike > bench.length / 2) {
      c.status = "struck";
      law.struck.push(c.provisionId);
      applyPolicyShift(state, shiftOf([c.provisionId], content), -1);
      state.flags["courtCrisis"] = clamp((state.flags["courtCrisis"] ?? 0) + 0.35, 0, 1);
      state.flags["lastStruck"] = state.week;
      for (const b of content.blocs) {
        const liked = b.leverPrefs;
        const hurt = Object.entries(p.levers).reduce((s, [l, v]) => s + (liked[l as keyof typeof liked] ?? 0) * (v ?? 0), 0);
        if (hurt > 0.2) state.flags[`shock:${b.id}`] = (state.flags[`shock:${b.id}`] ?? 0) - 0.05;
      }
      log(state, "court", `${c.name}: the Supreme Court strikes down the ${p.name} (${law.title}), ${tally}, under the ${doctrineName(c.doctrine)}.`, 3, `HIGH COURT VOIDS ${p.name.toUpperCase()}`);
    } else {
      c.status = "upheld";
      log(state, "court", `${c.name}: the Supreme Court upholds the ${p.name}, ${tally}.`, 2);
    }
  }
  // Mortality and retirement (weekly hazard)
  const year = 1933 + state.week / 52;
  for (const j of Object.values(state.justices)) {
    if (!j.active) continue;
    const age = year - j.born;
    const hazard = (0.01 + Math.max(0, age - 70) * 0.01 + (1 - j.health) * 0.05) / 52;
    if (rng.chance(hazard)) {
      j.active = false;
      const died = rng.chance(0.5);
      log(state, "court", `Justice ${j.name} ${died ? "has died" : "announces his retirement"}. The President will name a successor.`, 3, `JUSTICE ${j.name.split(" ").pop()!.toUpperCase()} ${died ? "DEAD" : "RETIRES"}`);
      state.flags["courtVacancy"] = (state.flags["courtVacancy"] ?? 0) + 1;
    }
  }
  // decay
  if (state.flags["courtCrisis"]) state.flags["courtCrisis"] = clamp(state.flags["courtCrisis"]! - 0.003, 0, 1);
  if (state.flags["courtThreat"]) state.flags["courtThreat"] = clamp(state.flags["courtThreat"]! - 0.002, 0, 1);
}

export function doctrineName(d: Doctrine): string {
  return { commerce: "Commerce Clause", contract: "Due Process Clause (liberty of contract)", delegation: "nondelegation doctrine", taxing: "Taxing and Spending Clause" }[d];
}

/** Nominee templates offered when a seat is vacant. Lean: −1 liberal .. +1 conservative. */
export function nominate(state: GameState, content: Content, rng: Rng, lean: number): Justice {
  const p = makePerson(rng, state, content, rng.pick(content.states).code, "j");
  const base = clamp(0.5 + lean * 0.4, 0.05, 0.95);
  const doctrine = Object.fromEntries(DOCTRINES.map((d) => [d, clamp(base + rng.normal(0, 0.08), 0.02, 0.98)])) as Justice["doctrine"];
  const { origin: _o, ...person } = p;
  return { ...person, appointed: Math.floor(1933 + state.week / 52), doctrine, pressureSensitivity: 0.3, health: 0.9, active: true, bio: `${lean < -0.3 ? "Reform-minded" : lean > 0.3 ? "Conservative" : "Moderate"} ${rng.pick(["federal appeals judge", "law professor", "senator", "solicitor general", "state chief justice"])} from ${content.stateBy[p.state]!.name}.` };
}

/** Senate confirmation: simple ideological vote on the nominee's lean. */
export function confirm(state: GameState, rng: Rng, nominee: Justice): { yea: number; nay: number; confirmed: boolean } {
  const lean = (Object.values(nominee.doctrine).reduce((a, b) => a + b, 0) / 4 - 0.5) / 0.4; // −1..1
  let yea = 0;
  let nay = 0;
  for (const m of Object.values(state.members)) {
    if (!m.inOffice || m.chamber !== "senate") continue;
    const z = 2.5 + 3 * m.ideal.econ * lean + (m.party === "D" ? 1 : -0.5) + m.stance;
    if (rng.next() < sigmoid(z)) yea++;
    else nay++;
  }
  return { yea, nay, confirmed: yea > nay };
}
