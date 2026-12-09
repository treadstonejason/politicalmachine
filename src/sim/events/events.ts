/**
 * Systemic events. They refer to ROLES and conditions, never to real
 * historical people. Events with options become PendingDecisions for the
 * player; the first option is the default if the decision expires.
 * (The Ink story layer will later wrap these with written scenes.)
 */
import type { Content } from "../core/content";
import type { Rng } from "../core/rng";
import type { GameState, PendingDecision } from "../types";
import { log } from "../core/log";
import { clamp } from "../util";
import { introduceBill } from "../congress/legislature";
import { confirm, nominate } from "../court/court";
import { formatDate, weekOf } from "../core/clock";
import { WORLD_EVENTS } from "../foreign/world";
import { CABINET_COSTS, DEPT_INFO, mostDisloyal, secretaryOf, vacate, factionResents } from "../cabinet/cabinet";
import { DEPTS } from "../types";

export interface EventOption {
  id: string;
  label: string;
  hint: string;
  apply: (s: GameState, c: Content, rng: Rng) => void;
}

export interface GameEvent {
  id: string;
  title: string;
  once?: boolean;
  cooldown?: number;
  when: (s: GameState, c: Content) => boolean;
  chance: number | ((s: GameState) => number);
  text: (s: GameState, c: Content) => string;
  effect?: (s: GameState, c: Content, rng: Rng) => void;
  options?: EventOption[];
  headline?: string;
}

const shock = (s: GameState, bloc: string, v: number) => (s.flags[`shock:${bloc}`] = (s.flags[`shock:${bloc}`] ?? 0) + v);
const capital = (s: GameState, v: number) => (s.protagonist.capital = clamp(s.protagonist.capital + v, 0, 100));
const flag = (s: GameState, k: string, v: number) => (s.flags[k] = (s.flags[k] ?? 0) + v);
const hasLaw = (s: GameState, provision: string) => s.laws.some((l) => l.provisions.includes(provision) && !l.struck.includes(provision));

const CORE_EVENTS: GameEvent[] = [
  {
    id: "bank_run_spreads", title: "The Panic Spreads", once: true, chance: 1,
    when: (s) => s.week >= 2 && s.levers.bankReorganization === 0,
    text: () => "With no federal action, depositors are lining up again in Chicago and Cleveland. Governors are begging for help.",
    effect: (s) => { flag(s, "bankRun", 1); shock(s, "middle_class", -0.08); },
    headline: "NEW RUNS ON BANKS",
  },
  {
    id: "hunger_march", title: "Hunger March on the Capitol", cooldown: 30, chance: 0.04,
    when: (s) => s.economy.unemployment > 20 && s.week > 16 && s.approval < 0.52,
    text: (s) => `Thousands of unemployed march on Washington. Organizers from the ${s.movements["mv_radical"]?.name ?? "radical left"} lead the columns.`,
    options: [
      { id: "receive", label: "Receive a delegation at the White House", hint: "Calms the street; business grumbles", apply: (s) => { shock(s, "workers", 0.05); shock(s, "business", -0.03); flag(s, "laborMilitancy", -0.05); } },
      { id: "police", label: "Let the District police handle it", hint: "Risk of violence", apply: (s, _c, rng) => { if (rng.chance(0.4)) { flag(s, "troopsUsed", 0.3); shock(s, "workers", -0.08); log(s, "event", "Police clubs and tear gas on Pennsylvania Avenue.", 3, "RIOT AT CAPITOL"); } } },
    ],
  },
  {
    id: "farm_strike", title: "Farm Strike in the Corn Belt", cooldown: 26, chance: 0.04,
    when: (s) => s.economy.farmPrices < 55 && s.week > 6,
    text: (s) => `The ${s.movements["mv_farm"]?.name} has blocked highways in Iowa and Nebraska and dumped milk in the ditches. A judge was dragged from his bench over a foreclosure.`,
    options: [
      { id: "promise", label: "Promise immediate farm relief", hint: "Raises expectations; Farm Holiday stands down", apply: (s) => { shock(s, "farmers", 0.06); s.movements["mv_farm"]!.stance = clamp(s.movements["mv_farm"]!.stance + 0.2); flag(s, "promise:farm", 1); } },
      { id: "guard", label: "Back governors calling out the National Guard", hint: "Order restored, farmers furious", apply: (s) => { shock(s, "farmers", -0.1); flag(s, "troopsUsed", 0.2); s.movements["mv_farm"]!.strength += 0.03; } },
      { id: "ignore", label: "Stay out of it", hint: "", apply: (s) => { s.movements["mv_farm"]!.strength += 0.05; } },
    ],
  },
  {
    id: "dust_storm_1934", title: "Black Blizzard", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1934, 5, 9),
    text: () => "A dust storm the size of a nation blows topsoil from the Plains onto the decks of ships in the Atlantic. Wheat country is ruined.",
    effect: (s) => { flag(s, "drought", 1); shock(s, "farmers", -0.08); },
    headline: "DUST CLOUD BLOTS OUT SUN FROM PLAINS TO ATLANTIC",
  },
  {
    id: "drought_relief", title: "Drought Relief", once: true, chance: 1,
    when: (s) => (s.flags["drought"] ?? 0) > 0.5 && s.week >= weekOf(1934, 6, 1),
    text: () => "Plains governors ask for emergency cattle purchases and feed loans.",
    options: [
      { id: "fund", label: "Divert relief funds to the drought states", hint: "−5 capital, farmers grateful", apply: (s) => { capital(s, -5); shock(s, "farmers", 0.08); s.executive.reliefSpending = (s.executive.reliefSpending ?? 0) + 0.3; } },
      { id: "decline", label: "No new money", hint: "", apply: (s) => shock(s, "farmers", -0.05) },
    ],
  },
  {
    id: "dust_storm_1936", title: "The Dust Returns", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1936, 4, 1),
    text: () => "Drought and dust return to the southern Plains. Families load trucks and head west.",
    effect: (s) => { flag(s, "drought", 0.8); shock(s, "farmers", -0.05); },
  },
  {
    id: "strike_wave", title: "General Strike", cooldown: 40, chance: 0.05,
    when: (s) => s.levers.laborRights > 0.3 && s.economy.strikes > 0.3,
    text: (s, c) => {
      const city = ["San Francisco", "Minneapolis", "Toledo", "Akron", "Flint"][s.week % 5];
      return `Longshoremen and teamsters have shut down ${city}. The governor wants federal troops; ${s.movements["mv_labor"]?.leader.name ?? "the union chief"} wants recognition.`;
    },
    options: [
      { id: "mediate", label: "Send a federal mediator", hint: "Slow; both sides annoyed", apply: (s) => { shock(s, "workers", 0.02); shock(s, "business", -0.02); } },
      { id: "strikers", label: "Publicly back the strikers' right to organize", hint: "Workers love it; business and Southern Democrats don't", apply: (s) => { shock(s, "workers", 0.08); shock(s, "catholic_ethnics", 0.04); shock(s, "business", -0.1); for (const m of Object.values(s.members)) if (m.startFaction === "bourbon") m.stance = clamp(m.stance - 0.05); s.movements["mv_labor"]!.stance = clamp(s.movements["mv_labor"]!.stance + 0.2); } },
      { id: "troops", label: "Authorize federal troops", hint: "Order restored at a price", apply: (s) => { flag(s, "troopsUsed", 0.5); shock(s, "workers", -0.12); shock(s, "business", 0.04); s.movements["mv_labor"]!.stance = clamp(s.movements["mv_labor"]!.stance - 0.4); } },
    ],
  },
  {
    id: "veterans_march", title: "The Veterans Return", cooldown: 52, chance: 0.03,
    when: (s) => (s.movements["mv_veterans"]?.strength ?? 0) > 0.07 && !hasLaw(s, "bonus_payment") && s.week > 8,
    text: (s) => `${s.movements["mv_veterans"]?.leader.name} has brought a new bonus army to Washington. Last time, troops burned their camp.`,
    options: [
      { id: "camps", label: "House them and offer places in the work camps", hint: "Defuses it; costs a little", apply: (s) => { capital(s, -2); s.movements["mv_veterans"]!.stance = clamp(s.movements["mv_veterans"]!.stance + 0.3); shock(s, "workers", 0.03); } },
      { id: "promise", label: "Promise to support the bonus bill", hint: "Commits you; the budget hawks object", apply: (s, c) => { s.movements["mv_veterans"]!.stance = clamp(s.movements["mv_veterans"]!.stance + 0.5); introduceBill(s, c, { title: "Veterans' Bonus Payment Bill", provisions: ["bonus_payment"], origin: "administration", adminPosition: "support" }); } },
      { id: "disperse", label: "Order them dispersed", hint: "Ugly pictures", apply: (s) => { flag(s, "troopsUsed", 0.4); shock(s, "workers", -0.08); shock(s, "middle_class", -0.04); } },
    ],
  },
  {
    id: "business_league", title: "The Businessmen Organize", once: true, chance: 1,
    when: (s) => s.levers.laborRights > 0.4 || s.levers.taxHike > 0.3 || s.levers.securitiesReg > 0.8,
    text: (s) => `${s.movements["mv_business"]?.leader.name} unveils the ${s.movements["mv_business"]?.name} at a Manhattan banquet, vowing to defend the Constitution "from the bureaucrats".`,
    effect: (s) => { s.movements["mv_business"]!.strength += 0.08; s.movements["mv_business"]!.stance = -0.6; },
    headline: "TYCOONS FORM LEAGUE TO 'SAVE CONSTITUTION'",
  },
  {
    id: "radio_priest_sermon", title: "The Radio Priest", cooldown: 20, chance: 0.06,
    when: (s) => (s.movements["mv_radio"]?.strength ?? 0) > 0.1,
    text: (s) => {
      const mv = s.movements["mv_radio"]!;
      return mv.stance >= 0
        ? `${mv.leader.name} tells thirty million listeners that the President's program is "Christ's own".`
        : `${mv.leader.name} denounces the President on the air as a tool of the international bankers.`;
    },
    effect: (s) => { const mv = s.movements["mv_radio"]!; shock(s, "catholic_ethnics", 0.04 * Math.sign(mv.stance || 1)); shock(s, "workers", 0.02 * Math.sign(mv.stance || 1)); },
  },
  {
    id: "court_strikes", title: "After the Decision", cooldown: 8, chance: 1,
    when: (s) => s.flags["lastStruck"] !== undefined && s.week - (s.flags["lastStruck"] ?? -99) <= 1,
    text: () => "The Court has struck down part of your program. Your advisers are divided on how to respond.",
    options: [
      { id: "accept", label: "Accept the ruling and redraft", hint: "No crisis; the program is weaker", apply: (s) => { delete s.flags["lastStruck"]; } },
      { id: "attack", label: "Denounce 'horse-and-buggy' justice on the radio", hint: "Pressure on swing justices; conservatives alarmed", apply: (s) => { delete s.flags["lastStruck"]; flag(s, "courtThreat", 0.3); shock(s, "middle_class", -0.03); shock(s, "workers", 0.04); } },
      { id: "pack", label: "Send Congress a plan to enlarge the Court", hint: "Escalation: a constitutional fight", apply: (s, c) => { delete s.flags["lastStruck"]; flag(s, "courtThreat", 0.8); introduceBill(s, c, { title: "Judicial Reorganization Bill", provisions: ["court_expansion"], origin: "administration", adminPosition: "support" }); shock(s, "middle_class", -0.08); shock(s, "business", -0.08); for (const m of Object.values(s.members)) if (m.startFaction === "bourbon" || m.startFaction === "progressive_r") m.stance = clamp(m.stance - 0.15); } },
    ],
  },
  {
    id: "court_vacancy", title: "A Seat on the Court", cooldown: 1, chance: 1,
    when: (s) => (s.flags["courtVacancy"] ?? 0) > 0,
    text: () => "There is a vacancy on the Supreme Court. The Attorney General has three names ready.",
    options: [
      { id: "liberal", label: "Nominate a committed reformer", hint: "Reliable vote; harder confirmation", apply: (s, c, rng) => fillSeat(s, c, rng, -0.8) },
      { id: "moderate", label: "Nominate a respected moderate", hint: "Easy confirmation", apply: (s, c, rng) => fillSeat(s, c, rng, 0) },
      { id: "southern", label: "Reward a Southern senator", hint: "Buys goodwill in the Senate", apply: (s, c, rng) => { fillSeat(s, c, rng, 0.2); for (const m of Object.values(s.members)) if (m.chamber === "senate" && m.ideal.race > 0.5) m.stance = clamp(m.stance + 0.1); } },
    ],
  },
  {
    id: "demagogue_tour", title: "The Tribune on Tour", cooldown: 16, chance: 0.08,
    when: (s) => (s.movements["mv_wealth"]?.strength ?? 0) > 0.15 && (s.movements["mv_wealth"]?.stance ?? 1) < 0,
    text: (s) => `${s.movements["mv_wealth"]!.leader.name} is drawing crowds of fifty thousand across the South and Midwest. His Common Fortune clubs claim millions of members.`,
    options: [
      { id: "patronage", label: "Cut off his federal patronage", hint: "Weakens his machine; he gets louder", apply: (s) => { s.movements["mv_wealth"]!.strength -= 0.02; s.movements["mv_wealth"]!.stance = clamp(s.movements["mv_wealth"]!.stance - 0.2); } },
      { id: "steal", label: "Steal his thunder: propose a wealth tax", hint: "Takes the issue away; business furious", apply: (s, c) => { introduceBill(s, c, { title: "Revenue Act (Wealth Tax)", provisions: ["wealth_tax"], origin: "administration", adminPosition: "support" }); s.movements["mv_wealth"]!.strength -= 0.03; } },
      { id: "ignore", label: "Ignore him", hint: "", apply: () => {} },
    ],
  },
  {
    id: "emergency_option", title: "Talk of Dictatorship", once: true, chance: 1,
    when: (s) => s.escalation > 0.7,
    text: () => "Respectable newspapers are openly asking whether democracy can survive the Depression. Some of your own advisers urge you to ask Congress for wartime powers.",
    options: [
      { id: "refuse", label: "Publicly reaffirm constitutional government", hint: "Calms the press", apply: (s) => { s.escalation = clamp(s.escalation - 0.1); shock(s, "middle_class", 0.04); } },
      { id: "powers", label: "Ask Congress for emergency powers", hint: "Escalation", apply: (s, c) => { introduceBill(s, c, { title: "Economic Emergency Powers Bill", provisions: ["emergency_powers"], origin: "administration", adminPosition: "support" }); } },
    ],
  },
  {
    id: "impeachment_talk", title: "Articles of Impeachment", once: true, chance: 1,
    when: (s) => s.levers.martialPowers > 0.5 && s.approval < 0.4 && s.escalation > 0.6,
    text: () => "A bipartisan group in the House has drafted articles of impeachment accusing the President of usurping the powers of Congress.",
    effect: (s) => {
      const hostile = Object.values(s.members).filter((m) => m.inOffice && m.chamber === "house" && m.stance < -0.1).length;
      const house = Object.values(s.members).filter((m) => m.inOffice && m.chamber === "house").length;
      log(s, "event", `${hostile} of ${house} representatives are openly hostile to the President.`, 3);
      if (hostile > house / 2) {
        const senHostile = Object.values(s.members).filter((m) => m.inOffice && m.chamber === "senate" && m.stance < -0.2).length;
        if (senHostile >= 64) s.over = { reason: `Impeached by the House and removed by the Senate on ${formatDate(s.week, true)}.`, week: s.week };
        else log(s, "event", "The House impeaches the President; the Senate fails to convict.", 3, "PRESIDENT IMPEACHED, ACQUITTED");
        capital(s, -30);
      }
    },
  },
];

const deptFromFlag = (s: GameState, k: string) => DEPTS[s.flags[k] ?? -1];

const CABINET_EVENTS: GameEvent[] = [
  {
    id: "cabinet_revolt", title: "A Resignation on Your Desk", cooldown: 6, chance: 0.5,
    when: (s) => mostDisloyal(s) !== null,
    text: (s) => {
      const d = mostDisloyal(s)!;
      s.flags["revoltDept"] = DEPTS.indexOf(d);
      const sec = secretaryOf(s, d)!;
      return `${sec.name}, ${DEPT_INFO[d].title}, has sent you a letter of resignation. He says the administration has abandoned the principles it campaigned on, and he will say so in public unless something changes.`;
    },
    options: [
      { id: "accept", label: "Accept the resignation", hint: "The post falls to an acting official until you name someone", apply: (s) => { const d = deptFromFlag(s, "revoltDept"); const sec = d && secretaryOf(s, d); if (d && sec) { vacate(s, d); factionResents(s, sec, 0.02); log(s, "news", `${sec.name} resigns as ${DEPT_INFO[d].title}, criticizing the President.`, 3, `${sec.name.split(" ").pop()!.toUpperCase()} QUITS, ASSAILS PRESIDENT`); shock(s, "middle_class", -0.02); } } },
      { id: "persuade", label: `Ask him to stay, over a long dinner (−${CABINET_COSTS.persuade} capital)`, hint: "Buys loyalty for a while", apply: (s) => { const d = deptFromFlag(s, "revoltDept"); const sec = d && secretaryOf(s, d); if (sec) { capital(s, -CABINET_COSTS.persuade); sec.loyalty = clamp(sec.loyalty + 0.3, 0, 1); } } },
    ],
  },
  {
    id: "cabinet_scandal", title: "Scandal in the Cabinet", cooldown: 4, chance: 1,
    when: (s) => (s.flags["scandal"] ?? 0) > 0,
    text: (s) => { const d = deptFromFlag(s, "scandalDept"); const sec = d && secretaryOf(s, d); return sec ? `Senate investigators say the ${DEPT_INFO[d!].name} steered contracts to friends of ${sec.name}. The opposition papers want his head.` : "A department scandal is in the papers."; },
    options: [
      { id: "stand", label: "Stand by him", hint: "He is grateful; the story runs for weeks", apply: (s) => { const d = deptFromFlag(s, "scandalDept"); const sec = d && secretaryOf(s, d); if (sec) sec.loyalty = clamp(sec.loyalty + 0.15, 0, 1); shock(s, "middle_class", -0.04); delete s.flags["scandal"]; } },
      { id: "fire", label: "Ask for his resignation", hint: "Clean hands; his friends in Congress sulk", apply: (s) => { const d = deptFromFlag(s, "scandalDept"); const sec = d && secretaryOf(s, d); if (d && sec) { vacate(s, d); factionResents(s, sec, 0.03); shock(s, "middle_class", 0.02); } delete s.flags["scandal"]; } },
    ],
  },
];

export const EVENTS: GameEvent[] = [...CORE_EVENTS, ...CABINET_EVENTS, ...WORLD_EVENTS];

function fillSeat(s: GameState, c: Content, rng: Rng, lean: number) {
  const nominee = nominate(s, c, rng, lean);
  const vote = confirm(s, rng, nominee);
  if (vote.confirmed) {
    s.justices[nominee.id] = nominee;
    s.flags["courtVacancy"] = Math.max(0, (s.flags["courtVacancy"] ?? 1) - 1);
    log(s, "court", `The Senate confirms ${nominee.name} to the Supreme Court, ${vote.yea}–${vote.nay}.`, 3);
  } else {
    capital(s, -8);
    log(s, "court", `The Senate rejects ${nominee.name}, ${vote.yea}–${vote.nay}. The seat stays open.`, 3, "SENATE REBUFFS COURT PICK");
  }
}

export function stepEvents(state: GameState, content: Content, rng: Rng) {
  // expire pending decisions → default option
  for (const d of [...state.decisions]) {
    if (state.week >= d.expires) resolveDecision(state, content, rng, d.id, d.options[0]!.id, true);
  }
  for (const ev of EVENTS) {
    const firedKey = `event:${ev.id}`;
    const last = state.flags[firedKey];
    if (ev.once && last !== undefined) continue;
    if (ev.cooldown && last !== undefined && state.week - last < ev.cooldown) continue;
    if (state.decisions.some((d) => d.eventId === ev.id)) continue;
    if (!ev.when(state, content)) continue;
    const p = typeof ev.chance === "function" ? ev.chance(state) : ev.chance;
    if (!rng.chance(p)) continue;
    state.flags[firedKey] = state.week;
    const text = ev.text(state, content);
    if (ev.options) {
      const d: PendingDecision = {
        id: `dec${state.nextId++}`, eventId: ev.id, week: state.week, title: ev.title, text,
        options: ev.options.map((o) => ({ id: o.id, label: o.label, hint: o.hint })), expires: state.week + 4,
      };
      state.decisions.push(d);
      log(state, "event", `${ev.title}: ${text}`, 2, ev.headline);
    } else {
      ev.effect?.(state, content, rng);
      log(state, "event", `${ev.title}: ${text}`, 2, ev.headline);
    }
  }
}

export function resolveDecision(state: GameState, content: Content, rng: Rng, decisionId: string, optionId: string, expired = false) {
  const d = state.decisions.find((x) => x.id === decisionId);
  if (!d) throw new Error(`No pending decision ${decisionId}`);
  const ev = EVENTS.find((e) => e.id === d.eventId);
  const opt = ev?.options?.find((o) => o.id === optionId);
  if (!ev || !opt) throw new Error(`Unknown option ${optionId}`);
  state.decisions = state.decisions.filter((x) => x.id !== decisionId);
  opt.apply(state, content, rng);
  log(state, "action", `${d.title}: ${expired ? "(no decision; default) " : ""}${opt.label}.`, 1);
}
