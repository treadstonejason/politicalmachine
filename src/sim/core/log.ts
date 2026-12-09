import type { GameState, LogKind } from "../types";

const MAX_LOG = 800;

export function log(state: GameState, kind: LogKind, text: string, importance: 1 | 2 | 3 = 1, headline?: string) {
  state.log.push({ week: state.week, kind, text, importance, headline });
  if (state.log.length > MAX_LOG) state.log.splice(0, state.log.length - MAX_LOG);
}
