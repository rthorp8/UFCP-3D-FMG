import type { EcologyBiome, EcologyCell, EcologyConfig, EcologyDeposit, EcologyGuild, EcologyHazard, EcologyOverride, EcologyPopulationProfile, UndergroundEcology, UndergroundRegistry } from "@/types/underground";
// Worldbuilding defaults. Energy is MJ/year; all yields are explicit procedural assumptions.
export const DEFAULT_POPULATIONS: EcologyPopulationProfile[] = [
  {id:"surface-baseline",name:"Surface-adapted baseline",minTemperature:5,maxTemperature:32,minAir:45,maxWetFraction:.4,minStability:40,foodMJ:3800,waterFt3:65,spaceFt2:100},
  {id:"cavern-adapted",name:"Cavern-adapted example",minTemperature:0,maxTemperature:38,minAir:30,maxWetFraction:.55,minStability:35,foodMJ:3200,waterFt3:55,spaceFt2:80},
  {id:"heat-adapted",name:"Heat-adapted example",minTemperature:15,maxTemperature:60,minAir:35,maxWetFraction:.4,minStability:40,foodMJ:4000,waterFt3:85,spaceFt2:100}
];
export const DEFAULT_ECOLOGY: EcologyConfig={organicMJPerColumn:10000,daylightMJPerFt2:.5,chemicalMJPerFt2:.1,fantasy:false,fantasyMJPerFt2:0,profiles:DEFAULT_POPULATIONS};
export const ECOLOGY_COMMUNITIES:UndergroundEcology["communities"]=[
  {id:"biofilm",guild:"microbes",name:"Moist microbial decomposers",examples:["bacterial films","organic sediment microbes"],fantasy:false},
  {id:"fungal",guild:"fungi",name:"Fungal decomposers",examples:["moulds","saprotrophic fungi","cave mycelia"],fantasy:false},
  {id:"entrance-plants",guild:"flora",name:"Entrance photosynthetic community",examples:["algae","mosses","shade-tolerant ferns"],fantasy:false},
  {id:"chemo-mats",guild:"chemosynths",name:"Reactive mineral microbial mats",examples:["iron-associated microbes","sulfur-associated microbes"],fantasy:false},
  {id:"lumen-community",guild:"fantasyProducers",name:"Lumen-fed biological community",examples:["lumen moss","aether mycelium"],fantasy:true},
  {id:"floor-invertebrates",guild:"detritivores",name:"Terrestrial detritivores",examples:["cave springtails","mites","cave isopods"],fantasy:false},
  {id:"aquatic-grazers",guild:"aquaticGrazers",name:"Aquatic grazers",examples:["amphipods","aquatic snails","microcrustaceans"],fantasy:false},
  {id:"cave-predators",guild:"predators",name:"Terrestrial predators",examples:["cave spiders","predatory beetles"],fantasy:false},
  {id:"aquatic-predators",guild:"predators",name:"Aquatic predators",examples:["predatory aquatic invertebrates","small cave fish"],fantasy:false}
];
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
const bounded=(x:number,a:number,b:number)=>Number.isFinite(x)&&x>=a&&x<=b;
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;};
const random=(s:string)=>hash(s)/4294967296;
export function ecologyDependencyKey(r:UndergroundRegistry){return hash(JSON.stringify([r.geology,r.terrain,r.caverns,r.hydrology,r.vertical,r.environment])).toString(16);}
function normalizeProfile(p:EcologyPopulationProfile):EcologyPopulationProfile{
  if(!p||typeof p.id!=="string"||!p.id.trim()||p.id.length>100||typeof p.name!=="string"||!p.name.trim()||p.name.length>150||!bounded(p.minTemperature,-100,150)||!bounded(p.maxTemperature,p.minTemperature,150)||!bounded(p.minAir,0,100)||!bounded(p.maxWetFraction,0,1)||!bounded(p.minStability,0,100)||!bounded(p.foodMJ,1,1e6)||!bounded(p.waterFt3,1,1e6)||!bounded(p.spaceFt2,1,1e6))throw new Error("Invalid ecology population profile");
  return {id:p.id,name:p.name,minTemperature:p.minTemperature,maxTemperature:p.maxTemperature,minAir:p.minAir,maxWetFraction:p.maxWetFraction,minStability:p.minStability,foodMJ:p.foodMJ,waterFt3:p.waterFt3,spaceFt2:p.spaceFt2};
}
export function generateEcology(r:UndergroundRegistry,config:EcologyConfig=DEFAULT_ECOLOGY,seed=`${r.seed}:ecology-v1`,overrides:EcologyOverride[]=[]):UndergroundEcology {
  const t=r.terrain,g=r.geology,c=r.caverns,h=r.hydrology,v=r.vertical,e=r.environment;
  if(!t||!g||!c||!h||!v||!e)throw new Error("Generate underground environment and its prerequisites first");
  if(!config||!bounded(config.organicMJPerColumn,0,1e9)||!bounded(config.daylightMJPerFt2,0,1e5)||!bounded(config.chemicalMJPerFt2,0,1e5)||!bounded(config.fantasyMJPerFt2,0,1e5)||typeof config.fantasy!=="boolean"||!Array.isArray(config.profiles)||!config.profiles.length||config.profiles.length>32||typeof seed!=="string"||!Array.isArray(overrides))throw new Error("Invalid ecological configuration");
  const profiles=config.profiles.map(normalizeProfile);if(new Set(profiles.map(p=>p.id)).size!==profiles.length)throw new Error("Duplicate population profile");
  const cfg:EcologyConfig={organicMJPerColumn:config.organicMJPerColumn,daylightMJPerFt2:config.daylightMJPerFt2,chemicalMJPerFt2:config.chemicalMJPerFt2,fantasy:config.fantasy,fantasyMJPerFt2:config.fantasyMJPerFt2,profiles};
  const normalized=overrides.map(o=>{
    if(!o||!Number.isInteger(o.layer)||!Number.isInteger(o.cell)||!t.layers[o.layer-1]?.cells[o.cell]||c.layers[o.layer-1].chambers[o.cell].state!=="open"||![o.farmAreaFt2,o.substrateMJ,o.poweredLightMJ,o.provisionsMJ,o.treatedWaterFt3].every(x=>bounded(x,0,1e12)))throw new Error("Invalid managed habitat settings");
    return {layer:o.layer,cell:o.cell,farmAreaFt2:o.farmAreaFt2,substrateMJ:o.substrateMJ,poweredLightMJ:o.poweredLightMJ,provisionsMJ:o.provisionsMJ,treatedWaterFt3:o.treatedWaterFt3};
  }).sort((a,b)=>a.layer-b.layer||a.cell-b.cell);
  const edits=new Map<string,EcologyOverride>();for(const o of normalized){const key=`${o.layer}:${o.cell}`;if(edits.has(key))throw new Error("Duplicate managed habitat");edits.set(key,o);}
  // Attributed organic input per reference column, divided across eligible open sites.
  // Atmospheric connectivity is not a material transport guarantee. Use water recharge or direct surface opening as a delivery proxy.
  const direct=new Set(v.links.filter(l=>l.open&&l.a.layer===0&&l.kind!=="spring").map(l=>`${l.b.layer}:${l.b.cell}`));
  const weights=t.layers.map(l=>l.cells.map((site,i)=>{
    if(c.layers[l.id-1].chambers[i].state!=="open")return 0;
    const w=v.layers[l.id-1].cells[i],local=h.layers[l.id-1].cells[i].cavernRecharge;
    return (direct.has(`${l.id}:${i}`)?1:0)+Math.min(1,(local+w.incoming)/1e6);
  }));
  const sums=Array(r.points.length).fill(0) as number[];for(const l of t.layers)l.cells.forEach((site,i)=>sums[site.reference]+=weights[l.id-1][i]);
  const materialMap=new Map(g.catalog.map(m=>[m.id,m]));
  // One prospect per reference column and stratum, independent of mesh subdivisions/layer count.
  const deposits=new Map<string,EcologyDeposit>();
  for(let stratum=0;stratum<g.columnMaterial.length;stratum++)for(let ref=0;ref<r.points.length;ref++){
    const m=materialMap.get(g.columnMaterial[stratum][ref]);if(!m||!m.minerals.length||m.family==="fantasy"&&!cfg.fantasy)continue;
    const id=`${ref}:${stratum}`,prob=clamp(m.mineralPotential/100*.42);
    if(random(`${seed}:deposit:${id}`)>=prob)continue;
    deposits.set(id,{id,reference:ref,stratum,formation:g.columnFormation[stratum][ref],material:m.id,mineral:m.minerals[Math.floor(random(`${seed}:mineral:${id}`)*m.minerals.length)],potential:m.mineralPotential,exposure:"buried"});
  }
  const layers=t.layers.map(l=>({id:l.id,cells:l.cells.map((site,i):EcologyCell=>{
    const ch=c.layers[l.id-1].chambers[i],w=v.layers[l.id-1].cells[i],water=h.layers[l.id-1].cells[i],env=e.layers[l.id-1].cells[i],material=materialMap.get(site.material)!,key=`${l.id}:${i}`,open=ch.state==="open",air=env.atmosphere>=0,wet=open?clamp(w.waterDepth/Math.max(ch.height,.01)):0;
    const areaFt2=open?Math.PI/4*ch.width*ch.length:0,dryAreaFt2=areaFt2*(1-wet),waterArea=areaFt2*wet;
    const dep=deposits.get(`${site.reference}:${site.stratum}`);if(dep&&open)dep.exposure="cavern";
    const habitatFactor=open?clamp(1-Math.max(0,5-env.temperature,env.temperature-35)/45)*clamp(ch.stability/70):0;
    const organic=open?cfg.organicMJPerColumn*weights[l.id-1][i]/Math.max(1,sums[site.reference])*habitatFactor:0;
    const daylight=open?areaFt2*cfg.daylightMJPerFt2*env.daylight/100*habitatFactor:0;
    // Chemical energy potential requires moisture and reactive mineral association, plus modeled renewal.
    // No claim of actual redox gradients or viable chemoautotrophy.
    const reactive=material.minerals.some(s=>/iron|sulfur|sulfide|pyrite/i.test(s));
    const chemical=open&&reactive&&(wet>0||env.humidity>75)&&(w.annualFlow>0||env.ventilation>0)?areaFt2*cfg.chemicalMJPerFt2*habitatFactor:0;
    const fantasy=open&&cfg.fantasy&&e.config.fantasyLight?areaFt2*cfg.fantasyMJPerFt2*env.fantasyLight/100*habitatFactor:0;
    const total=organic+daylight+chemical+fantasy, guilds:EcologyCell["guilds"]={},foodWeb:EcologyCell["foodWeb"]=[],remaining:Partial<Record<EcologyGuild,number>>={};
    const produce=(k:EcologyGuild,n:number)=>{if(n>0){guilds[k]=(guilds[k]??0)+n;remaining[k]=(remaining[k]??0)+n;}};
    // Organic source split among decomposers; production efficiencies below unity.
    produce("microbes",organic*(air?.35:.85)*.20);produce("fungi",organic*(air?.65:.15)*.20*(air?1:0));
    produce("flora",daylight*.12);produce("chemosynths",chemical*.18);produce("fantasyProducers",fantasy*.15);
    const transfer=(from:EcologyGuild,to:EcologyGuild,fraction:number,efficiency:number)=>{const used=(remaining[from]??0)*fraction;if(used<=0)return;remaining[from]=(remaining[from]??0)-used;const product=used*efficiency;produce(to,product);foodWeb.push({from,to,consumedMJ:used,producedMJ:product});};
    const producers:EcologyGuild[]=["microbes","fungi","flora","chemosynths","fantasyProducers"];
    for(const p of producers){if(air&&dryAreaFt2>0)transfer(p,"detritivores",.18*(1-wet),.15);if(waterArea>0)transfer(p,"aquaticGrazers",.25*wet,.18);}
    if(air&&dryAreaFt2>0)transfer("detritivores","predators",.3,.15);if(waterArea>0)transfer("aquaticGrazers","predators",.3,.15);
    const residual=Object.values(remaining).reduce((a,b)=>a+b,0),respiration=Math.max(0,total-residual);
    // Non-overlapping small harvest shares from residual trophic production. Not food safety certification.
    const resources:EcologyCell["resources"]=[];
    const harvest=(guild:EcologyGuild,kind:string,fraction:number)=>{const annualMJ=(remaining[guild]??0)*fraction;if(annualMJ>0)resources.push({kind,annualMJ});return annualMJ;};
    const wildFoodMJ=harvest("fungi","fungal food candidate",.05)+harvest("flora","plant food candidate",.03)+harvest("aquaticGrazers","aquatic food candidate",.05)+harvest("detritivores","invertebrate food candidate",.02);
    harvest("fungi","fungal fibre and substrate",.02);harvest("flora","plant fibre",.02);
    const o=edits.get(key),farmAreaFt2=o?.farmAreaFt2??0;if(farmAreaFt2>dryAreaFt2+1e-6)throw new Error(`Managed area exceeds dry chamber footprint at ${key}`);
    const canFarm=air&&env.temperature>=5&&env.temperature<=35&&env.airQuality>=20&&ch.stability>=35;
    const substrateMJ=o?.substrateMJ??0,poweredLightMJ=o?.poweredLightMJ??0,provisionsMJ=o?.provisionsMJ??0,treatedWaterFt3=o?.treatedWaterFt3??0;
    // Split managed footprint between active cultivation systems; no implicit calories from B.7 light index.
    const fungalArea=poweredLightMJ>0&&substrateMJ>0?farmAreaFt2/2:substrateMJ>0?farmAreaFt2:0,plantArea=poweredLightMJ>0?farmAreaFt2-fungalArea:0;
    const fungalFoodMJ=canFarm?Math.min(substrateMJ*.25,fungalArea*8):0,plantFoodMJ=canFarm?Math.min(poweredLightMJ*.08,plantArea*10):0;
    const managed={areaFt2:farmAreaFt2,substrateMJ,poweredLightMJ,fungalFoodMJ,plantFoodMJ,provisionsMJ,treatedWaterFt3};
    const renewableWaterFt3=open?water.cavernRecharge*.01:0,foodMJ=wildFoodMJ+fungalFoodMJ+plantFoodMJ+provisionsMJ;
    const suitability=profiles.map(p=>{
      const reasons:string[]=[];if(!open)reasons.push("solid or collapsed");if(!air||env.airQuality<p.minAir)reasons.push("air proxy");if(env.temperature<p.minTemperature||env.temperature>p.maxTemperature)reasons.push("temperature");if(wet>p.maxWetFraction)reasons.push("flooding");if(ch.stability<p.minStability)reasons.push("stability");
      const suitable=!reasons.length,capacity=(food:number,water:number,space:number)=>suitable?Math.max(0,Math.floor(Math.min(food/p.foodMJ,water/p.waterFt3,space/p.spaceFt2))):0;
      return {profile:p.id,suitable,reasons,naturalCapacity:capacity(wildFoodMJ,renewableWaterFt3,dryAreaFt2),supportedCapacity:capacity(foodMJ,renewableWaterFt3+treatedWaterFt3,Math.max(0,dryAreaFt2-farmAreaFt2))};
    });
    const biome:EcologyBiome=!open?"rock":total<=.001?"barren":fantasy>organic+daylight+chemical?"fantasy":!air?"submerged":wet>=.35?"lake":w.annualFlow>0&&water.downstream>=0?"stream":daylight>organic+chemical?"entrance":chemical>organic+daylight?"chemosynthetic":(guilds.fungi??0)>(guilds.microbes??0)?"fungal":"detrital";
    const hazards:EcologyHazard[]=[];if(open){if(wildFoodMJ<3800)hazards.push("food-scarcity");if(env.airQuality<45)hazards.push("low-air");if(wet>=.5)hazards.push("flooding");if(env.temperature<0||env.temperature>35)hazards.push("thermal-stress");if(ch.stability<40)hazards.push("collapse");if((guilds.fungi??0)>50&&env.humidity>80&&env.ventilation<20)hazards.push("spores");if(wet>0&&w.annualFlow<=0)hazards.push("stagnant-water");if(ch.stability<40||wet>=.5||env.hazards.includes("geothermal"))hazards.push("disturbance");}
    const communities=ECOLOGY_COMMUNITIES.filter(q=>(guilds[q.guild]??0)>0&&(!q.fantasy||cfg.fantasy)&&(q.id!=="cave-predators"||foodWeb.some(f=>f.to==="predators"&&f.from==="detritivores"))&&(q.id!=="aquatic-predators"||foodWeb.some(f=>f.to==="predators"&&f.from==="aquaticGrazers"))).map(q=>q.id);
    return {biome,region:-1,areaFt2,dryAreaFt2,energy:{organic,daylight,chemical,fantasy,total,residual,respiration},guilds,communities,foodWeb,resources,deposit:dep?.id??null,managed,wildFoodMJ,foodMJ,renewableWaterFt3,suitability,hazards};
  })}));
  // Connected biome regions use actual open passages, including vertical links. Submerged links can connect aquatic sites.
  const offsets:number[]=[];let n=0;for(const l of layers){offsets.push(n);n+=l.cells.length;}
  const index=(l:number,i:number)=>offsets[l-1]+i, flat=layers.flatMap(l=>l.cells), ids=layers.flatMap(l=>l.cells.map(()=>l.id)), adj:number[][]=Array.from({length:n},()=>[]);
  const join=(a:number,b:number)=>{if(flat[a].biome!=="rock"&&flat[a].biome===flat[b].biome){adj[a].push(b);adj[b].push(a);}};
  for(const l of c.layers)for(const p of l.passages)if(p.state==="open")join(index(l.id,p.a),index(l.id,p.b));
  for(const link of v.links)if(link.open&&link.a.layer>0)join(index(link.a.layer,link.a.cell),index(link.b.layer,link.b.cell));
  const regions:UndergroundEcology["regions"]=[];for(let i=0;i<n;i++){if(flat[i].biome==="rock"||flat[i].region>=0)continue;const id=regions.length,q=[i],ls=new Set<number>();flat[i].region=id;for(let j=0;j<q.length;j++){ls.add(ids[q[j]]);for(const b of adj[q[j]])if(flat[b].region<0){flat[b].region=id;q.push(b);}}regions.push({id,biome:flat[i].biome,cells:q.length,layers:[...ls].sort((a,b)=>a-b)});}
  const budget={organic:0,daylight:0,chemical:0,fantasy:0,residual:0,respiration:0,wildFood:0,managedFood:0,provisions:0};for(const cell of flat){for(const k of ["organic","daylight","chemical","fantasy","residual","respiration"] as const)budget[k]+=cell.energy[k];budget.wildFood+=cell.wildFoodMJ;budget.managedFood+=cell.managed.fungalFoodMJ+cell.managed.plantFoodMJ;budget.provisions+=cell.managed.provisionsMJ;}
  return {schema:1,reference:r.fingerprint,dependencyKey:ecologyDependencyKey(r),seed,config:cfg,overrides:normalized,layers,communities:ECOLOGY_COMMUNITIES.filter(q=>!q.fantasy||cfg.fantasy),deposits:[...deposits.values()],regions,budget};
}
export function validateEcology(ec:UndergroundEcology,r:UndergroundRegistry){if(!ec||ec.schema!==1||ec.reference!==r.fingerprint||ec.dependencyKey!==ecologyDependencyKey(r)||!Array.isArray(ec.overrides))throw new Error("Invalid or stale underground ecology");if(JSON.stringify(ec)!==JSON.stringify(generateEcology(r,ec.config,ec.seed,ec.overrides)))throw new Error("Invalid ecological records");}
export function editEcology(r:UndergroundRegistry,override:EcologyOverride){const ec=r.ecology;if(!ec)throw new Error("Generate underground ecology first");return generateEcology(r,ec.config,ec.seed,[...ec.overrides.filter(o=>o.layer!==override.layer||o.cell!==override.cell),override]);}
export function ecologySiteStatus(r:UndergroundRegistry|undefined,layer:number|undefined,site:number|undefined){const cell=layer!==undefined&&site!==undefined?r?.ecology?.layers[layer-1]?.cells[site]:undefined;if(!cell)return "Ecology not assessed";return `${cell.biome}; ${Math.round(cell.wildFoodMJ)} MJ/yr wild food candidate; ${cell.suitability.filter(p=>p.suitable).length} compatible example profiles; ${cell.deposit?"mineral prospect":"no linked mineral prospect"}`;}
