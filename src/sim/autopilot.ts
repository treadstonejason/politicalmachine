/**
 * Scripted "players" for headless runs and calibration tests.
 *  - passive:  does nothing and vetoes everything that reaches the desk.
 *  - vigorous: a broadly historical-style recovery program, signs its own
 *              bills, vetoes inflationary/radical bills, uses the radio,
 *              patronage and pressure.
 */
import type { Content } from "./core/content";
import type { GameState } from "./types";
import { applyAction } from "./core/actions";
import { weekOf } from "./core/clock";

export type Scenario = "passive" | "vigorous";

const PROGRAM: { week: number; title: string; provisions: string[] }[] = [
  { week: 0, title: "Emergency Banking Act", provisions: ["bank_holiday"] },
  { week: 2, title: "Beer and Wine Revenue Act", provisions: ["beer_wine"] },
  { week: 2, title: "Conservation Work Camps Act", provisions: ["youth_camps"] },
  { week: 3, title: "Federal Emergency Relief Act", provisions: ["relief_grants"] },
  { week: 4, title: "Farm Recovery Act", provisions: ["farm_allotment", "farm_credit"] },
  { week: 5, title: "River Valley Authority Act", provisions: ["valley_authority"] },
  { week: 6, title: "Gold Resolution", provisions: ["gold_suspension"] },
  { week: 7, title: "Securities Act", provisions: ["securities_disclosure"] },
  { week: 8, title: "Home Owners' Loan Act", provisions: ["home_refinance"] },
  { week: 10, title: "National Industrial Recovery Act", provisions: ["industrial_codes", "labor_section", "public_works"] },
  { week: 11, title: "Banking Act", provisions: ["deposit_insurance"] },
  { week: weekOf(1934, 1, 10), title: "Prohibition Repeal Resolution", provisions: ["repeal_amendment"] },
  { week: weekOf(1934, 3, 1), title: "Securities Exchange Act", provisions: ["exchange_commission"] },
  { week: weekOf(1934, 4, 1), title: "Reciprocal Trade Act", provisions: ["reciprocal_trade"] },
  { week: weekOf(1935, 1, 10), title: "Emergency Relief Appropriation Act", provisions: ["work_relief"] },
  { week: weekOf(1935, 2, 1), title: "Economic Security Act", provisions: ["old_age_pensions", "unemployment_insurance"] },
  { week: weekOf(1935, 3, 1), title: "National Labor Relations Act", provisions: ["labor_board"] },
  { week: weekOf(1935, 5, 1), title: "Rural Electrification Act", provisions: ["rural_electrification"] },
  { week: weekOf(1935, 6, 1), title: "Revenue Act of 1935", provisions: ["wealth_tax"] },
];

const VETO_ALWAYS = new Set(["greenback_issue", "flat_pension", "emergency_powers"]);

export function runScenario(state: GameState, content: Content, scenario: Scenario) {
  const desk = Object.values(state.bills).filter((b) => b.stage === "president");
  if (scenario === "passive") {
    for (const b of desk) applyAction(state, content, { type: "veto", billId: b.id });
    for (const d of [...state.decisions]) applyAction(state, content, { type: "decide", decisionId: d.id, optionId: d.options[d.options.length - 1]!.id });
    return;
  }
  if (state.week === 0) applyAction(state, content, { type: "executiveOrder", order: "bank_holiday" });
  if (state.week === 5) applyAction(state, content, { type: "executiveOrder", order: "gold_embargo" });
  if (state.week === weekOf(1933, 11, 1)) applyAction(state, content, { type: "executiveOrder", order: "emergency_jobs" });
  if (state.week === 0) applyAction(state, content, { type: "renameProgram", name: "the New Compact" });
  for (const item of PROGRAM) {
    if (item.week === state.week) applyAction(state, content, { type: "introduceBill", title: item.title, provisions: item.provisions });
  }
  for (const b of desk) {
    const radical = b.provisions.some((p) => VETO_ALWAYS.has(p));
    const fiscal = b.origin === "congress" && b.provisions.includes("bonus_payment") && state.week < weekOf(1936, 1, 1);
    applyAction(state, content, { type: radical || fiscal ? "veto" : "sign", billId: b.id });
  }
  // Push stuck administration bills
  for (const b of Object.values(state.bills)) {
    if (b.origin !== "administration" || b.adminPosition !== "support") continue;
    if (!["house_committee", "senate_committee", "senate_floor"].includes(b.stage)) continue;
    if (state.week - b.stageSince >= 2 && state.protagonist.capital > 25 && b.pushed < 30) applyAction(state, content, { type: "pushBill", billId: b.id, amount: 5 });
  }
  if (state.week - state.protagonist.lastFiresideWeek >= 10) applyAction(state, content, { type: "fireside" });
  if ((state.flags["patronagePool"] ?? 0) > 6) {
    const boss = Object.values(state.bosses).filter((b) => b.party === "D").sort((a, b) => a.stance - b.stance)[0];
    if (boss) applyAction(state, content, { type: "grantPatronage", bossId: boss.id });
  }
  for (const d of [...state.decisions]) {
    const preferred = ["promise", "receive", "fund", "mediate", "camps", "attack", "moderate", "steal", "refuse"];
    const opt = d.options.find((o) => preferred.includes(o.id)) ?? d.options[0]!;
    applyAction(state, content, { type: "decide", decisionId: d.id, optionId: opt.id });
  }
}
