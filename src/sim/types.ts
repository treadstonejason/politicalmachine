/**
 * Core types for the simulation. Everything in GameState must be plain JSON
 * (no classes, Maps, Dates) so saves are trivial and runs are hashable.
 */

// ---------- Ideology ----------
/**
 * econ:    -1 interventionist / redistributive  ..  +1 laissez-faire
 * race:    -1 federal civil-rights enforcement   ..  +1 states' rights / segregation
 * foreign: -1 internationalist                   ..  +1 isolationist
 * culture: -1 dry / rural-traditional            ..  +1 wet / urban-cosmopolitan
 */
export const AXES = ["econ", "race", "foreign", "culture"] as const;
export type Axis = (typeof AXES)[number];
export type Ideology = Record<Axis, number>;

// ---------- Policy levers (the "physics" laws act through) ----------
export const LEVERS = [
  "reliefSpending", // $bn/yr direct federal relief
  "publicWorks", // $bn/yr
  "youthCorps", // 0..1 conservation work camps
  "bankReorganization", // 0..1 emergency bank holiday + reopening
  "depositInsurance", // 0..1
  "goldOff", // 0..1 off gold / devaluation
  "silverInflation", // 0..1 monetary inflation schemes
  "farmSupport", // 0..1 price support / crop reduction
  "mortgageRelief", // 0..1 farm + home refinancing
  "industrialCodes", // 0..1 cartel-style codes of fair competition
  "laborRights", // 0..1 collective bargaining guarantees
  "securitiesReg", // 0..1
  "publicPower", // 0..1 federal power authorities
  "spendingCuts", // $bn/yr cuts (salaries, veterans)
  "taxHike", // $bn/yr new revenue (income/estate)
  "repealProhibition", // 0..1
  "oldAgePensions", // 0..1
  "unemploymentInsurance", // 0..1
  "tariffCut", // 0..1 reciprocal trade
  "veteransBonus", // 0..1 early bonus payment
  "antiLynching", // 0..1
  "martialPowers", // 0..1 emergency executive powers (escalation)
] as const;
export type Lever = (typeof LEVERS)[number];
export type Levers = Record<Lever, number>;

export type Doctrine = "commerce" | "contract" | "delegation" | "taxing";
export const DOCTRINES: Doctrine[] = ["commerce", "contract", "delegation", "taxing"];

export type CommitteeId =
  | "banking"
  | "agriculture"
  | "ways_means" // Finance in the Senate
  | "appropriations"
  | "labor"
  | "commerce"
  | "judiciary"
  | "military"
  | "foreign";

// ---------- Static content ----------
export type Region = "northeast" | "midwest" | "plains" | "south" | "border" | "mountain" | "pacific";

export interface StateBase {
  code: string;
  name: string;
  region: Region;
  /** 1930 census, thousands */
  pop: number;
  urbanPct: number;
  blackPct: number;
  farmPct: number;
  catholicPct: number;
  jewishPct: number;
  /** Two-party Democratic share in 1932 presidential race (real returns). */
  dem1932: number;
  houseSeats: number;
  /** Former Confederacy: poll tax / white primary suppress Black votes. */
  jimCrow: boolean;
}

export type BlocId =
  | "farmers"
  | "southern_whites"
  | "black_americans"
  | "workers"
  | "catholic_ethnics"
  | "jewish"
  | "middle_class"
  | "business";

export interface BlocDef {
  id: BlocId;
  name: string;
  /** Baseline Democratic two-party lean in 1932 (0..1) */
  demLean: number;
  turnout: number;
  /** Ideal point of a typical member, used for issue weighting */
  ideal: Ideology;
  /** How much each lever pleases (+) or angers (−) the bloc, per unit lever */
  leverPrefs: Partial<Record<Lever, number>>;
  /** Sensitivity to economic conditions */
  econ: { unemployment: number; farmPrices: number; prices: number; stocks: number; banks: number };
}

export interface ProvisionDef {
  id: string;
  name: string;
  summary: string;
  committee: CommitteeId;
  /** Lever contributions while the law is active */
  levers: Partial<Record<Lever, number>>;
  /** Shift of policy along ideological axes (the status quo moves by this) */
  lean: Partial<Record<Axis, number>>;
  /** 0..1 risk under each doctrine if challenged */
  risk: Partial<Record<Doctrine, number>>;
  /** Patronage jobs / pork this creates (0..1) */
  patronage: number;
  /** Weeks to reach full effect */
  ramp: number;
  /** Emergency measures get a crisis bonus in votes */
  emergency?: boolean;
  tags?: string[];
}

export interface VoteWeights {
  /** logit scale per unit of ideological utility, per axis */
  ideo: Ideology;
  party: number;
  president: number;
  district: number;
  favor: number;
  crisis: number;
  bias: number;
  /** extra noise SD in logit units for generated members */
  noise: number;
  source: string;
  accuracy?: number;
}

// ---------- People ----------
export type Party = "D" | "R" | "FL" | "P";
export type Chamber = "house" | "senate";

export type Trait =
  | "orator"
  | "dealmaker"
  | "stubborn"
  | "ambitious"
  | "loyal"
  | "vain"
  | "honest"
  | "corrupt"
  | "vindictive"
  | "independent"
  | "drinker"
  | "pious";

export interface Person {
  id: string;
  name: string;
  nickname?: string;
  born: number;
  state: string;
  religion: "protestant" | "catholic" | "jewish";
  traits: Trait[];
  bio: string;
}

/** Factions that existed before 1933. Dynamic factions are separate. */
export type StartFaction =
  | "bourbon" // Southern conservative Democrats
  | "agrarian" // Bryanite farm-state Democrats
  | "machine" // Urban machine / wet Democrats
  | "regular_d" // Mainstream Democrats
  | "progressive_r" // Insurgent Republicans
  | "old_guard" // Conservative Republicans
  | "radical"; // Farmer-Labor etc.

export interface Member extends Person {
  chamber: Chamber;
  party: Party;
  district: number; // 0 = at-large / senate
  ideal: Ideology;
  startFaction: StartFaction;
  firstElected: number;
  committees: CommitteeId[];
  chairOf?: CommitteeId;
  /** Partisan lean of the seat: expected Democratic two-party share */
  seatLean: number;
  /** −1 hostile .. +1 devoted to the President */
  stance: number;
  /** Favors owed to the President (patronage received, deals) */
  owed: number;
  bossId?: string;
  /** Leadership role, e.g. "Speaker", "Majority Leader" */
  role?: string;
  /** Year the current term ends (Nov election that year) */
  termEnds: number;
  inOffice: boolean;
  agreeVotes: number;
  totalVotes: number;
}

export interface Justice extends Person {
  appointed: number;
  /** 0..1 how strictly they enforce each limit on federal power */
  doctrine: Record<Doctrine, number>;
  /** Swingy justices respond to public pressure */
  pressureSensitivity: number;
  health: number;
  active: boolean;
}

export interface Governor extends Person {
  party: Party;
  ideal: Ideology;
  stance: number;
  termEnds: number;
}

export interface Boss extends Person {
  city: string;
  machine: string;
  party: Party;
  power: number; // 0..1
  stance: number;
  /** patronage appetite */
  greed: number;
}

export type MovementKind = "share_wealth" | "pension" | "radio" | "labor" | "business" | "veterans" | "radical" | "dry" | "farm_strike";

export interface Movement {
  id: string;
  name: string;
  kind: MovementKind;
  leaderId: string;
  leader: Person;
  /** 0..1 popular strength */
  strength: number;
  stance: number;
  /** Levers this movement demands (positive = wants more) */
  demands: Partial<Record<Lever, number>>;
  thirdParty: boolean;
}

// ---------- Cabinet (alpha 2) ----------
/** The ten executive departments of 1933, in order of precedence. */
export const DEPTS = ["state", "treasury", "war", "justice", "post", "navy", "interior", "agriculture", "commerce", "labor"] as const;
export type DeptId = (typeof DEPTS)[number];

export interface Secretary extends Person {
  /** Department this person heads or is suited for */
  dept: DeptId;
  party: Party;
  ideal: Ideology;
  faction: StartFaction;
  /** 0..1 how well they run a department */
  competence: number;
  /** 0..1 personal loyalty to the President; falls when policy drifts from their views */
  loyalty: number;
  /** "serving" | "candidate" | "former" */
  status: "serving" | "candidate" | "former";
  appointedWeek?: number;
}

export interface DirectiveDef {
  id: string;
  dept: DeptId;
  name: string;
  summary: string;
  /** Political capital cost */
  cost: number;
  once?: boolean;
  /** Weeks before it can be issued again */
  cooldown?: number;
  /** Lever contributions; permanent if `weeks` is 0/absent, else expire */
  executive?: Partial<Record<Lever, number>>;
  weeks?: number;
  /** Bloc satisfaction shocks */
  shocks?: Partial<Record<BlocId, number>>;
  /** Additive flag changes */
  flags?: Record<string, number>;
  /** Relation changes with foreign nations */
  relations?: Record<string, number>;
  escalation?: number;
  /** >0 internationalist act, <0 isolationist act (moves opinion by foreign axis) */
  internationalism?: number;
  /** Requires this lever to be above zero */
  requiresLever?: Lever;
  /** Scale effects by the secretary's competence */
  scaled?: boolean;
  /** Hook into code-defined effects */
  special?: string;
}

export interface TimedLever {
  lever: Lever;
  amount: number;
  until: number;
  source: string;
}

// ---------- Foreign affairs (alpha 2) ----------
export interface NationDef {
  id: string;
  name: string;
  regime: string;
  /** Weight of this nation in American exports, sums to ~1 */
  trade: number;
  relation: number;
  note: string;
}

export interface WorldState {
  /** 0..1 danger of a general war */
  tension: number;
  /** Export volume index, 1929 = 100 */
  exports: number;
  /** −1..1 relation with each nation */
  relations: Record<string, number>;
  /** Scripted and decided world events so far, for the globe panel */
  timeline: { week: number; text: string }[];
}

export interface Protagonist {
  name: string;
  homeState: string;
  ideal: Ideology;
  /** Political capital, 0..100 */
  capital: number;
  programName: string;
  /** Character notes for the story layer (co-written) */
  bio?: string;
  nickname?: string;
  born?: number;
  spouse?: { name: string; born: number; bio: string };
  traits: Trait[];
  lastFiresideWeek: number;
}

// ---------- Simulation state ----------
export interface BlocState {
  share: number;
  /** −1..1 satisfaction with the President */
  sat: number;
  turnout: number;
}

export interface StateSim {
  code: string;
  blocs: Record<BlocId, BlocState>;
  /** state-specific Democratic offset in logit units (calibrated to 1932) */
  demOffset: number;
  governorId: string;
  unrest: number; // 0..1
}

export interface EconomyState {
  gdp: number; // real GDP index, 1929 = 100
  potential: number;
  unemployment: number; // %
  priceLevel: number; // 1929 = 100
  farmPrices: number; // 1929 = 100
  industrialProd: number; // 1929 = 100
  bankHealth: number; // 0..1
  confidence: number; // 0..1
  moneySupply: number; // 1929 = 100
  dow: number;
  wages: number; // real wage index
  strikes: number; // 0..1 intensity
  // federal finances, $bn per year
  outlays: number;
  receipts: number;
  debt: number;
  goldStandard: boolean;
  /** recent history for charts (monthly) */
  history: {
    week: number; gdp: number; unemployment: number; prices: number; dow: number; approval: number;
    farm?: number; capital?: number; deficit?: number; exports?: number; tension?: number;
    blocs?: Partial<Record<BlocId, number>>;
  }[];
}

export type BillStage =
  | "drafting"
  | "house_committee"
  | "house_floor"
  | "senate_committee"
  | "senate_floor"
  | "conference"
  | "president"
  | "override"
  | "law"
  | "dead";

export interface RollCall {
  week: number;
  chamber: Chamber;
  question: string;
  yea: number;
  nay: number;
  passed: boolean;
  /** member id -> true(yea)/false(nay) */
  votes: Record<string, boolean>;
  required: "majority" | "two_thirds" | "cloture";
}

export interface Bill {
  id: string;
  title: string;
  provisions: string[];
  origin: "administration" | "congress";
  sponsorId?: string;
  adminPosition: "support" | "oppose" | "neutral";
  stage: BillStage;
  stageSince: number;
  createdWeek: number;
  committee: CommitteeId;
  /** Capital the President has spent pushing this bill */
  pushed: number;
  rollCalls: RollCall[];
  log: { week: number; text: string }[];
  deadReason?: string;
}

export interface Law {
  id: string;
  billId: string;
  title: string;
  provisions: string[];
  enactedWeek: number;
  /** provisions struck down by the Court */
  struck: string[];
  /** engine has scheduled court challenges / side effects */
  processed?: boolean;
}

export interface CourtCase {
  id: string;
  name: string;
  lawId: string;
  provisionId: string;
  doctrine: Doctrine;
  filedWeek: number;
  decideWeek: number;
  status: "pending" | "upheld" | "struck";
  votes?: Record<string, boolean>; // justice id -> true = upheld
}

export interface ElectionResult {
  week: number;
  kind: "midterm" | "presidential";
  house: Record<Party, number>;
  senate: Record<Party, number>;
  governors: Record<Party, number>;
  popularDem?: number;
  electoral?: { dem: number; rep: number; other: number };
  stateResults?: Record<string, number>; // dem share
  defeated: string[];
  primaryLosses: string[];
}

export interface DynamicFaction {
  id: string;
  name: string;
  memberIds: string[];
  center: Ideology;
  stance: number;
}

export type LogKind = "news" | "vote" | "law" | "court" | "economy" | "election" | "event" | "action" | "movement";
export interface LogEntry {
  week: number;
  kind: LogKind;
  text: string;
  headline?: string;
  importance: 1 | 2 | 3;
}

export interface Poll {
  week: number;
  pollster: string;
  approval: number;
  /** what the poll claims; noisy and biased */
  reported: number;
}

export interface PendingDecision {
  id: string;
  eventId: string;
  week: number;
  title: string;
  text: string;
  options: { id: string; label: string; hint: string }[];
  expires: number;
}

export interface StoryState {
  /** scene id -> week it played */
  seen: Record<string, number>;
  /** shared Ink variables, carried from scene to scene */
  vars: Record<string, number | string | boolean>;
}

export interface GameState {
  version: number;
  seed: number;
  rngState: number;
  week: number;
  protagonist: Protagonist;
  members: Record<string, Member>;
  justices: Record<string, Justice>;
  governors: Record<string, Governor>;
  bosses: Record<string, Boss>;
  movements: Record<string, Movement>;
  states: Record<string, StateSim>;
  economy: EconomyState;
  /** Current policy status quo on each axis */
  policy: Ideology;
  /** Lever values from active laws, recomputed every tick */
  levers: Levers;
  /** Executive (non-statutory) lever contributions, e.g. emergency orders */
  executive: Partial<Levers>;
  /** Executive contributions that lapse at a given week */
  timed: TimedLever[];
  /** Department → id of the serving secretary (null = an acting official) */
  cabinet: Record<DeptId, string | null>;
  /** Everyone who has served or been considered for the cabinet */
  secretaries: Record<string, Secretary>;
  world: WorldState;
  bills: Record<string, Bill>;
  laws: Law[];
  cases: CourtCase[];
  elections: ElectionResult[];
  factions: DynamicFaction[];
  polls: Poll[];
  log: LogEntry[];
  decisions: PendingDecision[];
  flags: Record<string, number>;
  approval: number;
  specialSession: boolean;
  escalation: number; // 0..1 national crisis temperature
  nextId: number;
  over?: { reason: string; week: number };
  /** Story layer (Ink scenes): which scenes have played and the shared story variables */
  story: StoryState;
}
