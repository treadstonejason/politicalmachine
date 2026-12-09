/**
 * UI store. The simulation mutates GameState in place; `rev` is bumped after
 * every change so React re-renders. Browser storage is only a convenience
 * (wrapped in try/catch); saves can also be downloaded as files.
 */
import { create } from "zustand";
import { loadContent } from "../sim/core/content";
import { createInitialState } from "../sim/core/state";
import { advanceWeek } from "../sim/core/engine";
import { applyAction, type Action, type ActionResult } from "../sim/core/actions";
import { deserialize, serialize } from "../sim/core/save";
import { formatDate } from "../sim/core/clock";
import scenes from "virtual:story";
import { SceneRunner } from "../story/runtime";
import { dueScene } from "../story/scenes";
import type { BillStage, DeptId, GameState, LogEntry, PendingDecision } from "../sim/types";

export const content = loadContent();
export const VERSION_LABEL = "Alpha 2";

export type PanelId =
  | "congress" | "legislation" | "court" | "treasury" | "party" | "press" | "map" | "dossier" | "radio" | "ticker" | "system" | "member"
  | "cabinet" | "department" | "world" | "stats" | "briefing" | "phone" | "saves";

export type Screen = "title" | "intro" | "desk";

export interface Snapshot {
  week: number;
  approval: number;
  unemployment: number;
  gdp: number;
  dow: number;
  farm: number;
  capital: number;
  deficit: number;
  tension: number;
  exports: number;
  escalation: number;
  logLen: number;
  bills: Record<string, BillStage>;
  decisionIds: string[];
}

export interface Briefing {
  before: Snapshot;
  after: Snapshot;
  entries: LogEntry[];
  newDecisions: PendingDecision[];
  billMoves: { id: string; title: string; from: BillStage | null; to: BillStage }[];
}

export type BriefingMode = "important" | "always" | "never";

export interface SlotMeta {
  slot: string;
  week: number;
  date: string;
  approval: number;
  savedAt: string;
}

interface Store {
  state: GameState;
  rev: number;
  screen: Screen;
  panel: PanelId | null;
  focusMemberId: string | null;
  focusBillId: string | null;
  focusDept: DeptId;
  toast: { text: string; ok: boolean } | null;
  briefing: Briefing | null;
  briefingMode: BriefingMode;
  /** the Ink scene being played, if any (drawn over the desk) */
  scene: SceneRunner | null;
  /** start the next scene that is due, if any; returns true if one started */
  playDueScene: () => boolean;
  chooseScene: (i: number) => void;
  closeScene: () => void;
  setScreen: (s: Screen) => void;
  open: (p: PanelId | null) => void;
  openMember: (id: string) => void;
  openBill: (id: string | null) => void;
  openDept: (d: DeptId) => void;
  act: (a: Action) => ActionResult;
  nextWeek: (n?: number) => void;
  newGame: () => void;
  saveSlot: (slot: string) => void;
  loadSlot: (slot: string) => boolean;
  listSlots: () => SlotMeta[];
  loadFromText: (json: string) => void;
  setBriefingMode: (m: BriefingMode) => void;
  clearToast: () => void;
}

const KEY = (slot: string) => `politicalmachine.v2.${slot}`;
export const SLOTS = ["auto", "1", "2", "3"] as const;

export function snapshot(s: GameState): Snapshot {
  return {
    week: s.week,
    approval: s.approval,
    unemployment: s.economy.unemployment,
    gdp: s.economy.gdp,
    dow: s.economy.dow,
    farm: s.economy.farmPrices,
    capital: s.protagonist.capital,
    deficit: s.economy.outlays - s.economy.receipts,
    tension: s.world.tension,
    exports: s.world.exports,
    escalation: s.escalation,
    logLen: s.log.length,
    bills: Object.fromEntries(Object.values(s.bills).map((b) => [b.id, b.stage])),
    decisionIds: s.decisions.map((d) => d.id),
  };
}

function makeBriefing(s: GameState, before: Snapshot): Briefing {
  const after = snapshot(s);
  // The log is capped, so find the new entries by week rather than by index
  const entries = s.log.filter((l) => l.week >= before.week && l.kind !== "action");
  const billMoves = Object.values(s.bills)
    .filter((b) => before.bills[b.id] !== b.stage)
    .map((b) => ({ id: b.id, title: b.title, from: before.bills[b.id] ?? null, to: b.stage }));
  const newDecisions = s.decisions.filter((d) => !before.decisionIds.includes(d.id));
  return { before, after, entries, newDecisions, billMoves };
}

function readSettings(): BriefingMode {
  try {
    const m = localStorage.getItem("politicalmachine.briefing");
    return m === "always" || m === "never" ? m : "important";
  } catch {
    return "important";
  }
}

function writeSlot(slot: string, s: GameState): boolean {
  try {
    const meta: SlotMeta = { slot, week: s.week, date: formatDate(s.week, true), approval: s.approval, savedAt: new Date().toLocaleString() };
    localStorage.setItem(KEY(slot), JSON.stringify({ meta, data: serialize(s) }));
    return true;
  } catch {
    return false;
  }
}

export const useGame = create<Store>((set, get) => ({
  state: createInitialState(content),
  rev: 0,
  screen: "title",
  panel: null,
  focusMemberId: null,
  focusBillId: null,
  focusDept: "treasury",
  toast: null,
  briefing: null,
  briefingMode: readSettings(),
  scene: null,
  playDueScene: () => {
    const { state, scene } = get();
    if (scene || state.over) return false;
    const due = dueScene(state, scenes);
    if (!due) return false;
    set({ scene: new SceneRunner(due.id, scenes[due.id]!, state, content), rev: get().rev + 1 });
    return true;
  },
  chooseScene: (i) => {
    get().scene?.choose(i);
    set({ rev: get().rev + 1 });
  },
  closeScene: () => {
    set({ scene: null, rev: get().rev + 1 });
    // scenes can follow one another on the same day
    get().playDueScene();
  },
  setScreen: (screen) => set({ screen }),
  open: (p) => set({ panel: p }),
  openMember: (id) => set({ panel: "member", focusMemberId: id }),
  openBill: (id) => set({ panel: "legislation", focusBillId: id }),
  openDept: (d) => set({ panel: "department", focusDept: d }),
  act: (a) => {
    const r = applyAction(get().state, content, a);
    set({ rev: get().rev + 1, toast: { text: r.message, ok: r.ok } });
    return r;
  },
  nextWeek: (n = 1) => {
    const s = get().state;
    const before = snapshot(s);
    for (let i = 0; i < n && !s.over; i++) advanceWeek(s, content);
    const briefing = makeBriefing(s, before);
    const mode = get().briefingMode;
    const important = briefing.newDecisions.length > 0 || briefing.entries.some((e) => e.importance >= 3);
    const show = mode === "always" || (mode === "important" && important);
    // Autosave at the turn of each month
    if (Math.floor(before.week / 4) !== Math.floor(s.week / 4)) writeSlot("auto", s);
    set({ rev: get().rev + 1, briefing, panel: show && !s.over ? "briefing" : get().panel });
  },
  newGame: () => set({ state: createInitialState(content), rev: get().rev + 1, panel: null, briefing: null, scene: null, screen: "intro" }),
  saveSlot: (slot) => {
    const ok = writeSlot(slot, get().state);
    set({ rev: get().rev + 1, toast: ok ? { text: slot === "auto" ? "Autosaved." : `Saved to file drawer ${slot}.`, ok: true } : { text: "This browser blocked saving. Use Download save instead.", ok: false } });
  },
  loadSlot: (slot) => {
    try {
      const raw = localStorage.getItem(KEY(slot));
      if (!raw) {
        set({ toast: { text: "That drawer is empty.", ok: false } });
        return false;
      }
      const { data } = JSON.parse(raw) as { data: string };
      set({ state: deserialize(data), rev: get().rev + 1, panel: null, briefing: null, scene: null, screen: "desk", toast: { text: "Saved game loaded.", ok: true } });
      return true;
    } catch (e) {
      set({ toast: { text: `Could not load: ${(e as Error).message}`, ok: false } });
      return false;
    }
  },
  listSlots: () => {
    const out: SlotMeta[] = [];
    for (const slot of SLOTS) {
      try {
        const raw = localStorage.getItem(KEY(slot));
        if (raw) out.push((JSON.parse(raw) as { meta: SlotMeta }).meta);
      } catch {
        /* ignore unreadable slots */
      }
    }
    return out;
  },
  loadFromText: (json) => {
    try {
      set({ state: deserialize(json), rev: get().rev + 1, panel: null, briefing: null, scene: null, screen: "desk", toast: { text: "Save file loaded.", ok: true } });
    } catch (e) {
      set({ toast: { text: `That file is not a valid save: ${(e as Error).message}`, ok: false } });
    }
  },
  setBriefingMode: (m) => {
    try {
      localStorage.setItem("politicalmachine.briefing", m);
    } catch {
      /* settings are optional */
    }
    set({ briefingMode: m });
  },
  clearToast: () => set({ toast: null }),
}));

/** Subscribe a component to every state change. */
export function useSim(): GameState {
  useGame((s) => s.rev);
  return useGame((s) => s.state);
}
