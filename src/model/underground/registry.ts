import { generateEcology, editEcology, validateEcology, DEFAULT_ECOLOGY } from "./ecology";
import { generateEnvironment, editEnvironment, validateEnvironment, DEFAULT_ENVIRONMENT, surfaceClimateMatches } from "./environment";
import { generateVertical, editVertical, validateVertical } from "./vertical";
import { generateHydrology, validateHydrology, editHydrology, DEFAULT_HYDROLOGY } from "./hydrology";
import { generateCaverns, validateCaverns, editChamber, sealPassage } from "./caverns";
import { generateTerrain, validateTerrain, terrainCellAt, editTerrain } from "./terrain";
import { generateGeology, validateGeology } from "./geology";
import { Grid } from "@/model/graph/grid-generator";
import type { Burg } from "@/types/burg";
import type { CavernChamber, UndergroundRegistry, HydrologyConfig, HydrologyOverride, VerticalLinkSpec, EnvironmentalConfig, EnvironmentalOverride, EcologyConfig, EcologyOverride } from "@/types/underground";
import { DEFAULT_DEPTHS, fingerprint, generateUnderground, parseUnderground } from "./geography";

function attached(registry = pack.underground): boolean {
  return Boolean(registry && registry.points.length === grid.points.length &&
    registry.heightExponent === options.map.units.height.exponent &&
    registry.points.every(([x,y],i)=>x===grid.points[i][0] && y===grid.points[i][1]) &&
    registry.fingerprint === fingerprint(grid, options.map.units.height.exponent));
}
function associate(burg: Burg, isAttached = attached()): void {
  delete burg.undergroundCell;
  delete burg.undergroundTerrainCell;
  if (!burg.i || burg.removed || !burg.underground || !isAttached || !pack.underground?.layers.some(l=>l.id===burg.undergroundLayer)) return;
  // A packed cell is an anchor, not the underground graph's identity. Use the actual position.
  burg.undergroundCell = Grid.findCell(burg.x, burg.y);
  if(pack.underground?.terrain) burg.undergroundTerrainCell=terrainCellAt(pack.underground.terrain,burg.undergroundLayer!,burg.undergroundCell,burg.x,burg.y);
}
function reconcile(): void {
  const isAttached = attached();
  for (const burg of pack.burgs ?? []) if(burg && (burg.underground || burg.undergroundCell !== undefined || burg.undergroundTerrainCell !== undefined)) associate(burg,isAttached);
}
function generate(depths: readonly number[] = DEFAULT_DEPTHS, seed = String(options.map.seed)): UndergroundRegistry {
  const next=generateUnderground(grid,seed,options.map.units.height.exponent,depths);
  pack.underground=next;
  reconcile();
  return next;
}
function geology(fantasy = false) {
  const registry=pack.underground;
  if (!registry || !attached(registry)) throw new Error("Generate or reattach underground reference geography first");
  const result=generateGeology(registry,grid,fantasy);
  validateGeology(result,registry,grid);
  registry.geology=result;
  delete registry.ecology; delete registry.environment; delete registry.vertical; delete registry.hydrology; delete registry.caverns;
  delete registry.terrain; // replacing the geological substrate invalidates derived terrain
  reconcile();
  return result;
}
function terrain() {
  const registry=pack.underground;
  if(!registry||!attached(registry))throw new Error("Generate or reattach underground reference geography first");
  const result=generateTerrain(registry,grid);
  validateTerrain(result,registry);
  registry.terrain=result;delete registry.ecology; delete registry.environment; delete registry.vertical; delete registry.hydrology; delete registry.caverns;reconcile();return result;
}
function terrainEdit(layer:number,cell:number,floor:number,ceiling:number) {
  const registry=pack.underground;
  if(!registry||!attached(registry))throw new Error("Underground reference is detached");
  editTerrain(registry,layer,cell,floor,ceiling);
  delete registry.ecology; delete registry.environment; delete registry.vertical; delete registry.hydrology; delete registry.caverns;
}
function caverns() {
  const r=pack.underground;if(!r||!attached(r))throw new Error("Underground reference is detached");
  const next=generateCaverns(r);validateCaverns(next,r);r.caverns=next;delete r.ecology; delete r.environment; delete r.vertical; delete r.hydrology;return next;
}
function chamberEdit(layer:number,cell:number,state:CavernChamber["state"],width:number,length:number,height:number) {
  const r=pack.underground;if(!r||!attached(r))throw new Error("Underground reference is detached");editChamber(r,layer,cell,state,width,length,height);delete r.ecology; delete r.environment; delete r.vertical; delete r.hydrology;
}
function passageSeal(layer:number,a:number,b:number,sealed:boolean) {
  const r=pack.underground;if(!r||!attached(r))throw new Error("Underground reference is detached");sealPassage(r,layer,a,b,sealed);delete r.ecology; delete r.environment; delete r.vertical; delete r.hydrology;
}
function hydrology(config:HydrologyConfig=DEFAULT_HYDROLOGY) {
  const r=pack.underground;if(!r||!attached(r))throw new Error("Underground reference is detached");
  const next=generateHydrology(r,config);validateHydrology(next,r);r.hydrology=next;delete r.ecology; delete r.environment; delete r.vertical;return next;
}
function hydrologyEdit(override:HydrologyOverride) {
  const r=pack.underground;if(!r||!attached(r))throw new Error("Underground reference is detached");
  const next=editHydrology(r,override);validateHydrology(next,r);r.hydrology=next;delete r.ecology; delete r.environment; delete r.vertical;return next;
}
function vertical() {
  const r=pack.underground;if(!r||!attached(r))throw new Error("Underground reference is detached");
  const next=generateVertical(r,Array.from(grid.cells.h,h=>h>=20));validateVertical(next,r);r.vertical=next;delete r.ecology; delete r.environment;return next;
}
function verticalEdit(spec:VerticalLinkSpec) {
  const r=pack.underground;if(!r||!attached(r))throw new Error("Underground reference is detached");
  const next=editVertical(r,spec);validateVertical(next,r);r.vertical=next;delete r.ecology; delete r.environment;return next;
}
function environment(config:EnvironmentalConfig=DEFAULT_ENVIRONMENT) {
  const r=pack.underground;if(!r||!attached(r))throw new Error("Underground reference is detached");
  const next=generateEnvironment(r,grid.cells.temp,config);validateEnvironment(next,r);r.environment=next;delete r.ecology;return next;
}
function environmentEdit(override:EnvironmentalOverride) {
  const r=pack.underground;if(!r||!attached(r)||!r.environment)throw new Error("Generate attached underground environment first");
  if(!surfaceClimateMatches(r.environment,grid.cells.temp))throw new Error("Surface climate changed; regenerate environment first");
  const next=editEnvironment(r,override);validateEnvironment(next,r);r.environment=next;delete r.ecology;return next;
}
function environmentCurrent(){return Boolean(pack.underground?.environment&&attached()&&surfaceClimateMatches(pack.underground.environment,grid.cells.temp));}
function ecology(config:EcologyConfig=DEFAULT_ECOLOGY) {
  const r=pack.underground;if(!r||!environmentCurrent())throw new Error("Generate or refresh underground environment first");
  const next=generateEcology(r,config);validateEcology(next,r);r.ecology=next;return next;
}
function ecologyEdit(override:EcologyOverride) {
  const r=pack.underground;if(!r||!ecologyCurrent())throw new Error("Generate or refresh underground ecology first");
  const next=editEcology(r,override);validateEcology(next,r);r.ecology=next;return next;
}
function ecologyCurrent(){return Boolean(pack.underground?.ecology&&environmentCurrent());}
function adopt(registry: UndergroundRegistry | undefined): void {
  pack.underground=registry;
  reconcile();
}
function restore(raw: string | undefined): void { adopt(parseUnderground(raw)); }
export const Underground = { generate, geology, terrain, terrainEdit, caverns, chamberEdit, passageSeal, hydrology, hydrologyEdit, vertical, verticalEdit, environment, environmentEdit, environmentCurrent, ecology, ecologyEdit, ecologyCurrent, restore, adopt, attached, associate, reconcile };
