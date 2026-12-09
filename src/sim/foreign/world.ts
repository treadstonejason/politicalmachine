/**
 * Foreign affairs: the globe on the desk. Nations are real; every foreign
 * leader is referred to by role only. World tension rises on a fixed
 * historical calendar (the President can't stop the dictators, only choose
 * how America responds). Relations and tariffs drive exports, which feed
 * growth and farm prices a little.
 */
import type { Content } from "../core/content";
import type { Rng } from "../core/rng";
import type { GameState, WorldState } from "../types";
import type { GameEvent } from "../events/events";
import { clamp, round } from "../util";
import { weekOf } from "../core/clock";
import { deptMod, foreignReaction } from "../cabinet/cabinet";
import { introduceBill } from "../congress/legislature";

export const BASE_EXPORTS = 50;

export function initWorld(content: Content): WorldState {
  return {
    tension: 0.22,
    exports: BASE_EXPORTS,
    relations: Object.fromEntries(content.nations.map((n) => [n.id, n.relation])),
    timeline: [{ week: 0, text: "Japan prepares to leave the League of Nations over Manchuria. In Berlin, the new chancellor rules by decree." }],
  };
}

export function exportsTarget(state: GameState, content: Content): number {
  const w = state.world;
  const lv = state.levers;
  const goodwill = content.nations.reduce((s, n) => s + (w.relations[n.id] ?? 0) * n.trade, 0);
  const years = state.week / 52;
  return BASE_EXPORTS + 10 * Math.min(1, lv.tariffCut) + 4 * Math.min(1, lv.goldOff) + 8 * goodwill + 1.5 * (state.flags["exportBoost"] ?? 0) + 1.5 * years - 15 * Math.max(0, w.tension - 0.5);
}

export function stepWorld(state: GameState, content: Content, _rng: Rng) {
  const w = state.world;
  // The world drifts toward war on its own
  w.tension = round(clamp(w.tension + 0.0005, 0, 1), 4);
  const diplomacy = deptMod(state, "state");
  for (const n of content.nations) {
    const tradeWarmth = 0.25 * Math.min(1, state.levers.tariffCut) * n.trade * 4;
    const target = clamp(n.relation + tradeWarmth + 0.15 * diplomacy - (n.regime.includes("dictatorship") ? 0.2 * w.tension : 0));
    // Relations only drift slowly back toward their structural level
    w.relations[n.id] = round(clamp((w.relations[n.id] ?? 0) + (target - (w.relations[n.id] ?? 0)) * 0.005), 4);
  }
  w.exports = round(w.exports + (exportsTarget(state, content) - w.exports) * 0.04, 3);
  if (state.flags["exportBoost"]) {
    state.flags["exportBoost"] = round(state.flags["exportBoost"]! * 0.99, 4);
    if (state.flags["exportBoost"]! < 0.05) delete state.flags["exportBoost"];
  }
}

/** Tension, relations and the globe timeline; the event system writes the news log. */
function worldNews(s: GameState, text: string, tension: number, rel: Record<string, number> = {}) {
  s.world.tension = round(clamp(s.world.tension + tension, 0, 1), 4);
  for (const [n, v] of Object.entries(rel)) s.world.relations[n] = round(clamp((s.world.relations[n] ?? 0) + v), 4);
  s.world.timeline.push({ week: s.week, text });
}
const shock = (s: GameState, bloc: string, v: number) => (s.flags[`shock:${bloc}`] = (s.flags[`shock:${bloc}`] ?? 0) + v);
const capital = (s: GameState, v: number) => (s.protagonist.capital = clamp(s.protagonist.capital + v, 0, 100));
const rel = (s: GameState, n: string, v: number) => (s.world.relations[n] = round(clamp((s.world.relations[n] ?? 0) + v), 4));
const note = (s: GameState, text: string) => s.world.timeline.push({ week: s.week, text });

/** Dated world events. Foreign leaders appear by role only. */
export const WORLD_EVENTS: GameEvent[] = [
  {
    id: "world_conference", title: "The World Economic Conference", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1933, 6, 12),
    text: () => "Sixty-six nations meet in London to stabilize currencies and lower tariffs. The British and French want the dollar pegged; your advisers say a pegged dollar means falling farm prices again.",
    options: [
      { id: "torpedo", label: "Cable London: recovery at home comes first", hint: "The conference collapses; Europe is bitter; prices keep rising", apply: (s, c) => { rel(s, "uk", -0.15); rel(s, "france", -0.2); foreignReaction(s, c, -0.3); shock(s, "farmers", 0.02); note(s, "The President's cable wrecks the London conference."); } },
      { id: "stabilize", label: "Agree to stabilize the dollar", hint: "Europe grateful, business reassured, farm prices sag", apply: (s, c) => { rel(s, "uk", 0.15); rel(s, "france", 0.15); foreignReaction(s, c, 0.4); s.executive.goldOff = Math.max(0, (s.executive.goldOff ?? 0) - 0.3); s.flags["exportBoost"] = (s.flags["exportBoost"] ?? 0) + 2; shock(s, "business", 0.03); shock(s, "farmers", -0.05); note(s, "America joins a currency truce in London."); } },
    ],
  },
  {
    id: "germany_leaves_league", title: "Germany Quits Geneva", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1933, 10, 14),
    text: () => "The German government walks out of the disarmament conference and the League of Nations.",
    effect: (s) => worldNews(s, "Germany walks out of the League of Nations and the disarmament talks.", 0.05, { germany: -0.1 }),
    headline: "GERMANY QUITS LEAGUE",
  },
  {
    id: "soviet_feelers", title: "Feelers from Moscow", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1933, 10, 20) && s.flags["eo:recognize_ussr"] === undefined,
    text: () => "The Soviet foreign commissar lets it be known he would come to Washington to discuss recognition, debts and trade.",
    options: [
      { id: "wait", label: "Not yet", hint: "No change", apply: (s) => note(s, "Washington keeps Moscow at arm's length.") },
      { id: "talk", label: "Invite him and negotiate recognition", hint: "Same as the State Department directive", apply: (s, c) => { s.flags["eo:recognize_ussr"] = s.week; rel(s, "ussr", 0.5); shock(s, "catholic_ethnics", -0.04); s.flags["exportBoost"] = (s.flags["exportBoost"] ?? 0) + 2; foreignReaction(s, c, 0.4); note(s, "The United States recognizes the Soviet Union."); } },
    ],
  },
  {
    id: "caribbean_revolt", title: "Revolt in a Caribbean Republic", once: true, chance: 0.04,
    when: (s) => s.week > 8 && s.week < weekOf(1935, 1, 1) && s.flags["eo:non_intervention"] === undefined,
    text: () => "Army sergeants have overthrown the government of a Caribbean island republic. American sugar mills are idle and the ambassador asks for warships.",
    options: [
      { id: "ships", label: "Send warships, but land no troops", hint: "A show of force; Latin America uneasy", apply: (s) => { rel(s, "latam", -0.1); shock(s, "business", 0.02); note(s, "U.S. warships circle a Caribbean island in revolt."); } },
      { id: "marines", label: "Land the Marines to protect American property", hint: "Business pleased; the hemisphere furious", apply: (s) => { rel(s, "latam", -0.35); shock(s, "business", 0.04); s.escalation = clamp(s.escalation + 0.02, 0, 1); note(s, "The Marines land again in the Caribbean."); } },
      { id: "hands_off", label: "Keep hands off and recognize whoever holds power", hint: "Latin America notices", apply: (s) => { rel(s, "latam", 0.2); shock(s, "business", -0.02); note(s, "Washington declines to intervene in the Caribbean."); } },
    ],
  },
  {
    id: "philippines", title: "The Philippine Question", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1934, 3, 1),
    text: () => "Congress wants to settle the future of the Philippines. Farm-state members want island sugar and coconut oil outside the tariff wall; the Navy wants its bases.",
    options: [
      { id: "independence", label: "Back independence after a ten-year commonwealth", hint: "Farm bloc pleased; Navy and Japan watch", apply: (s, c) => { shock(s, "farmers", 0.02); introduceBill(s, c, { title: "Philippine Independence Bill", provisions: ["philippine_independence"], origin: "administration", adminPosition: "support" }); note(s, "The administration backs Philippine independence after ten years."); } },
      { id: "keep", label: "Leave the islands as they are", hint: "Farm lobby grumbles", apply: (s) => { shock(s, "farmers", -0.02); note(s, "The Philippine question is put off."); } },
    ],
  },
  {
    id: "japan_naval_treaty", title: "Tokyo Renounces the Naval Treaty", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1934, 12, 29),
    text: () => "Japan gives notice that it will no longer accept limits on its navy.",
    effect: (s) => worldNews(s, "Japan renounces the naval limitation treaty. A naval race in the Pacific looks likely.", 0.05, { japan: -0.15 }),
    headline: "JAPAN ENDS NAVAL PACT",
  },
  {
    id: "german_rearmament", title: "Germany Rearms", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1935, 3, 16),
    text: () => "The German chancellor announces conscription and an army of half a million men, in open breach of the peace treaty.",
    effect: (s) => worldNews(s, "Germany announces conscription and rearmament in defiance of the Versailles treaty.", 0.08, { germany: -0.15, france: 0.05 }),
    headline: "REICH DEFIES TREATY, REARMS",
  },
  {
    id: "neutrality", title: "The Neutrality Question", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1935, 8, 15),
    text: () => "Italy is massing troops on the Ethiopian frontier. Isolationist senators demand a law forbidding arms sales to any belligerent; the State Department wants discretion to embargo only the aggressor.",
    options: [
      { id: "impartial", label: "Sign an impartial arms embargo", hint: "Isolationists satisfied; the aggressors take note", apply: (s, c) => { foreignReaction(s, c, -0.5); s.flags["neutralityLaw"] = 1; s.world.tension = clamp(s.world.tension + 0.02, 0, 1); for (const m of Object.values(s.members)) if (m.ideal.foreign > 0.4) m.stance = clamp(m.stance + 0.03); note(s, "An impartial arms embargo becomes law."); } },
      { id: "discretion", label: "Demand discretion to name the aggressor", hint: "Internationalists cheer; isolationist senators filibuster", apply: (s, c) => { foreignReaction(s, c, 0.6); capital(s, -4); rel(s, "uk", 0.1); rel(s, "france", 0.1); rel(s, "italy", -0.1); note(s, "The President fights for a discretionary embargo."); } },
      { id: "silent", label: "Stay out of the fight", hint: "Congress writes the law without you", apply: (s) => { s.flags["neutralityLaw"] = 1; capital(s, -1); note(s, "Congress passes a neutrality law over the State Department's objections."); } },
    ],
  },
  {
    id: "ethiopia", title: "Italy Invades Ethiopia", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1935, 10, 3),
    text: () => "Italian armies cross into Ethiopia with tanks, aircraft and poison gas.",
    effect: (s) => worldNews(s, "Italy invades Ethiopia.", 0.08, { italy: -0.1 }),
    headline: "ITALY INVADES ETHIOPIA",
  },
  {
    id: "ethiopia_response", title: "Oil for the Italian War", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1935, 10, 12),
    text: () => "The League votes sanctions against Italy but exempts oil. American companies are shipping record cargoes to Italian ports.",
    options: [
      { id: "embargo", label: "Apply the arms embargo to both sides and ask for a 'moral embargo' on oil", hint: "Italy angry; Italian-Americans angrier", apply: (s) => { rel(s, "italy", -0.25); rel(s, "uk", 0.05); shock(s, "catholic_ethnics", -0.03); shock(s, "black_americans", 0.03); note(s, "Washington asks oil companies not to fuel the Italian war."); } },
      { id: "trade", label: "Trade as usual", hint: "Exports hold up; the League is undercut", apply: (s) => { rel(s, "uk", -0.05); rel(s, "france", -0.05); shock(s, "black_americans", -0.03); note(s, "American oil keeps flowing to Italy."); } },
    ],
  },
  {
    id: "rhineland", title: "German Troops Enter the Rhineland", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1936, 3, 7),
    text: () => "German troops march into the demilitarized Rhineland. France and Britain protest and do nothing.",
    effect: (s) => worldNews(s, "German troops reoccupy the Rhineland. Paris and London protest.", 0.08, { germany: -0.1 }),
    headline: "GERMAN TROOPS IN RHINELAND",
  },
  {
    id: "japan_china", title: "Incident in North China", once: true, chance: 0.03,
    when: (s) => s.week >= weekOf(1935, 6, 1),
    text: () => "Japanese troops have pushed into another Chinese province. China asks Washington to stop selling Japan the scrap iron and oil that feed its army.",
    options: [
      { id: "protest", label: "Send a formal note of protest", hint: "Words only", apply: (s) => { rel(s, "japan", -0.05); note(s, "Washington protests Japanese moves in North China."); } },
      { id: "embargo", label: "Restrict scrap-iron exports to Japan", hint: "Japan furious; exporters lose a market", apply: (s, c) => { rel(s, "japan", -0.3); rel(s, "china", 0.25); s.world.tension = clamp(s.world.tension + 0.03, 0, 1); shock(s, "business", -0.02); foreignReaction(s, c, 0.3); note(s, "Scrap-iron sales to Japan are restricted."); } },
      { id: "nothing", label: "Say nothing", hint: "", apply: (s) => { rel(s, "china", -0.1); note(s, "The United States stays silent on North China."); } },
    ],
  },
  {
    id: "spain", title: "Civil War in Spain", once: true, chance: 1,
    when: (s) => s.week >= weekOf(1936, 7, 20),
    text: () => "Army generals have risen against the Spanish Republic. The neutrality law does not cover civil wars; arms dealers are already loading ships.",
    options: [
      { id: "embargo", label: "Extend the embargo to both sides in Spain", hint: "Catholic voters relieved; the left bitter", apply: (s) => { shock(s, "catholic_ethnics", 0.03); shock(s, "jewish", -0.02); if (s.movements["mv_radical"]) s.movements["mv_radical"].stance = clamp(s.movements["mv_radical"].stance - 0.1); note(s, "America embargoes arms to both sides in Spain."); } },
      { id: "sell", label: "Let the Republic buy arms", hint: "The left cheers; Catholic leaders denounce you", apply: (s) => { shock(s, "catholic_ethnics", -0.07); shock(s, "jewish", 0.02); s.world.tension = clamp(s.world.tension + 0.02, 0, 1); note(s, "American arms may be sold to the Spanish Republic."); } },
    ],
  },
];

/** Plain-language reading of world tension. */
export function tensionWord(t: number): string {
  return t > 0.75 ? "on the brink" : t > 0.55 ? "grave" : t > 0.4 ? "rising" : "uneasy";
}
