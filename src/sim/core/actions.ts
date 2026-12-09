/**
 * Everything the player can do. Actions mutate state immediately (between
 * ticks). All randomness uses the state's RNG so replays are deterministic.
 */
import type { Content } from "./content";
import type { DeptId, GameState } from "../types";
import { Rng } from "./rng";
import { introduceBill, inSession, signBill, vetoBill } from "../congress/legislature";
import { resolveDecision } from "../events/events";
import { log } from "./log";
import { clamp, round } from "../util";
import { KEY_WEEKS, yearOf } from "./clock";
import { appoint, CABINET_COSTS, dismiss, issueDirective, secretaryOf } from "../cabinet/cabinet";

export type Action =
  | { type: "introduceBill"; title: string; provisions: string[] }
  | { type: "setPosition"; billId: string; position: "support" | "oppose" | "neutral" }
  | { type: "pushBill"; billId: string; amount: number }
  | { type: "sign"; billId: string }
  | { type: "veto"; billId: string }
  | { type: "callMember"; memberId: string; approach: "appeal" | "patronage" | "project" }
  | { type: "fireside"; billId?: string }
  | { type: "grantPatronage"; bossId: string }
  | { type: "executiveOrder"; order: "bank_holiday" | "gold_embargo" | "emergency_jobs" }
  | { type: "directive"; id: string }
  | { type: "appointSecretary"; dept: DeptId; personId: string }
  | { type: "dismissSecretary"; dept: DeptId }
  | { type: "cabinetMeeting" }
  | { type: "purge"; memberId: string }
  | { type: "renameProgram"; name: string }
  | { type: "decide"; decisionId: string; optionId: string }
  | { type: "callSpecialSession" };

export interface ActionResult {
  ok: boolean;
  message: string;
}

const fail = (message: string): ActionResult => ({ ok: false, message });
const ok = (message: string): ActionResult => ({ ok: true, message });

function spend(state: GameState, amount: number): boolean {
  if (state.protagonist.capital < amount) return false;
  state.protagonist.capital = round(state.protagonist.capital - amount, 2);
  return true;
}

export const COSTS = { introduce: 3, appeal: 2, project: 1, special: 8, purge: 12, emergencyJobs: 5 } as const;

export function applyAction(state: GameState, content: Content, action: Action): ActionResult {
  if (state.over) return fail("The game is over.");
  const rng = new Rng(state.rngState);
  try {
    const result = dispatch(state, content, action, rng);
    if (result.ok) log(state, "action", result.message, 1);
    return result;
  } catch (e) {
    return fail((e as Error).message);
  } finally {
    state.rngState = rng.state;
  }
}

function dispatch(state: GameState, content: Content, a: Action, rng: Rng): ActionResult {
  const p = state.protagonist;
  switch (a.type) {
    case "introduceBill": {
      if (!a.provisions.length) return fail("Choose at least one provision.");
      if (!spend(state, COSTS.introduce)) return fail("Not enough political capital.");
      const bill = introduceBill(state, content, { title: a.title || "Administration Bill", provisions: a.provisions, origin: "administration", adminPosition: "support" });
      return ok(`Sent ${bill.title} to Congress.`);
    }
    case "setPosition": {
      const bill = state.bills[a.billId];
      if (!bill) return fail("No such bill.");
      bill.adminPosition = a.position;
      return ok(`The White House now ${a.position === "support" ? "supports" : a.position === "oppose" ? "opposes" : "takes no position on"} ${bill.title}.`);
    }
    case "pushBill": {
      const bill = state.bills[a.billId];
      if (!bill || bill.stage === "law" || bill.stage === "dead") return fail("That bill is not in play.");
      if (bill.adminPosition !== "support") return fail("Endorse the bill first.");
      const amount = Math.max(1, Math.round(a.amount));
      if (!spend(state, amount)) return fail("Not enough political capital.");
      bill.pushed += amount;
      return ok(`Leaned on Congress for ${bill.title} (${amount} capital).`);
    }
    case "sign": {
      const bill = state.bills[a.billId];
      if (!bill) return fail("No such bill.");
      signBill(state, content, bill);
      return ok(`Signed ${bill.title}.`);
    }
    case "veto": {
      const bill = state.bills[a.billId];
      if (!bill) return fail("No such bill.");
      vetoBill(state, bill);
      return ok(`Vetoed ${bill.title}.`);
    }
    case "callMember": {
      const m = state.members[a.memberId];
      if (!m || !m.inOffice) return fail("No such member.");
      const key = `called:${m.id}`;
      if (state.flags[key] !== undefined && state.week - state.flags[key]! < 4) return fail(`${m.name} is not taking your calls again so soon.`);
      if (a.approach === "appeal") {
        if (!spend(state, COSTS.appeal)) return fail("Not enough political capital.");
        let gain = 0.12 * (p.traits.includes("orator") ? 1.2 : 1);
        if (m.traits.includes("independent") || m.traits.includes("stubborn")) gain *= 0.4;
        if (m.traits.includes("vain")) gain *= 1.5;
        if (rng.chance(0.15)) gain = -0.05; // it went badly
        m.stance = clamp(m.stance + gain);
        state.flags[key] = state.week;
        return ok(gain > 0 ? `Personal call to ${m.name} (${m.party}-${m.state}): he hears you out.` : `Call to ${m.name} goes badly; he resents the pressure.`);
      }
      const pool = state.flags["patronagePool"] ?? 0;
      const need = a.approach === "patronage" ? 2 : 1;
      if (pool < need) return fail("No patronage left to hand out.");
      if (a.approach === "project" && !spend(state, COSTS.project)) return fail("Not enough political capital.");
      state.flags["patronagePool"] = pool - need;
      m.owed = round(m.owed + (a.approach === "patronage" ? 1 : 1.5), 3);
      m.stance = clamp(m.stance + (m.traits.includes("corrupt") ? 0.1 : 0.05));
      if (a.approach === "project") state.flags[`local:${m.state}`] = (state.flags[`local:${m.state}`] ?? 0) + 0.02;
      state.flags[key] = state.week;
      return ok(a.approach === "patronage" ? `Federal jobs for ${m.name}'s people. He owes you.` : `A new federal project for ${m.name}'s district.`);
    }
    case "fireside": {
      const since = state.week - p.lastFiresideWeek;
      if (since < 6) return fail("Too soon for another fireside chat; the country would tune out.");
      const glow = (p.traits.includes("orator") ? 0.05 : 0.035) * Math.min(1, since / 12);
      state.flags["firesideGlow"] = (state.flags["firesideGlow"] ?? 0) + glow;
      p.lastFiresideWeek = state.week;
      if (a.billId && state.bills[a.billId]) state.bills[a.billId]!.pushed += 10;
      return ok(`Fireside chat${a.billId ? ` on ${state.bills[a.billId]?.title}` : ""}: millions gather around the radio.`);
    }
    case "grantPatronage": {
      const b = state.bosses[a.bossId];
      if (!b) return fail("No such boss.");
      const pool = state.flags["patronagePool"] ?? 0;
      if (pool < 3) return fail("No patronage left to hand out.");
      state.flags["patronagePool"] = pool - 3;
      b.stance = clamp(b.stance + 0.15 * (0.5 + b.greed));
      state.flags[`patronage:${b.id}`] = 1;
      for (const m of Object.values(state.members)) if (m.bossId === b.id) m.owed = round(m.owed + 0.5, 3);
      return ok(`Federal relief jobs routed through ${b.machine}. ${b.name} is pleased.`);
    }
    case "executiveOrder":
    case "directive": {
      const id = a.type === "directive" ? a.id : a.order;
      const d = content.directiveBy[id];
      if (!d) return fail("No such directive.");
      return ok(issueDirective(state, content, rng, d));
    }
    case "appointSecretary": {
      if (!spend(state, CABINET_COSTS.appoint)) return fail("Not enough political capital.");
      const r = appoint(state, rng, a.dept, a.personId);
      return r.ok ? ok(r.message) : fail(r.message);
    }
    case "dismissSecretary": {
      if (!secretaryOf(state, a.dept)) return fail("That post is already vacant.");
      if (!spend(state, CABINET_COSTS.dismiss)) return fail("Not enough political capital.");
      return ok(dismiss(state, a.dept));
    }
    case "cabinetMeeting": {
      const last = state.flags["cabinetMeeting"];
      if (last !== undefined && state.week - last < 4) return fail("The Cabinet met less than a month ago.");
      state.flags["cabinetMeeting"] = state.week;
      let quarrels = 0;
      for (const id of Object.values(state.cabinet)) {
        const s = id ? state.secretaries[id] : undefined;
        if (!s) continue;
        // A meeting soothes the loyal and exposes the rivals
        if (s.traits.includes("vain") || s.traits.includes("stubborn")) {
          if (rng.chance(0.3)) quarrels++;
          else s.loyalty = round(clamp(s.loyalty + 0.04, 0, 1), 4);
        } else s.loyalty = round(clamp(s.loyalty + 0.06, 0, 1), 4);
      }
      return ok(quarrels ? `The Cabinet meets. ${quarrels} secretar${quarrels > 1 ? "ies" : "y"} quarrel over jurisdiction, but most leave reassured.` : "The Cabinet meets around the long table. The secretaries leave in good spirits.");
    }
    case "purge": {
      const m = state.members[a.memberId];
      if (!m || !m.inOffice || m.party !== "D") return fail("You can only intervene in Democratic primaries.");
      const year = yearOf(state.week);
      const election = year === 1934 ? KEY_WEEKS.midterm1934 : year === 1936 ? KEY_WEEKS.election1936 : -1;
      if (election < 0 || state.week > election - 8) return fail("No primary is coming up.");
      if (m.chamber === "senate" && m.termEnds !== year) return fail(`${m.name} is not up for re-election this year.`);
      if (!spend(state, COSTS.purge)) return fail("Not enough political capital.");
      state.flags[`purge:${m.id}`] = 1;
      m.stance = clamp(m.stance - 0.4);
      for (const other of Object.values(state.members)) if (other.inOffice && other.startFaction === m.startFaction && other.id !== m.id) other.stance = clamp(other.stance - 0.03);
      return ok(`The President endorses a challenger against ${m.name} (${m.party}-${m.state}).`);
    }
    case "renameProgram": {
      const name = a.name.trim().slice(0, 40);
      if (!name) return fail("Give it a name.");
      p.programName = name;
      return ok(`The administration's program will be known as ${name}.`);
    }
    case "decide": {
      resolveDecision(state, content, rng, a.decisionId, a.optionId);
      return ok("Decision made.");
    }
    case "callSpecialSession": {
      if (inSession(state)) return fail("Congress is already in session.");
      if (!spend(state, COSTS.special)) return fail("Not enough political capital.");
      state.specialSession = true;
      state.flags["specialSessionUntil"] = state.week + 10;
      return ok("Congress is summoned back to Washington for a special session.");
    }
  }
}
