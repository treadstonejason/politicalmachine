/**
 * Headless simulation run.
 *   npm run sim -- --weeks 200 --scenario vigorous|passive [--seed 1933] [--quiet]
 */
import { loadContent } from "../src/sim/core/content.ts";
import { createInitialState } from "../src/sim/core/state.ts";
import { advanceWeek } from "../src/sim/core/engine.ts";
import { formatDate, weekOf } from "../src/sim/core/clock.ts";
import { runScenario, type Scenario } from "../src/sim/autopilot.ts";
import { stateHash } from "../src/sim/core/save.ts";
import type { GameState } from "../src/sim/types.ts";
import { nationalBlocSat } from "../src/sim/opinion/blocs.ts";

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1]! : def;
};
const weeks = Number(arg("weeks", "200"));
const scenario = arg("scenario", "vigorous") as Scenario;
const seed = Number(arg("seed", "1933"));
const quiet = process.argv.includes("--quiet");

const content = loadContent();
const state = createInitialState(content, seed);
const checkpoints = new Set([weekOf(1933, 6, 16), weekOf(1934, 1, 1), weekOf(1934, 11, 7), weekOf(1935, 6, 1), weekOf(1936, 1, 1), weekOf(1936, 11, 4)]);

function summary(s: GameState): string {
  const e = s.economy;
  const struck = s.laws.reduce((n, l) => n + l.struck.length, 0);
  const lines = [
    `=== ${formatDate(s.week, true)} (week ${s.week}) ===`,
    `GDP ${e.gdp.toFixed(1)} | unemployment ${e.unemployment.toFixed(1)}% | prices ${e.priceLevel.toFixed(1)} | farm ${e.farmPrices.toFixed(1)} | Dow ${e.dow.toFixed(0)} | banks ${e.bankHealth.toFixed(2)} | confidence ${e.confidence.toFixed(2)}`,
    `budget: outlays $${e.outlays.toFixed(1)}bn receipts $${e.receipts.toFixed(1)}bn debt $${e.debt.toFixed(1)}bn | gold standard ${e.goldStandard}`,
    `approval ${(s.approval * 100).toFixed(1)}% | capital ${s.protagonist.capital.toFixed(0)} | escalation ${s.escalation.toFixed(2)} | laws ${s.laws.length} (struck provisions ${struck}) | pending decisions ${s.decisions.length}`,
    `world: tension ${s.world.tension.toFixed(2)} exports ${s.world.exports.toFixed(0)} | cabinet: ${Object.entries(s.cabinet).map(([d, id]) => `${d} ${id ? (s.secretaries[id]!.loyalty * 100).toFixed(0) : "vacant"}`).join(", ")}`,
    `policy sq: econ ${s.policy.econ.toFixed(2)} race ${s.policy.race.toFixed(2)} culture ${s.policy.culture.toFixed(2)}`,
    `movements: ${Object.values(s.movements).map((m) => `${m.name.split(" ")[0]} ${(m.strength * 100).toFixed(0)}%${m.stance < 0 ? "(hostile)" : ""}${m.thirdParty ? "[3P]" : ""}`).join(", ")}`,
    `factions: ${s.factions.map((f) => `${f.name} ${f.memberIds.length}`).join(" | ")}`,
  ];
  lines.push(`bloc sat: ${content.blocs.map((b) => `${b.id} ${nationalBlocSat(s, content, b.id).toFixed(2)}`).join(", ")}`);
  const poll = s.polls[s.polls.length - 1];
  if (poll) lines.push(`latest poll (${poll.pollster}): ${(poll.reported * 100).toFixed(0)}%`);
  return lines.join("\n");
}

for (let i = 0; i < weeks && !state.over; i++) {
  runScenario(state, content, scenario);
  const before = state.log.length;
  advanceWeek(state, content);
  if (!quiet) for (const l of state.log.slice(before)) if (l.importance >= 3) console.log(`  [${formatDate(l.week)}] ${l.text}`);
  if (checkpoints.has(state.week)) console.log(summary(state));
}
console.log(summary(state));
for (const el of state.elections) {
  console.log(`Election ${formatDate(el.week)} (${el.kind}): House ${JSON.stringify(el.house)} Senate ${JSON.stringify(el.senate)} Gov ${JSON.stringify(el.governors)}${el.electoral ? ` EV ${JSON.stringify(el.electoral)} pop ${el.popularDem}` : ""} defeated ${el.defeated.length} primary losses ${el.primaryLosses.length}`);
}
console.log(`Laws: ${state.laws.map((l) => l.title + (l.struck.length ? ` [struck: ${l.struck.join(",")}]` : "")).join("; ")}`);
if (state.over) console.log(`GAME OVER: ${state.over.reason}`);
console.log(`state hash ${stateHash(state)}`);
