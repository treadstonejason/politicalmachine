/**
 * Dynamic factions: every month, legislators are clustered on
 * (economic ideology, race/region, stance toward the President, voting
 * agreement) and the clusters are named from what they have in common.
 * Nothing here is scripted: factions around the President's program
 * emerge from play.
 */
import type { DynamicFaction, GameState, Member } from "../types";
import { round } from "../util";

type Vec = [number, number, number, number];

function features(m: Member): Vec {
  const agree = m.totalVotes > 0 ? m.agreeVotes / m.totalVotes : 0.5;
  return [m.ideal.econ * 1.5, m.ideal.race * 0.8, m.stance * 1.2, (agree - 0.5) * 1.5];
}

const dist2 = (a: Vec, b: Vec) => a.reduce((s, x, i) => s + (x - b[i]!) ** 2, 0);

export function kmeans(points: Vec[], k: number, iters = 30): { centers: Vec[]; assign: number[] } {
  // Deterministic init: spread along stance-then-econ order
  const order = points.map((p, i) => ({ i, key: p[2] * 10 + p[0] })).sort((a, b) => a.key - b.key);
  let centers: Vec[] = Array.from({ length: k }, (_, c) => [...points[order[Math.floor(((c + 0.5) / k) * order.length)]!.i]!] as Vec);
  let assign = new Array(points.length).fill(0);
  for (let it = 0; it < iters; it++) {
    assign = points.map((p) => {
      let best = 0;
      let bd = Infinity;
      centers.forEach((c, ci) => {
        const d = dist2(p, c);
        if (d < bd) {
          bd = d;
          best = ci;
        }
      });
      return best;
    });
    centers = centers.map((c, ci) => {
      const members = points.filter((_, i) => assign[i] === ci);
      if (members.length === 0) return c;
      return [0, 1, 2, 3].map((d) => members.reduce((s, p) => s + p[d]!, 0) / members.length) as Vec;
    });
  }
  return { centers, assign };
}

export function nameFaction(state: GameState, members: Member[], center: Vec): string {
  const program = state.protagonist.programName.replace(/^the /i, "");
  const dShare = members.filter((m) => m.party === "D").length / members.length;
  const south = members.filter((m) => m.ideal.race > 0.5).length / members.length;
  const econ = center[0] / 1.5;
  const stance = center[2] / 1.2;
  if (stance > 0.45) return `${program} Loyalists`;
  if (stance > 0.15 && econ < -0.3) return `${program} Progressives`;
  if (south > 0.6 && stance < 0.1) return "Southern Conservatives";
  if (south > 0.6) return "Southern Bloc";
  if (dShare < 0.3 && econ > 0.25 && stance < -0.2) return dShare > 0.1 ? "Conservative Coalition" : "Old Guard";
  if (dShare < 0.4 && econ < 0.15) return "Progressive Insurgents";
  if (stance < -0.15 && dShare > 0.6) return `Anti-${program} Democrats`;
  if (econ < -0.35) return "Radical Left";
  return stance >= 0 ? "Conditional Supporters" : "Skeptics";
}

export function updateFactions(state: GameState) {
  const ms = Object.values(state.members).filter((m) => m.inOffice);
  const pts = ms.map(features);
  const { centers, assign } = kmeans(pts, 6);
  const factions: DynamicFaction[] = [];
  centers.forEach((c, ci) => {
    const members = ms.filter((_, i) => assign[i] === ci);
    if (members.length === 0) return;
    let name = nameFaction(state, members, c);
    if (factions.some((f) => f.name === name)) {
      const south = members.filter((m) => m.ideal.race > 0.5).length / members.length;
      const rep = members.filter((m) => m.party === "R").length / members.length;
      const econ = c[0] / 1.5;
      const adj = south > 0.5 ? "Southern" : rep > 0.5 ? "Republican" : econ < -0.3 ? "Liberal" : econ > 0 ? "Moderate" : "Northern";
      if (!name.includes(adj)) name = `${adj} ${name}`;
    }
    for (let n = 2; factions.some((f) => f.name === name); n++) name = `${name.replace(/ \d+$/, "")} ${n}`;
    factions.push({
      id: `f${ci}`,
      name,
      memberIds: members.map((m) => m.id),
      center: { econ: round(c[0] / 1.5), race: round(c[1] / 0.8), foreign: 0, culture: 0 },
      stance: round(c[2] / 1.2),
    });
  });
  state.factions = factions.sort((a, b) => b.stance - a.stance);
}
