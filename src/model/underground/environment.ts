import type { EnvironmentalCell, EnvironmentalConfig, EnvironmentalHazard, EnvironmentalOverride, UndergroundClimate, UndergroundEnvironment, UndergroundRegistry } from "@/types/underground";

export const DEFAULT_ENVIRONMENT:EnvironmentalConfig={geothermalCPerKm:25,surfaceHumidity:65,fantasyLight:false};
const clamp=(n:number,a=0,b=100)=>Math.max(a,Math.min(b,n));
const round=(n:number)=>Math.round(n*100)/100;
const within=(n:number,a:number,b:number)=>Number.isFinite(n)&&n>=a&&n<=b;
function hash(s:string){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
export function environmentDependencyKey(r:UndergroundRegistry){return hash(JSON.stringify([r.geology,r.terrain,r.caverns,r.hydrology,r.vertical])).toString(16);}
export function surfaceClimateMatches(e:UndergroundEnvironment,temp:ArrayLike<number>){return e.surfaceTemperature.length===temp.length&&e.surfaceTemperature.every((v,i)=>v===temp[i]);}
type Edge={to:number;transmission:number;lightTransmission:number};
// Maximum attenuated source strength: a max heap settles each node once; no cyclic amplification.
function propagate(adj:Edge[][],sources:number[],light=false){
  const best=sources.slice(), heap:[number,number][]=[];
  function push(node:number,value:number){let i=heap.length;heap.push([node,value]);while(i){const p=(i-1)>>1;if(heap[p][1]>=value)break;heap[i]=heap[p];i=p;}heap[i]=[node,value];}
  function pop(){const top=heap[0],last=heap.pop()!;if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1][1]>heap[j][1])j++;if(heap[j][1]<=last[1])break;heap[i]=heap[j];i=j;}heap[i]=last;}return top;}
  for(let i=0;i<best.length;i++)if(best[i]>0)push(i,best[i]);
  while(heap.length){const [i,v]=pop();if(v!==best[i])continue;for(const edge of adj[i]){const next=v*(light?edge.lightTransmission:edge.transmission);if(next>=.01&&next>best[edge.to]){best[edge.to]=next;push(edge.to,next);}}}return best;
}
export function generateEnvironment(r:UndergroundRegistry,surface:ArrayLike<number>,config:EnvironmentalConfig=DEFAULT_ENVIRONMENT,seed=`${r.seed}:environment-v1`,overrides:EnvironmentalOverride[]=[]):UndergroundEnvironment{
  const t=r.terrain,c=r.caverns,g=r.geology,h=r.hydrology,v=r.vertical;
  if(!t||!c||!g||!h||!v)throw new Error("Generate geology, terrain, caverns, hydrology and vertical geography first");
  if(!config||!within(config.geothermalCPerKm,0,150)||!within(config.surfaceHumidity,0,100)||typeof config.fantasyLight!=="boolean"||typeof seed!=="string"||!Array.isArray(overrides))throw new Error("Invalid environment settings");
  const surfaceTemperature=Array.from(surface);if(surfaceTemperature.length!==r.points.length||surfaceTemperature.some(n=>!within(n,-128,127)))throw new Error("Valid native annual surface temperatures required for every reference cell");
  const cfg={geothermalCPerKm:config.geothermalCPerKm,surfaceHumidity:config.surfaceHumidity,fantasyLight:config.fantasyLight};
  const offsets:number[]=[];let n=0;for(const l of t.layers){offsets.push(n);n+=l.cells.length;}
  const index=(l:number,i:number)=>offsets[l-1]+i;
  const adj:Edge[][]=Array.from({length:n},()=>[]),air=Array(n).fill(0) as number[],day=air.slice(),supplied=air.slice();
  const airOpen=(l:number,i:number)=>c.layers[l-1].chambers[i].state==="open"&&c.layers[l-1].chambers[i].height-v.layers[l-1].cells[i].waterDepth>=.5;
  const connect=(a:number,b:number,transmission:number,lightTransmission:number)=>{adj[a].push({to:b,transmission,lightTransmission});adj[b].push({to:a,transmission,lightTransmission});};
  for(const l of c.layers)for(const p of l.passages){if(p.state!=="open"||!airOpen(l.id,p.a)||!airOpen(l.id,p.b))continue;const wet=Math.max(v.layers[l.id-1].cells[p.a].waterDepth,v.layers[l.id-1].cells[p.b].waterDepth);const clear=p.height-wet;if(clear<.5)continue;const a=index(l.id,p.a),b=index(l.id,p.b);connect(a,b,clamp(.45+Math.min(p.width,clear)/30,.45,.88),.06);}
  for(const link of v.links){if(!link.open||link.kind==="spring"||link.annualTransfer>0||!airOpen(link.b.layer,link.b.cell)||link.a.layer&&!airOpen(link.a.layer,link.a.cell))continue;
    const wet=Math.max(link.a.layer?v.layers[link.a.layer-1].cells[link.a.cell].waterDepth:0,v.layers[link.b.layer-1].cells[link.b.cell].waterDepth),clear=link.height-wet;if(clear<.5)continue;
    const b=index(link.b.layer,link.b.cell), aperture=Math.min(1,Math.sqrt(link.width*clear)/8), attenuation=Math.exp(-link.rise/1600);
    if(!link.a.layer){air[b]=Math.max(air[b],100*aperture*attenuation);day[b]=Math.max(day[b],100*aperture*Math.exp(-link.rise/25));}
    else connect(index(link.a.layer,link.a.cell),b,clamp(.8*aperture*attenuation,.01,.8),.015*Math.exp(-link.rise/100));
  }
  const normalized=overrides.map(o=>{if(!o||!Number.isInteger(o.layer)||!Number.isInteger(o.cell)||!t.layers[o.layer-1]?.cells[o.cell]||!airOpen(o.layer,o.cell)||!within(o.heatOffset,-50,50)||!within(o.ventilation,0,100)||!within(o.light,0,100))throw new Error("Invalid environmental override: select an air-containing chamber and bounded settings");return {layer:o.layer,cell:o.cell,heatOffset:o.heatOffset,ventilation:o.ventilation,light:o.light};}).sort((a,b)=>a.layer-b.layer||a.cell-b.cell);
  const edits=new Map<number,EnvironmentalOverride>();for(const o of normalized){const i=index(o.layer,o.cell);if(edits.has(i))throw new Error("Duplicate environmental override");edits.set(i,o);supplied[i]=o.ventilation;}
  const natural=propagate(adj,air),artificial=propagate(adj,supplied),daylight=propagate(adj,day,true);
  const layers=t.layers.map(l=>({id:l.id,cells:l.cells.map((site,i):EnvironmentalCell=>{
    const k=index(l.id,i),ch=c.layers[l.id-1].chambers[i],water=v.layers[l.id-1].cells[i],base=surfaceTemperature[site.reference],depth=site.floorDepth*.0003048,rock=base+depth*cfg.geothermalCPerKm,material=g.catalog.find(m=>m.id===site.material)!,edit=edits.get(k),open=ch.state==="open",hasAir=airOpen(l.id,i),wet=open?clamp(water.waterDepth/Math.max(ch.height,.01),0,1):0;
    const vent=hasAir?Math.max(natural[k],artificial[k]):0, waterTemp=open&&water.waterDepth>0?round(rock-(rock-base)*.25):null;
    const geothermal=material.family==="igneous"&&site.fracture>=65&&depth>=.2?Math.min(12,site.fracture/10):0;
    const temperature=round(rock+(base-rock)*vent/150+(waterTemp===null?0:(waterTemp-rock)*wet*.5)+geothermal+(edit?.heatOffset??0));
    const humidity=hasAir?round(clamp(55+35*(1-vent/100)+wet*40+(water.annualFlow>0?6:0)+(cfg.surfaceHumidity-65)*vent/100)):0;
    const dewPoint=hasAir&&humidity>0&&temperature>=-80&&temperature<=80?round(243.04*(Math.log(humidity/100)+17.625*temperature/(243.04+temperature))/(17.625-Math.log(humidity/100)-17.625*temperature/(243.04+temperature))):null;
    const condensation=dewPoint!==null&&dewPoint>=temperature-Math.max(1,Math.abs(rock-temperature)*.4);
    const airQuality=hasAir?round(clamp(18+vent*.82-site.fracture*.07-(wet>.5?8:0)-(geothermal>0?12:0))):0;
    const light=hasAir?round(daylight[k]):0,fantasyLight=hasAir&&cfg.fantasyLight&&material.family==="fantasy"?round(10+hash(`${seed}:${l.id}:${i}`)%31):0,suppliedLight=hasAir?(edit?.light??0):0;
    const hazards:EnvironmentalHazard[]=[];if(open){if(hasAir){if(vent<10)hazards.push("stagnant-air");if(airQuality<45)hazards.push("poor-air");if(temperature<0)hazards.push("cold");if(temperature>35)hazards.push("heat");if(condensation)hazards.push("condensation");if(geothermal>0)hazards.push("geothermal");}if(ch.stability<40)hazards.push("unstable-rock");if(!hasAir||wet>=.5)hazards.push("flooding");}
    const climate:UndergroundClimate=!open?"rock":!hasAir?"flooded":temperature<0?"frozen":temperature<10?"cold":temperature>35?"hot":temperature>=24?(humidity>=75?"warm-humid":"warm-dry"):(humidity>=75?"temperate-humid":"temperate-dry");
    return {temperature,rockTemperature:round(rock),waterTemperature:waterTemp,ventilation:round(vent),surfaceAir:hasAir&&natural[k]>=.01,atmosphere:-1,airQuality,humidity,dewPoint,condensation,daylight:light,fantasyLight,suppliedLight,light:Math.max(light,fantasyLight,suppliedLight),climate,region:-1,hazards,habitatPotential:hasAir&&water.habitatPotential&&temperature>=5&&temperature<=32&&airQuality>=45&&!hazards.includes("unstable-rock")};
  })}));
  const cells=layers.flatMap(l=>l.cells),layerIds=t.layers.flatMap(l=>l.cells.map(()=>l.id));
  let atmosphere=0;for(let i=0;i<n;i++){const cell=cells[i];if(cell.climate==="rock"||cell.climate==="flooded"||cell.atmosphere>=0)continue;const queue=[i];cell.atmosphere=atmosphere;for(let j=0;j<queue.length;j++)for(const edge of adj[queue[j]])if(cells[edge.to].atmosphere<0){cells[edge.to].atmosphere=atmosphere;queue.push(edge.to);}atmosphere++;}
  const regions:UndergroundEnvironment["regions"]=[];for(let i=0;i<n;i++){const cell=cells[i];if(cell.atmosphere<0||cell.region>=0)continue;const id=regions.length,queue=[i],ls=new Set<number>();cell.region=id;for(let j=0;j<queue.length;j++){const u=queue[j];ls.add(layerIds[u]);for(const edge of adj[u])if(cells[edge.to].region<0&&cells[edge.to].climate===cell.climate){cells[edge.to].region=id;queue.push(edge.to);}}regions.push({id,climate:cell.climate,cells:queue.length,layers:[...ls].sort((a,b)=>a-b)});}
  return {schema:1,reference:r.fingerprint,dependencyKey:environmentDependencyKey(r),seed,config:cfg,surfaceTemperature,overrides:normalized,layers,regions};
}
export function validateEnvironment(e:UndergroundEnvironment,r:UndergroundRegistry){if(!e||e.schema!==1||e.reference!==r.fingerprint||e.dependencyKey!==environmentDependencyKey(r)||!Array.isArray(e.surfaceTemperature)||!Array.isArray(e.overrides))throw new Error("Invalid or stale underground environment");if(JSON.stringify(e)!==JSON.stringify(generateEnvironment(r,e.surfaceTemperature,e.config,e.seed,e.overrides)))throw new Error("Invalid environmental records");}
export function editEnvironment(r:UndergroundRegistry,override:EnvironmentalOverride){const e=r.environment;if(!e)throw new Error("Generate underground environment first");return generateEnvironment(r,e.surfaceTemperature,e.config,e.seed,[...e.overrides.filter(o=>o.layer!==override.layer||o.cell!==override.cell),override]);}
export function environmentSiteStatus(r:UndergroundRegistry|undefined,layer:number|undefined,site:number|undefined){if(!r?.environment||layer===undefined||site===undefined)return "Environment not assessed";const e=r.environment.layers[layer-1]?.cells[site];if(!e)return "Environment not assessed";return `${e.climate}; ${e.temperature} °C; air index ${e.airQuality}; ${e.habitatPotential?"environmental habitat candidate":"not an environmental habitat candidate"}`;}
