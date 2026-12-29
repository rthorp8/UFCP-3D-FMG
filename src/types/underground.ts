/** UFCP B.1: shared geographic reference and layer-local graphs. All elevations are feet. */
export interface UndergroundLayer {
  id: number;
  name: string;
  nominalDepth: number;
  /** Indexed by layer-local cell ID. The reference grid ID is the same ordinal in B.1. */
  floorDepth: number[];
  ceilingDepth: number[];
  neighbors: number[][];
}
export interface UndergroundConnection {
  fromLayer: number;
  fromCell: number;
  toLayer: number;
  toCell: number;
  /** Structural candidate, not a traversable shaft or water route. */
  kind: "candidate";
}
export interface UndergroundRegistry {
  schema: 1;
  seed: string;
  fingerprint: string;
  heightExponent: number;
  points: [number, number][];
  referenceElevation: number[];
  layers: UndergroundLayer[];
  connections: UndergroundConnection[];
  geology?: UndergroundGeology;
  terrain?: UndergroundTerrain;
  caverns?: UndergroundCaverns;
  hydrology?: UndergroundHydrology;
  vertical?: UndergroundVertical;
  environment?: UndergroundEnvironment;
  ecology?: UndergroundEcology;
}

/** Geological indices are dimensionless 0–100 proxies, not surveyed rock measurements. */
export interface GeologicalMaterial {
  id: number; name: string; family: "sedimentary" | "igneous" | "metamorphic" | "fantasy";
  color: string; hardness: number; stability: number; permeability: number; dissolution: number;
  minerals: string[]; mineralPotential: number;
}
export interface GeologicalLayer {
  id: number;
  /** Reference to the sampled column stratum, at the midpoint of the B.1 envelope. */
  stratum: number[];
  material: number[];
  formation: number[];
  hardness: number[];
  stability: number[];
  fracture: number[];
  permeability: number[];
  dissolution: number[];
  mineralPotential: number[];
}
export interface GeologicalFault {
  /** Canonical endpoints of an original grid edge. */
  a: number; b: number; strength: number;
  /** Signed relative displacement proxy in feet; not a change to the reference heightmap. */
  throwFeet: number;
}
export interface UndergroundGeology {
  schema: 1;
  reference: string;
  seed: string;
  fantasy: boolean;
  catalog: GeologicalMaterial[];
  /** Two increasing interfaces in feet below reference ground/seabed. Three rock intervals, last open-ended. */
  interfaces: [number[], number[]];
  /** Column interval materials and connected formation IDs, indexed by stratum then original grid cell. */
  columnMaterial: [number[], number[], number[]];
  columnFormation: [number[], number[], number[]];
  faults: GeologicalFault[];
  layers: GeologicalLayer[];
}

/** B.3 independent, locally refined site graphs. Terrain envelopes are not excavated voids. */
export interface UndergroundTerrainCell {
  reference: number;
  point: [number, number];
  floorDepth: number;
  ceilingDepth: number;
  stratum: number;
  material: number;
  formation: number;
  fracture: number;
  terrain: "competent" | "weak" | "soluble" | "fractured";
  basin: number;
  downhill: number;
}
export interface UndergroundTerrainEdge {
  a: number; b: number; fault: number; boundary: boolean; barrier: boolean;
  /** Elevation difference in feet per map coordinate unit, not a physical slope. */
  gradient: number;
}
export interface UndergroundTerrainLayer {
  id: number;
  cells: UndergroundTerrainCell[];
  edges: UndergroundTerrainEdge[];
  neighbors: number[][];
}
export interface UndergroundTerrain {
  schema: 1;
  reference: string;
  geologyKey: string;
  seed: string;
  layers: UndergroundTerrainLayer[];
  connections: UndergroundConnection[];
}

/** B.4 modeled natural voids. Dimensions are feet; area and volume are geometric proxies. */
export interface CavernChamber {
  state: "solid" | "open" | "collapsed";
  origin: "dissolution" | "fracture" | "mixed" | "none";
  width: number; length: number; height: number;
  volume: number; stability: number; support: "competent" | "jointed" | "weak";
  traversable: boolean; habitatPotential: boolean;
  network: number; great: boolean; manual: boolean;
}
export interface CavernPassage {
  a: number; b: number;
  origin: "dissolution" | "fracture" | "mixed";
  state: "open" | "obstructed";
  reason: "none" | "collapse" | "barrier" | "clearance" | "sealed";
  width: number; height: number;
}
export interface CavernNetwork {
  id: number; chambers: number; volume: number; great: boolean; isolated: boolean;
}
export interface CavernLayer {
  id: number; chambers: CavernChamber[]; passages: CavernPassage[];
  /** User-sealed edges, represented by canonical terrain edge endpoints. */
  sealed: [number,number][];
  networks: CavernNetwork[];
}
export interface UndergroundCaverns {
  schema: 1; reference: string; terrainKey: string; seed: string; layers: CavernLayer[];
}

/** B.5 static water budget. Distances ft, volume ft³, annual flow ft³/year. All estimates. */
export interface HydrologyConfig {
  rechargeFeet: number; catchmentArea: number; retentionDays: number;
}
export interface HydrologyOverride {
  layer: number; cell: number; rechargeFactor: number;
  /** Optional standing-water residence time for a terminal chamber. */
  retentionDays?: number; reservoir: boolean;
}
export interface HydrologyCell {
  recharge: number; aquiferRecharge: number; diffuseRecharge: number; cavernRecharge: number;
  aquifer: number; waterTable: number | null; groundwaterStorage: number;
  terrainBasin: number; basin: number; downstream: number; annualFlow: number;
  waterDepth: number; standingVolume: number; overflow: number;
  state: "rock" | "dry" | "stream" | "lake" | "reservoir" | "flooded";
  dryTraversal: boolean; habitatPotential: boolean;
}
export interface HydrologyAquifer {
  id: number; cells: number; formation: number; storage: number; annualRecharge: number;
}
export interface HydrologyBasin {
  sink: number; cells: number; annualRecharge: number; standingVolume: number; annualOverflow: number;
}
export interface HydrologyWaterway {
  from: number; to: number; annualFlow: number; discharge: number; drop: number;
  waterDepth: number; kind: "stream" | "river" | "waterfall" | "sump";
  navigable: boolean;
}
export interface HydrologyLayer {
  id: number; cells: HydrologyCell[]; aquifers: HydrologyAquifer[];
  basins: HydrologyBasin[]; waterways: HydrologyWaterway[];
}
export interface UndergroundHydrology {
  schema: 1; reference: string; cavernKey: string; seed: string; config: HydrologyConfig;
  overrides: HydrologyOverride[]; layers: HydrologyLayer[];
}

/** B.6 explicit vertical connections. Surface endpoint cell IDs refer to the original grid. */
export interface VerticalEndpoint { layer: number; cell: number }
export type VerticalKind = "entrance" | "sinkhole" | "naturalShaft" | "spring" | "constructedEntrance" | "stairway" | "constructedShaft";
export interface VerticalLinkSpec {
  a: VerticalEndpoint; b: VerticalEndpoint; kind: VerticalKind;
  width: number; height: number; open: boolean; water: boolean;
}
export interface VerticalLink extends VerticalLinkSpec {
  id: string; manual: boolean; rise: number;
  /** Annual recharge attributed to an entrance, already included in B.5 (not new water). */
  infiltration: number;
  /** Actual modeled overflow transfer in ft³/year, from source to target. */
  annualTransfer: number; source: VerticalEndpoint | null; target: VerticalEndpoint | null;
  waterKind: "none" | "drain" | "waterfall" | "spring";
  access: "closed" | "foot" | "climb" | "water-only";
}
export interface VerticalWaterCell {
  annualFlow: number; incoming: number; standingVolume: number; waterDepth: number;
  overflow: number; unresolved: number; dryTraversal: boolean; habitatPotential: boolean;
  footSurface: boolean; climbSurface: boolean; network: number;
}
export interface UndergroundVertical {
  schema: 1; reference: string; dependencyKey: string; seed: string;
  land: boolean[]; overrides: VerticalLinkSpec[]; links: VerticalLink[];
  layers: {id: number; cells: VerticalWaterCell[]}[];
  budget: {cavernRecharge: number; retainedAnnual: number; springDischarge: number; unresolvedOverflow: number; interlayerTransfer: number; attributedInfiltration: number};
}

/** B.7 static environmental proxies; not a gas, radiation or atmospheric flow simulation. */
export interface EnvironmentalConfig {
  geothermalCPerKm: number; surfaceHumidity: number; fantasyLight: boolean;
}
export interface EnvironmentalOverride {
  layer: number; cell: number; heatOffset: number; ventilation: number; light: number;
}
export type UndergroundClimate = "rock" | "flooded" | "frozen" | "cold" | "temperate-dry" | "temperate-humid" | "warm-dry" | "warm-humid" | "hot";
export type EnvironmentalHazard = "stagnant-air" | "poor-air" | "cold" | "heat" | "condensation" | "unstable-rock" | "geothermal" | "flooding";
export interface EnvironmentalCell {
  temperature: number; rockTemperature: number; waterTemperature: number | null;
  ventilation: number; surfaceAir: boolean; atmosphere: number; airQuality: number;
  humidity: number; dewPoint: number | null; condensation: boolean;
  daylight: number; fantasyLight: number; suppliedLight: number; light: number;
  climate: UndergroundClimate; region: number; hazards: EnvironmentalHazard[];
  habitatPotential: boolean;
}
export interface UndergroundEnvironment {
  schema: 1; reference: string; dependencyKey: string; seed: string;
  config: EnvironmentalConfig; surfaceTemperature: number[]; overrides: EnvironmentalOverride[];
  layers: {id: number; cells: EnvironmentalCell[]}[];
  regions: {id: number; climate: UndergroundClimate; cells: number; layers: number[]}[];
}

/** B.8 annual procedural energy budgets, not measured biomass, ore reserves or population forecasts. */
export interface EcologyPopulationProfile {
  id:string; name:string; minTemperature:number; maxTemperature:number; minAir:number;
  maxWetFraction:number; minStability:number; foodMJ:number; waterFt3:number; spaceFt2:number;
}
export interface EcologyConfig {
  organicMJPerColumn:number; daylightMJPerFt2:number; chemicalMJPerFt2:number;
  fantasy:boolean; fantasyMJPerFt2:number; profiles:EcologyPopulationProfile[];
}
export interface EcologyOverride {
  layer:number; cell:number; farmAreaFt2:number; substrateMJ:number; poweredLightMJ:number;
  provisionsMJ:number; treatedWaterFt3:number;
}
export type EcologyBiome="rock"|"barren"|"entrance"|"detrital"|"fungal"|"chemosynthetic"|"stream"|"lake"|"submerged"|"fantasy";
export type EcologyGuild="microbes"|"fungi"|"flora"|"chemosynths"|"fantasyProducers"|"detritivores"|"aquaticGrazers"|"predators";
export type EcologyHazard="food-scarcity"|"low-air"|"flooding"|"thermal-stress"|"collapse"|"spores"|"stagnant-water"|"disturbance";
export interface EcologyDeposit {id:string; reference:number; stratum:number; formation:number; material:number; mineral:string; potential:number; exposure:"buried"|"cavern";}
export interface EcologyCell {
  biome:EcologyBiome; region:number; areaFt2:number; dryAreaFt2:number;
  energy:{organic:number; daylight:number; chemical:number; fantasy:number; total:number; residual:number; respiration:number};
  guilds:Partial<Record<EcologyGuild,number>>;
  communities:string[]; // candidate assemblage IDs, not individual species counts
  foodWeb:{from:EcologyGuild; to:EcologyGuild; consumedMJ:number; producedMJ:number}[];
  resources:{kind:string; annualMJ:number}[];
  deposit:string|null;
  managed:{areaFt2:number; substrateMJ:number; poweredLightMJ:number; fungalFoodMJ:number; plantFoodMJ:number; provisionsMJ:number; treatedWaterFt3:number};
  wildFoodMJ:number; foodMJ:number; renewableWaterFt3:number;
  suitability:{profile:string; suitable:boolean; reasons:string[]; naturalCapacity:number; supportedCapacity:number}[];
  hazards:EcologyHazard[];
}
export interface UndergroundEcology {
  schema:1; reference:string; dependencyKey:string; seed:string; config:EcologyConfig; overrides:EcologyOverride[];
  layers:{id:number; cells:EcologyCell[]}[];
  communities:{id:string; guild:EcologyGuild; name:string; examples:string[]; fantasy:boolean}[];
  deposits:EcologyDeposit[]; regions:{id:number; biome:EcologyBiome; cells:number; layers:number[]}[];
  budget:{organic:number; daylight:number; chemical:number; fantasy:number; residual:number; respiration:number; wildFood:number; managedFood:number; provisions:number};
}
