/** Runtime generation of new fictional people (election winners, nominees). Deterministic via the game Rng. */
import type { Rng } from "../core/rng";
import type { Content } from "../core/content";
import type { Chamber, CommitteeId, GameState, Ideology, Member, Party, Person, StartFaction, StateBase, Trait } from "../types";
import { BLOCKLIST, FIRST_MALE, SURNAMES, type Origin } from "./names";
import { CITIES, originWeights } from "./places";
import shapeJson from "../../../data/congress73_shape.json";
import { clamp, round } from "../util";

type Shape = { ideology: Record<string, { d1: { mean: number; sd: number }; d2: { mean: number; sd: number } }> };
const shape = shapeJson as unknown as Shape;

export function existingNames(state: GameState): Set<string> {
  const s = new Set<string>();
  for (const m of Object.values(state.members)) s.add(m.name);
  for (const j of Object.values(state.justices)) s.add(j.name);
  for (const g of Object.values(state.governors)) s.add(g.name);
  return s;
}

export function makePerson(rng: Rng, state: GameState, content: Content, code: string, idPrefix: string): Person & { origin: Origin } {
  const s = content.stateBy[code]!;
  const used = existingNames(state);
  for (let i = 0; i < 300; i++) {
    const origin = rng.weighted(Object.entries(originWeights(code, s.region)) as [Origin, number][], (e) => e[1])[0];
    const last = rng.pick(SURNAMES[origin]);
    if (BLOCKLIST.has(last.replace(/[^A-Za-z]/g, ""))) continue;
    const first = rng.pick(rng.chance(0.75) ? FIRST_MALE[origin] : FIRST_MALE.anglo);
    const name = `${first}${rng.chance(0.5) ? ` ${String.fromCharCode(65 + rng.int(0, 25))}.` : ""} ${last}`;
    if (used.has(name)) continue;
    const religion: Person["religion"] = origin === "jewish" ? "jewish" : ["irish", "italian", "slavic", "french", "hispanic"].includes(origin) ? "catholic" : "protestant";
    const traits: Trait[] = [rng.pick<Trait>(["orator", "dealmaker", "stubborn", "ambitious", "loyal", "honest", "independent", "vain"])];
    const city = rng.pick(CITIES[code] ?? ["the capital"]);
    return { id: `${idPrefix}${state.nextId++}`, name, born: 1933 - rng.int(36, 58), state: code, religion, traits, bio: `A newcomer from ${city}, ${s.name}.`, origin };
  }
  throw new Error("could not generate a unique name");
}

const REGION_FOREIGN: Record<string, number> = { midwest: 0.4, plains: 0.6, mountain: 0.4, pacific: 0.2, northeast: -0.1, south: -0.2, border: 0.1 };

export function drawIdeology(rng: Rng, chamber: Chamber, party: Party, s: StateBase, pull?: Ideology): Ideology {
  const ch = chamber === "house" ? "House" : "Senate";
  const p = party === "P" ? "FL" : party;
  const g = shape.ideology[`${ch}|${p}|${s.region}`] ?? shape.ideology[`House|${p}|${s.region}`] ?? shape.ideology[`House|D|midwest`]!;
  let econ = rng.normal(g.d1.mean, g.d1.sd * 0.9);
  const d2 = rng.normal(g.d2.mean, g.d2.sd * 0.9);
  let race = s.region === "south" ? 0.55 + 0.35 * clamp(d2) + rng.normal(0, 0.1) : s.region === "border" ? rng.normal(0.25, 0.2) : rng.normal(party === "R" ? -0.25 : -0.1, 0.2);
  const foreign = (REGION_FOREIGN[s.region] ?? 0) + rng.normal(0, 0.25);
  const culture = (s.urbanPct - 50) / 60 + s.catholicPct / 50 - (s.region === "south" ? 0.3 : 0) + rng.normal(0, 0.25);
  if (pull) {
    econ = econ * 0.6 + pull.econ * 0.4;
    race = race * 0.8 + pull.race * 0.2;
  }
  return { econ: round(clamp(econ)), race: round(clamp(race)), foreign: round(clamp(foreign)), culture: round(clamp(culture)) };
}

export function startFactionFor(party: Party, s: StateBase, ideal: Ideology): StartFaction {
  if (party === "FL" || party === "P") return "radical";
  if (party === "R") return ideal.econ < 0.18 || (["plains", "mountain", "pacific"].includes(s.region) && ideal.econ < 0.3) ? "progressive_r" : "old_guard";
  if (s.region === "south") return ideal.econ >= -0.2 ? "bourbon" : "agrarian";
  if (s.urbanPct >= 60 && ideal.culture > 0.25) return "machine";
  if (["plains", "mountain", "midwest"].includes(s.region) && s.farmPct >= 25) return "agrarian";
  return "regular_d";
}

const COMMITTEES: CommitteeId[] = ["banking", "agriculture", "ways_means", "appropriations", "labor", "commerce", "judiciary", "military", "foreign"];

export function makeMember(
  rng: Rng, state: GameState, content: Content,
  opts: { chamber: Chamber; party: Party; code: string; district: number; seatLean: number; year: number; termEnds: number; pull?: Ideology; stance: number },
): Member {
  const s = content.stateBy[opts.code]!;
  const p = makePerson(rng, state, content, opts.code, opts.chamber === "house" ? "h" : "s");
  const ideal = drawIdeology(rng, opts.chamber, opts.party, s, opts.pull);
  const committees: CommitteeId[] = [rng.pick(COMMITTEES)];
  if (opts.chamber === "senate") committees.push(rng.pick(COMMITTEES.filter((c) => c !== committees[0])));
  const { origin: _origin, ...person } = p;
  return {
    ...person,
    bio: `${1933 - p.born + (opts.year - 1933)}-year-old ${rng.pick(["lawyer", "businessman", "farmer", "union man", "schoolteacher", "veteran"])} elected in ${opts.year}. ${p.bio}`,
    chamber: opts.chamber,
    party: opts.party,
    district: opts.district,
    ideal,
    startFaction: startFactionFor(opts.party, s, ideal),
    firstElected: opts.year,
    committees,
    seatLean: round(opts.seatLean),
    stance: round(clamp(opts.stance)),
    owed: 0,
    termEnds: opts.termEnds,
    inOffice: true,
    agreeVotes: 0,
    totalVotes: 0,
  };
}
