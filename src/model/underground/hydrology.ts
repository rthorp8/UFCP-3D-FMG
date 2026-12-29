import type { HydrologyConfig, HydrologyOverride, HydrologyCell, HydrologyLayer, HydrologyWaterway, UndergroundHydrology, UndergroundRegistry } from "@/types/underground";

// Static procedural water budget. No surface extraction, hydraulic solver, or vertical flow is implied.
export const DEFAULT_HYDROLOGY: HydrologyConfig = {rechargeFeet:.6, catchmentArea:20_000_000, retentionDays:3};
const YEAR_SECONDS=365*86400;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
function hash(s:string):number {let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return (h^(h>>>16))>>>0;}
const sample=(s:string)=>hash(s)/4294967296;
export function hydrologyCavernKey(r:UndergroundRegistry):string {return hash(JSON.stringify(r.caverns)??"").toString(16);}
function validConfig(c:HydrologyConfig):boolean {return !!c&&Number.isFinite(c.rechargeFeet)&&c.rechargeFeet>=0&&c.rechargeFeet<=20&&Number.isFinite(c.catchmentArea)&&c.catchmentArea>=1&&c.catchmentArea<=1e10&&Number.isFinite(c.retentionDays)&&c.retentionDays>=0&&c.retentionDays<=3650;}
function validOverrides(r:UndergroundRegistry, overrides:HydrologyOverride[]):boolean {
  if(!Array.isArray(overrides)||overrides.length>r.terrain!.layers.reduce((n,l)=>n+l.cells.length,0))return false;
  let previousLayer=0,previousCell=-1;
  for(const o of overrides){if(!o||!Number.isInteger(o.layer)||!Number.isInteger(o.cell)||!r.terrain!.layers[o.layer-1]?.cells[o.cell]||!Number.isFinite(o.rechargeFactor)||o.rechargeFactor<0||o.rechargeFactor>5||typeof o.reservoir!=="boolean"||(o.retentionDays!==undefined&&(!Number.isFinite(o.retentionDays)||o.retentionDays<0||o.retentionDays>3650))||(o.layer<previousLayer||(o.layer===previousLayer&&o.cell<=previousCell)))return false;previousLayer=o.layer;previousCell=o.cell;}
  return true;
}
export function generateHydrology(r:UndergroundRegistry,config:HydrologyConfig=DEFAULT_HYDROLOGY,seed=`${r.seed}:hydrology-v1`,overrides:HydrologyOverride[]=[]):UndergroundHydrology {
  if(!r.geology||!r.terrain||!r.caverns)throw new Error("Generate geology, terrain and caverns first");
  if(!validConfig(config)||typeof seed!=="string"||!validOverrides(r,overrides))throw new Error("Invalid hydrology configuration or site overrides");
  const cfg={rechargeFeet:config.rechargeFeet,catchmentArea:config.catchmentArea,retentionDays:config.retentionDays};
  const overrideMap=new Map(overrides.map(o=>[`${o.layer}:${o.cell}`,o]));
  // A reference column receives a single recharge budget, apportioned across levels, then local subdivisions.
  const weights=r.layers.map(l=>1/(1+l.nominalDepth/900)**1.4),totalWeight=weights.reduce((s,v)=>s+v,0);
  const layers:HydrologyLayer[]=r.terrain.layers.map((mesh,k)=>{
    const cave=r.caverns!.layers[k],n=mesh.cells.length,counts=Array(r.points.length).fill(0) as number[];
    for(const c of mesh.cells)counts[c.reference]++;
    const floors=mesh.cells.map(c=>r.referenceElevation[c.reference]-c.floorDepth);
    const permeability=mesh.cells.map(c=>clamp(r.geology!.catalog[c.material-1].permeability+c.fracture*.25,0,100));
    const effectiveArea=mesh.cells.map(c=>cfg.catchmentArea/counts[c.reference]);
    const cells:HydrologyCell[]=mesh.cells.map((c,i)=>{
      const ch=cave.chambers[i],o=overrideMap.get(`${mesh.id}:${i}`),p=permeability[i];
      const recharge=cfg.rechargeFeet*effectiveArea[i]*weights[k]/totalWeight*(.65+.7*sample(`${seed}:column:${c.reference}`))*(p/100)*(o?.rechargeFactor??1);
      const caveShare=ch.state==="open"?clamp(.25+c.fracture*.003+r.geology!.catalog[c.material-1].dissolution*.004,0,.85):0;
      const cavernRecharge=recharge*caveShare;
      return {recharge,aquiferRecharge:p>=25?recharge-cavernRecharge:0,diffuseRecharge:p<25?recharge-cavernRecharge:0,cavernRecharge,aquifer:-1,waterTable:null,groundwaterStorage:0,terrainBasin:c.basin,basin:-1,downstream:-1,annualFlow:0,waterDepth:0,standingVolume:0,overflow:0,state:ch.state==="open"?"dry":"rock",dryTraversal:ch.traversable,habitatPotential:false};
    });
    // Formation-contiguous aquifer candidates. Surrounding rock storage, distinct from open chamber water.
    const waterAdj=Array.from({length:n},()=>[] as number[]);
    for(const e of mesh.edges)if(!e.barrier&&mesh.cells[e.a].formation===mesh.cells[e.b].formation&&permeability[e.a]>=25&&permeability[e.b]>=25){waterAdj[e.a].push(e.b);waterAdj[e.b].push(e.a);}
    const aquifers:HydrologyLayer["aquifers"]=[];
    for(let i=0;i<n;i++){
      if(permeability[i]<25||cells[i].aquifer!==-1)continue;
      const queue=[i];cells[i].aquifer=i;let storage=0,annualRecharge=0;
      for(let j=0;j<queue.length;j++){
        const at=queue[j],c=mesh.cells[at],v=cells[at],thickness=c.floorDepth-c.ceilingDepth;
        const porosity=clamp(permeability[at]*.0025,.02,.25),capacity=Math.max(0,effectiveArea[at]*thickness*porosity-cave.chambers[at].volume*porosity);
        const saturation=capacity>0?clamp(v.aquiferRecharge*10/capacity,0,1):0;
        v.groundwaterStorage=capacity*saturation;v.waterTable=saturation>0?floors[at]+thickness*saturation:null;
        storage+=v.groundwaterStorage;annualRecharge+=v.aquiferRecharge;
        for(const to of waterAdj[at])if(cells[to].aquifer===-1){cells[to].aquifer=i;queue.push(to);}
      }
      aquifers.push({id:i,cells:queue.length,formation:mesh.cells[i].formation,storage,annualRecharge});
    }
    // Only existing open natural passages transmit cave water. Strict descent forms an acyclic graph.
    const outgoing=Array.from({length:n},()=>undefined as typeof cave.passages[number]|undefined);
    for(const p of cave.passages){if(p.state!=="open")continue;const a=floors[p.a]>floors[p.b]?p.a:p.b,b=a===p.a?p.b:p.a;
      const drop=floors[a]-floors[b];if(drop<=.01)continue;
      const old=cells[a].downstream;if(old===-1||floors[b]<floors[old]||(floors[b]===floors[old]&&b<old)){cells[a].downstream=b;outgoing[a]=p;}
    }
    const order=mesh.cells.map((_,i)=>i).filter(i=>cave.chambers[i].state==="open").sort((a,b)=>floors[b]-floors[a]||a-b);
    for(const i of order){const v=cells[i];v.annualFlow+=v.cavernRecharge;if(v.downstream>=0)cells[v.downstream].annualFlow+=v.annualFlow;}
    const basins:HydrologyLayer["basins"]=[], basinMap=new Map<number,HydrologyLayer["basins"][number]>();
    for(let j=order.length-1;j>=0;j--){const i=order[j],v=cells[i];v.basin=v.downstream<0?i:cells[v.downstream].basin;if(v.downstream<0){const b={sink:i,cells:0,annualRecharge:0,standingVolume:0,annualOverflow:0};basinMap.set(i,b);basins.push(b);}}
    for(const i of order){
      const v=cells[i],ch=cave.chambers[i],o=overrideMap.get(`${mesh.id}:${i}`),p=outgoing[i];
      if((o?.reservoir||o?.retentionDays!==undefined)&&v.downstream!==-1)throw new Error("Retention and reservoir edits require a terminal open chamber");
      const basin=basinMap.get(v.basin)!;basin.cells++;basin.annualRecharge+=v.cavernRecharge;
      if(v.downstream<0){
        const years=(o?.retentionDays??cfg.retentionDays)/365,requested=v.annualFlow*years;
        v.standingVolume=Math.min(ch.volume,requested);v.overflow=years>0?Math.max(0,v.annualFlow-v.standingVolume/years):v.annualFlow;
        v.waterDepth=ch.volume>0?ch.height*v.standingVolume/ch.volume:0;
        if(v.standingVolume>0)v.state=v.waterDepth>=ch.height-1e-8?"flooded":o?.reservoir?"reservoir":"lake";
        basin.standingVolume=v.standingVolume;basin.annualOverflow=v.overflow;
      }else if(p&&v.annualFlow>0){
        // Approximate channel depth using a rectangular cross-section and fixed proxy velocity (0.25 ft/s).
        v.waterDepth=Math.min(ch.height,p.height,v.annualFlow/YEAR_SECONDS/(Math.max(1,p.width*.5)*.25));
        v.state=v.waterDepth>=ch.height-1e-8?"flooded":"stream";
      }
      v.dryTraversal=ch.traversable&&ch.height-v.waterDepth>=4&&v.waterDepth<1;
      v.habitatPotential=ch.habitatPotential&&v.waterDepth<1&&v.dryTraversal&&(v.cavernRecharge>0||v.annualFlow>0||v.groundwaterStorage>0);
    }
    for(const [i,c] of cave.chambers.entries()){const o=overrideMap.get(`${mesh.id}:${i}`);if(c.state!=="open"&&(o?.reservoir||o?.retentionDays!==undefined))throw new Error("Retention and reservoir edits require a terminal open chamber");}
    const waterways:HydrologyWaterway[]=[];
    for(const i of order){const v=cells[i],p=outgoing[i];if(!p||v.annualFlow<=0)continue;const to=v.downstream,w=cells[to],drop=floors[i]-floors[to],discharge=v.annualFlow/YEAR_SECONDS;
      const depth=Math.min(p.height,v.waterDepth),kind=depth>=p.height-1e-8||v.state==="flooded"||w.state==="flooded"?"sump":drop>=12?"waterfall":discharge>=.1?"river":"stream";
      waterways.push({from:i,to,annualFlow:v.annualFlow,discharge,drop,waterDepth:depth,kind,navigable:kind!=="sump"&&kind!=="waterfall"&&drop<=3&&p.width>=6&&depth>=2&&p.height-depth>=4&&w.waterDepth>=2&&cave.chambers[to].height-w.waterDepth>=4});
    }
    basins.sort((a,b)=>a.sink-b.sink);waterways.sort((a,b)=>a.from-b.from);
    return {id:mesh.id,cells,aquifers,basins,waterways};
  });
  return {schema:1,reference:r.fingerprint,cavernKey:hydrologyCavernKey(r),seed,config:cfg,overrides:overrides.map(o=>({layer:o.layer,cell:o.cell,rechargeFactor:o.rechargeFactor,...(o.retentionDays===undefined?{}:{retentionDays:o.retentionDays}),reservoir:o.reservoir})),layers};
}
export function editHydrology(r:UndergroundRegistry,override:HydrologyOverride):UndergroundHydrology {
  const h=r.hydrology;if(!h)throw new Error("Generate hydrology first");
  const overrides=h.overrides.filter(o=>o.layer!==override.layer||o.cell!==override.cell);overrides.push(override);overrides.sort((a,b)=>a.layer-b.layer||a.cell-b.cell);
  return generateHydrology(r,h.config,h.seed,overrides);
}
export function validateHydrology(h:UndergroundHydrology,r:UndergroundRegistry):void {
  if(!h||h.schema!==1||h.reference!==r.fingerprint||!r.caverns||h.cavernKey!==hydrologyCavernKey(r))throw new Error("Invalid or stale UFCP hydrology registry");
  const expected=generateHydrology(r,h.config,h.seed,h.overrides);
  if(JSON.stringify(expected)!==JSON.stringify(h))throw new Error("Invalid UFCP hydrology data or derived water budget");
}
