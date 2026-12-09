import { describe, expect, it } from "vitest";
import scenes from "virtual:story";
import { loadContent } from "../src/sim/core/content";
import { createInitialState } from "../src/sim/core/state";
import { advanceWeeks } from "../src/sim/core/engine";
import { deserialize, serialize } from "../src/sim/core/save";
import { Rng } from "../src/sim/core/rng";
import { SceneRunner } from "../src/story/runtime";
import { SCENES, dueScene } from "../src/story/scenes";
import { BLOCKLIST } from "../src/sim/gen/names";

const content = loadContent();

/** Play a scene to the end, picking choices with the given chooser. */
function playScene(id: string, state = createInitialState(content), pick: (n: number) => number = () => 0) {
  const r = new SceneRunner(id, scenes[id]!, state, content);
  let guard = 0;
  while (!r.done && guard++ < 50) r.choose(pick(r.choices.length));
  return { r, state };
}

describe("story layer (Ink)", () => {
  it("every registered scene exists and every scene file is registered", () => {
    expect(Object.keys(scenes).sort()).toEqual(SCENES.map((s) => s.id).sort());
  });

  it("every scene plays to the end down every first-level branch", () => {
    for (const sc of SCENES) {
      const first = new SceneRunner(sc.id, scenes[sc.id]!, createInitialState(content), content);
      const n = first.choices.length;
      for (let i = 0; i < Math.max(1, n); i++) {
        const { r, state } = playScene(sc.id, createInitialState(content), (k) => Math.min(i, k - 1));
        expect(r.done).toBe(true);
        expect(r.lines.length).toBeGreaterThan(3);
        expect(state.story.seen[sc.id]).toBe(0);
      }
    }
  });

  it("random walks through every scene never throw", () => {
    const rng = new Rng(7);
    for (let t = 0; t < 40; t++) {
      for (const sc of SCENES) {
        const state = createInitialState(content);
        state.story.vars = { harriet_role: ["eyes", "hostess", "office"][t % 3]!, eli_doubt: t % 6 };
        playScene(sc.id, state, (k) => Math.floor(rng.next() * k));
      }
    }
  });

  it("variables carry from scene to scene and survive a save", () => {
    const state = createInitialState(content);
    playScene("s03_harriet", state, () => 2); // "office"
    expect(state.story.vars["harriet_role"]).toBe("office");
    const back = deserialize(serialize(state));
    advanceWeeks(back, content, 20);
    const { r } = playScene("s04_harriet_report", back);
    expect(r.lines.some((l) => l.text.includes("coal fields"))).toBe(true);
  });

  it("scenes act on the simulation", () => {
    const state = createInitialState(content);
    playScene("s02_bank_cabinet", state, () => 0);
    expect(state.flags["eo:bank_holiday"]).toBe(0);
    expect(Object.values(state.bills).some((b) => b.title === "Emergency Banking Bill")).toBe(true);
  });

  it("schedules scenes in order and skips lapsed ones", () => {
    const state = createInitialState(content);
    expect(dueScene(state, scenes)?.id).toBe("s01_oath");
    state.story.seen["s01_oath"] = 0;
    expect(dueScene(state, scenes)?.id).toBe("s02_bank_cabinet");
    state.story.seen["s02_bank_cabinet"] = 0;
    expect(dueScene(state, scenes)?.id).toBe("s03_harriet");
    advanceWeeks(state, content, 40);
    expect(dueScene(state, scenes)).toBeUndefined();
  });

  it("scene text names no real historical figures", () => {
    for (const json of Object.values(scenes)) {
      const words = new Set(json.match(/\b[A-Z][a-z]{3,}\b/g) ?? []);
      for (const w of words) expect(BLOCKLIST.has(w), w).toBe(false);
    }
  });
});
