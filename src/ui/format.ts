import type { Member, Party } from "../sim/types";

export const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
export const bn = (x: number) => `$${x.toFixed(1)} bn`;
export const signed = (x: number, d = 2) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(d)}`;
export const partyName: Record<Party, string> = { D: "Democrat", R: "Republican", FL: "Farmer-Labor", P: "Progressive" };
export const memberTag = (m: Member) => `${m.party}-${m.state}${m.district ? `-${m.district}` : ""}`;
export const title = (m: Member) => (m.chamber === "senate" ? "Sen." : "Rep.");

export const FACTION_NAMES: Record<Member["startFaction"], string> = {
  bourbon: "Southern conservative",
  agrarian: "Agrarian",
  machine: "Urban machine",
  regular_d: "Regular Democrat",
  progressive_r: "Progressive Republican",
  old_guard: "Old Guard Republican",
  radical: "Farmer-Labor radical",
};

export function stanceWord(s: number): string {
  if (s > 0.5) return "devoted";
  if (s > 0.2) return "friendly";
  if (s > -0.1) return "neutral";
  if (s > -0.4) return "cool";
  return "hostile";
}

export const STAGE_NAMES: Record<string, string> = {
  drafting: "Drafting",
  house_committee: "House committee",
  house_floor: "House floor",
  senate_committee: "Senate committee",
  senate_floor: "Senate floor",
  conference: "Conference",
  president: "On your desk",
  override: "Veto override fight",
  law: "Law",
  dead: "Dead",
};
