import type { GeologicalMaterial, GeologicalLayer, UndergroundGeology, UndergroundRegistry } from "@/types/underground";
import type { ReferenceGrid } from "./geography";

// Original procedural catalogue. Indices are relative worldbuilding proxies, not physical units or ore assays.
const material = (id:number,name:string,family:GeologicalMaterial["family"],color:string,hardness:number,stability:number,permeability:number,dissolution:number,minerals:string[],mineralPotential:number):GeologicalMaterial =>
  ({id,name,family,color,hardness,stability,permeability,dissolution,minerals,mineralPotential});
export const GEOLOGICAL_MATERIALS: readonly GeologicalMaterial[] = [
  material(1,"Limestone","sedimentary","#ded5a5",35,65,45,85,["calcite","lead","zinc"],45),
  material(2,"Dolostone","sedimentary","#c3b982",45,70,36,65,["dolomite","lead","zinc"],48),
  material(3,"Sandstone","sedimentary","#d99656",40,58,70,15,["silica","iron"],32),
  material(4,"Shale","sedimentary","#78868b",23,40,9,8,["clay","iron","sulfides"],35),
  material(5,"Gypsum and evaporite","sedimentary","#f2e9dc",15,25,24,98,["gypsum","salt"],60),
  material(6,"Conglomerate","sedimentary","#b29471",48,50,52,12,["silica","placer minerals"],38),
  material(7,"Granite","igneous","#b86d78",82,86,5,3,["quartz","tin","tungsten"],58),
  material(8,"Basalt","igneous","#485665",75,77,12,4,["iron","copper"],50),
  material(9,"Gabbro","igneous","#53584f",83,87,4,2,["iron","nickel","chromium"],65),
  material(10,"Rhyolite","igneous","#ce8498",70,66,14,5,["silica","silver","gold"],48),
  material(11,"Volcanic tuff","igneous","#a77965",25,35,58,10,["zeolites","sulfur"],35),
  material(12,"Slate","metamorphic","#586b80",50,62,8,4,["graphite","pyrite"],38),
  material(13,"Schist","metamorphic","#85966c",59,54,13,5,["mica","garnet","gold"],55),
  material(14,"Gneiss","metamorphic","#a2a3a8",82,78,7,3,["feldspar","garnet"],45),
  material(15,"Marble","metamorphic","#e6dfe8",45,68,20,65,["calcite","decorative stone"],42),
  material(16,"Quartzite","metamorphic","#d4b4c0",93,86,3,1,["quartz","gold"],42),
  material(17,"Lumenstone","fantasy","#45c8b5",52,63,28,25,["lumen crystal"],70),
  material(18,"Aetherglass","fantasy","#9875e6",88,48,5,2,["aether shard"],80),
  material(19,"Embervein","fantasy","#e45b37",70,65,15,8,["ember crystal"],75)
];
const clamp=(v:number)=>Math.round(Math.max(0,Math.min(100,v)));
function hash(text:string):number { let h=2166136261; for(let i=0;i<text.length;i++) h=Math.imul(h^text.charCodeAt(i),16777619); h=Math.imul(h^(h>>>16),0x85ebca6b); h=Math.imul(h^(h>>>13),0xc2b2ae35); return ((h^(h>>>16))>>>0)/4294967296; }
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(t:number)=>t*t*(3-2*t);
function noise(seed:string,x:number,y:number):number {
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
  return mix(mix(hash(`${seed}:${i}:${j}`),hash(`${seed}:${i+1}:${j}`),u),mix(hash(`${seed}:${i}:${j+1}`),hash(`${seed}:${i+1}:${j+1}`),u),v);
}
const catalogFor=(fantasy:boolean)=>GEOLOGICAL_MATERIALS.filter(m=>fantasy||m.family!=="fantasy").map(m=>({...m,minerals:[...m.minerals]}));
const select=(ids:number[],v:number)=>ids[Math.min(ids.length-1,Math.floor(v*ids.length))];
/** Uses original-grid adjacency, not the B.1 sampled candidate routes. */
export function generateGeology(registry:UndergroundRegistry,graph:ReferenceGrid,fantasy=false,seed=`${registry.seed}:geology-v1`):UndergroundGeology {
  const n=registry.points.length;
  if(graph.points.length!==n || graph.cells.c.length!==n || graph.cells.h.length!==n || graph.points.some((p,i)=>p[0]!==registry.points[i][0]||p[1]!==registry.points[i][1])) throw new Error("Geology requires the attached original grid");
  const catalog=catalogFor(fantasy);
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const [x,y] of registry.points){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
  const scale=Math.max(1,maxX-minX,maxY-minY);
  const field=(i:number,key:string,freq:number)=>{const [x,y]=registry.points[i];return noise(`${seed}:${key}`,(x-minX)/scale*freq,(y-minY)/scale*freq);};
  const interfaces:UndergroundGeology["interfaces"]=[[],[]];
  const columnMaterial:UndergroundGeology["columnMaterial"]=[[],[],[]];
  const columnFormation:UndergroundGeology["columnFormation"]=[[],[],[]];
  const stress:number[]=[], faultField:number[]=[], fracture:number[]=Array(n).fill(0);
  for(let i=0;i<n;i++) {
    const basin=field(i,"basin",5), rock=field(i,"rock",8), deep=field(i,"deep",4), terrain=graph.cells.h[i]/100;
    const cover=Math.round(120+1250*basin*(1-.55*terrain));
    const transition=cover+Math.round(500+3100*field(i,"thickness",4));
    interfaces[0].push(cover); interfaces[1].push(transition);
    stress.push(field(i,"stress",6)); faultField.push(field(i,"fault",5));
    let upper=select([1,2,3,4,5,6],rock);
    if(terrain>.58 && basin<.42) upper=select([7,8,10,11,12,13],rock);
    const middle=basin>.52?select([1,2,3,4,12,15],field(i,"middle",7)):select([7,8,10,11,12,13,14],field(i,"middle",7));
    const bottom=select([7,8,9,13,14,15,16],deep);
    columnMaterial[0].push(upper);columnMaterial[1].push(middle);columnMaterial[2].push(bottom);
    if(fantasy){for(let s=0;s<3;s++){const f=field(i,`fantasy-${s}`,12);if(f>.82)columnMaterial[s][i]=17+Math.min(2,Math.floor((f-.82)/.06));}}
  }
  const faults:UndergroundGeology["faults"]=[];
  for(let i=0;i<n;i++) for(const j of graph.cells.c[i]) {
    if(j<=i||j>=n)continue;
    // Contour-crossing edges in a coherent regional field, not an independent per-cell roll.
    if((faultField[i]>.5)===(faultField[j]>.5))continue;
    const strength=clamp(35+45*(stress[i]+stress[j])/2+Math.abs(faultField[i]-faultField[j])*80);
    faults.push({a:i,b:j,strength,throwFeet:Math.round((faultField[j]>faultField[i]?1:-1)*(20+strength*4))});
    fracture[i]=Math.max(fracture[i],strength);fracture[j]=Math.max(fracture[j],strength);
  }
  faults.sort((a,b)=>a.a-b.a||a.b-b.b);
  // Propagate a weaker fracture halo one graph edge away. Snapshot prevents order effects.
  const faultFracture=fracture.slice();
  for(let i=0;i<n;i++)for(const j of graph.cells.c[i])fracture[i]=Math.max(fracture[i],Math.round((faultFracture[j]??0)*.45));
  // Connected same-material components within each column interval. Adjacent intervals can be
  // the same material yet remain distinct stratigraphic units. Identity = interval*n + lowest cell + 1.
  for(let s=0;s<3;s++) {
    const ids=columnFormation[s];
    for(let i=0;i<n;i++)ids[i]=0;
    for(let i=0;i<n;i++)if(!ids[i]) {
      const id=s*n+i+1, stack=[i]; ids[i]=id;
      while(stack.length){const a=stack.pop()!;for(const b of graph.cells.c[a])if(b>=0&&b<n&&!ids[b]&&columnMaterial[s][a]===columnMaterial[s][b]){ids[b]=id;stack.push(b);}}
    }
  }
  const layers=registry.layers.map((l):GeologicalLayer=>{
    const out:GeologicalLayer={id:l.id,stratum:[],material:[],formation:[],hardness:[],stability:[],fracture:[],permeability:[],dissolution:[],mineralPotential:[]};
    for(let i=0;i<n;i++){
      const depth=(l.floorDepth[i]+l.ceilingDepth[i])/2;
      const s=depth<interfaces[0][i]?0:depth<interfaces[1][i]?1:2;
      const m=catalog[columnMaterial[s][i]-1];
      const f=clamp(8+stress[i]*24+fracture[i]*(.95-Math.min(.35,depth/18000)));
      out.stratum.push(s);out.material.push(m.id);out.formation.push(columnFormation[s][i]);out.hardness.push(m.hardness);
      out.fracture.push(f);out.stability.push(clamp(m.stability-f*.50));
      out.permeability.push(clamp(m.permeability+(100-m.permeability)*f*.005));
      out.dissolution.push(m.dissolution);
      out.mineralPotential.push(clamp(m.mineralPotential*.65+field(i,`mineral-${s}`,9)*25+f*.20));
    }
    return out;
  });
  return {schema:1,reference:registry.fingerprint,seed,fantasy,catalog,interfaces,columnMaterial,columnFormation,faults,layers};
}

/** Validate the optional extension before native adoption; preserve B.1 saves with no geology. */
export function validateGeology(value:unknown,r:UndergroundRegistry,graph?:ReferenceGrid):void {
  const bad=()=>{throw new Error("Invalid UFCP geological registry (schema 1)");};
  const g=value as UndergroundGeology;
  if(!g||g.schema!==1||g.reference!==r.fingerprint||typeof g.seed!=="string"||typeof g.fantasy!=="boolean")return bad();
  const catalog=catalogFor(g.fantasy), n=r.points.length;
  if(!Array.isArray(g.catalog)||g.catalog.length!==catalog.length||g.catalog.some((m,i)=>!m||Object.entries(catalog[i]).some(([k,v])=>JSON.stringify(m[k as keyof GeologicalMaterial])!==JSON.stringify(v))))return bad();
  const rows=(v:unknown,count:number):v is number[][]=>Array.isArray(v)&&v.length===count&&v.every(row=>Array.isArray(row)&&row.length===n&&row.every(Number.isFinite));
  if(!rows(g.interfaces,2)||!rows(g.columnMaterial,3)||!rows(g.columnFormation,3))return bad();
  const integer=(v:number,lo:number,hi:number)=>Number.isInteger(v)&&v>=lo&&v<=hi;
  for(let i=0;i<n;i++){
    if(g.interfaces[0][i]<=0||g.interfaces[1][i]<=g.interfaces[0][i])return bad();
    for(let s=0;s<3;s++){
      const id=g.columnFormation[s][i],m=g.columnMaterial[s][i];
      if(!integer(m,1,catalog.length)||!integer(id,s*n+1,s*n+i+1))return bad();
      const root=id-s*n-1;
      if(g.columnFormation[s][root]!==id||g.columnMaterial[s][root]!==m)return bad();
    }
  }
  if(!Array.isArray(g.faults)||g.faults.length>n*12)return bad();
  let lastA=-1,lastB=-1;
  for(const f of g.faults){if(!f||!integer(f.a,0,n-1)||!integer(f.b,f.a+1,n-1)||!integer(f.strength,1,100)||!Number.isFinite(f.throwFeet)||f.throwFeet===0||(graph&&!graph.cells.c[f.a].includes(f.b))||f.a<lastA||(f.a===lastA&&f.b<=lastB))return bad();lastA=f.a;lastB=f.b;}
  if(!Array.isArray(g.layers)||g.layers.length!==r.layers.length)return bad();
  const indices=["hardness","stability","fracture","permeability","dissolution","mineralPotential"] as const;
  for(const [k,l] of g.layers.entries()){
    if(!l||l.id!==r.layers[k].id||![l.stratum,l.material,l.formation,...indices.map(key=>l[key])].every(row=>Array.isArray(row)&&row.length===n))return bad();
    for(let i=0;i<n;i++){
      const d=(r.layers[k].floorDepth[i]+r.layers[k].ceilingDepth[i])/2,s=d<g.interfaces[0][i]?0:d<g.interfaces[1][i]?1:2;
      if(l.stratum[i]!==s||l.material[i]!==g.columnMaterial[s][i]||l.formation[i]!==g.columnFormation[s][i]||indices.some(key=>!integer(l[key][i],0,100)))return bad();
      const m=catalog[l.material[i]-1];
      if(l.hardness[i]!==m.hardness||l.dissolution[i]!==m.dissolution||l.stability[i]!==clamp(m.stability-l.fracture[i]*.50)||l.permeability[i]!==clamp(m.permeability+(100-m.permeability)*l.fracture[i]*.005))return bad();
    }
  }
}
