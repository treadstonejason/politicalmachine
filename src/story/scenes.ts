// Which scene plays when. The scene text lives in story/<id>.ink; this file only says when it is due.
// A scene plays once. If its window passes without it playing (for example under autopilot), it is skipped.
import type { GameState } from "../sim/types";

export interface SceneDef {
  id: string;
  title: string;
  /** earliest and latest week it may play */
  from: number;
  until: number;
  /** extra condition, read from the simulation */
  when?: (s: GameState) => boolean;
}

export const SCENES: SceneDef[] = [
  { id: "s01_oath", title: "The oath", from: 0, until: 0 },
  {
    id: "s02_bank_cabinet",
    title: "The first Cabinet",
    from: 0,
    until: 0,
    when: (s) => s.flags["eo:bank_holiday"] === undefined,
  },
  { id: "s03_harriet", title: "Harriet's terms", from: 0, until: 4 },
  { id: "s04_harriet_report", title: "The coal country", from: 16, until: 30 },
];

export const SCENE_BY_ID: Record<string, SceneDef> = Object.fromEntries(SCENES.map((s) => [s.id, s]));

/** The next scene that should play now, if any. Earlier scenes must have played (or lapsed) first. */
export function dueScene(state: GameState, available: Record<string, unknown>): SceneDef | undefined {
  for (const sc of SCENES) {
    if (state.story.seen[sc.id] !== undefined) continue;
    if (!(sc.id in available)) continue;
    if (state.week < sc.from || state.week > sc.until) continue;
    if (sc.when && !sc.when(state)) continue;
    return sc;
  }
  return undefined;
}
