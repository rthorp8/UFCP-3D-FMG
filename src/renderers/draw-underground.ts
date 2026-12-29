import { endpointPoint } from "@/model/underground/vertical";
import { getBurgVerticalView } from "@/model/political/burg-environment";
import { Underground } from "@/model/underground/registry";
import type { GeologicalLayer } from "@/types/underground";
import type { Layer } from "./layer";
export const GEOLOGY_VIEWS = ["envelope","material","formation","hardness","stability","fracture","permeability","dissolution","mineralPotential","terrainGraph","floor","ceiling","substrate","gradient","basin","caverns","cavernNetworks","cavernHabitat","hydrology","aquifers","waterTable","waterBasins","waterNavigation","waterHabitat","verticalConnections","verticalWater","verticalAccess","environmentTemperature","environmentAir","environmentHumidity","environmentLight","environmentHazards","environmentRegions","environmentHabitat","ecologyBiome","ecologyProductivity","ecologyMinerals","ecologyCapacity","ecologyHazards","ecologyManaged"] as const;
export type GeologyView = (typeof GEOLOGY_VIEWS)[number];
let geologyView:GeologyView="material";
export function getGeologyView(){return geologyView;}
export function setGeologyView(view:string){if(GEOLOGY_VIEWS.includes(view as GeologyView))geologyView=view as GeologyView;}
export const TERRAIN_VIEWS=["terrainGraph","floor","ceiling","substrate","gradient","basin"] as const;
export const HYDROLOGY_VIEWS=["hydrology","aquifers","waterTable","waterBasins","waterNavigation","waterHabitat"] as const;
export const isHydrologyView=(mode:string)=>HYDROLOGY_VIEWS.some(v=>v===mode);
export const VERTICAL_VIEWS=["verticalConnections","verticalWater","verticalAccess"] as const;
export const isVerticalView=(mode:string)=>VERTICAL_VIEWS.some(v=>v===mode);
export const ENVIRONMENT_VIEWS=["environmentTemperature","environmentAir","environmentHumidity","environmentLight","environmentHazards","environmentRegions","environmentHabitat"] as const;
export const isEnvironmentView=(mode:string)=>ENVIRONMENT_VIEWS.some(v=>v===mode);
export const ECOLOGY_VIEWS=["ecologyBiome","ecologyProductivity","ecologyMinerals","ecologyCapacity","ecologyHazards","ecologyManaged"] as const;
export const isEcologyView=(mode:string)=>ECOLOGY_VIEWS.some(v=>v===mode);
export const ECOLOGY_COLORS={rock:"#77757b",barren:"#ad9885",entrance:"#9acb77",detrital:"#a27b54",fungal:"#c899c6",chemosynthetic:"#e1ad55",stream:"#65bdce",lake:"#477eb8",submerged:"#334a87",fantasy:"#a07be1"};
export function ecologyColor(c:import("@/types/underground").EcologyCell,mode:string){
  if(mode==="ecologyMinerals")return c.deposit?"#e0b158":"#77757b";
  if(c.biome==="rock")return ECOLOGY_COLORS.rock;
  switch(mode){case "ecologyProductivity":return c.energy.residual>1000?"#4e9f79":c.energy.residual>100?"#9acb77":c.energy.residual>0?"#d7bd80":"#ad9885";case "ecologyCapacity":return c.suitability.some(p=>p.supportedCapacity>0)?"#4e9f79":c.suitability.some(p=>p.suitable)?"#d7bd80":"#b86d69";case "ecologyHazards":return c.hazards.length?"#b86d69":"#4e9f79";case "ecologyManaged":return c.managed.fungalFoodMJ+c.managed.plantFoodMJ>0?"#4e9f79":c.managed.areaFt2>0||c.managed.provisionsMJ>0?"#d7bd80":"#ad9885";default:return ECOLOGY_COLORS[c.biome];}
}
export const ENVIRONMENT_SCALE=["#344d98","#6aabcc","#c8d4a0","#d6a060","#b84948"];
export const ENVIRONMENT_COLORS={rock:"#77757b",flooded:"#344886",good:"#59ac89",poor:"#c86457",dark:"#4d465a",light:"#e9ca78"};
export function environmentColor(c:import("@/types/underground").EnvironmentalCell,mode:string):string {
  if(c.climate==="rock")return ENVIRONMENT_COLORS.rock;if(c.climate==="flooded")return ENVIRONMENT_COLORS.flooded;
  const band=(n:number)=>ENVIRONMENT_SCALE[Math.min(4,Math.max(0,Math.floor(n/20)))];
  switch(mode){case "environmentTemperature":return ENVIRONMENT_SCALE[c.temperature<0?0:c.temperature<10?1:c.temperature<24?2:c.temperature<=35?3:4];case "environmentAir":return band(100-c.airQuality);case "environmentHumidity":return band(c.humidity);case "environmentLight":return c.light===0?ENVIRONMENT_COLORS.dark:c.light<10?"#8f789c":ENVIRONMENT_COLORS.light;case "environmentHazards":return c.hazards.length?ENVIRONMENT_COLORS.poor:ENVIRONMENT_COLORS.good;case "environmentRegions":return `hsl(${Math.floor(c.region*137.508%360/10)*10},60%,60%)`;default:return c.habitatPotential?ENVIRONMENT_COLORS.good:ENVIRONMENT_COLORS.rock;}
}
export const VERTICAL_COLORS={entrance:"#e4bd6e",sinkhole:"#df9960",naturalShaft:"#bf99d6",spring:"#6dd0e1",constructedEntrance:"#8bd6ae",stairway:"#8bd6ae",constructedShaft:"#8bd6ae",closed:"#a16d71",foot:"#61bd92",climb:"#e5bc72",water:"#68c5e5",isolated:"#85818a"};
export const WATER_COLORS={rock:"#727177",dry:"#d8ba85",stream:"#56b8cc",lake:"#397dc6",reservoir:"#8868c6",flooded:"#283f92",river:"#237cbb",waterfall:"#a3e9f7",sump:"#bd6b9d",navigable:"#47caa2",habitat:"#69b99a"};
export const WATER_SCALE=["#e4ecf0","#b5d8e6","#76b5d7","#4387b9","#315286"];
export const CAVERN_VIEWS=["caverns","cavernNetworks","cavernHabitat"] as const;
export const isCavernView=(mode:string)=>CAVERN_VIEWS.some(v=>v===mode);
export const CAVERN_COLORS={solid:"#68656a",open:"#e2c17e",collapsed:"#b65a58",great:"#f5e5b2",passage:"#d1ab68",obstruction:"#d46c68",habitat:"#69b99a"};
export const TERRAIN_COLORS={competent:"#8c959b",weak:"#ad8057",soluble:"#d6cda2",fractured:"#b55e65"};
export const isTerrainView=(mode:string)=>TERRAIN_VIEWS.some(v=>v===mode);
let terrainSelection:{registry:unknown;layer:number;cell:number}|undefined;
export function selectTerrainSite(registry:unknown,layer:number,cell:number){terrainSelection={registry,layer,cell};}
export function clearTerrainSelection(){terrainSelection=undefined;}
export const GEOLOGY_SCALE=["#f1e5bb","#d8af70","#bd784c","#8b4a62","#4b315b"];

/** A diagnostic plan view of layer envelopes and structural candidates, not a cave map. */
export function drawUnderground(layer: Layer): void {
  const group=layer.getEl();
  group.replaceChildren();
  const r=pack.underground;
  if(!r || !Underground.attached()) return;
  const view=getBurgVerticalView();
  const selected=r.layers.find(l=>String(l.id)===view) ?? (/^\d+$/.test(view) ? undefined : r.layers[0]);
  if(!selected) return;
  if(isEcologyView(geologyView)){
    const mesh=r.terrain?.layers[selected.id-1],env=r.ecology?.layers[selected.id-1];
    if(!mesh||!env||!Underground.ecologyCurrent()){group.setAttribute("aria-label","Generate or refresh underground ecology first");return;}
    const paths=new Map<string,string>(),step=Math.max(1,Math.ceil(mesh.cells.length/12000));
    for(let i=0;i<mesh.cells.length;i+=step){const [x,y]=mesh.cells[i].point,color=ecologyColor(env.cells[i],geologyView);paths.set(color,(paths.get(color)??"")+`M${x.toFixed(2)} ${y.toFixed(2)}h.01`);}
    for(const [color,d] of paths){const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d",d);path.setAttribute("fill","none");path.setAttribute("stroke",color);path.setAttribute("stroke-width","5");path.setAttribute("stroke-linecap","round");path.setAttribute("vector-effect","non-scaling-stroke");group.append(path);}
    if(terrainSelection&&terrainSelection.registry===r.terrain&&terrainSelection.layer===selected.id){const c=mesh.cells[terrainSelection.cell];if(c){const marker=document.createElementNS("http://www.w3.org/2000/svg","circle");marker.setAttribute("cx",String(c.point[0]));marker.setAttribute("cy",String(c.point[1]));marker.setAttribute("r","4");marker.setAttribute("fill","none");marker.setAttribute("stroke","#05e3f1");marker.setAttribute("stroke-width","2");marker.setAttribute("vector-effect","non-scaling-stroke");group.append(marker);}}
    group.setAttribute("aria-label",`${selected.name}: ${geologyView} modeled ecology${step>1?" (sampled)":""}`);return;
  }
  if(isEnvironmentView(geologyView)){
    const mesh=r.terrain?.layers[selected.id-1],env=r.environment?.layers[selected.id-1];
    if(!mesh||!env||!Underground.environmentCurrent()){group.setAttribute("aria-label","Generate or refresh underground environment first");return;}
    const paths=new Map<string,string>(),step=Math.max(1,Math.ceil(mesh.cells.length/12000));
    for(let i=0;i<mesh.cells.length;i+=step){const [x,y]=mesh.cells[i].point,color=environmentColor(env.cells[i],geologyView);paths.set(color,(paths.get(color)??"")+`M${x.toFixed(2)} ${y.toFixed(2)}h.01`);}
    for(const [color,d] of paths){const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d",d);path.setAttribute("fill","none");path.setAttribute("stroke",color);path.setAttribute("stroke-width","5");path.setAttribute("stroke-linecap","round");path.setAttribute("vector-effect","non-scaling-stroke");group.append(path);}
    if(terrainSelection&&terrainSelection.registry===r.terrain&&terrainSelection.layer===selected.id){const c=mesh.cells[terrainSelection.cell];if(c){const marker=document.createElementNS("http://www.w3.org/2000/svg","circle");marker.setAttribute("cx",String(c.point[0]));marker.setAttribute("cy",String(c.point[1]));marker.setAttribute("r","4");marker.setAttribute("fill","none");marker.setAttribute("stroke","#05e3f1");marker.setAttribute("stroke-width","2");marker.setAttribute("vector-effect","non-scaling-stroke");group.append(marker);}}
    group.setAttribute("aria-label",`${selected.name}: ${geologyView} modeled environment${step>1?" (sampled)":""}`);return;
  }
  if(isVerticalView(geologyView)){
    const mesh=r.terrain?.layers[selected.id-1],v=r.vertical;
    if(!mesh||!v){group.setAttribute("aria-label","Generate vertical geography first");return;}
    const step=Math.max(1,Math.ceil(mesh.cells.length/12000)), paths=new Map<string,string>(),fmt=(n:number)=>n.toFixed(2);
    const add=(color:string,width:number,d:string)=>{const key=`${color}|${width}`;paths.set(key,(paths.get(key)??"")+d);};
    const layer=v.layers[selected.id-1];
    for(let i=0;i<mesh.cells.length;i+=step){const c=layer.cells[i],p=mesh.cells[i].point;if(r.caverns!.layers[selected.id-1].chambers[i].state!=="open")continue;
      const color=geologyView==="verticalAccess"?c.footSurface?VERTICAL_COLORS.foot:c.climbSurface?VERTICAL_COLORS.climb:VERTICAL_COLORS.isolated:geologyView==="verticalWater"?c.waterDepth>0?VERTICAL_COLORS.water:VERTICAL_COLORS.isolated:VERTICAL_COLORS.isolated;
      add(color,4,`M${fmt(p[0])} ${fmt(p[1])}h.01`);}
    for(const l of v.links){if(l.a.layer!==selected.id&&l.b.layer!==selected.id)continue;const a=endpointPoint(r,l.a),b=endpointPoint(r,l.b);const p=l.a.layer===selected.id?a:b;
      if(geologyView==="verticalWater"&&!l.annualTransfer&&!l.infiltration)continue;
      const color=!l.open?VERTICAL_COLORS.closed:geologyView==="verticalWater"?VERTICAL_COLORS.water:geologyView==="verticalAccess"?l.access==="foot"?VERTICAL_COLORS.foot:l.access==="climb"?VERTICAL_COLORS.climb:l.access==="water-only"?VERTICAL_COLORS.water:VERTICAL_COLORS.closed:VERTICAL_COLORS[l.kind];
      add(color,2,`M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}`);add(color,9,`M${fmt(p[0])} ${fmt(p[1])}h.01`);}
    for(const [k,d] of paths){const [color,width]=k.split("|"),path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d",d);path.setAttribute("fill","none");path.setAttribute("stroke",color);path.setAttribute("stroke-width",width);path.setAttribute("stroke-linecap","round");path.setAttribute("vector-effect","non-scaling-stroke");group.append(path);}
    group.setAttribute("aria-label",`${selected.name}: ${geologyView} modeled vertical geography`);return;
  }
  if(isHydrologyView(geologyView)){
    const mesh=r.terrain?.layers[selected.id-1], water=r.hydrology?.layers[selected.id-1];
    if(!mesh||!water){group.setAttribute("aria-label","Generate underground hydrology first");return;}
    const step=Math.max(1,Math.ceil(mesh.cells.length/12000)),fmt=(v:number)=>v.toFixed(2),groups=new Map<string,string>();
    const add=(d:string,color:string,width:string)=>{if(!d)return;const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d",d);path.setAttribute("fill","none");path.setAttribute("stroke",color);path.setAttribute("stroke-width",width);path.setAttribute("stroke-linecap","round");path.setAttribute("vector-effect","non-scaling-stroke");group.append(path);};
    const append=(key:string,d:string)=>groups.set(key,(groups.get(key)??"")+d);
    let lo=Infinity,hi=-Infinity;for(const c of water.cells)if(c.waterTable!==null){lo=Math.min(lo,c.waterTable);hi=Math.max(hi,c.waterTable);}
    if(!["aquifers","waterTable"].includes(geologyView))for(const w of water.waterways){if(w.from%step||w.to%step)continue;const a=mesh.cells[w.from].point,b=mesh.cells[w.to].point;const color=geologyView==="waterNavigation"?(w.navigable?WATER_COLORS.navigable:"#9b9493"):WATER_COLORS[w.kind];
      append(`${color}|${w.navigable?"3":"1.5"}`,`M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}`);
    }
    for(const [k,d] of groups){const [color,width]=k.split("|");add(d,color,width);}groups.clear();
    const hue=(id:number)=>`hsl(${Math.floor(id*137.508%360/10)*10},60%,60%)`;
    for(let i=0;i<mesh.cells.length;i+=step){const c=water.cells[i],p=mesh.cells[i].point;
      const color=geologyView==="aquifers"?c.aquifer<0?WATER_COLORS.rock:hue(c.aquifer):geologyView==="waterTable"?c.waterTable===null?WATER_COLORS.rock:WATER_SCALE[Math.min(4,Math.floor(5*(c.waterTable-lo)/(hi-lo||1)))]:geologyView==="waterBasins"?c.basin<0?WATER_COLORS.rock:hue(c.basin):geologyView==="waterHabitat"&&c.habitatPotential?WATER_COLORS.habitat:WATER_COLORS[c.state];
      append(`${color}|${["lake","reservoir","flooded"].includes(c.state)&&!["aquifers","waterTable","waterBasins"].includes(geologyView)?"7":"4"}`,`M${fmt(p[0])} ${fmt(p[1])}h.01`);
    }
    for(const [k,d] of groups){const [color,width]=k.split("|");add(d,color,width);}
    if(terrainSelection&&terrainSelection.registry===r.terrain&&terrainSelection.layer===selected.id){const c=mesh.cells[terrainSelection.cell];if(c){const marker=document.createElementNS("http://www.w3.org/2000/svg","circle");marker.setAttribute("cx",String(c.point[0]));marker.setAttribute("cy",String(c.point[1]));marker.setAttribute("r","4");marker.setAttribute("fill","none");marker.setAttribute("stroke","#05e3f1");marker.setAttribute("stroke-width","2");marker.setAttribute("vector-effect","non-scaling-stroke");group.append(marker);}}
    group.setAttribute("aria-label",`${selected.name}: ${geologyView} modeled groundwater and cave water${step>1?" (sampled)":""}`);return;
  }
  if(isCavernView(geologyView)){
    const mesh=r.terrain?.layers[selected.id-1], cave=r.caverns?.layers[selected.id-1];
    if(!mesh||!cave){group.setAttribute("aria-label","Generate natural caverns first");return;}
    const step=Math.max(1,Math.ceil(mesh.cells.length/12000)),fmt=(v:number)=>v.toFixed(2),groups=new Map<string,string>();
    const add=(d:string,color:string,width:string)=>{if(!d)return;const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d",d);path.setAttribute("fill","none");path.setAttribute("stroke",color);path.setAttribute("stroke-width",width);path.setAttribute("stroke-linecap","round");path.setAttribute("vector-effect","non-scaling-stroke");group.append(path);};
    let open="",blocked="";for(const p of cave.passages){if(p.a%step||p.b%step)continue;const a=mesh.cells[p.a].point,b=mesh.cells[p.b].point,d=`M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}`;if(p.state==="open")open+=d;else blocked+=d;}
    add(open,CAVERN_COLORS.passage,"1.5");add(blocked,CAVERN_COLORS.obstruction,"1");
    for(let i=0;i<mesh.cells.length;i+=step){const c=cave.chambers[i],p=mesh.cells[i].point;const color=c.state!=="open"?CAVERN_COLORS[c.state]:geologyView==="cavernNetworks"?`hsl(${Math.floor(c.network*137.508%360/10)*10},60%,62%)`:geologyView==="cavernHabitat"&&c.habitatPotential?CAVERN_COLORS.habitat:c.great?CAVERN_COLORS.great:CAVERN_COLORS.open;const k=`${color}|${c.state==="solid"?"2":c.great?"8":"5"}`;groups.set(k,(groups.get(k)??"")+`M${fmt(p[0])} ${fmt(p[1])}h.01`);}
    for(const [k,d] of groups){const [color,width]=k.split("|");add(d,color,width);}
    if(terrainSelection&&terrainSelection.registry===r.terrain&&terrainSelection.layer===selected.id){const c=mesh.cells[terrainSelection.cell];if(c){const marker=document.createElementNS("http://www.w3.org/2000/svg","circle");marker.setAttribute("cx",String(c.point[0]));marker.setAttribute("cy",String(c.point[1]));marker.setAttribute("r","4");marker.setAttribute("fill","none");marker.setAttribute("stroke","#05e3f1");marker.setAttribute("stroke-width","2");marker.setAttribute("vector-effect","non-scaling-stroke");group.append(marker);}}
    group.setAttribute("aria-label",`${selected.name}: ${geologyView} modeled natural chambers and passages${step>1?" (sampled)":""}`);return;
  }
  if(isTerrainView(geologyView)){
    const mesh=r.terrain?.layers.find(l=>l.id===selected.id);
    if(!mesh){group.setAttribute("aria-label","Generate underground terrain to use this view");return;}
    const step=Math.max(1,Math.ceil(mesh.cells.length/12000)), modes=geologyView;
    const values=mesh.cells.map(c=>modes==="ceiling"?r.referenceElevation[c.reference]-c.ceilingDepth:r.referenceElevation[c.reference]-c.floorDepth);
    let lo=Infinity,hi=-Infinity;for(const v of values){lo=Math.min(lo,v);hi=Math.max(hi,v);}
    const maxGradient=Array(mesh.cells.length).fill(0) as number[];
    for(const e of mesh.edges){maxGradient[e.a]=Math.max(maxGradient[e.a],e.gradient);maxGradient[e.b]=Math.max(maxGradient[e.b],e.gradient);}
    let maxG=0;for(const v of maxGradient)maxG=Math.max(maxG,v);
    const fmt=(v:number)=>v.toFixed(2), groups=new Map<string,string>();
    const add=(d:string,color:string,width:string)=>{if(!d)return;const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d",d);path.setAttribute("fill","none");path.setAttribute("stroke",color);path.setAttribute("stroke-width",width);path.setAttribute("stroke-linecap","round");path.setAttribute("vector-effect","non-scaling-stroke");group.append(path);};
    let edges="",barriers="",boundaries="",vertical="";
    for(const e of mesh.edges){if(e.a%step||e.b%step)continue;const a=mesh.cells[e.a].point,b=mesh.cells[e.b].point;const d=`M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}`;if(e.barrier)barriers+=d;else if(e.boundary)boundaries+=d;else edges+=d;}
    if(modes==="terrainGraph"){add(edges,"#8c8172","0.7");add(boundaries,"#c49c57","1.1");add(barriers,"#d6534a","1.6");}
    for(let i=0;i<mesh.cells.length;i+=step){const c=mesh.cells[i];const color=modes==="terrainGraph"||modes==="substrate"?TERRAIN_COLORS[c.terrain]:modes==="basin"?`hsl(${Math.floor((c.basin*137.508)%360/10)*10},55%,58%)`:GEOLOGY_SCALE[Math.min(4,Math.floor(5*(modes==="gradient"?maxGradient[i]/(maxG||1):(values[i]-lo)/(hi-lo||1))))];const [x,y]=c.point;groups.set(color,(groups.get(color)??"")+`M${fmt(x)} ${fmt(y)}h.01`);}
    for(const [color,d] of groups)add(d,color,"4");
    if(modes==="terrainGraph")for(const c of r.terrain!.connections){const id=c.fromLayer===selected.id?c.fromCell:c.toLayer===selected.id?c.toCell:undefined;if(id===undefined)continue;const [x,y]=mesh.cells[id].point;vertical+=`M${fmt(x-2)} ${fmt(y)}h4M${fmt(x)} ${fmt(y-2)}v4`;}
    add(vertical,"#31b6cf","1.6");
    if(terrainSelection&&terrainSelection.registry===r.terrain&&terrainSelection.layer===selected.id){const c=mesh.cells[terrainSelection.cell];if(c){const marker=document.createElementNS("http://www.w3.org/2000/svg","circle");marker.setAttribute("cx",String(c.point[0]));marker.setAttribute("cy",String(c.point[1]));marker.setAttribute("r","4");marker.setAttribute("fill","none");marker.setAttribute("stroke","#05e3f1");marker.setAttribute("stroke-width","2");marker.setAttribute("vector-effect","non-scaling-stroke");group.append(marker);}}
    group.setAttribute("aria-label",`${selected.name}: ${modes} terrain sites${step>1?" (sampled)":""}`);return;
  }
  const step=Math.max(1,Math.ceil(r.points.length/12000));
  const paths=["","",""];
  const g=r.geology, gl=g?.layers.find(l=>l.id===selected.id);
  const geological=Boolean(g&&gl&&geologyView!=="envelope");
  const geologyPaths=new Map<string,string>();
  let edges="", vertical="";
  const fmt=(n:number)=>n.toFixed(2);
  for(let i=0;i<r.points.length;i+=step) {
    const [x,y]=r.points[i];
    const band=Math.min(2,Math.max(0,Math.floor((selected.floorDepth[i]/selected.nominalDepth-.85)*8)));
    if(geological&&g&&gl) {
      let color:string;
      if(geologyView==="material")color=g.catalog[gl.material[i]-1].color;
      else if(geologyView==="formation")color=`hsl(${Math.floor(((gl.formation[i]*137.508)%360)/10)*10},55%,58%)`;
      else color=GEOLOGY_SCALE[Math.min(4,Math.floor(gl[geologyView as keyof Pick<GeologicalLayer,"hardness"|"stability"|"fracture"|"permeability"|"dissolution"|"mineralPotential">][i]/20))];
      geologyPaths.set(color,(geologyPaths.get(color)??"")+`M${fmt(x)} ${fmt(y)}h.01`);
    }
    if(geological)continue;
    paths[band]+=`M${fmt(x)} ${fmt(y)}h.01`;
    for(const j of selected.neighbors[i]) if(j>i && j%step===0) {
      const [a,b]=r.points[j]; edges+=`M${fmt(x)} ${fmt(y)}L${fmt(a)} ${fmt(b)}`;
    }
  }
  if(!geological)for(const c of r.connections) {
    const cell=c.fromLayer===selected.id?c.fromCell:c.toLayer===selected.id?c.toCell:undefined;
    if(cell===undefined) continue;
    const [x,y]=r.points[cell];
    vertical+=`M${fmt(x-2)} ${fmt(y)}h4M${fmt(x)} ${fmt(y-2)}v4`;
  }
  const add=(d:string,color:string,width:string)=>{
    const path=document.createElementNS("http://www.w3.org/2000/svg","path");
    path.setAttribute("d",d); path.setAttribute("fill","none"); path.setAttribute("stroke",color);
    path.setAttribute("stroke-width",width); path.setAttribute("stroke-linecap","round");
    path.setAttribute("vector-effect","non-scaling-stroke"); group.append(path);
  };
  if(geological&&g){
    for(const [color,d] of geologyPaths)add(d,color,"4");
    let faultPath="";
    const faultStep=Math.max(1,Math.ceil(g.faults.length/12000));
    for(let i=0;i<g.faults.length;i+=faultStep){const f=g.faults[i];const [x,y]=r.points[f.a],[a,b]=r.points[f.b];faultPath+=`M${fmt(x)} ${fmt(y)}L${fmt(a)} ${fmt(b)}`;}
    add(faultPath,"#dc463e","1.2");
  }else{
    add(edges,"#8b624c","0.8");
    paths.forEach((d,i)=>add(d,["#e4c38a","#ad7546","#62445b"][i],"3"));
    add(vertical,"#31b6cf","1.6");
  }
  group.setAttribute("aria-label",`${selected.name}: ${geological?`geology ${geologyView} and fault candidates`:"depth envelope nodes and candidate connections"}${step>1?" (sampled)":""}`);
}
