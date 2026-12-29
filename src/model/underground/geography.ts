import { validateEcology } from "./ecology";
import { validateEnvironment } from "./environment";
import { validateVertical } from "./vertical";
import { validateHydrology } from "./hydrology";
import { validateCaverns } from "./caverns";
import { validateTerrain } from "./terrain";
import { validateGeology } from "./geology";
import type { UndergroundRegistry, UndergroundLayer, UndergroundConnection } from "@/types/underground";

export const MAX_UNDERGROUND_NODES = 400_000;
export const DEFAULT_DEPTHS = [150, 800, 2000, 5000] as const;
export interface ReferenceGrid {
  points: readonly [number, number][];
  cells: { h: ArrayLike<number>; c: readonly number[][] };
}
function hash(value: string, initial = 2166136261): number {
  let result = initial;
  for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619);
  return result >>> 0;
}
function sample(seed: string, ...parts: number[]): number {
  let h = hash(`${seed}:${parts.join(":")}`);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function fingerprint(graph: ReferenceGrid, exponent: number): string {
  let value = hash(`${graph.points.length}:${exponent};`);
  graph.points.forEach(([x,y], i) => {
    value = hash(`${x},${y},${graph.cells.h[i]};${[...graph.cells.c[i]].sort((a,b)=>a-b).join(",")};`, value);
  });
  return value.toString(16).padStart(8,"0");
}
function elevationFeet(h: number, exponent: number): number {
  // Same normalized-height convention as FMG's numeric conversion (metres to feet).
  const metres = h >= 20 ? (h - 18) ** exponent : h > 0 ? ((h - 20) / h) * 50 : -990;
  return Math.round(metres / 0.3048);
}
export function generateUnderground(graph: ReferenceGrid, seed: string, exponent: number, depths: readonly number[] = DEFAULT_DEPTHS): UndergroundRegistry {
  const n = graph.points.length;
  if (!Number.isFinite(exponent) || exponent <= 0 || !n || graph.cells.h.length !== n || graph.cells.c.length !== n)
    throw new Error("Invalid geographical reference");
  if (depths.length < 1 || depths.length > 4 || depths.some((d,i)=>!Number.isFinite(d) || d < 20 || d > 1e7 || (i > 0 && d < depths[i-1] + 20)))
    throw new Error("Use 1–4 increasing layer depths, separated by at least 20 feet");
  if (n * depths.length > MAX_UNDERGROUND_NODES) throw new Error(`Foundation limit: ${MAX_UNDERGROUND_NODES.toLocaleString()} layer cells. Select fewer levels or use a smaller pilot map.`);
  const layers: UndergroundLayer[] = depths.map((nominalDepth, index) => {
    const id = index + 1;
    const margin = Math.min(nominalDepth * .22, index ? (nominalDepth-depths[index-1])*.35 : Infinity,
      index+1<depths.length ? (depths[index+1]-nominalDepth)*.35 : Infinity);
    const floorDepth: number[] = [], ceilingDepth: number[] = [];
    const neighbors = Array.from({length:n},()=>[] as number[]);
    for (let i=0;i<n;i++) {
      const centre = nominalDepth + (sample(seed,id,i,1)-.5)*margin;
      const half = margin * (.15 + sample(seed,id,i,2)*.3);
      floorDepth.push(Math.round((centre+half)*100)/100);
      ceilingDepth.push(Math.round((centre-half)*100)/100);
      // An independently sampled subset of the reference adjacency; no surface routes are read or written.
      for (const j of graph.cells.c[i]) {
        if (j <= i || j >= n || sample(seed,id,i,j,3) >= .72) continue;
        neighbors[i].push(j); neighbors[j].push(i);
      }
    }
    neighbors.forEach(row=>row.sort((a,b)=>a-b));
    return {id,name:`U${id}`,nominalDepth,floorDepth,ceilingDepth,neighbors};
  });
  const connections: UndergroundConnection[] = [];
  for (let l=1;l<layers.length;l++) for(let i=0;i<n;i++) {
    if(sample(seed,l,i,4)<.035) connections.push({fromLayer:l,fromCell:i,toLayer:l+1,toCell:i,kind:"candidate"});
  }
  return {schema:1,seed,fingerprint:fingerprint(graph,exponent),heightExponent:exponent,
    points:graph.points.map(([x,y])=>[x,y]),referenceElevation:Array.from(graph.cells.h,h=>elevationFeet(h,exponent)),layers,connections};
}
/** A cell's vertical envelope, not an assertion that it contains a physical void. */
export function cellGeometry(registry: UndergroundRegistry, layerId: number, cell: number) {
  const layer=registry.layers.find(l=>l.id===layerId);
  if (!layer || !Number.isInteger(cell) || cell<0 || cell>=registry.points.length) return undefined;
  const floorDepth=layer.floorDepth[cell], ceilingDepth=layer.ceilingDepth[cell], reference=registry.referenceElevation[cell];
  return {layer:layerId,cell,gridCell:cell,point:registry.points[cell],depth:(floorDepth+ceilingDepth)/2,
    floorDepth,ceilingDepth,floorElevation:reference-floorDepth,ceilingElevation:reference-ceilingDepth};
}
/** Fail closed on malformed or unsupported native extension data, rather than silently losing it. */
export function parseUnderground(raw: string | undefined): UndergroundRegistry | undefined {
  if (!raw) return undefined;
  const r = JSON.parse(raw) as UndergroundRegistry | null;
  if (r === null) return undefined;
  const bad = () => { throw new Error("Invalid UFCP underground registry (schema 1)"); };
  if (!r || r.schema!==1 || typeof r.seed!=="string" || typeof r.fingerprint!=="string" || !/^[0-9a-f]{8}$/.test(r.fingerprint) || !Number.isFinite(r.heightExponent) || r.heightExponent<=0 || !Array.isArray(r.points) || !Array.isArray(r.layers) || !Array.isArray(r.referenceElevation) || !Array.isArray(r.connections)) return bad();
  const n=r.points.length;
  if(!n || r.layers.length<1 || r.layers.length>4 || n*r.layers.length>MAX_UNDERGROUND_NODES || r.referenceElevation.length!==n || r.referenceElevation.some(v=>!Number.isFinite(v)) || r.points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))) return bad();
  const validCell=(i:number)=>Number.isInteger(i)&&i>=0&&i<n;
  for (const [index,l] of r.layers.entries()) {
    if(!l || l.id!==index+1 || typeof l.name!=="string" || !Number.isFinite(l.nominalDepth) || l.nominalDepth<=0 || (index>0 && l.nominalDepth<=r.layers[index-1].nominalDepth) || !Array.isArray(l.floorDepth)||!Array.isArray(l.ceilingDepth)||!Array.isArray(l.neighbors)||l.floorDepth.length!==n||l.ceilingDepth.length!==n||l.neighbors.length!==n) return bad();
    for(let i=0;i<n;i++) {
      const row=l.neighbors[i];
      if(!Number.isFinite(l.ceilingDepth[i])||!Number.isFinite(l.floorDepth[i])||l.ceilingDepth[i]<=0||l.floorDepth[i]<=l.ceilingDepth[i]||(index>0&&l.ceilingDepth[i]<=r.layers[index-1].floorDepth[i])||!Array.isArray(row)||row.some(j=>!validCell(j)||j===i)||new Set(row).size!==row.length) return bad();
    }
    for(let i=0;i<n;i++) if(l.neighbors[i].some(j=>!l.neighbors[j].includes(i))) return bad();
  }
  const keys=new Set<string>();
  for(const c of r.connections) {
    if(!c||c.kind!=="candidate"||!Number.isInteger(c.fromLayer)||!Number.isInteger(c.toLayer)||c.fromLayer<1||c.toLayer!==c.fromLayer+1||c.toLayer>r.layers.length||!validCell(c.fromCell)||!validCell(c.toCell)) return bad();
    const key=`${c.fromLayer}:${c.fromCell}:${c.toLayer}:${c.toCell}`;
    if(keys.has(key)) return bad(); keys.add(key);
  }
  if (r.geology !== undefined) validateGeology(r.geology,r);
  if (r.terrain !== undefined) validateTerrain(r.terrain,r);
  if (r.caverns !== undefined) validateCaverns(r.caverns,r);
  if (r.hydrology !== undefined) validateHydrology(r.hydrology,r);
  if (r.vertical !== undefined) validateVertical(r.vertical,r);
  if (r.environment !== undefined) validateEnvironment(r.environment,r);
  if (r.ecology !== undefined) validateEcology(r.ecology,r);
  return r;
}
