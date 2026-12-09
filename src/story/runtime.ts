// Runs one Ink scene against the game state. Pure TS (no React, no DOM): tests drive it headless.
// The hooks declared EXTERNAL in story/_globals.ink are bound here.
import { Story } from "inkjs";
import type { Content } from "../sim/core/content";
import { Rng } from "../sim/core/rng";
import { log } from "../sim/core/log";
import { introduceBill } from "../sim/congress/legislature";
import { directiveBlocked, issueDirective, secretaryOf } from "../sim/cabinet/cabinet";
import { DEPTS, type BlocId, type DeptId, type GameState, type StartFaction } from "../sim/types";
import { clamp, round } from "../sim/util";

export interface SceneLine {
  kind: "prose" | "speech" | "choice-made";
  speaker?: string;
  text: string;
}

export interface SceneChoice {
  index: number;
  text: string;
}

export interface SceneHeader {
  location?: string;
  time?: string;
}

const SPEAKER = /^([A-Z][A-Z .'-]{1,30}):\s+(.*)$/;
const AXES = ["econ", "race", "foreign", "culture"] as const;

export class SceneRunner {
  readonly story: Story;
  readonly lines: SceneLine[] = [];
  readonly header: SceneHeader = {};
  choices: SceneChoice[] = [];
  done = false;

  constructor(
    readonly id: string,
    json: string,
    private state: GameState,
    private content: Content,
  ) {
    this.story = new Story(json);
    // carry the shared story variables in
    for (const [k, v] of Object.entries(state.story.vars)) {
      if (this.story.variablesState.GlobalVariableExistsWithName(k)) this.story.variablesState.$(k, v);
    }
    this.bind();
    this.advance();
  }

  /** Lines already shown, then the choices now open. */
  choose(index: number) {
    const c = this.story.currentChoices[index];
    if (!c || this.done) return;
    this.lines.push({ kind: "choice-made", text: c.text });
    this.story.ChooseChoiceIndex(index);
    this.advance();
  }

  private advance() {
    while (this.story.canContinue) {
      const raw = (this.story.Continue() ?? "").trim();
      for (const tag of this.story.currentTags ?? []) {
        const m = /^(\w+):\s*(.*)$/.exec(tag.trim());
        if (m?.[1] === "location") this.header.location = m[2];
        if (m?.[1] === "time") this.header.time = m[2];
      }
      if (!raw) continue;
      const sp = SPEAKER.exec(raw);
      this.lines.push(sp ? { kind: "speech", speaker: sp[1]!, text: sp[2]! } : { kind: "prose", text: raw });
    }
    this.choices = this.story.currentChoices.map((c, i) => ({ index: i, text: c.text }));
    if (this.choices.length === 0) this.finish();
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    const vars: Record<string, number | string | boolean> = {};
    // inkjs keeps globals in a private Map; there is no public way to list them
    const names = [...((this.story.variablesState as unknown as { _globalVariables: Map<string, unknown> })._globalVariables?.keys() ?? [])];
    for (const name of names) {
      const v = this.story.variablesState.$(name);
      if (typeof v === "number" || typeof v === "string" || typeof v === "boolean") vars[name] = typeof v === "number" ? round(v, 4) : v;
    }
    this.state.story.vars = { ...this.state.story.vars, ...vars };
    this.state.story.seen[this.id] = this.state.week;
  }

  private withRng<T>(f: (rng: Rng) => T): T {
    const rng = new Rng(this.state.rngState);
    const out = f(rng);
    this.state.rngState = rng.state;
    return out;
  }

  private bind() {
    const s = this.state;
    const c = this.content;
    const st = this.story;
    const dept = (d: string): DeptId => {
      if (!(DEPTS as readonly string[]).includes(d)) throw new Error(`Ink: unknown department "${d}"`);
      return d as DeptId;
    };
    const addFlag = (k: string, v: number) => (s.flags[k] = round((s.flags[k] ?? 0) + v, 4));

    // reading
    st.BindExternalFunction("approval", () => Math.round(s.approval * 100), true);
    st.BindExternalFunction("jobless", () => Math.round(s.economy.unemployment * 10) / 10, true);
    st.BindExternalFunction("week", () => s.week, true);
    st.BindExternalFunction("capital_now", () => Math.round(s.protagonist.capital), true);
    st.BindExternalFunction("law", (p: string) => s.laws.some((l) => l.provisions.includes(p) && !l.struck.includes(p)), true);
    st.BindExternalFunction("flagv", (k: string) => s.flags[k] ?? 0, true);
    st.BindExternalFunction("tension", () => Math.round(s.world.tension * 100), true);
    st.BindExternalFunction("sec", (d: string) => secretaryOf(s, dept(d))?.name ?? "the acting secretary", true);
    st.BindExternalFunction("sec_loyalty", (d: string) => Math.round((secretaryOf(s, dept(d))?.loyalty ?? 0) * 100), true);

    // changing
    st.BindExternalFunction("capital", (n: number) => {
      s.protagonist.capital = round(clamp(s.protagonist.capital + n, 0, 100), 2);
    });
    st.BindExternalFunction("shock", (bloc: string, v: number) => {
      if (!c.blocs.some((b) => b.id === bloc)) throw new Error(`Ink: unknown bloc "${bloc}"`);
      addFlag(`shock:${bloc as BlocId}`, v);
    });
    st.BindExternalFunction("faction", (f: string, v: number) => {
      let n = 0;
      for (const m of Object.values(s.members)) {
        if (m.inOffice && m.startFaction === (f as StartFaction)) {
          m.stance = round(clamp(m.stance + v), 4);
          n++;
        }
      }
      if (n === 0) throw new Error(`Ink: no members in faction "${f}"`);
    });
    st.BindExternalFunction("loyalty", (d: string, v: number) => {
      const sec = secretaryOf(s, dept(d));
      if (sec) sec.loyalty = round(clamp(sec.loyalty + v, 0, 1), 4);
    });
    st.BindExternalFunction("lean", (axis: string, v: number) => {
      if (!(AXES as readonly string[]).includes(axis)) throw new Error(`Ink: unknown axis "${axis}"`);
      const ideal = s.protagonist.ideal;
      ideal[axis as (typeof AXES)[number]] = round(clamp(ideal[axis as (typeof AXES)[number]] + v), 4);
    });
    st.BindExternalFunction("setflag", (k: string, v: number) => {
      addFlag(k, v);
    });
    st.BindExternalFunction("movement", (id: string, v: number) => {
      const mv = s.movements[id];
      if (!mv) throw new Error(`Ink: unknown movement "${id}"`);
      mv.stance = round(clamp(mv.stance + v), 4);
    });
    st.BindExternalFunction("relation", (n: string, v: number) => {
      if (!(n in s.world.relations)) throw new Error(`Ink: unknown nation "${n}"`);
      s.world.relations[n] = round(clamp((s.world.relations[n] ?? 0) + v), 4);
    });
    st.BindExternalFunction("escalate", (v: number) => {
      s.escalation = round(clamp(s.escalation + v, 0, 1), 4);
    });
    st.BindExternalFunction("directive", (id: string) => {
      const d = c.directiveBy[id];
      if (!d) throw new Error(`Ink: unknown directive "${id}"`);
      if (directiveBlocked(s, d)) return false;
      const msg = this.withRng((rng) => issueDirective(s, c, rng, d));
      log(s, "action", msg, 2);
      return true;
    });
    st.BindExternalFunction("send_bill", (title: string, list: string) => {
      const provisions = list.split(",").map((p) => p.trim()).filter(Boolean);
      for (const p of provisions) if (!c.provisions[p]) throw new Error(`Ink: unknown provision "${p}"`);
      introduceBill(s, c, { title, provisions, origin: "administration", adminPosition: "support" });
    });
    st.BindExternalFunction("news", (text: string, headline: string) => {
      log(s, "news", text, headline ? 3 : 2, headline || undefined);
    });
  }
}
