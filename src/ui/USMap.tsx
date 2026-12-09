import { useMemo } from "react";
import { geoAlbers, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { FeatureCollection, Geometry } from "geojson";
import statesTopo from "us-atlas/states-10m.json";
import { FIPS } from "./fips";

type StateFeature = { id: string; code: string; d: string; centroid: [number, number] };

const collection = feature(
  statesTopo as unknown as Parameters<typeof feature>[0],
  (statesTopo as unknown as { objects: { states: Parameters<typeof feature>[1] } }).objects.states,
) as unknown as FeatureCollection<Geometry, { name: string }>;
const lower48 = { ...collection, features: collection.features.filter((f) => FIPS[String(f.id)]) };

const cache = new Map<string, StateFeature[]>();
function paths(width: number, height: number): StateFeature[] {
  const key = `${width}x${height}`;
  if (cache.has(key)) return cache.get(key)!;
  const projection = geoAlbers().fitSize([width, height], lower48);
  const path = geoPath(projection);
  const out = lower48.features.map((f) => ({ id: String(f.id), code: FIPS[String(f.id)]!, d: path(f) ?? "", centroid: path.centroid(f) as [number, number] }));
  cache.set(key, out);
  return out;
}

export function USMap(props: {
  width: number;
  height: number;
  fill: (code: string) => string;
  stroke?: string;
  onSelect?: (code: string) => void;
  label?: (code: string) => string;
  selected?: string | null;
  x?: number;
  y?: number;
}) {
  const features = useMemo(() => paths(props.width, props.height), [props.width, props.height]);
  return (
    <g transform={`translate(${props.x ?? 0},${props.y ?? 0})`} className="usmap">
      {features.map((f) => (
        <path
          key={f.id}
          d={f.d}
          fill={props.fill(f.code)}
          stroke={props.selected === f.code ? "#B8913A" : props.stroke ?? "rgba(20,20,20,0.55)"}
          strokeWidth={props.selected === f.code ? 2.5 : 0.6}
          onClick={props.onSelect ? () => props.onSelect!(f.code) : undefined}
          style={props.onSelect ? { cursor: "pointer" } : undefined}
        >
          {props.label && <title>{props.label(f.code)}</title>}
        </path>
      ))}
    </g>
  );
}

/** Two-color diverging scale: oxblood (0) — paper (0.5) — navy (1). */
export function partisanColor(t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const lerp = (a: number[], b: number[], k: number) => a.map((x, i) => Math.round(x + (b[i]! - x) * k));
  const red = [138, 46, 42];
  const mid = [222, 214, 196];
  const blue = [43, 74, 122];
  const rgb = c < 0.5 ? lerp(red, mid, c / 0.5) : lerp(mid, blue, (c - 0.5) / 0.5);
  return `rgb(${rgb.join(",")})`;
}

/** Sequential: paper → brass → deep rust, for unrest. */
export function heatColor(t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const stops = [[222, 214, 196], [196, 150, 70], [120, 40, 30]];
  const seg = c < 0.5 ? 0 : 1;
  const k = c < 0.5 ? c / 0.5 : (c - 0.5) / 0.5;
  const a = stops[seg]!;
  const b = stops[seg + 1]!;
  return `rgb(${a.map((x, i) => Math.round(x + (b[i]! - x) * k)).join(",")})`;
}
