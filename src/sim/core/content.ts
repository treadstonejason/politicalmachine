/**
 * Static content: loaded once, never mutated, never saved.
 * Validated with zod so hand-edits to data/*.json fail loudly.
 */
import { z } from "zod";
import statesJson from "../../../data/states.json";
import blocsJson from "../../../data/blocs.json";
import provisionsJson from "../../../data/provisions.json";
import calibrationJson from "../../../data/calibration.json";
import membersJson from "../../../data/world/members.json";
import justicesJson from "../../../data/world/justices.json";
import governorsJson from "../../../data/world/governors.json";
import bossesJson from "../../../data/world/bosses.json";
import movementsJson from "../../../data/world/movements.json";
import protagonistJson from "../../../data/world/protagonist.json";
import historyJson from "../../../data/world/history.json";
import cabinetJson from "../../../data/world/cabinet.json";
import directivesJson from "../../../data/directives.json";
import nationsJson from "../../../data/nations.json";
import type {
  BlocDef, Boss, DirectiveDef, Governor, Justice, Member, Movement, NationDef, Protagonist, ProvisionDef, Secretary, StateBase, VoteWeights,
} from "../types";
import { AXES, DEPTS, LEVERS } from "../types";

const axisRecord = z.object(Object.fromEntries(AXES.map((a) => [a, z.number().min(-1.5).max(1.5)])) as Record<(typeof AXES)[number], z.ZodNumber>);
const leverKey = z.enum(LEVERS);

const StateSchema = z.object({
  code: z.string().length(2), name: z.string(), region: z.enum(["northeast", "midwest", "plains", "south", "border", "mountain", "pacific"]),
  pop: z.number().positive(), urbanPct: z.number(), blackPct: z.number(), farmPct: z.number(), catholicPct: z.number(), jewishPct: z.number(),
  dem1932: z.number().min(0).max(1), houseSeats: z.number().int().positive(), jimCrow: z.boolean(),
});
const BlocSchema = z.object({
  id: z.string(), name: z.string(), demLean: z.number(), turnout: z.number(), ideal: axisRecord,
  leverPrefs: z.record(leverKey, z.number()),
  econ: z.object({ unemployment: z.number(), farmPrices: z.number(), prices: z.number(), stocks: z.number(), banks: z.number() }),
});
const ProvisionSchema = z.object({
  id: z.string(), name: z.string(), summary: z.string(),
  committee: z.enum(["banking", "agriculture", "ways_means", "appropriations", "labor", "commerce", "judiciary", "military", "foreign"]),
  levers: z.record(leverKey, z.number()),
  lean: z.record(z.enum(AXES), z.number()),
  risk: z.record(z.enum(["commerce", "contract", "delegation", "taxing"]), z.number().min(0).max(1)),
  patronage: z.number(), ramp: z.number().positive(), emergency: z.boolean().optional(), tags: z.array(z.string()).optional(),
});

const BLOC_IDS = ["farmers", "southern_whites", "black_americans", "workers", "catholic_ethnics", "jewish", "middle_class", "business"] as const;
const SecretarySchema = z.object({
  id: z.string(), dept: z.enum(DEPTS), status: z.enum(["serving", "candidate", "former"]), name: z.string(), born: z.number().int(), state: z.string().length(2),
  religion: z.enum(["protestant", "catholic", "jewish"]), party: z.enum(["D", "R", "FL", "P"]),
  faction: z.enum(["bourbon", "agrarian", "machine", "regular_d", "progressive_r", "old_guard", "radical"]),
  ideal: axisRecord, competence: z.number().min(0).max(1), loyalty: z.number().min(0).max(1), traits: z.array(z.string()), bio: z.string(),
});
const DirectiveSchema = z.object({
  id: z.string(), dept: z.enum(DEPTS), name: z.string(), summary: z.string(), cost: z.number().min(0),
  once: z.boolean().optional(), cooldown: z.number().int().positive().optional(), weeks: z.number().int().min(0).optional(),
  executive: z.record(leverKey, z.number()).optional(), shocks: z.record(z.enum(BLOC_IDS), z.number()).optional(),
  flags: z.record(z.string(), z.number()).optional(), relations: z.record(z.string(), z.number()).optional(),
  escalation: z.number().optional(), internationalism: z.number().optional(), requiresLever: leverKey.optional(),
  scaled: z.boolean().optional(), special: z.string().optional(),
});
const NationSchema = z.object({ id: z.string(), name: z.string(), regime: z.string(), trade: z.number().min(0).max(1), relation: z.number().min(-1).max(1), note: z.string() });

export interface HistoryData {
  relations: { a: string; b: string; kind: "feud" | "ally" | "mentor"; since: number; reason: string }[];
  events: { year: number; text: string }[];
  conventionRivals: Record<string, string>;
  people: Record<string, string>;
}

export interface Content {
  states: StateBase[];
  stateBy: Record<string, StateBase>;
  blocs: BlocDef[];
  provisions: Record<string, ProvisionDef>;
  weights: VoteWeights;
  directives: DirectiveDef[];
  directiveBy: Record<string, DirectiveDef>;
  nations: NationDef[];
  world: {
    members: Member[];
    justices: Justice[];
    governors: Governor[];
    bosses: Boss[];
    movements: Movement[];
    protagonist: Protagonist;
    history: HistoryData;
    cabinet: Secretary[];
  };
}

let cached: Content | null = null;

export function loadContent(): Content {
  if (cached) return cached;
  const states = z.array(StateSchema).parse(statesJson) as StateBase[];
  const blocs = z.array(BlocSchema).parse(blocsJson) as BlocDef[];
  const provisionList = z.array(ProvisionSchema).parse(provisionsJson) as ProvisionDef[];
  const ids = new Set<string>();
  for (const p of provisionList) {
    if (ids.has(p.id)) throw new Error(`duplicate provision id ${p.id}`);
    ids.add(p.id);
  }
  const directives = z.array(DirectiveSchema).parse(directivesJson) as DirectiveDef[];
  const nations = z.array(NationSchema).parse(nationsJson) as NationDef[];
  const cabinet = z.array(SecretarySchema).parse(cabinetJson) as Secretary[];
  for (const d of DEPTS) if (cabinet.filter((x) => x.dept === d && x.status === "serving").length !== 1) throw new Error(`cabinet.json needs exactly one serving secretary for ${d}`);
  for (const d of directives) for (const n of Object.keys(d.relations ?? {})) if (!nations.some((x) => x.id === n)) throw new Error(`directive ${d.id}: unknown nation ${n}`);
  cached = {
    states,
    directives,
    directiveBy: Object.fromEntries(directives.map((d) => [d.id, d])),
    nations,
    stateBy: Object.fromEntries(states.map((s) => [s.code, s])),
    blocs,
    provisions: Object.fromEntries(provisionList.map((p) => [p.id, p])),
    weights: calibrationJson as VoteWeights,
    world: {
      members: membersJson as Member[],
      justices: justicesJson as Justice[],
      governors: governorsJson as Governor[],
      bosses: bossesJson as Boss[],
      movements: movementsJson as Movement[],
      protagonist: protagonistJson as Protagonist,
      history: historyJson as HistoryData,
      cabinet,
    },
  };
  return cached;
}
