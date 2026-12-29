import type { CavernChamber, CavernLayer, CavernPassage, UndergroundCaverns, UndergroundRegistry, UndergroundTerrainCell } from "@/types/underground";

const round=(x:number)=>Math.round(x*100)/100;
function hash(s:string):number {let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return (h^(h>>>16))>>>0;}
const random=(s:string)=>hash(s)/4294967296;
const edgeKey=(a:number,b:number)=>`${a}:${b}`;
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function cavernTerrainKey(r:UndergroundRegistry):string {return hash(JSON.stringify(r.terrain)??"").toString(16);}
function properties(r:UndergroundRegistry,c:UndergroundTerrainCell){const m=r.geology!.catalog[c.material-1];return {d:m.dissolution,f:c.fracture,s:m.stability,h:m.hardness};}
function origin(d:number,f:number):CavernPassage["origin"] {return d>=45&&f>=40?"mixed":d>=f?"dissolution":"fracture";}
function derive(r:UndergroundRegistry,l:CavernLayer,seed:string):void {
  const mesh=r.terrain!.layers[l.id-1], prefix=`${seed}:${l.id}`;
  for(const [i,c] of l.chambers.entries()){
    const p=properties(r,mesh.cells[i]);c.origin=c.state==="solid"?"none":origin(p.d,p.f);
    c.stability=round(clamp(p.s-p.f*.26-(c.width/Math.max(1,c.height))*.6-c.width/35,0,100));
    c.support=c.stability>=65?"competent":c.stability>=40?"jointed":"weak";
    c.volume=c.state==="open"?round(Math.PI/6*c.width*c.length*c.height):0;
    c.traversable=c.state==="open"&&c.width>=3&&c.length>=3&&c.height>=4;
    c.habitatPotential=c.traversable&&c.width>=20&&c.length>=20&&c.height>=8&&c.stability>=45;
    c.great=c.state==="open"&&c.width>=100&&c.length>=100&&c.height>=30;c.network=-1;
  }
  const seals=new Set(l.sealed.map(([a,b])=>edgeKey(a,b)));l.passages=[];
  const neighbors=Array.from({length:l.chambers.length},()=>[] as number[]);
  for(const e of mesh.edges){const a=l.chambers[e.a],b=l.chambers[e.b];if(a.state==="solid"||b.state==="solid")continue;
    const p=properties(r,mesh.cells[e.a]),q=properties(r,mesh.cells[e.b]);const d=(p.d+q.d)/2,f=Math.max(e.fault,(p.f+q.f)/2),k=edgeKey(e.a,e.b);
    const sealed=seals.has(k), score=.12+d*.005+f*.004;
    if(!sealed&&random(`${prefix}:passage:${k}`)>score)continue;
    const width=round(Math.min(a.width,b.width,2+random(`${prefix}:width:${k}`)*(4+d*.18+f*.08)));
    const height=round(Math.min(a.height,b.height,2+random(`${prefix}:height:${k}`)*(5+d*.10+f*.05)));
    const reason:CavernPassage["reason"]=sealed?"sealed":a.state==="collapsed"||b.state==="collapsed"?"collapse":e.barrier?"barrier":!a.traversable||!b.traversable||width<3||height<4?"clearance":"none";
    l.passages.push({a:e.a,b:e.b,origin:origin(d,f),state:reason==="none"?"open":"obstructed",reason,width,height});
    if(reason==="none"){neighbors[e.a].push(e.b);neighbors[e.b].push(e.a);}
  }
  l.networks=[];
  for(let i=0;i<l.chambers.length;i++){const c=l.chambers[i];if(c.state!=="open"||c.network!==-1)continue;
    const id=i, queue=[i];c.network=id;let volume=0,great=false;
    for(let j=0;j<queue.length;j++){const at=queue[j],ch=l.chambers[at];volume+=ch.volume;great ||= ch.great;for(const to of neighbors[at])if(l.chambers[to].network===-1){l.chambers[to].network=id;queue.push(to);}}
    l.networks.push({id,chambers:queue.length,volume:round(volume),great:great||queue.length>=8,isolated:queue.length===1});
  }
}
/** Natural chamber geometry is modeled locally; no polygon footprint, water, air or vertical travel is implied. */
export function generateCaverns(r:UndergroundRegistry,seed=`${r.seed}:caverns-v1`):UndergroundCaverns {
  if(!r.terrain||!r.geology)throw new Error("Generate geology and terrain first");
  const layers=r.terrain.layers.map(mesh=>{
    const chambers=mesh.cells.map((c,i):CavernChamber=>{
      const p=properties(r,c),prefix=`${seed}:${mesh.id}:${i}`,rnd=(s:string)=>random(`${prefix}:${s}`);
      const adj=mesh.neighbors[i];const regional=adj.length?adj.reduce((sum,j)=>sum+properties(r,mesh.cells[j]).d,0)/adj.length:p.d;
      const chance=clamp(.035+p.d*.0055+p.f*.004+regional*.0015,0,.86);
      const envelope=c.floorDepth-c.ceilingDepth;
      const state=rnd("void")>chance||envelope<1?"solid":rnd("collapse")<Math.max(.025,(55-p.s+p.f*.25)/145)?"collapsed":"open";
      const height=state==="solid"?0:round(Math.min(Math.floor((envelope+1e-8)*100)/100,Math.max(.5,envelope*(.28+.65*rnd("height")))));
      const wide=state==="solid"?0:round(Math.max(1,(5+p.d*2+p.f*.9)*(.22+.95*rnd("width"))));
      const length=state==="solid"?0:round(wide*(.75+1.35*rnd("length")));
      return {state,origin:"none",width:wide,length,height,volume:0,stability:0,support:"weak",traversable:false,habitatPotential:false,network:-1,great:false,manual:false};
    });
    const layer:CavernLayer={id:mesh.id,chambers,passages:[],sealed:[],networks:[]};derive(r,layer,seed);return layer;
  });
  return {schema:1,reference:r.fingerprint,terrainKey:cavernTerrainKey(r),seed,layers};
}
function validDimensions(c:Pick<CavernChamber,"state"|"width"|"length"|"height">,site:UndergroundTerrainCell):boolean {
  return ["solid","open","collapsed"].includes(c.state)&&[c.width,c.length,c.height].every(v=>Number.isFinite(v)&&v>=0&&v<=100000&&round(v)===v)&& (c.state==="solid"?c.width===0&&c.length===0&&c.height===0:c.width>0&&c.length>0&&c.height>0&&c.height<=site.floorDepth-site.ceilingDepth+1e-8);
}
export function editChamber(r:UndergroundRegistry,layer:number,cell:number,state:CavernChamber["state"],width:number,length:number,height:number):void {
  const cave=r.caverns,l=cave?.layers[layer-1],site=r.terrain?.layers[layer-1]?.cells[cell];if(!cave||!l||!site||!Number.isInteger(cell))throw new Error("Select a valid cavern site");
  const dims={state,width:state==="solid"?0:round(width),length:state==="solid"?0:round(length),height:state==="solid"?0:round(height)};
  if(!validDimensions(dims,site))throw new Error("Use positive dimensions within the terrain ceiling and floor envelope");
  Object.assign(l.chambers[cell],dims,{manual:true});derive(r,l,cave.seed);
}
export function sealPassage(r:UndergroundRegistry,layer:number,a:number,b:number,sealed:boolean):void {
  const cave=r.caverns,l=cave?.layers[layer-1];if(!cave||!l)throw new Error("Generate caverns first");if(a>b)[a,b]=[b,a];
  if(!r.terrain!.layers[layer-1].edges.some(e=>e.a===a&&e.b===b)||(!l.passages.some(p=>p.a===a&&p.b===b)&&!l.sealed.some(p=>p[0]===a&&p[1]===b)))throw new Error("Select an existing natural passage");
  l.sealed=l.sealed.filter(p=>p[0]!==a||p[1]!==b);if(sealed)l.sealed.push([a,b]);l.sealed.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);derive(r,l,cave.seed);
}
export function validateCaverns(c:UndergroundCaverns,r:UndergroundRegistry):void {
  const bad=()=>{throw new Error("Invalid UFCP cavern registry");};
  if(!c||c.schema!==1||!r.terrain||!r.geology||c.reference!==r.fingerprint||c.terrainKey!==cavernTerrainKey(r)||typeof c.seed!=="string"||!Array.isArray(c.layers)||c.layers.length!==r.terrain.layers.length)return bad();
  for(const [k,l] of c.layers.entries()){
    const mesh=r.terrain.layers[k];if(!l||l.id!==mesh.id||!Array.isArray(l.chambers)||l.chambers.length!==mesh.cells.length||!Array.isArray(l.passages)||!Array.isArray(l.networks)||!Array.isArray(l.sealed)||l.sealed.length>mesh.edges.length)return bad();
    const edges=new Set(mesh.edges.map(e=>edgeKey(e.a,e.b))),seen=new Set<string>();
    for(const p of l.sealed){if(!Array.isArray(p)||p.length!==2||!edges.has(edgeKey(p[0],p[1]))||seen.has(edgeKey(p[0],p[1])))return bad();seen.add(edgeKey(p[0],p[1]));}
    for(const [i,ch] of l.chambers.entries())if(!ch||typeof ch.manual!=="boolean"||!validDimensions(ch,mesh.cells[i]))return bad();
    const copy:CavernLayer={id:l.id,chambers:l.chambers.map(ch=>({...ch})),sealed:l.sealed,passages:[],networks:[]};derive(r,copy,c.seed);
    for(const [i,ch] of l.chambers.entries())for(const f of ["origin","volume","stability","support","traversable","habitatPotential","network","great"] as const)if(ch[f]!==copy.chambers[i][f])return bad();
    if(JSON.stringify(l.passages)!==JSON.stringify(copy.passages)||JSON.stringify(l.networks)!==JSON.stringify(copy.networks))return bad();
  }
}
