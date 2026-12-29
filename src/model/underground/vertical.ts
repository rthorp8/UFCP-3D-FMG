import type { UndergroundRegistry, UndergroundVertical, VerticalEndpoint, VerticalKind, VerticalLink, VerticalLinkSpec, VerticalWaterCell } from "@/types/underground";

const key=(e:VerticalEndpoint)=>`${e.layer}:${e.cell}`;
const idOf=(a:VerticalEndpoint,b:VerticalEndpoint)=>`${key(a)}>${key(b)}`;
const kinds:VerticalKind[]=["entrance","sinkhole","naturalShaft","spring","constructedEntrance","stairway","constructedShaft"];
function hash(s:string){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
function sample(s:string){let h=hash(s);h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return ((h^(h>>>16))>>>0)/4294967296;}
export function verticalDependencyKey(r:UndergroundRegistry){return hash(JSON.stringify([r.terrain,r.caverns,r.hydrology])).toString(16);}
const compare=(a:VerticalEndpoint,b:VerticalEndpoint)=>a.layer-b.layer||a.cell-b.cell;
const same=(a:VerticalEndpoint,b:VerticalEndpoint)=>compare(a,b)===0;
function canonical(s:VerticalLinkSpec):VerticalLinkSpec{const [a,b]=compare(s.a,s.b)<0?[s.a,s.b]:[s.b,s.a];return {a:{layer:a.layer,cell:a.cell},b:{layer:b.layer,cell:b.cell},kind:s.kind,width:s.width,height:s.height,open:s.open,water:s.water};}
function mesh(r:UndergroundRegistry,e:VerticalEndpoint){return r.terrain?.layers[e.layer-1]?.cells[e.cell];}
function chamber(r:UndergroundRegistry,e:VerticalEndpoint){return r.caverns?.layers[e.layer-1]?.chambers[e.cell];}
export function endpointPoint(r:UndergroundRegistry,e:VerticalEndpoint):[number,number]{return e.layer===0?r.points[e.cell]:mesh(r,e)!.point;}
export function endpointElevation(r:UndergroundRegistry,e:VerticalEndpoint):number{if(e.layer===0)return r.referenceElevation[e.cell];const c=mesh(r,e)!;return r.referenceElevation[c.reference]-c.floorDepth;}
function validEndpoint(r:UndergroundRegistry,land:boolean[],e:VerticalEndpoint){return !!e&&Number.isInteger(e.layer)&&Number.isInteger(e.cell)&&e.cell>=0&&(e.layer===0?land[e.cell]===true:chamber(r,e)?.state==="open");}
function validateSpec(r:UndergroundRegistry,land:boolean[],s:VerticalLinkSpec){
  if(!s||!validEndpoint(r,land,s.a)||!validEndpoint(r,land,s.b)||s.a.layer>=s.b.layer||s.b.layer!==s.a.layer+1||!kinds.includes(s.kind)||typeof s.open!=="boolean"||typeof s.water!=="boolean"||!Number.isFinite(s.width)||s.width<=0||s.width>100000||!Number.isFinite(s.height)||s.height<=0||s.height>100000)throw new Error("Invalid vertical connection: use adjacent levels, land or open chambers, and positive dimensions");
  const surface=s.a.layer===0;
  if((surface&&!['entrance','sinkhole','spring','constructedEntrance','stairway','constructedShaft'].includes(s.kind))||(!surface&&!['naturalShaft','stairway','constructedShaft'].includes(s.kind)))throw new Error("Connection type does not match its levels");
  for(const e of [s.a,s.b])if(e.layer>0){const ch=chamber(r,e)!;if(s.height>ch.height||s.width>Math.min(ch.width,ch.length))throw new Error("Connection exceeds chamber dimensions");}
  // A spring is a gravity outlet, never an uphill pump or marine outlet.
  if(s.kind==="spring"&&(endpointElevation(r,s.b)<=endpointElevation(r,s.a)+.01||!s.water))throw new Error("Spring requires a lower land outlet and water enabled");
  if(surface&&s.kind!=="spring"&&endpointElevation(r,s.a)<=endpointElevation(r,s.b))throw new Error("Surface entrance must descend into a chamber");
}
export function generateVertical(r:UndergroundRegistry,land:boolean[],seed=`${r.seed}:vertical-v1`,overrides:VerticalLinkSpec[]=[]):UndergroundVertical {
  if(!r.terrain||!r.caverns||!r.hydrology||!r.geology)throw new Error("Generate geology, terrain, caverns and hydrology first");
  if(!Array.isArray(land)||land.length!==r.points.length||land.some((v,i)=>typeof v!=="boolean"||v!==(r.referenceElevation[i]>0))||typeof seed!=="string"||!Array.isArray(overrides))throw new Error("Invalid vertical reference or settings");
  const terrain=r.terrain,caves=r.caverns,hydro=r.hydrology;
  const specs=new Map<string,{spec:VerticalLinkSpec;manual:boolean}>();
  const add=(spec:VerticalLinkSpec,manual=false)=>{validateSpec(r,land,spec);specs.set(idOf(spec.a,spec.b),{spec,manual});};
  const dims=(a:VerticalEndpoint,b:VerticalEndpoint,w:number,h:number)=>{const ca=chamber(r,a),cb=chamber(r,b)!;return {width:Math.min(w,cb.width,cb.length,ca?.width??Infinity,ca?.length??Infinity),height:Math.min(h,cb.height,ca?.height??Infinity)};};
  // Natural surface openings: shallow, on land, and associated with soluble or fractured rock.
  for(const [i,c] of terrain.layers[0].cells.entries()){
    const b={layer:1,cell:i},ch=caves.layers[0].chambers[i],rock=r.geology.catalog[c.material-1],a={layer:0,cell:c.reference};
    if(ch.state!=="open"||!land[c.reference]||c.ceilingDepth>220||endpointElevation(r,a)<=endpointElevation(r,b)||sample(`${seed}:entrance:${i}`)>Math.min(.85,(rock.dissolution+c.fracture)/145))continue;
    const kind:VerticalKind=c.fracture>55||c.ceilingDepth>150?"sinkhole":"entrance";
    add({a,b,kind,...dims(a,b,kind==="sinkhole"?9:12,8),open:true,water:true});
  }
  // Use the previous structural candidates and formation-related co-referenced open sites.
  // No nearest-global-cell search or surface route ownership is introduced.
  for(let k=0;k<terrain.layers.length-1;k++){
    const upper=terrain.layers[k],lower=terrain.layers[k+1],byRef=new Map<number,number[]>();
    lower.cells.forEach((c,i)=>{if(caves.layers[k+1].chambers[i].state!=="open")return;const list=byRef.get(c.reference)??[];list.push(i);byRef.set(c.reference,list);});
    const candidates=new Map<number,number[]>();for(const e of terrain.connections)if(e.fromLayer===upper.id&&e.toLayer===lower.id){const list=candidates.get(e.fromCell)??[];list.push(e.toCell);candidates.set(e.fromCell,list);}
    upper.cells.forEach((c,i)=>{
      if(caves.layers[k].chambers[i].state!=="open")return;
      const a={layer:upper.id,cell:i};const options=[...new Set([...(candidates.get(i)??[]),...(byRef.get(c.reference)??[])])].filter(j=>caves.layers[k+1].chambers[j]?.state==="open");
      options.sort((x,y)=>Math.hypot(lower.cells[x].point[0]-c.point[0],lower.cells[x].point[1]-c.point[1])-Math.hypot(lower.cells[y].point[0]-c.point[0],lower.cells[y].point[1]-c.point[1])||x-y);
      const j=options.find(j=>{const q=lower.cells[j],b={layer:lower.id,cell:j},strength=(c.fracture+q.fracture+r.geology!.catalog[c.material-1].dissolution+r.geology!.catalog[q.material-1].dissolution)/400;return endpointElevation(r,a)>endpointElevation(r,b)+.01&&((candidates.get(i)??[]).includes(j)||sample(`${seed}:shaft:${k}:${i}:${j}`)<strength*.75);});
      if(j===undefined)return;const b={layer:lower.id,cell:j};add({a,b,kind:"naturalShaft",...dims(a,b,8,8),open:true,water:true});
    });
  }
  // Gravity springs at locally lower land in the shared reference neighborhood, not sea floor outlets.
  const surfaceNeighbors=r.layers[0].neighbors;
  for(const [i,c] of terrain.layers[0].cells.entries()){
    const b={layer:1,cell:i},w=hydro.layers[0].cells[i];if(caves.layers[0].chambers[i].state!=="open"||w.downstream!==-1)continue;
    const outlets=surfaceNeighbors[c.reference].filter(j=>land[j]&&r.referenceElevation[j]<endpointElevation(r,b)-.01);
    outlets.sort((x,y)=>r.referenceElevation[x]-r.referenceElevation[y]||x-y);
    if(!outlets.length||sample(`${seed}:spring:${i}`)>.65)continue;
    const a={layer:0,cell:outlets[0]};add({a,b,kind:"spring",...dims(a,b,4,4),open:true,water:true});
  }
  const normalized=overrides.map(o=>{if(!o?.a||!o?.b)throw new Error("Invalid vertical override");return canonical(o);}).sort((x,y)=>compare(x.a,y.a)||compare(x.b,y.b));
  for(let i=0;i<normalized.length;i++){const o=normalized[i];if(i&&idOf(o.a,o.b)===idOf(normalized[i-1].a,normalized[i-1].b))throw new Error("Duplicate vertical override");add(o,true);}
  const links:VerticalLink[]=[...specs.values()].sort((x,y)=>compare(x.spec.a,y.spec.a)||compare(x.spec.b,y.spec.b)).map(({spec,manual})=>({...spec,id:idOf(spec.a,spec.b),manual,rise:Math.abs(endpointElevation(r,spec.a)-endpointElevation(r,spec.b)),infiltration:0,annualTransfer:0,source:null,target:null,waterKind:"none",access:"closed"}));
  const layers=terrain.layers.map((l,k)=>({id:l.id,cells:l.cells.map((_,i):VerticalWaterCell=>({annualFlow:hydro.layers[k].cells[i].cavernRecharge,incoming:0,standingVolume:0,waterDepth:0,overflow:0,unresolved:0,dryTraversal:false,habitatPotential:false,footSurface:false,climbSurface:false,network:-1}))}));
  const cell=(e:VerticalEndpoint)=>layers[e.layer-1].cells[e.cell];
  const old=(e:VerticalEndpoint)=>hydro.layers[e.layer-1].cells[e.cell];
  const open:VerticalEndpoint[]=terrain.layers.flatMap((l,k)=>l.cells.flatMap((_,i)=>caves.layers[k].chambers[i].state==="open"?[{layer:l.id,cell:i}]:[]));
  open.sort((a,b)=>endpointElevation(r,b)-endpointElevation(r,a)||compare(a,b));
  const budget={cavernRecharge:0,retainedAnnual:0,springDischarge:0,unresolvedOverflow:0,interlayerTransfer:0,attributedInfiltration:0};
  const drains=new Map<string,{link:VerticalLink;to:VerticalEndpoint}>(),attributed=new Set<string>();
  for(const l of links){if(!l.open||!l.water)continue;
    if(l.a.layer===0&&l.kind!=="spring"){
      if(!attributed.has(key(l.b))){l.infiltration=old(l.b).cavernRecharge;attributed.add(key(l.b));budget.attributedInfiltration+=l.infiltration;}continue;
    }
    const [from,to]=endpointElevation(r,l.a)>endpointElevation(r,l.b)?[l.a,l.b]:[l.b,l.a];
    if(!from.layer||endpointElevation(r,from)-endpointElevation(r,to)<=.01||old(from).downstream>=0)continue;
    const prev=drains.get(key(from));if(!prev||endpointElevation(r,to)<endpointElevation(r,prev.to))drains.set(key(from),{link:l,to});
  }
  const overridesBySite=new Map(hydro.overrides.map(o=>[`${o.layer}:${o.cell}`,o]));
  const passages=caves.layers.map(l=>new Map(l.passages.filter(p=>p.state==="open").map(p=>[`${Math.min(p.a,p.b)}:${Math.max(p.a,p.b)}`,p])));
  for(const e of open){const v=cell(e),o=old(e),ch=chamber(r,e)!;budget.cavernRecharge+=o.cavernRecharge;
    if(o.downstream>=0){const to={layer:e.layer,cell:o.downstream},p=passages[e.layer-1].get(`${Math.min(e.cell,to.cell)}:${Math.max(e.cell,to.cell)}`)!;cell(to).annualFlow+=v.annualFlow;v.waterDepth=Math.min(ch.height,p.height,v.annualFlow/(365*86400)/(Math.max(1,p.width*.5)*.25));}
    else {const years=(overridesBySite.get(key(e))?.retentionDays??hydro.config.retentionDays)/365;v.standingVolume=Math.min(ch.volume,v.annualFlow*years);const retained=years>0?(v.annualFlow*years<=ch.volume?v.annualFlow:Math.min(v.annualFlow,ch.volume/years)):0;budget.retainedAnnual+=retained;v.overflow=Math.max(0,v.annualFlow-retained);v.waterDepth=ch.volume>0?ch.height*v.standingVolume/ch.volume:0;
      const d=drains.get(key(e));if(d&&v.overflow>0){d.link.annualTransfer=v.overflow;d.link.source=e;d.link.target=d.to;d.link.waterKind=d.to.layer===0?"spring":d.link.rise>=12?"waterfall":"drain";if(d.to.layer){cell(d.to).incoming+=v.overflow;cell(d.to).annualFlow+=v.overflow;budget.interlayerTransfer+=v.overflow;}else budget.springDischarge+=v.overflow;}else{v.unresolved=v.overflow;budget.unresolvedOverflow+=v.unresolved;}
    }
    v.dryTraversal=ch.traversable&&ch.height-v.waterDepth>=4&&v.waterDepth<1;
    v.habitatPotential=ch.habitatPotential&&v.dryTraversal&&(v.annualFlow>0||o.groundwaterStorage>0);
  }
  // Accessibility is independent from hydrological transfer. Flooded/low-clearance routes are excluded.
  const adj=new Map<string,VerticalEndpoint[]>(),foot=new Map<string,VerticalEndpoint[]>();
  const connect=(m:Map<string,VerticalEndpoint[]>,a:VerticalEndpoint,b:VerticalEndpoint)=>{for(const [x,y] of [[a,b],[b,a]]){const list=m.get(key(x))??[];list.push(y);m.set(key(x),list);}};
  for(const l of caves.layers)for(const p of l.passages){const a={layer:l.id,cell:p.a},b={layer:l.id,cell:p.b};if(p.state==="open"&&p.width>=3&&p.height-Math.max(cell(a).waterDepth,cell(b).waterDepth)>=4&&cell(a).dryTraversal&&cell(b).dryTraversal){connect(adj,a,b);connect(foot,a,b);}}
  const surface:VerticalEndpoint[]=[];
  for(const l of links){if(!l.open)continue;const dry=[l.a,l.b].every(e=>e.layer===0||cell(e).dryTraversal);const wet=Math.max(...[l.a,l.b].map(e=>e.layer===0?0:cell(e).waterDepth));
    if(l.kind==="spring"||!dry||l.height-wet<4||l.width<3||l.annualTransfer>0){l.access=l.water?"water-only":"closed";continue;}
    l.access=l.kind==="stairway"||l.kind==="constructedEntrance"||(l.kind==="entrance"&&l.rise<=20)?"foot":"climb";
    connect(adj,l.a,l.b);if(l.access==="foot")connect(foot,l.a,l.b);if(l.a.layer===0)surface.push(l.a);
  }
  const flood=(m:Map<string,VerticalEndpoint[]>,start:VerticalEndpoint[],visit:(e:VerticalEndpoint)=>void)=>{const seen=new Set<string>(),q:VerticalEndpoint[]=[];for(const e of start){if(!seen.has(key(e))){seen.add(key(e));q.push(e);}}for(let i=0;i<q.length;i++){const e=q[i];visit(e);for(const n of m.get(key(e))??[])if(!seen.has(key(n))){seen.add(key(n));q.push(n);}}};
  flood(foot,surface,e=>{if(e.layer)cell(e).footSurface=true;});flood(adj,surface,e=>{if(e.layer)cell(e).climbSurface=true;});
  // Components include underground links, not a fictional path across the surface world.
  let network=0;const seen=new Set<string>();for(const e of open){if(!cell(e).dryTraversal||seen.has(key(e)))continue;const queue=[e];seen.add(key(e));for(let i=0;i<queue.length;i++){const n=queue[i];cell(n).network=network;for(const to of adj.get(key(n))??[])if(to.layer&&!seen.has(key(to))){seen.add(key(to));queue.push(to);}}network++;}
  return {schema:1,reference:r.fingerprint,dependencyKey:verticalDependencyKey(r),seed,land:[...land],overrides:normalized,links,layers,budget};
}
export function editVertical(r:UndergroundRegistry,spec:VerticalLinkSpec):UndergroundVertical{const v=r.vertical;if(!v)throw new Error("Generate vertical geography first");const s=canonical(spec),overrides=v.overrides.filter(o=>!same(o.a,s.a)||!same(o.b,s.b));overrides.push(s);return generateVertical(r,v.land,v.seed,overrides);}
export function validateVertical(v:UndergroundVertical,r:UndergroundRegistry):void{
  if(!v||v.schema!==1||v.reference!==r.fingerprint||v.dependencyKey!==verticalDependencyKey(r))throw new Error("Invalid or stale vertical geography");
  const expected=generateVertical(r,v.land,v.seed,v.overrides);
  if(JSON.stringify(expected)!==JSON.stringify(v))throw new Error("Invalid vertical geography records or derived water budget");
}

/** Read-only burg reconciliation; no identity, coordinates, or declared depth are changed. */
export function verticalSiteStatus(r:UndergroundRegistry|undefined,layer:number|undefined,site:number|undefined,depth:number|undefined):string {
  if(!r?.vertical)return "Vertical geography not generated";
  if(layer===undefined||site===undefined)return "No attached terrain site";
  const e={layer,cell:site},t=mesh(r,e),c=chamber(r,e),w=r.vertical.layers[layer-1]?.cells[site];
  if(!t||!c||!w)return "No attached terrain site";
  if(c.state!=="open")return `Terrain site ${site}: ${c.state}; existing burg retained`;
  const access=w.footSurface?"foot access":w.climbSurface?"climbing access":"no modeled surface access";
  const mismatch=depth!==undefined&&(depth<t.ceilingDepth||depth>t.floorDepth)?"; declared depth outside terrain envelope":"";
  return `Terrain site ${site}: ${access}; ${w.dryTraversal?"dry traversal":"wet or restricted"}; ${w.habitatPotential?"physical/water habitat candidate":"habitat not established"}${mismatch}`;
}
