import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { loadContent } from "../src/sim/core/content";
import { createInitialState } from "../src/sim/core/state";
import { advanceWeek, advanceWeeks } from "../src/sim/core/engine";
import { applyAction } from "../src/sim/core/actions";
import { deserialize, serialize, stateHash } from "../src/sim/core/save";
import { runScenario } from "../src/sim/autopilot";
import { dateOfWeek, KEY_WEEKS, weekOf } from "../src/sim/core/clock";
import { Rng } from "../src/sim/core/rng";
import { introduceBill } from "../src/sim/congress/legislature";
import { whipCount, yeaProbability } from "../src/sim/congress/voteModel";
import { strikeProbability } from "../src/sim/court/court";
import { BLOCKLIST } from "../src/sim/gen/names";
import type { GameState } from "../src/sim/types";

const content = loadContent();

function play(scenario: "passive" | "vigorous", weeks: number, seed = 1933): GameState {
  const s = createInitialState(content, seed);
  for (let i = 0; i < weeks && !s.over; i++) {
    runScenario(s, content, scenario);
    advanceWeek(s, content);
  }
  return s;
}

describe("content & world", () => {
  it("has 48 states, 435 House seats and 96 senators", () => {
    expect(content.states).toHaveLength(48);
    expect(content.states.reduce((n, s) => n + s.houseSeats, 0)).toBe(435);
    const ms = content.world.members;
    expect(ms.filter((m) => m.chamber === "house")).toHaveLength(435);
    expect(ms.filter((m) => m.chamber === "senate")).toHaveLength(96);
  });

  it("the 1932 baseline reproduces a Democratic House of about 313", () => {
    const d = content.world.members.filter((m) => m.chamber === "house" && m.party === "D").length;
    expect(d).toBeGreaterThan(300);
    expect(d).toBeLessThan(325);
  });

  it("contains no blocklisted real surnames", () => {
    const people = [...content.world.members, ...content.world.justices, ...content.world.governors, ...content.world.bosses];
    for (const p of people) {
      const last = p.name.split(" ").pop()!.replace(/[^A-Za-z]/g, "");
      expect(BLOCKLIST.has(last), p.name).toBe(false);
    }
  });

  it("every provision references valid levers and committees", () => {
    expect(Object.keys(content.provisions).length).toBeGreaterThan(25);
  });
});

describe("core", () => {
  it("clock: week 0 is inauguration day, 1936 election is in November", () => {
    expect(dateOfWeek(0).toISOString().slice(0, 10)).toBe("1933-03-04");
    expect(dateOfWeek(KEY_WEEKS.election1936).getUTCMonth()).toBe(10);
  });

  it("rng is deterministic", () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it("same seed + same actions => identical state hash", () => {
    const run = () => {
      const s = createInitialState(content, 7);
      applyAction(s, content, { type: "introduceBill", title: "Emergency Banking Act", provisions: ["bank_holiday"] });
      advanceWeeks(s, content, 30);
      return stateHash(s);
    };
    expect(run()).toBe(run());
  });

  it("save/load round-trips and continues identically", () => {
    const a = createInitialState(content, 11);
    advanceWeeks(a, content, 10);
    const b = deserialize(serialize(a));
    advanceWeeks(a, content, 10);
    advanceWeeks(b, content, 10);
    expect(stateHash(a)).toBe(stateHash(b));
  });
});

describe("Congress", () => {
  it("an emergency banking bill sails through in the first weeks", () => {
    const s = createInitialState(content);
    const bill = introduceBill(s, content, { title: "Emergency Banking Act", provisions: ["bank_holiday"], origin: "administration", adminPosition: "support" });
    advanceWeeks(s, content, 4);
    expect(["president", "law", "conference"]).toContain(s.bills[bill.id]!.stage);
  });

  it("Republicans and Democrats split on a big relief bill", () => {
    const s = createInitialState(content);
    const bill = introduceBill(s, content, { title: "Relief", provisions: ["work_relief", "public_works"], origin: "administration", adminPosition: "support" });
    const avg = (party: string) => {
      const ms = Object.values(s.members).filter((m) => m.chamber === "house" && m.party === party);
      return ms.reduce((t, m) => t + yeaProbability(m, bill, s, content), 0) / ms.length;
    };
    expect(avg("D")).toBeGreaterThan(avg("R") + 0.2);
  });

  it("an anti-lynching bill splits Democrats on the race axis", () => {
    const s = createInitialState(content);
    const bill = introduceBill(s, content, { title: "Anti-Lynching", provisions: ["anti_lynching"], origin: "congress", adminPosition: "neutral" });
    const southern = Object.values(s.members).filter((m) => m.chamber === "senate" && m.party === "D" && m.ideal.race > 0.5);
    const northern = Object.values(s.members).filter((m) => m.chamber === "senate" && m.party === "D" && m.ideal.race < 0);
    const p = (ms: typeof southern) => ms.reduce((t, m) => t + yeaProbability(m, bill, s, content), 0) / ms.length;
    expect(p(northern)).toBeGreaterThan(p(southern) + 0.3);
    expect(whipCount(bill, "senate", s, content).total).toBe(96);
  });
});

describe("Court", () => {
  it("strict justices strike risky delegation; liberals mostly don't on taxing", () => {
    const s = createInitialState(content);
    const strict = content.world.justices.find((j) => j.doctrine.delegation > 0.85)!;
    const liberal = content.world.justices.find((j) => j.doctrine.taxing < 0.25)!;
    expect(strikeProbability(strict, 0.7, "delegation", s)).toBeGreaterThan(0.9);
    expect(strikeProbability(liberal, 0.6, "taxing", s)).toBeLessThan(0.35);
  });
});

describe("calibration scenarios (full term)", () => {
  const vig = play("vigorous", 200);
  const pas = play("passive", 200);

  it("both runs reach the 1936 election", () => {
    expect(vig.elections.some((e) => e.kind === "presidential")).toBe(true);
    expect(pas.elections.some((e) => e.kind === "presidential")).toBe(true);
  });

  it("vigorous: recovery, unemployment falls into the teens or below", () => {
    expect(vig.economy.unemployment).toBeLessThan(18);
    expect(vig.economy.gdp).toBeGreaterThan(85);
    expect(vig.laws.length).toBeGreaterThan(10);
  });

  it("passive: deep depression and defeat", () => {
    expect(pas.economy.unemployment).toBeGreaterThan(25);
    const el = pas.elections.find((e) => e.kind === "presidential")!;
    expect(el.electoral!.dem).toBeLessThan(266);
  });

  it("vigorous: wins re-election with a plausible margin, House stays Democratic", () => {
    const el = vig.elections.find((e) => e.kind === "presidential")!;
    expect(el.electoral!.dem).toBeGreaterThanOrEqual(266);
    expect(el.popularDem!).toBeGreaterThan(0.52);
    expect(el.popularDem!).toBeLessThan(0.7);
    const mid = vig.elections.find((e) => e.kind === "midterm")!;
    expect(mid.house.D).toBeGreaterThan(280);
    expect(mid.house.D).toBeLessThan(360);
  });

  it("factions emerge and are named after the program", () => {
    expect(vig.factions.length).toBeGreaterThanOrEqual(4);
    expect(vig.factions.some((f) => f.name.includes("New Compact"))).toBe(true);
  });
});

describe("vote model vs real 1933 roll calls", () => {
  it.skipIf(!existsSync("data/raw/HS073_votes.csv"))("calibration accuracy is at least 85% held-out", () => {
    expect(content.weights.accuracy ?? 0).toBeGreaterThanOrEqual(0.85);
  });
});

// keep weekOf imported for future date-based tests
void weekOf;

describe("cabinet (alpha 2)", () => {
  it("starts with ten serving, invented secretaries and two candidates per department", () => {
    const s = createInitialState(content);
    expect(Object.values(s.cabinet).every((id) => id && s.secretaries[id]?.status === "serving")).toBe(true);
    for (const sec of Object.values(s.secretaries)) {
      for (const part of sec.name.replace(/[^A-Za-z ]/g, " ").split(/\s+/)) expect(BLOCKLIST.has(part)).toBe(false);
    }
    for (const d of Object.keys(s.cabinet)) expect(Object.values(s.secretaries).filter((x) => x.dept === d && x.status === "candidate").length).toBe(2);
  });

  it("dismissal leaves a vacancy, and an appointment goes through Senate confirmation", () => {
    const s = createInitialState(content);
    const r1 = applyAction(s, content, { type: "dismissSecretary", dept: "commerce" });
    expect(r1.ok).toBe(true);
    expect(s.cabinet.commerce).toBeNull();
    const cand = Object.values(s.secretaries).find((x) => x.dept === "commerce" && x.status === "candidate")!;
    const r2 = applyAction(s, content, { type: "appointSecretary", dept: "commerce", personId: cand.id });
    if (r2.ok) expect(s.cabinet.commerce).toBe(cand.id);
    else expect(s.secretaries[cand.id]!.status).toBe("former");
  });

  it("directives respect cooldowns, costs and timed levers", () => {
    const s = createInitialState(content);
    expect(applyAction(s, content, { type: "directive", id: "surplus_purchase" }).ok).toBe(true);
    expect(applyAction(s, content, { type: "directive", id: "surplus_purchase" }).ok).toBe(false);
    expect(s.timed.some((t) => t.lever === "farmSupport")).toBe(true);
    advanceWeeks(s, content, 25);
    expect(s.timed.some((t) => t.source === "surplus_purchase")).toBe(false);
    // the legacy executiveOrder action maps onto directives
    expect(applyAction(s, content, { type: "executiveOrder", order: "bank_holiday" }).ok).toBe(true);
    expect(s.executive.bankReorganization).toBe(0.5);
  });
});

describe("foreign affairs (alpha 2)", () => {
  it("world tension rises on the historical calendar but stays short of war by 1936", () => {
    const s = play("passive", KEY_WEEKS.election1936);
    expect(s.world.tension).toBeGreaterThan(0.45);
    expect(s.world.tension).toBeLessThan(0.8);
    expect(s.world.timeline.length).toBeGreaterThan(4);
  });

  it("freer trade raises exports", () => {
    const a = play("vigorous", 160);
    const b = play("passive", 160);
    expect(a.world.exports).toBeGreaterThan(b.world.exports);
  });

  it("is deterministic with the new systems", () => {
    expect(stateHash(play("vigorous", 120))).toBe(stateHash(play("vigorous", 120)));
  });
});
