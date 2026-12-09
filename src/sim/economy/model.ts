/**
 * Aggregate Depression-era economy. Deliberately simple and transparent:
 * banks → money → prices; confidence + credit + money + fiscal impulse → growth;
 * Okun's law → unemployment. Units: annual rates, stepped weekly.
 * Unemployment counts people on federal work relief as employed.
 */
import type { EconomyState, GameState, Levers } from "../types";
import type { Rng } from "../core/rng";
import { clamp, round } from "../util";
import { isMonthStart } from "../core/clock";
import { deptMod } from "../cabinet/cabinet";
import { BASE_EXPORTS } from "../foreign/world";

const DT = 1 / 52;
/** $bn of output per GDP index point (1929 = 100 ≈ $104bn) */
const BN_PER_POINT = 1.04;
const BASE_DEFICIT = 2.6;

export function initialEconomy(): EconomyState {
  return {
    gdp: 72,
    potential: 111,
    unemployment: 24.9,
    priceLevel: 75,
    farmPrices: 45,
    industrialProd: 59,
    bankHealth: 0.15,
    confidence: 0.15,
    moneySupply: 70,
    dow: 55,
    wages: 85,
    strikes: 0.1,
    outlays: 4.6,
    receipts: 2.0,
    debt: 22.5,
    goldStandard: true,
    history: [],
  };
}

export interface EconDiagnostics {
  moneyGrowth: number;
  inflation: number;
  growth: number;
  fiscalImpulse: number;
  deficit: number;
}

export function fiscal(e: EconomyState, lv: Levers) {
  const outlays =
    4.0 + lv.reliefSpending + lv.publicWorks + 0.3 * lv.youthCorps + 0.6 * lv.farmSupport + 0.4 * lv.oldAgePensions +
    2.0 * lv.veteransBonus + 0.3 * lv.publicPower + 0.3 * lv.mortgageRelief - lv.spendingCuts;
  const receipts =
    2.0 * (e.gdp / 72) * (e.priceLevel / 75) + lv.taxHike + 0.5 * Math.min(1, lv.repealProhibition) + 0.5 * lv.farmSupport +
    0.5 * lv.oldAgePensions + 0.4 * lv.unemploymentInsurance;
  return { outlays, receipts };
}

export function stepEconomy(state: GameState, rng: Rng): EconDiagnostics {
  const e = state.economy;
  const lv = state.levers;

  // --- banks ---
  const bankTarget = clamp(0.2 + 0.45 * lv.bankReorganization + 0.3 * lv.depositInsurance + 0.1 * (e.confidence - 0.3) - 0.1 * (state.flags["bankRun"] ?? 0), 0.02, 0.95);
  e.bankHealth = clamp(e.bankHealth + (bankTarget - e.bankHealth) * (lv.bankReorganization > 0 ? 0.12 : 0.04), 0, 1);
  if (state.flags["bankRun"]) state.flags["bankRun"] = round(state.flags["bankRun"] * 0.97, 4);

  // --- money & prices ---
  const moneyGrowth = 0.15 * (e.bankHealth - 0.4) + 0.07 * Math.min(1, lv.goldOff) + 0.08 * lv.silverInflation;
  e.moneySupply *= Math.exp(moneyGrowth * DT);
  e.goldStandard = lv.goldOff < 0.5;
  const gapRatio = (e.potential - e.gdp) / e.potential;
  const inflation = 0.45 * moneyGrowth + 0.05 * lv.industrialCodes + 0.03 * lv.farmSupport + 0.05 * Math.min(1, lv.goldOff) - 0.06 * Math.max(0, gapRatio - 0.15);
  e.priceLevel *= Math.exp(inflation * DT);

  // --- fiscal ---
  const { outlays, receipts } = fiscal(e, lv);
  e.outlays = outlays;
  e.receipts = receipts;
  const deficit = outlays - receipts;
  e.debt += deficit * DT;
  const fiscalImpulse = (deficit - BASE_DEFICIT) / (e.gdp * BN_PER_POINT);

  // --- confidence ---
  const confTarget = clamp(
    0.2 + 0.35 * e.bankHealth + 0.3 * (state.approval - 0.45) + 0.08 * Math.min(1, lv.goldOff) + 0.05 * lv.securitiesReg
      - 0.12 * lv.laborRights - 0.06 * Math.max(0, lv.taxHike) - 0.08 * lv.silverInflation - 0.25 * lv.martialPowers
      - 0.1 * (state.flags["courtCrisis"] ?? 0) - 0.15 * state.escalation
      + 0.08 * deptMod(state, "treasury") + 0.03 * deptMod(state, "commerce") + 0.02 * Math.min(1, state.flags["bizCouncil"] ?? 0),
    0.02, 0.95,
  );
  e.confidence = clamp(e.confidence + (confTarget - e.confidence) * 0.05 + rng.normal(0, 0.004), 0, 1);

  // --- output ---
  const exportGap = (state.world.exports - BASE_EXPORTS) / BASE_EXPORTS;
  const growth =
    0.1 * (e.bankHealth - 0.4) + 0.12 * (e.confidence - 0.45) + 0.3 * moneyGrowth + 0.8 * fiscalImpulse + 0.04 * gapRatio
    - 0.02 * lv.industrialCodes + 0.01 * lv.publicPower - 0.03 * e.strikes - 0.05 * (state.flags["drought"] ?? 0)
    + 0.012 * exportGap + rng.normal(0, 0.01);
  e.gdp *= Math.exp(growth * DT);
  e.potential *= Math.exp(0.025 * DT);
  e.industrialProd = 100 * Math.pow(e.gdp / 100, 1.6) * (1 + 0.1 * lv.industrialCodes * Math.max(0, 1 - (state.week - (state.flags["codesWeek"] ?? state.week)) / 30));

  // --- labor market ---
  const gapPct = ((e.potential - e.gdp) / e.potential) * 100;
  const reliefJobs = (1.0 * lv.publicWorks + 0.6 * lv.reliefSpending) * (1 + 0.3 * deptMod(state, "interior")) + 1.0 * lv.youthCorps * (1 + 0.5 * deptMod(state, "war"));
  e.unemployment = clamp(3.5 + 0.6 * gapPct - reliefJobs, 1.5, 40);
  const wageTarget = 85 + 10 * lv.laborRights + 5 * lv.industrialCodes - 20 * Math.max(0, gapRatio - 0.2);
  e.wages += (wageTarget - e.wages) * 0.03;
  const recovering = growth > 0.02 ? 1 : 0;
  const strikeTarget = clamp(0.05 + 0.35 * lv.laborRights * (1 - 0.5 * Math.max(0, lv.laborRights - 0.5)) + 0.15 * recovering + 0.3 * (state.flags["laborMilitancy"] ?? 0) - 0.08 * deptMod(state, "labor") - 0.05 * Math.min(1, state.flags["laborBoard"] ?? 0), 0, 1);
  e.strikes = clamp(e.strikes + (strikeTarget - e.strikes) * 0.05, 0, 1);

  // --- farm prices ---
  const farmTarget = 0.68 * e.priceLevel * (1 + 0.45 * Math.min(1.5, lv.farmSupport) * (1 + 0.4 * deptMod(state, "agriculture"))) * (1 + 0.08 * exportGap) * Math.sqrt(e.gdp / 100) * (1 + 0.15 * (state.flags["drought"] ?? 0));
  e.farmPrices += (farmTarget - e.farmPrices) * 0.03;

  // --- stocks ---
  const dowTarget = 55 * Math.pow(e.gdp / 72, 2) * (0.55 + e.confidence) * (1 - 0.1 * lv.securitiesReg * 0.5);
  e.dow = Math.max(20, e.dow + (dowTarget - e.dow) * 0.08 + rng.normal(0, 1.2));

  if (isMonthStart(state.week)) {
    e.history.push({
      week: state.week, gdp: round(e.gdp, 2), unemployment: round(e.unemployment, 2), prices: round(e.priceLevel, 2), dow: round(e.dow, 1), approval: round(state.approval, 3),
      farm: round(e.farmPrices, 1), capital: round(state.protagonist.capital, 1), deficit: round(outlays - receipts, 2), exports: round(state.world.exports, 1), tension: round(state.world.tension, 3),
    });
  }
  for (const k of ["gdp", "potential", "priceLevel", "farmPrices", "industrialProd", "moneySupply", "dow", "wages", "outlays", "receipts", "debt", "unemployment"] as const) {
    e[k] = round(e[k], 3);
  }
  e.bankHealth = round(e.bankHealth, 4);
  e.confidence = round(e.confidence, 4);
  e.strikes = round(e.strikes, 4);
  return { moneyGrowth, inflation, growth, fiscalImpulse, deficit };
}
