import type { GameState } from "../types";
import type { Content } from "./content";
import { initStateSims, nationalApproval } from "../opinion/blocs";
import { initialEconomy } from "../economy/model";
import { emptyLevers } from "../util";
import { updateFactions } from "../factions/cluster";
import { log } from "./log";
import { initCabinet } from "../cabinet/cabinet";
import { initWorld } from "../foreign/world";

export const SAVE_VERSION = 3;

/** The status quo of national policy on Inauguration Day. */
export const INITIAL_POLICY = { econ: 0.35, race: 0.6, foreign: 0.4, culture: -0.4 };

export function createInitialState(content: Content, seed = 1933): GameState {
  const w = content.world;
  const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
  const { cabinet, secretaries } = initCabinet(content);
  const governorByState = Object.fromEntries(w.governors.map((g) => [g.state, g.id]));
  const state: GameState = {
    version: SAVE_VERSION,
    seed,
    rngState: seed >>> 0,
    week: 0,
    protagonist: clone(w.protagonist),
    members: Object.fromEntries(clone(w.members).map((m) => [m.id, m])),
    justices: Object.fromEntries(clone(w.justices).map((j) => [j.id, j])),
    governors: Object.fromEntries(clone(w.governors).map((g) => [g.id, g])),
    bosses: Object.fromEntries(clone(w.bosses).map((b) => [b.id, b])),
    movements: Object.fromEntries(clone(w.movements).map((m) => [m.id, m])),
    states: initStateSims(content, governorByState),
    economy: initialEconomy(),
    policy: { ...INITIAL_POLICY },
    levers: emptyLevers(),
    executive: {},
    timed: [],
    cabinet,
    secretaries,
    world: initWorld(content),
    bills: {},
    laws: [],
    cases: [],
    elections: [],
    factions: [],
    polls: [],
    log: [],
    decisions: [],
    flags: { patronagePool: 5 },
    approval: 0.5,
    specialSession: false,
    escalation: 0.35,
    nextId: 1,
    story: { seen: {}, vars: {} },
  };
  state.approval = nationalApproval(state, content);
  updateFactions(state);
  log(state, "news", `${state.protagonist.name} takes the oath of office before a silent crowd. Banks are closed or restricted in most of the forty-eight states.`, 3, "NEW PRESIDENT TAKES OFFICE AS BANKS CLOSE");
  return state;
}
