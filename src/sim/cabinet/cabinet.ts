/**
 * The Cabinet: ten departments, each run by a fictional secretary with a
 * competence (how well the department works) and a loyalty (how long they
 * stay quiet). Departments act on the world in two ways:
 *   1. passively, as small multipliers on the economy, Court and patronage
 *      (centred on competence 0.6, so an average cabinet changes nothing);
 *   2. through directives: executive actions the player issues per department
 *      (data/directives.json).
 * Loyalty drifts toward agreement with the administration's direction.
 */
import type { Content } from "../core/content";
import type { Rng } from "../core/rng";
import type { DeptId, DirectiveDef, GameState, Lever, Secretary } from "../types";
import { DEPTS } from "../types";
import { log } from "../core/log";
import { clamp, round, sigmoid } from "../util";
import { makePerson } from "../gen/person";

export const DEPT_INFO: Record<DeptId, { name: string; title: string; line: string; short: string }> = {
  state: { name: "Department of State", title: "Secretary of State", line: "01", short: "State" },
  treasury: { name: "Treasury Department", title: "Secretary of the Treasury", line: "02", short: "Treasury" },
  war: { name: "War Department", title: "Secretary of War", line: "03", short: "War" },
  justice: { name: "Department of Justice", title: "Attorney General", line: "04", short: "Justice" },
  post: { name: "Post Office Department", title: "Postmaster General", line: "05", short: "Post Office" },
  navy: { name: "Navy Department", title: "Secretary of the Navy", line: "06", short: "Navy" },
  interior: { name: "Department of the Interior", title: "Secretary of the Interior", line: "07", short: "Interior" },
  agriculture: { name: "Department of Agriculture", title: "Secretary of Agriculture", line: "08", short: "Agriculture" },
  commerce: { name: "Department of Commerce", title: "Secretary of Commerce", line: "09", short: "Commerce" },
  labor: { name: "Department of Labor", title: "Secretary of Labor", line: "10", short: "Labor" },
};

/** Competence of an acting official when the post is vacant. */
const ACTING = 0.35;
/** Competence at which a department has no net effect. */
const CENTRE = 0.6;

export const CABINET_COSTS = { appoint: 2, dismiss: 5, persuade: 4 } as const;

export function initCabinet(content: Content): { cabinet: Record<DeptId, string | null>; secretaries: Record<string, Secretary> } {
  const secretaries: Record<string, Secretary> = {};
  for (const s of content.world.cabinet) secretaries[s.id] = JSON.parse(JSON.stringify(s));
  const cabinet = Object.fromEntries(DEPTS.map((d) => [d, content.world.cabinet.find((s) => s.dept === d && s.status === "serving")!.id])) as Record<DeptId, string | null>;
  for (const id of Object.values(cabinet)) if (id) secretaries[id]!.appointedWeek = 0;
  return { cabinet, secretaries };
}

export function secretaryOf(state: GameState, dept: DeptId): Secretary | undefined {
  const id = state.cabinet[dept];
  return id ? state.secretaries[id] : undefined;
}

/** 0..1 effectiveness of a department. */
export function skill(state: GameState, dept: DeptId): number {
  return secretaryOf(state, dept)?.competence ?? ACTING;
}

/** Signed effect size, 0 for an average secretary. */
export function deptMod(state: GameState, dept: DeptId): number {
  return skill(state, dept) - CENTRE;
}

export function candidatesFor(state: GameState, dept: DeptId): Secretary[] {
  return Object.values(state.secretaries).filter((s) => s.dept === dept && s.status === "candidate");
}

/** The direction the administration is actually moving: half the President's views, half enacted policy. */
function administrationEcon(state: GameState): number {
  return 0.5 * state.protagonist.ideal.econ + 0.5 * state.policy.econ;
}

export function loyaltyTarget(state: GameState, s: Secretary): number {
  const gap = Math.abs(s.ideal.econ - administrationEcon(state));
  let t = 0.75 - 0.6 * Math.max(0, gap - 0.2) + 0.2 * (state.approval - 0.5);
  if (s.traits.includes("loyal")) t += 0.12;
  if (s.traits.includes("ambitious")) t -= 0.08;
  if (s.traits.includes("independent")) t -= 0.05;
  if (s.dept === "treasury" && s.ideal.econ > 0.2) t -= 0.25 * Math.max(0, state.economy.outlays - state.economy.receipts - 3) / 5;
  if (s.dept === "treasury" && s.ideal.econ > 0.5 && !state.economy.goldStandard) t -= 0.2;
  if (s.dept === "labor" && state.flags["troopsUsed"]) t -= 0.1 * state.flags["troopsUsed"]!;
  if (s.dept === "state" && s.ideal.foreign < -0.4) t += 0.1 * (state.levers.tariffCut - 0.3);
  return clamp(t, 0, 1);
}

export function stepCabinet(state: GameState, content: Content, rng: Rng) {
  for (const d of DEPTS) {
    const s = secretaryOf(state, d);
    if (!s) continue;
    s.loyalty = round(clamp(s.loyalty + (loyaltyTarget(state, s) - s.loyalty) * 0.03, 0, 1), 4);
    // Disloyal secretaries leak to the press
    if (s.loyalty < 0.3 && rng.chance(0.03)) {
      state.flags["shock:middle_class"] = (state.flags["shock:middle_class"] ?? 0) - 0.015;
      state.protagonist.capital = round(clamp(state.protagonist.capital - 1, 0, 100), 2);
      log(state, "news", `Washington columnists print the ${DEPT_INFO[d].title}'s private doubts about the administration, attributed to "a source close to the Cabinet".`, 2, "CABINET RIFT REPORTED");
    }
    // Corrupt secretaries eventually get caught
    if (s.traits.includes("corrupt") && rng.chance(0.004)) {
      state.flags["scandal"] = (state.flags["scandal"] ?? 0) + 1;
      state.flags["scandalDept"] = DEPTS.indexOf(d);
      state.flags["shock:middle_class"] = (state.flags["shock:middle_class"] ?? 0) - 0.04;
      log(state, "news", `A Senate committee subpoenas the records of the ${DEPT_INFO[d].name}. Contracts were steered to friends of ${s.name}.`, 3, `SCANDAL IN ${DEPT_INFO[d].short.toUpperCase()}`);
    }
    // Old men fall ill
    const age = 1933 + state.week / 52 - s.born;
    if (age > 68 && rng.chance((age - 68) * 0.0006)) {
      log(state, "news", `${s.name}, ${DEPT_INFO[d].title}, resigns on his doctors' orders.`, 3, `${s.name.split(" ").pop()!.toUpperCase()} QUITS CABINET`);
      vacate(state, d);
    }
  }
  // The courtBrief flag (Justice directive) fades over half a year
  if (state.flags["courtBrief"]) {
    state.flags["courtBrief"] = round(state.flags["courtBrief"]! * 0.97, 4);
    if (state.flags["courtBrief"]! < 0.02) delete state.flags["courtBrief"];
  }
  // Timed executive levers lapse
  const before = state.timed.length;
  state.timed = state.timed.filter((t) => t.until > state.week);
  if (state.timed.length < before) log(state, "news", "Some temporary executive measures have lapsed.", 1);
  for (const d of DEPTS) refillCandidates(state, content, rng, d);
}

export function vacate(state: GameState, dept: DeptId) {
  const s = secretaryOf(state, dept);
  if (s) s.status = "former";
  state.cabinet[dept] = null;
}

/** The secretary most likely to quit, if anyone is at the breaking point. */
export function mostDisloyal(state: GameState, below = 0.2): DeptId | null {
  let worst: DeptId | null = null;
  let low = below;
  for (const d of DEPTS) {
    const s = secretaryOf(state, d);
    if (s && s.loyalty < low) {
      low = s.loyalty;
      worst = d;
    }
  }
  return worst;
}

/** Faction members in Congress resent the sacking of one of their own. */
export function factionResents(state: GameState, s: Secretary, amount: number) {
  for (const m of Object.values(state.members)) if (m.inOffice && m.startFaction === s.faction) m.stance = round(clamp(m.stance - amount), 4);
}

export function dismiss(state: GameState, dept: DeptId): string {
  const s = secretaryOf(state, dept);
  if (!s) throw new Error("That post is already vacant.");
  vacate(state, dept);
  factionResents(state, s, 0.03);
  log(state, "news", `The President asks for the resignation of ${s.name}, ${DEPT_INFO[dept].title}.`, 3, `${s.name.split(" ").pop()!.toUpperCase()} OUT`);
  return `${s.name} has resigned "to return to private life".`;
}

/** Senate confirmation vote for a cabinet nominee. Cabinet picks are usually confirmed. */
export function confirmSecretary(state: GameState, rng: Rng, nominee: Secretary): { yea: number; nay: number; confirmed: boolean } {
  let yea = 0;
  let nay = 0;
  for (const m of Object.values(state.members)) {
    if (!m.inOffice || m.chamber !== "senate") continue;
    const dist = Math.abs(m.ideal.econ - nominee.ideal.econ) + 0.5 * Math.abs(m.ideal.race - nominee.ideal.race);
    const z = 3.2 - 3 * dist + (m.party === nominee.party ? 0.8 : 0) + m.stance + (nominee.traits.includes("corrupt") ? -0.6 : 0);
    if (rng.next() < sigmoid(z)) yea++;
    else nay++;
  }
  return { yea, nay, confirmed: yea > nay };
}

export function appoint(state: GameState, rng: Rng, dept: DeptId, personId: string): { ok: boolean; message: string } {
  if (state.cabinet[dept]) return { ok: false, message: "Ask for the current secretary's resignation first." };
  const n = state.secretaries[personId];
  if (!n || n.dept !== dept || n.status !== "candidate") return { ok: false, message: "That person is not under consideration for this post." };
  const vote = confirmSecretary(state, rng, n);
  if (!vote.confirmed) {
    n.status = "former";
    log(state, "news", `The Senate rejects ${n.name} for ${DEPT_INFO[dept].title}, ${vote.yea}–${vote.nay}.`, 3, "SENATE BALKS AT CABINET PICK");
    return { ok: false, message: `The Senate rejected ${n.name}, ${vote.yea}–${vote.nay}.` };
  }
  n.status = "serving";
  n.appointedWeek = state.week;
  state.cabinet[dept] = n.id;
  log(state, "news", `The Senate confirms ${n.name} as ${DEPT_INFO[dept].title}, ${vote.yea}–${vote.nay}.`, 2);
  return { ok: true, message: `${n.name} is confirmed as ${DEPT_INFO[dept].title}, ${vote.yea}–${vote.nay}.` };
}

/** Make sure every department has at least two people under consideration. */
export function refillCandidates(state: GameState, content: Content, rng: Rng, dept: DeptId) {
  while (candidatesFor(state, dept).length < 2) {
    const home = rng.pick(content.states).code;
    const p = makePerson(rng, state, content, home, "cnd");
    const { origin: _o, ...person } = p;
    const reformer = rng.chance(0.5);
    const econ = round(clamp(reformer ? rng.normal(-0.5, 0.2) : rng.normal(0.25, 0.2)));
    state.secretaries[person.id] = {
      ...person,
      dept,
      party: rng.chance(0.85) ? "D" : "R",
      ideal: { econ, race: round(clamp(content.stateBy[home]!.region === "south" ? 0.6 : rng.normal(0, 0.25))), foreign: round(clamp(rng.normal(0, 0.4))), culture: round(clamp(rng.normal(0, 0.4))) },
      faction: reformer ? "regular_d" : content.stateBy[home]!.region === "south" ? "bourbon" : "regular_d",
      competence: round(clamp(rng.normal(0.58, 0.12), 0.25, 0.9)),
      loyalty: round(clamp(rng.normal(0.6, 0.12), 0.2, 0.95)),
      status: "candidate",
      bio: `${reformer ? "A reform-minded" : "A conservative"} ${rng.pick(["lawyer", "banker", "state official", "former congressman", "professor", "newspaper publisher"])} from ${content.stateBy[home]!.name}.`,
    };
  }
}

// ---------------- Directives ----------------

export function directiveUsedWeek(state: GameState, id: string): number | undefined {
  return state.flags[`eo:${id}`];
}

/** Why a directive can't be issued now, or null if it can. */
export function directiveBlocked(state: GameState, d: DirectiveDef): string | null {
  const last = directiveUsedWeek(state, d.id);
  if (last !== undefined && d.once) return "Already done.";
  if (last !== undefined && d.cooldown && state.week - last < d.cooldown) return `Available again ${d.cooldown - (state.week - last)} weeks from now.`;
  if (d.requiresLever && state.levers[d.requiresLever] <= 0) return "Needs a law that creates the program first.";
  if (state.protagonist.capital < d.cost) return "Not enough political capital.";
  return null;
}

export function issueDirective(state: GameState, content: Content, rng: Rng, d: DirectiveDef): string {
  const why = directiveBlocked(state, d);
  if (why) throw new Error(why);
  state.protagonist.capital = round(state.protagonist.capital - d.cost, 2);
  state.flags[`eo:${d.id}`] = state.week;
  const k = d.scaled ? clamp(1 + (skill(state, d.dept) - CENTRE), 0.6, 1.4) : 1;
  for (const [lever, v] of Object.entries(d.executive ?? {})) {
    const amount = round((v ?? 0) * k, 4);
    if (d.weeks) state.timed.push({ lever: lever as Lever, amount, until: state.week + d.weeks, source: d.id });
    else state.executive[lever as keyof typeof state.executive] = round((state.executive[lever as keyof typeof state.executive] ?? 0) + amount, 4);
  }
  for (const [bloc, v] of Object.entries(d.shocks ?? {})) state.flags[`shock:${bloc}`] = round((state.flags[`shock:${bloc}`] ?? 0) + (v ?? 0) * k, 4);
  for (const [f, v] of Object.entries(d.flags ?? {})) {
    if (f === "worldTension") state.world.tension = round(clamp(state.world.tension + v, 0, 1), 4);
    else state.flags[f] = round((state.flags[f] ?? 0) + v * (f === "patronagePool" ? k : 1), 4);
  }
  for (const [n, v] of Object.entries(d.relations ?? {})) state.world.relations[n] = round(clamp((state.world.relations[n] ?? 0) + v), 4);
  if (d.escalation) state.escalation = round(clamp(state.escalation + d.escalation, 0, 1), 4);
  if (d.internationalism) foreignReaction(state, content, d.internationalism);
  const extra = special(state, content, rng, d);
  return `${d.name}.${extra ? ` ${extra}` : ""}`;
}

/** Isolationists (by the foreign axis) dislike internationalist acts, and vice versa. */
export function foreignReaction(state: GameState, content: Content, v: number) {
  for (const b of content.blocs) state.flags[`shock:${b.id}`] = round((state.flags[`shock:${b.id}`] ?? 0) - 0.04 * v * b.ideal.foreign, 4);
  for (const m of Object.values(state.members)) if (m.inOffice && Math.abs(m.ideal.foreign) > 0.3) m.stance = round(clamp(m.stance - 0.03 * v * m.ideal.foreign), 4);
}

function special(state: GameState, content: Content, rng: Rng, d: DirectiveDef): string {
  switch (d.special) {
    case "prosecute_boss": {
      const target = Object.values(state.bosses).filter((b) => b.power > 0.1).sort((a, b) => a.stance - b.stance)[0];
      if (!target) return "There is no one worth prosecuting.";
      target.power = round(clamp(target.power - 0.15 * (0.6 + skill(state, "justice")), 0, 1), 4);
      target.stance = round(clamp(target.stance - 0.3), 4);
      for (const m of Object.values(state.members)) if (m.bossId === target.id) m.stance = round(clamp(m.stance - 0.1), 4);
      log(state, "news", `Federal prosecutors open a tax case against ${target.name} of the ${target.machine}.`, 3, `U.S. PROBES ${target.name.split(" ").pop()!.toUpperCase()} MACHINE`);
      return `The case against ${target.name} is opened.`;
    }
    case "calm_unrest": {
      for (const s of Object.values(state.states)) s.unrest = round(clamp(s.unrest - 0.06 * s.unrest - 0.02, 0, 1), 4);
      return "";
    }
    case "graft_risk": {
      const sec = secretaryOf(state, "interior");
      if (!sec?.traits.includes("honest") && rng.chance(0.35)) {
        state.flags["shock:middle_class"] = (state.flags["shock:middle_class"] ?? 0) - 0.03;
        log(state, "news", "Reporters find padded payrolls on federal road projects.", 2, "GRAFT IN RELIEF WORKS");
        return "Some of the money went astray.";
      }
      return "";
    }
    case "mail_crashes": {
      if (rng.chance(0.5)) {
        state.flags["shock:middle_class"] = (state.flags["shock:middle_class"] ?? 0) - 0.05;
        log(state, "news", "Army pilots flying the mail in winter crash; several are killed.", 3, "ARMY MAIL FLIERS DIE");
        return "The Army flies the mail, badly.";
      }
      return "";
    }
    default:
      return "";
  }
}
