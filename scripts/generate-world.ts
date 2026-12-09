/**
 * Generates the FIXED fictional world for March 1933 from a seed.
 * Real data is used only as statistics (seat counts, ideology distributions
 * by region/party from data/congress73_shape.json); every person is invented.
 *
 * Run once:  npm run gen:world            (refuses to overwrite)
 *            npm run gen:world -- --force (regenerate; hand edits are lost!)
 * After generation, data/world/*.json is canon and may be hand-edited.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { Rng } from "../src/sim/core/rng.ts";
import type {
  Boss, Chamber, CommitteeId, Governor, Ideology, Justice, Member, Movement, Party, Person, Protagonist, StartFaction, StateBase, Trait,
} from "../src/sim/types.ts";
import statesJson from "../data/states.json";
import shapeJson from "../data/congress73_shape.json";
import { BLOCKLIST, FIRST_FEMALE, FIRST_MALE, NICKNAMES, SURNAMES, type Origin } from "../src/sim/gen/names.ts";
import { CITIES, originWeights } from "../src/sim/gen/places.ts";

const OUT = "data/world";
const SEED = 1933;
if (existsSync(`${OUT}/members.json`) && !process.argv.includes("--force")) {
  console.log("data/world already exists (canon). Use --force to regenerate and LOSE hand edits.");
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });

const rng = new Rng(SEED);
const states = statesJson as StateBase[];
const stateBy = Object.fromEntries(states.map((s) => [s.code, s]));
type Shape = { ideology: Record<string, { n: number; d1: { mean: number; sd: number }; d2: { mean: number; sd: number } }>; delegations: Record<string, Record<string, Record<string, number>>> };
const shape = shapeJson as Shape;

const clamp = (x: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, x));
const round = (x: number) => Math.round(x * 1000) / 1000;
const usedNames = new Set<string>();
let idCounter = 0;
const nextId = (prefix: string) => `${prefix}${(++idCounter).toString(36).padStart(3, "0")}`;

// ---------------- names & bios ----------------
function pickOrigin(code: string): Origin {
  const w = originWeights(code, stateBy[code]!.region);
  const entries = Object.entries(w) as [Origin, number][];
  return rng.weighted(entries, (e) => e[1])[0];
}

function makeName(code: string, female = false): { name: string; origin: Origin } {
  for (let tries = 0; tries < 200; tries++) {
    const origin = pickOrigin(code);
    const last = rng.pick(SURNAMES[origin]);
    if (BLOCKLIST.has(last.replace(/[^A-Za-z]/g, ""))) continue;
    const firstPool = female ? FIRST_FEMALE : rng.chance(0.75) ? FIRST_MALE[origin] : FIRST_MALE.anglo;
    const first = rng.pick(firstPool);
    const initial = rng.chance(0.55) ? ` ${String.fromCharCode(65 + rng.int(0, 25))}.` : "";
    const name = `${first}${initial} ${last}`;
    if (usedNames.has(name)) continue;
    usedNames.add(name);
    return { name, origin };
  }
  throw new Error("name space exhausted");
}

function religionOf(origin: Origin): Person["religion"] {
  if (origin === "jewish") return "jewish";
  if (["irish", "italian", "slavic", "french", "hispanic"].includes(origin)) return "catholic";
  if (origin === "german" && rng.chance(0.3)) return "catholic";
  return "protestant";
}

const TRAITS: [Trait, number][] = [
  ["orator", 1], ["dealmaker", 1.2], ["stubborn", 1], ["ambitious", 1.2], ["loyal", 1], ["vain", 0.8], ["honest", 0.8],
  ["corrupt", 0.5], ["vindictive", 0.5], ["independent", 0.8], ["drinker", 0.5], ["pious", 0.7],
];
function pickTraits(n: number): Trait[] {
  const out = new Set<Trait>();
  while (out.size < n) out.add(rng.weighted(TRAITS, (t) => t[1])[0]);
  // contradictory pairs
  if (out.has("honest") && out.has("corrupt")) out.delete("corrupt");
  if (out.has("loyal") && out.has("independent")) out.delete("independent");
  return [...out];
}

const PROFESSIONS: Record<string, [string, number][]> = {
  default: [["lawyer", 6], ["newspaper publisher", 1], ["banker", 1], ["merchant", 1], ["physician", 0.5], ["schoolteacher", 0.7], ["insurance man", 0.5]],
  rural: [["lawyer", 5], ["farmer", 3], ["rancher", 1], ["country editor", 1], ["cotton broker", 0.6], ["schoolteacher", 0.7]],
  urban: [["lawyer", 6], ["ward leader", 1.5], ["union official", 0.6], ["businessman", 1.2], ["newspaper publisher", 0.7]],
};
const CAREERS = [
  "served two terms in the state legislature",
  "was county prosecutor for six years",
  "served as mayor of {city}",
  "sat on the state supreme court",
  "served in France with the American Expeditionary Forces",
  "chaired the state party committee",
  "was a district judge before entering politics",
  "ran the state highway commission",
  "led the state bar association",
  "organized the {city} farmers' cooperative",
  "was city attorney of {city}",
  "served as lieutenant governor",
];
const QUIRKS = [
  "Known for marathon speeches and a pocket Bible.",
  "Rarely speaks on the floor but never forgets a slight.",
  "Plays poker with half the delegation.",
  "Famous for his white linen suits.",
  "Answers every letter from home by hand.",
  "A teetotaler who keeps a well-stocked cabinet for guests.",
  "Owes his seat to the local organization and knows it.",
  "Survived a bruising primary by fewer than 400 votes.",
  "Was once a semi-professional baseball pitcher.",
  "Reads the Congressional Record cover to cover.",
  "Distrusts Wall Street on principle.",
  "Lost his savings when the local bank failed in 1931.",
  "Has never missed a roll call.",
  "Keeps a hunting dog in his office.",
];
function makeBio(p: { born: number; state: string; profession: string; firstElected: number; chamber?: Chamber }): string {
  const city = rng.pick(CITIES[p.state] ?? ["the state capital"]);
  const career = rng.pick(CAREERS).replace("{city}", city);
  const age = 1933 - p.born;
  const seat = p.chamber === "senate" ? "Senate" : p.chamber === "house" ? "House" : "office";
  const tenure = p.firstElected >= 1932 ? `Swept into the ${seat} in the 1932 landslide.` : `In the ${seat} since ${p.firstElected}.`;
  return `${age}-year-old ${p.profession} from ${city}, ${stateBy[p.state]!.name}. ${career[0]!.toUpperCase()}${career.slice(1)}. ${tenure} ${rng.pick(QUIRKS)}`;
}

// ---------------- ideology ----------------
const REGION_FOREIGN: Record<string, number> = { midwest: 0.4, plains: 0.6, mountain: 0.4, pacific: 0.2, northeast: -0.1, south: -0.2, border: 0.1 };

function drawIdeology(chamber: Chamber, party: Party, s: StateBase): Ideology {
  const ch = chamber === "house" ? "House" : "Senate";
  const g = shape.ideology[`${ch}|${party}|${s.region}`] ?? shape.ideology[`House|${party}|${s.region}`] ?? shape.ideology[`House|${party === "FL" ? "FL" : party}|midwest`]!;
  const d1 = rng.normal(g.d1.mean, g.d1.sd * 0.9);
  const d2 = rng.normal(g.d2.mean, g.d2.sd * 0.9);
  let race: number;
  if (s.region === "south") race = 0.55 + 0.35 * clamp(d2) + rng.normal(0, 0.1);
  else if (s.region === "border") race = rng.normal(0.25, 0.2);
  else race = rng.normal(party === "R" ? -0.25 : -0.1, 0.2);
  const foreign = (REGION_FOREIGN[s.region] ?? 0) + rng.normal(0, 0.25);
  const culture = (s.urbanPct - 50) / 60 + s.catholicPct / 50 - (s.region === "south" ? 0.3 : 0) + rng.normal(0, 0.25);
  return { econ: round(clamp(d1)), race: round(clamp(race)), foreign: round(clamp(foreign)), culture: round(clamp(culture)) };
}

function startFaction(party: Party, s: StateBase, ideal: Ideology): StartFaction {
  if (party === "FL" || party === "P") return "radical";
  if (party === "R") {
    if (ideal.econ < 0.18 || (["plains", "mountain", "pacific"].includes(s.region) && ideal.econ < 0.3)) return "progressive_r";
    return "old_guard";
  }
  if (s.region === "south") return ideal.econ >= -0.2 ? "bourbon" : "agrarian";
  if (s.urbanPct >= 60 && ideal.culture > 0.25) return "machine";
  if (["plains", "mountain", "midwest"].includes(s.region) && s.farmPct >= 25) return "agrarian";
  return "regular_d";
}

// ---------------- seats ----------------
function allocate(weights: Record<string, number>, seats: number): Party[] {
  const parties = Object.keys(weights).filter((p) => ["D", "R", "FL"].includes(p)) as Party[];
  const total = parties.reduce((s, p) => s + weights[p]!, 0);
  const quotas = parties.map((p) => ({ p, q: (weights[p]! / total) * seats }));
  const out: Party[] = [];
  for (const { p, q } of quotas) for (let i = 0; i < Math.floor(q); i++) out.push(p);
  const rest = quotas.sort((a, b) => (b.q % 1) - (a.q % 1));
  for (let i = 0; out.length < seats; i++) out.push(rest[i % rest.length]!.p);
  return out;
}

const HOUSE_COMMITTEES: CommitteeId[] = ["banking", "agriculture", "ways_means", "appropriations", "labor", "commerce", "judiciary", "military", "foreign"];
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const logit = (p: number) => Math.log(p / (1 - p));

const members: Member[] = [];
const senateClasses: Record<string, number[]> = {};
states.forEach((s, i) => (senateClasses[s.code] = [1934 + 2 * (i % 3), 1934 + 2 * ((i + 1) % 3)]));

for (const s of states) {
  for (const chamber of ["house", "senate"] as Chamber[]) {
    const seats = chamber === "house" ? s.houseSeats : 2;
    const del = shape.delegations[chamber === "house" ? "House" : "Senate"]![s.code] ?? { D: 1 };
    const parties = rng.shuffle(allocate(del, seats));
    parties.forEach((party, idx) => {
      const female = chamber === "house" && rng.chance(0.015);
      const { name, origin } = makeName(s.code, female);
      const ideal = drawIdeology(chamber, party, s);
      const south = s.region === "south";
      const meanTenure = party === "D" ? (south ? 10 : 4) : 8;
      let firstElected: number;
      if (party === "D" && !south && chamber === "house" && rng.chance(0.5)) firstElected = 1932;
      else firstElected = Math.max(1902, 1932 - Math.round(-Math.log(1 - rng.next()) * meanTenure * (chamber === "senate" ? 1.1 : 1)));
      const born = firstElected - rng.int(34, 52);
      let L = logit(s.dem1932) + (chamber === "house" ? rng.normal(0, 0.7) : 0);
      if (party === "D" && L < 0.05) L = 0.05 + Math.abs(rng.normal(0, 0.5));
      if (party !== "D" && L > -0.05) L = -0.05 - Math.abs(rng.normal(0, 0.5));
      const faction = startFaction(party, s, ideal);
      const profPool = s.urbanPct > 60 ? PROFESSIONS.urban! : s.farmPct > 35 ? PROFESSIONS.rural! : PROFESSIONS.default!;
      const profession = rng.weighted(profPool, (p) => p[1])[0];
      const committees: CommitteeId[] = [];
      const nComm = chamber === "senate" ? rng.int(2, 3) : rng.chance(0.35) ? 2 : 1;
      while (committees.length < nComm) {
        const c = rng.pick(HOUSE_COMMITTEES);
        if (!committees.includes(c)) committees.push(c);
      }
      const stanceBase = party === "D" ? (faction === "bourbon" ? 0.15 : 0.35) : party === "FL" ? 0.15 : faction === "progressive_r" ? 0.05 : -0.35;
      members.push({
        id: nextId(chamber === "house" ? "h" : "s"),
        name,
        nickname: rng.chance(0.08) ? rng.pick(NICKNAMES) : undefined,
        born,
        state: s.code,
        religion: religionOf(origin),
        traits: pickTraits(rng.chance(0.4) ? 2 : 1),
        bio: makeBio({ born, state: s.code, profession, firstElected, chamber }),
        chamber,
        party,
        district: chamber === "house" && seats > 1 ? idx + 1 : 0,
        ideal,
        startFaction: faction,
        firstElected,
        committees,
        seatLean: round(sigmoid(L)),
        stance: round(clamp(stanceBase + rng.normal(0, 0.15))),
        owed: 0,
        termEnds: chamber === "house" ? 1934 : senateClasses[s.code]![idx]!,
        inOffice: true,
        agreeVotes: 0,
        totalVotes: 0,
      });
    });
  }
}

// ---------------- leadership & chairs ----------------
for (const chamber of ["house", "senate"] as Chamber[]) {
  const pool = members.filter((m) => m.chamber === chamber);
  const bySeniority = (party: Party) => pool.filter((m) => m.party === party).sort((a, b) => a.firstElected - b.firstElected || a.born - b.born);
  for (const c of HOUSE_COMMITTEES) {
    const chair = bySeniority("D").find((m) => m.committees.includes(c) && !m.chairOf);
    if (chair) chair.chairOf = c;
  }
  const dems = bySeniority("D").filter((m) => !m.chairOf);
  const reps = bySeniority("R");
  if (chamber === "house") {
    dems[0]!.role = "Speaker";
    dems[1]!.role = "Majority Leader";
    dems[2]!.role = "Majority Whip";
    reps[0]!.role = "Minority Leader";
  } else {
    dems[0]!.role = "Majority Leader";
    dems[1]!.role = "Majority Whip";
    reps[0]!.role = "Minority Leader";
  }
}

// ---------------- hand-authored key figures ----------------
// The Louisiana demagogue: overrides one Louisiana senator.
const laSen = members.find((m) => m.chamber === "senate" && m.state === "LA")!;
Object.assign(laSen, {
  name: "Gaston Lemoyne Broussard",
  nickname: "the Bayou Tribune",
  born: 1893,
  religion: "catholic",
  traits: ["orator", "ambitious", "vindictive", "corrupt"],
  bio: "40-year-old lawyer and former governor who paved half of Louisiana and owns the other half. Built a statewide machine on free schoolbooks and fear. Backed the President at the 1932 convention and expects to be paid for it. Dreams of the White House himself.",
  ideal: { econ: -0.65, race: 0.35, foreign: 0.2, culture: 0.0 },
  startFaction: "agrarian",
  firstElected: 1930,
  stance: 0.25,
  role: undefined,
  chairOf: undefined,
} satisfies Partial<Member>);

// ---------------- Supreme Court (fixed characters) ----------------
const J = (id: string, name: string, born: number, appointed: number, state: string, religion: Person["religion"], d: [number, number, number, number], pressure: number, health: number, traits: Trait[], bio: string): Justice => ({
  id, name, born, appointed, state, religion, traits, bio,
  doctrine: { commerce: d[0], contract: d[1], delegation: d[2], taxing: d[3] },
  pressureSensitivity: pressure, health, active: true,
});
const justices: Justice[] = [
  J("j1", "Benjamin Halstead Thornton", 1862, 1930, "NY", "protestant", [0.55, 0.45, 0.8, 0.5], 0.45, 0.8, ["vain", "honest"], "Chief Justice. Bearded, imperious and obsessed with the Court's institutional standing. Will side with whichever bloc protects the Court from the mob, or from the President."),
  J("j2", "Owen Sherwood", 1875, 1930, "PA", "protestant", [0.6, 0.55, 0.75, 0.55], 0.85, 0.95, ["independent"], "Youngest member. A former railroad lawyer with no fixed philosophy; reads the newspapers more closely than he admits."),
  J("j3", "Willard Pickett", 1862, 1914, "TN", "protestant", [0.95, 0.9, 0.9, 0.9], 0.05, 0.7, ["stubborn", "vindictive"], "Sour, brilliant, and openly contemptuous of reformers. Refuses to speak to two of his colleagues."),
  J("j4", "Ulysses Ogilvie", 1859, 1911, "WY", "protestant", [0.85, 0.85, 0.85, 0.8], 0.1, 0.6, ["stubborn", "pious"], "The Court's elder statesman of property rights. Writes little but votes like a stone wall."),
  J("j5", "Edwin Stoddard", 1862, 1922, "UT", "protestant", [0.9, 0.95, 0.85, 0.85], 0.1, 0.75, ["honest"], "Courtly former senator; believes liberty of contract is the hinge of the Republic."),
  J("j6", "Rufus Dabney", 1866, 1923, "MN", "catholic", [0.9, 0.9, 0.85, 0.9], 0.1, 0.8, ["pious", "stubborn"], "Railroad lawyer turned jurist. The most reliable vote against federal economic regulation."),
  J("j7", "Nathan Sobel", 1856, 1916, "MA", "jewish", [0.15, 0.2, 0.55, 0.15], 0.2, 0.55, ["honest", "independent"], "The 'people's lawyer'. Champion of experiment in the states, deeply suspicious of bigness, including big government."),
  J("j8", "Harold Kendall", 1872, 1925, "NY", "protestant", [0.2, 0.2, 0.45, 0.2], 0.2, 0.9, ["honest"], "Former law dean and attorney general. Preaches judicial restraint to colleagues who will not listen."),
  J("j9", "Cornelius Wyckoff", 1870, 1932, "NY", "protestant", [0.2, 0.25, 0.5, 0.2], 0.2, 0.6, ["orator"], "Newest justice, a celebrated state judge whose opinions read like literature. Frail health."),
];

// ---------------- governors ----------------
const governors: Governor[] = states.map((s) => {
  const party: Party = rng.next() < s.dem1932 + (s.region === "south" ? 0.2 : -0.08) ? "D" : "R";
  const { name, origin } = makeName(s.code);
  const ideal = drawIdeology("senate", party, s);
  const born = rng.int(1872, 1895);
  const termYears = rng.chance(0.6) ? 2 : 4;
  return {
    id: nextId("g"),
    name, born, state: s.code, religion: religionOf(origin),
    traits: pickTraits(1),
    bio: makeBio({ born, state: s.code, profession: rng.pick(["lawyer", "businessman", "farmer", "newspaper publisher"]), firstElected: rng.pick([1928, 1930, 1932]) }).replace("office", "the governor's mansion"),
    party, ideal,
    stance: round(clamp((party === "D" ? 0.3 : -0.3) + rng.normal(0, 0.2))),
    termEnds: termYears === 2 ? 1934 : rng.pick([1934, 1936]),
  };
});
// A Farmer-Labor governor in Minnesota
const mnGov = governors.find((g) => g.state === "MN")!;
Object.assign(mnGov, { party: "FL", name: "Einar Halvorsen", ideal: { econ: -0.6, race: -0.3, foreign: 0.6, culture: 0.1 }, stance: 0.2, bio: "Farmer-Labor firebrand and former union organizer. Tells crowds that capitalism is on trial and the verdict is coming." });

// ---------------- machines ----------------
const B = (id: string, name: string, nickname: string | undefined, city: string, state: string, machine: string, party: Party, power: number, stance: number, greed: number, religion: Person["religion"], traits: Trait[], bio: string): Boss =>
  ({ id, name, nickname, city, state, machine, party, power, stance, greed, religion, traits, bio, born: 1870 + rng.int(0, 20) });
const bosses: Boss[] = [
  B("b1", "Cornelius Mulvaney", "Con", "New York City", "NY", "the Manhattan Democratic Association", "D", 0.75, -0.1, 0.8, "catholic", ["corrupt", "dealmaker"], "Grand sachem of the Hall. Backed the President's rival at the convention and is waiting to see whether he will be punished or bought."),
  B("b2", "Dennis Hanrahan", undefined, "Chicago", "IL", "the Cook County Democratic Organization", "D", 0.85, 0.3, 0.7, "catholic", ["dealmaker", "loyal"], "Runs Chicago from a back room above a funeral parlor. Delivers votes the way a milkman delivers milk."),
  B("b3", "Francis X. Galvin", "Frank", "Jersey City", "NJ", "the Hudson County Organization", "D", 0.8, 0.1, 0.9, "catholic", ["corrupt", "vindictive"], "Mayor-for-life. 'I am the law' is not a joke in Jersey City."),
  B("b4", "Edmund Concannon", "Big Ed", "Kansas City", "MO", "the Jackson County Democratic Club", "D", 0.8, 0.25, 0.85, "catholic", ["dealmaker", "drinker"], "Cement contractor and kingmaker. Owns a racetrack, a judge or two, and a promising young county administrator."),
  B("b5", "Michael Corcoran", undefined, "Boston", "MA", "the Boston ward organization", "D", 0.55, 0.0, 0.7, "catholic", ["orator", "vain"], "Silver-tongued former mayor who thinks he deserves a cabinet seat."),
  B("b6", "Josiah Pemberton", undefined, "Philadelphia", "PA", "the Philadelphia Republican Organization", "R", 0.7, -0.6, 0.8, "protestant", ["corrupt", "stubborn"], "Head of the last great Republican machine in America. The landslide did not reach his wards."),
  B("b7", "Leonidas Tolliver", "Mister Lee", "Memphis", "TN", "the Shelby County Organization", "D", 0.7, 0.2, 0.6, "protestant", ["stubborn", "loyal"], "Votes the county as a block, Black voters included, and expects federal projects in return."),
];
// attach House members from those cities' states to machines (urban machine Democrats)
for (const b of bosses) {
  const candidates = members.filter((m) => m.chamber === "house" && m.state === b.state && m.party === b.party && (m.startFaction === "machine" || b.party === "R" || b.state === "TN" || b.state === "MO"));
  candidates.slice(0, Math.max(1, Math.round(candidates.length * 0.6))).forEach((m) => (m.bossId = b.id));
}

// ---------------- movements ----------------
const P = (id: string, name: string, state: string, born: number, religion: Person["religion"], traits: Trait[], bio: string, nickname?: string): Person => ({ id, name, state, born, religion, traits, bio, nickname });
const movements: Movement[] = [
  { id: "mv_wealth", name: "Common Fortune Society", kind: "share_wealth", leaderId: laSen.id, leader: P(laSen.id, laSen.name, "LA", laSen.born, "catholic", laSen.traits, laSen.bio, laSen.nickname), strength: 0.15, stance: 0.2, demands: { taxHike: 1, oldAgePensions: 0.5, reliefSpending: 2 }, thirdParty: false },
  { id: "mv_radio", name: "League for Social Righteousness", kind: "radio", leaderId: "p_priest", leader: P("p_priest", "Father Ambrose Kilbride", "MI", 1891, "catholic", ["orator", "vain", "ambitious"], "Radio priest of a Detroit suburb whose Sunday broadcast reaches thirty million. Thunders against bankers and gold; currently calls the President's program 'Christ's own'. That could change."), strength: 0.12, stance: 0.5, demands: { silverInflation: 1, goldOff: 1 }, thirdParty: false },
  { id: "mv_pension", name: "Golden Years Pension Crusade", kind: "pension", leaderId: "p_doctor", leader: P("p_doctor", "Dr. Elwood Pruitt", "CA", 1867, "protestant", ["honest", "stubborn"], "Retired country doctor in Long Beach with a simple plan: pay everyone over sixty a pension they must spend within the month. Clubs are spreading like wildfire."), strength: 0.04, stance: 0.0, demands: { oldAgePensions: 1.5 }, thirdParty: false },
  { id: "mv_labor", name: "Industrial Union Committee", kind: "labor", leaderId: "p_miner", leader: P("p_miner", "Thaddeus Halas", "PA", 1880, "catholic", ["orator", "ambitious", "stubborn"], "Coal miners' chief with eyebrows like hedgerows. Wants every mass-production worker in one big industrial union and will close the mines to get it.", "Big Thad"), strength: 0.1, stance: 0.2, demands: { laborRights: 1, unemploymentInsurance: 0.5 }, thirdParty: false },
  { id: "mv_business", name: "Constitutional Defense League", kind: "business", leaderId: "p_magnate", leader: P("p_magnate", "Chauncey Wadsworth III", "DE", 1878, "protestant", ["vain", "stubborn"], "Chemical-fortune heir who funds pamphlets on the sanctity of property. Quietly courting conservative Democrats."), strength: 0.05, stance: -0.2, demands: { spendingCuts: 1, laborRights: -1, taxHike: -1 }, thirdParty: false },
  { id: "mv_veterans", name: "Veterans' Bonus March Committee", kind: "veterans", leaderId: "p_sergeant", leader: P("p_sergeant", "Sgt. Walter Tidwell", "OR", 1894, "protestant", ["honest", "stubborn"], "Unemployed cannery worker and former Marine who led last summer's march on Washington. The marchers remember the tear gas."), strength: 0.06, stance: 0.0, demands: { veteransBonus: 1 }, thirdParty: false },
  { id: "mv_farm", name: "Farm Holiday League", kind: "farm_strike", leaderId: "p_farmer", leader: P("p_farmer", "Elmer Haugen", "IA", 1870, "protestant", ["stubborn", "orator"], "Iowa hog farmer who calls for farmers to withhold crops until prices recover. His followers have stopped foreclosure sales with pitchforks."), strength: 0.08, stance: 0.0, demands: { farmSupport: 1, mortgageRelief: 1, silverInflation: 0.5 }, thirdParty: false },
  { id: "mv_radical", name: "Workers' and Farmers' Party", kind: "radical", leaderId: "p_radical", leader: P("p_radical", "Morris Lefkowitz", "NY", 1889, "jewish", ["orator", "stubborn"], "Garment-district organizer and perennial candidate. Insists the New Order (whatever the President calls it) is capitalism's last bandage."), strength: 0.03, stance: -0.5, demands: { laborRights: 1, reliefSpending: 3, unemploymentInsurance: 1 }, thirdParty: true },
  { id: "mv_dry", name: "National Temperance Union", kind: "dry", leaderId: "p_bishop", leader: P("p_bishop", "Bishop Hiram Starkweather", "VA", 1864, "protestant", ["pious", "vindictive"], "Methodist bishop and the most feared lobbyist of the 1920s. His power is waning but he does not know it yet."), strength: 0.07, stance: -0.2, demands: { repealProhibition: -1 }, thirdParty: false },
];

// ---------------- protagonist (placeholder, to be co-written) ----------------
const protagonist: Protagonist = {
  name: "Elias Hartwell Vance",
  homeState: "OH",
  ideal: { econ: -0.15, race: 0.1, foreign: 0.0, culture: 0.3 },
  capital: 60,
  programName: "the Recovery Program",
  traits: ["orator", "dealmaker"],
  lastFiresideWeek: -99,
};

// ---------------- history warm-up 1920–1932 ----------------
type Relation = { a: string; b: string; kind: "feud" | "ally" | "mentor"; since: number; reason: string };
const relations: Relation[] = [];
const events: { year: number; text: string }[] = [];
const FEUD_REASONS = ["a bitter primary fight", "a disputed federal judgeship", "a dam project that went to the wrong district", "an insult on the floor", "a divorce scandal one leaked about the other", "the 1928 convention fight over Prohibition", "a bank failure that ruined one of their backers"];
const ALLY_REASONS = ["co-sponsored farm relief in 1928", "served together in France", "share a boarding house in Washington", "law partners before politics", "led the fight against the sales tax in 1932"];
for (let year = 1920; year <= 1932; year++) {
  const n = rng.int(6, 12);
  for (let i = 0; i < n; i++) {
    const a = rng.pick(members);
    const pool = members.filter((m) => m.id !== a.id && (m.state === a.state || m.chamber === a.chamber) && m.firstElected <= year && a.firstElected <= year);
    if (pool.length === 0) continue;
    const b = rng.pick(pool);
    const feud = rng.chance(a.party === b.party ? 0.45 : 0.6);
    const reason = feud ? rng.pick(FEUD_REASONS) : rng.pick(ALLY_REASONS);
    relations.push({ a: a.id, b: b.id, kind: feud ? "feud" : "ally", since: year, reason });
    if (rng.chance(0.15)) events.push({ year, text: `${a.name} and ${b.name}: ${feud ? "feud begins over" : "alliance formed:"} ${reason}.` });
  }
}
// Senior members mentor juniors from same state & party
for (const m of members.filter((x) => x.firstElected === 1932)) {
  const mentor = members.find((x) => x.state === m.state && x.party === m.party && x.firstElected < 1925);
  if (mentor && rng.chance(0.4)) relations.push({ a: mentor.id, b: m.id, kind: "mentor", since: 1933, reason: "state delegation dean" });
}
// 1932 convention: who backed the President, who backed rivals
const conventionRivals: Record<string, string> = {};
for (const m of members.filter((x) => x.party === "D")) {
  if (m.startFaction === "machine" && rng.chance(0.55)) conventionRivals[m.id] = "Former Governor Michael A. Doherty (the 1928 nominee)";
  else if (m.startFaction === "bourbon" && rng.chance(0.25)) conventionRivals[m.id] = "Speaker-turned-Vice President Lyman T. Pettigrew";
}
for (const id of Object.keys(conventionRivals)) members.find((m) => m.id === id)!.stance -= 0.15;
events.push(
  { year: 1928, text: "Former Governor Michael A. Doherty, the first Catholic nominee, is crushed in the presidential race; the South splits over Prohibition and religion." },
  { year: 1929, text: "The stock market collapses in October." },
  { year: 1932, text: "Veterans demanding their bonus are driven from Washington by troops and tear gas." },
  { year: 1932, text: `Governor ${protagonist.name} of Ohio wins the Democratic nomination on the fourth ballot after Speaker Lyman T. Pettigrew releases his delegates in exchange for the vice presidency.` },
  { year: 1932, text: `${protagonist.name} defeats President Josiah P. Whitcombe in a landslide.` },
  { year: 1933, text: "February: bank panic spreads from Michigan; governors declare bank holidays in state after state." },
);
const history = { relations, events: events.sort((a, b) => a.year - b.year), conventionRivals, people: { vicePresident: "Lyman T. Pettigrew", formerPresident: "Josiah P. Whitcombe", rival1928: "Michael A. Doherty" } };

// ---------------- write ----------------
const w = (f: string, data: unknown) => writeFileSync(`${OUT}/${f}`, JSON.stringify(data, null, 1) + "\n");
w("members.json", members);
w("justices.json", justices);
w("governors.json", governors);
w("bosses.json", bosses);
w("movements.json", movements);
w("protagonist.json", protagonist);
w("history.json", history);

const count = (ch: Chamber) => {
  const c: Record<string, number> = {};
  members.filter((m) => m.chamber === ch).forEach((m) => (c[m.party] = (c[m.party] ?? 0) + 1));
  return c;
};
const factions: Record<string, number> = {};
members.forEach((m) => (factions[m.startFaction] = (factions[m.startFaction] ?? 0) + 1));
const chairs = members.filter((m) => m.chairOf).map((m) => `${m.chamber}:${m.chairOf}=${m.state}`);
console.log("House", count("house"), "Senate", count("senate"));
console.log("Factions", factions);
console.log("Chairs", chairs.join(" "));
console.log(`Relations ${relations.length}, convention rivals ${Object.keys(conventionRivals).length}`);
