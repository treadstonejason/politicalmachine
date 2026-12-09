/**
 * Congress's own agenda: members introduce bills pushed by movements and
 * blocs, whether or not the President wants them on his desk.
 */
import type { Content } from "../core/content";
import type { Rng } from "../core/rng";
import type { GameState, Member } from "../types";
import { inSession, introduceBill } from "./legislature";
import { memberUtility } from "./voteModel";

interface AgendaItem {
  title: string;
  provisions: string[];
  movement?: string;
  base: number;
  sponsor?: (m: Member) => boolean;
}

const AGENDA: AgendaItem[] = [
  { title: "Veterans' Bonus Payment Bill", provisions: ["bonus_payment"], movement: "mv_veterans", base: 0.01 },
  { title: "Silver Purchase Bill", provisions: ["silver_purchase"], movement: "mv_radio", base: 0.01, sponsor: (m) => ["NV", "UT", "MT", "ID", "CO", "AZ"].includes(m.state) },
  { title: "Greenback Inflation Bill", provisions: ["greenback_issue"], movement: "mv_farm", base: 0.005 },
  { title: "Universal Old-Age Pension Bill", provisions: ["flat_pension"], movement: "mv_pension", base: 0.004 },
  { title: "Wealth Redistribution Bill", provisions: ["wealth_tax"], movement: "mv_wealth", base: 0.004 },
  { title: "Federal Anti-Lynching Bill", provisions: ["anti_lynching"], base: 0.006, sponsor: (m) => m.ideal.race < -0.2 },
  { title: "Labor Disputes Bill", provisions: ["labor_board"], movement: "mv_labor", base: 0.004 },
  { title: "Budget Balancing Bill", provisions: ["budget_balance"], movement: "mv_business", base: 0.006 },
  { title: "Workers' Unemployment Insurance Bill", provisions: ["unemployment_insurance"], movement: "mv_radical", base: 0.003 },
  { title: "Farm Mortgage Moratorium Bill", provisions: ["farm_credit"], movement: "mv_farm", base: 0.008 },
];

function alreadyInPlay(state: GameState, provisions: string[]): boolean {
  for (const b of Object.values(state.bills)) {
    if (b.stage === "dead") continue;
    if (provisions.some((p) => b.provisions.includes(p))) return true;
  }
  return false;
}

export function stepAgenda(state: GameState, content: Content, rng: Rng) {
  if (!inSession(state) || state.week < 3) return;
  for (const item of AGENDA) {
    const strength = item.movement ? state.movements[item.movement]?.strength ?? 0 : 0;
    if (!rng.chance(item.base + 0.12 * strength)) continue;
    if (alreadyInPlay(state, item.provisions)) continue;
    const draft = { id: "draft", provisions: item.provisions, adminPosition: "neutral" as const, pushed: 0, title: item.title } as never;
    const pool = Object.values(state.members)
      .filter((m) => m.inOffice && (!item.sponsor || item.sponsor(m)))
      .map((m) => ({ m, u: memberUtility(m, draft, state, content).ideology + memberUtility(m, draft, state, content).district }))
      .sort((a, b) => b.u - a.u)
      .slice(0, 12);
    if (pool.length === 0) continue;
    const sponsor = rng.pick(pool).m;
    introduceBill(state, content, { title: item.title, provisions: item.provisions, origin: "congress", sponsorId: sponsor.id, adminPosition: "neutral" });
    return; // at most one per week
  }
}
