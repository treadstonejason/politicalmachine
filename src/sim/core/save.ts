import type { GameState } from "../types";
import { SAVE_VERSION } from "./state";
import { hashString } from "./rng";

export function serialize(state: GameState): string {
  return JSON.stringify(state);
}

export function deserialize(json: string): GameState {
  const s = JSON.parse(json) as GameState;
  // v2 (alpha 2) → v3: add the story layer
  if (s.version === 2) {
    s.story = { seen: { s01_oath: 0, s02_bank_cabinet: 0, s03_harriet: 0 }, vars: {} };
    s.version = 3;
  }
  if (s.version !== SAVE_VERSION) throw new Error(`Save is version ${s.version}; this build reads version ${SAVE_VERSION}.`);
  return s;
}

/** Stable fingerprint of a state, for determinism tests. */
export function stateHash(state: GameState): string {
  return hashString(serialize(state)).toString(16);
}
