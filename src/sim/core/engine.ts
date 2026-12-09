/**
 * The weekly tick. Order matters and is fixed:
 *   laws → levers → Congress → world → economy → opinion → actors → cabinet
 *   → events → Court → elections → factions → capital → clock
 */
import type { Content } from "./content";
import type { GameState, Justice } from "../types";
import { Rng } from "./rng";
import { computeLevers } from "../policy/levers";
import { stepLegislature } from "../congress/legislature";
import { stepAgenda } from "../congress/agenda";
import { stepEconomy } from "../economy/model";
import { updateOpinion } from "../opinion/dynamics";
import { stepActors } from "../actors/ai";
import { stepEvents } from "../events/events";
import { nominate, scheduleChallenges, stepCourt } from "../court/court";
import { runGeneralElection } from "../elections/elections";
import { updateFactions } from "../factions/cluster";
import { isMonthStart, KEY_WEEKS } from "./clock";
import { log } from "./log";
import { deptMod, stepCabinet } from "../cabinet/cabinet";
import { stepWorld } from "../foreign/world";
import { nationalBlocSat } from "../opinion/blocs";
import { clamp, round } from "../util";

function processNewLaws(state: GameState, content: Content, rng: Rng) {
  for (const law of state.laws) {
    if (law.processed) continue;
    law.processed = true;
    scheduleChallenges(state, content, rng, law);
    // Statutes supersede emergency executive orders on the same lever
    for (const pid of law.provisions) {
      const p = content.provisions[pid];
      if (!p) continue;
      for (const l of Object.keys(p.levers)) if (l === "bankReorganization" || l === "goldOff") delete state.executive[l];
    }
    if (law.provisions.includes("court_expansion")) {
      const old = Object.values(state.justices).filter((j) => j.active && 1933 + state.week / 52 - j.born >= 70).length;
      const seats = Math.min(6, old);
      for (let i = 0; i < seats; i++) {
        const j: Justice = nominate(state, content, rng, clamp(state.protagonist.ideal.econ * 3, -1, 1) - 0.3);
        state.justices[j.id] = j;
      }
      state.flags["courtThreat"] = 1;
      log(state, "court", `The President appoints ${seats} new justices. The Court now has ${Object.values(state.justices).filter((j) => j.active).length} members.`, 3, "COURT ENLARGED");
    }
    if (law.provisions.includes("emergency_powers")) state.escalation = clamp(state.escalation + 0.15);
  }
}

export function advanceWeek(state: GameState, content: Content): void {
  if (state.over) return;
  const rng = new Rng(state.rngState);

  processNewLaws(state, content, rng);
  state.levers = computeLevers(state, content);

  stepAgenda(state, content, rng);
  stepLegislature(state, content, rng);
  processNewLaws(state, content, rng);
  state.levers = computeLevers(state, content);

  stepWorld(state, content, rng);
  stepEconomy(state, rng);
  updateOpinion(state, content, rng);
  stepActors(state, content, rng);
  stepCabinet(state, content, rng);
  stepEvents(state, content, rng);
  stepCourt(state, content, rng);

  if (state.week === KEY_WEEKS.midterm1934) runGeneralElection(state, content, rng, "midterm");
  if (state.week === KEY_WEEKS.election1936) runGeneralElection(state, content, rng, "presidential");

  if (isMonthStart(state.week)) {
    updateFactions(state);
    const h = state.economy.history[state.economy.history.length - 1];
    if (h && h.week === state.week) h.blocs = Object.fromEntries(content.blocs.map((b) => [b.id, round(nationalBlocSat(state, content, b.id), 3)]));
  }

  // Political capital regenerates with popularity
  const p = state.protagonist;
  p.capital = round(clamp(p.capital + 0.6 + (state.approval - 0.5) * 6, 0, 100), 2);
  // Patronage trickles in from programs with jobs to give
  const relief = state.levers.reliefSpending + state.levers.publicWorks + state.levers.youthCorps;
  state.flags["patronagePool"] = round(Math.min(40, (state.flags["patronagePool"] ?? 0) + 0.15 * relief * (1 + deptMod(state, "post"))), 3);

  if (state.specialSession && state.week >= (state.flags["specialSessionUntil"] ?? 0)) {
    state.specialSession = false;
    log(state, "news", "The special session of Congress adjourns.", 1);
  }

  state.week++;
  state.rngState = rng.state;
  if (!state.over && state.week > KEY_WEEKS.gameEnd) state.over = { reason: "The term is over.", week: state.week };
}

export function advanceWeeks(state: GameState, content: Content, n: number) {
  for (let i = 0; i < n && !state.over; i++) advanceWeek(state, content);
}
