import type { UndergroundRegistry, UndergroundTerrain, UndergroundTerrainCell, UndergroundTerrainLayer } from "@/types/underground";
import type { ReferenceGrid } from "./geography";

const MAX_SITES=400_000;
const round=(x:number)=>Math.round(x*100)/100;
function hash(s:string):number {let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return ((h^(h>>>16))>>>0)/4294967296;}
export function geologyKey(r:UndergroundRegistry):string {
  // Fingerprint the actual geological content, including manually imported catalogues.
  return String(hash(JSON.stringify(r.geology) ?? ""));
}
function bands(r:UndergroundRegistry,l:number):[number,number]{
  let lo=Infinity,hi=-Infinity;const layer=r.layers[l];
  for(let i=0;i<r.points.length;i++){lo=Math.min(lo,layer.ceilingDepth[i]);hi=Math.max(hi,layer.floorDepth[i]);}
  return [lo,hi];
}
function siteBounds(r:UndergroundRegistry,k:number,ref:number,allBands:[number,number][]):[number,number]{
  // Imported B.1 envelopes may overlap globally even if each reference column is ordered.
  // Constrain both sides to the original inter-layer gap at this reference column.
  const l=r.layers[k];let [lo,hi]=allBands[k];
  if(k>0&&lo<=allBands[k-1][1])lo=l.ceilingDepth[ref];
  if(k+1<r.layers.length&&hi>=allBands[k+1][0])hi=l.floorDepth[ref];
  return [lo,hi];
}
function properties(r:UndergroundRegistry,l:number,reference:number,floor:number,ceiling:number){
  const g=r.geology!;const depth=(floor+ceiling)/2;
  const stratum=depth<g.interfaces[0][reference]?0:depth<g.interfaces[1][reference]?1:2;
  const material=g.columnMaterial[stratum][reference],formation=g.columnFormation[stratum][reference],fracture=g.layers[l].fracture[reference];
  const m=g.catalog[material-1];
  const terrain:UndergroundTerrainCell["terrain"]=fracture>=60?"fractured":m.dissolution>=60?"soluble":m.stability<50?"weak":"competent";
  return {stratum,material,formation,fracture,terrain};
}
const elevation=(r:UndergroundRegistry,c:UndergroundTerrainCell)=>r.referenceElevation[c.reference]-c.floorDepth;
const key=(a:number,b:number)=>`${Math.min(a,b)}:${Math.max(a,b)}`;
function distance(a:readonly number[],b:readonly number[]){return Math.hypot(a[0]-b[0],a[1]-b[1]);}
function derive(r:UndergroundRegistry,l:UndergroundTerrainLayer, faultMap:Map<string,number>){
  for(const c of l.cells)Object.assign(c,properties(r,l.id-1,c.reference,c.floorDepth,c.ceilingDepth));
  for(const e of l.edges){const a=l.cells[e.a],b=l.cells[e.b];e.fault=faultMap.get(key(a.reference,b.reference))??0;e.boundary=a.formation!==b.formation;
    e.gradient=round(Math.abs(elevation(r,a)-elevation(r,b))/Math.max(.01,distance(a.point,b.point)));
    e.barrier=e.fault>=65||(e.boundary&&Math.abs(r.geology!.catalog[a.material-1].hardness-r.geology!.catalog[b.material-1].hardness)>=35);}
  const blocked=new Set(l.edges.filter(e=>e.barrier).map(e=>key(e.a,e.b)));
  // Structural barriers separate potential drainage basins. Strict downhill prevents cycles.
  for(let i=0;i<l.cells.length;i++){const c=l.cells[i];let best=i;for(const j of l.neighbors[i])if(!blocked.has(key(i,j))&&elevation(r,l.cells[j])<elevation(r,l.cells[best]))best=j;c.downhill=best===i?-1:best;c.basin=-1;}
  for(let i=0;i<l.cells.length;i++){let j=i;const path:number[]=[];while(l.cells[j].basin<0&&l.cells[j].downhill!==-1){path.push(j);j=l.cells[j].downhill;}const sink=l.cells[j].basin<0?j:l.cells[j].basin;l.cells[j].basin=sink;for(const p of path)l.cells[p].basin=sink;}
}
function faults(r:UndergroundRegistry){return new Map(r.geology!.faults.map(f=>[key(f.a,f.b),f.strength]));}
/** Local site subdivision, not a Voronoi tessellation. Each layer has its own positions and topology. */
export function generateTerrain(r:UndergroundRegistry,graph:ReferenceGrid,seed=`${r.seed}:terrain-v1`):UndergroundTerrain {
  if(!r.geology)throw new Error("Generate geology first");
  const n=r.points.length;if(graph.points.length!==n||graph.cells.c.length!==n||graph.points.some((p,i)=>p[0]!==r.points[i][0]||p[1]!==r.points[i][1]))throw new Error("Terrain requires attached reference grid");
  let extra=MAX_SITES-n*r.layers.length;const faultMap=faults(r);
  const throwField=Array(n).fill(0) as number[], throwCount=Array(n).fill(0) as number[];
  for(const f of r.geology.faults){throwField[f.a]-=f.throwFeet/2;throwField[f.b]+=f.throwFeet/2;throwCount[f.a]++;throwCount[f.b]++;}
  // Independent regional positions, with geology-driven refinement in fractured or soluble substrate.
  const byLayer:number[][][]=[], allBands=r.layers.map((_,i)=>bands(r,i));
  const layers=r.layers.map((source,k)=>{
    const gl=r.geology!.layers[k], cells:UndergroundTerrainCell[]=[], groups:number[][]=[];
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const p of r.points){minX=Math.min(minX,p[0]);minY=Math.min(minY,p[1]);maxX=Math.max(maxX,p[0]);maxY=Math.max(maxY,p[1]);}
    for(let i=0;i<n;i++){
      const [lo,hi]=siteBounds(r,k,i,allBands);
      const p=r.points[i];let spacing=Infinity;for(const j of graph.cells.c[i]){const d=distance(p,r.points[j]);if(d>0)spacing=Math.min(spacing,d);}if(!Number.isFinite(spacing))spacing=1;
      const random=(s:string)=>hash(`${seed}:${k}:${i}:${s}`);
      const count=extra>0&&random("split")<.12+gl.fracture[i]/400+gl.dissolution[i]/500?2:1;if(count===2)extra--;
      const ids:number[]=[];groups.push(ids);
      const angle=random("angle")*2*Math.PI;
      for(let q=0;q<count;q++){
        const radius=spacing*(count===2?.18:.06+.1*random("offset")),sign=q===0?1:-1;
        const x=Math.max(minX-spacing*.2,Math.min(maxX+spacing*.2,p[0]+Math.cos(angle)*radius*sign));
        const y=Math.max(minY-spacing*.2,Math.min(maxY+spacing*.2,p[1]+Math.sin(angle)*radius*sign));
        // Base reference envelope blended with adjacent columns, then geological relief and fault proxies.
        const adj=graph.cells.c[i];const avg=adj.length?adj.reduce((s,j)=>s+(source.floorDepth[j]+source.ceilingDepth[j])/2,0)/adj.length:source.nominalDepth;
        const local=(source.floorDepth[i]+source.ceilingDepth[i])/2;
        const displacement=r.geology!.faults.length?gl.fracture[i]/100:0;
        const centre=Math.max(lo+(hi-lo)*.16,Math.min(hi-(hi-lo)*.16,local*.65+avg*.35+Math.max(-(hi-lo)*.12,Math.min((hi-lo)*.12,throwField[i]/Math.max(1,throwCount[i])*.2))+(random(`relief${q}`)-.5)*(hi-lo)*(.18+.35*displacement)));
        const half=(hi-lo)*(.045+.09*(1-gl.hardness[i]/100)+.03*random(`thickness${q}`));
        let floorDepth=round(Math.min(hi,centre+half)),ceilingDepth=round(Math.max(lo,centre-half));
        if(floorDepth>hi||ceilingDepth<lo||floorDepth<=ceilingDepth){floorDepth=source.floorDepth[i];ceilingDepth=source.ceilingDepth[i];}
        ids.push(cells.length);cells.push({reference:i,point:[x,y],floorDepth,ceilingDepth,...properties(r,k,i,floorDepth,ceilingDepth),basin:-1,downhill:-1});
      }
    }
    const neighbors=Array.from({length:cells.length},()=>[] as number[]),edges:UndergroundTerrainLayer["edges"]=[];
    const connect=(a:number,b:number)=>{if(a>b)[a,b]=[b,a];if(a===b||neighbors[a].includes(b))return;neighbors[a].push(b);neighbors[b].push(a);edges.push({a,b,fault:0,boundary:false,barrier:false,gradient:0});};
    for(let i=0;i<n;i++){
      if(groups[i].length===2)connect(groups[i][0],groups[i][1]);
      for(const j of graph.cells.c[i])if(j>i){
        let bestA=groups[i][0],bestB=groups[j][0],d=Infinity;
        for(const a of groups[i])for(const b of groups[j]){const v=distance(cells[a].point,cells[b].point);if(v<d){d=v;bestA=a;bestB=b;}}
        connect(bestA,bestB);
        // Fractured contacts can have an additional local adjacency, not a passage.
        if((faultMap.get(key(i,j))??0)>=55&&groups[i].length===2&&groups[j].length===2)connect(groups[i].find(a=>a!==bestA)!,groups[j].find(b=>b!==bestB)!);
      }
    }
    neighbors.forEach(a=>a.sort((a,b)=>a-b));edges.sort((a,b)=>a.a-b.a||a.b-b.b);
    const layer={id:source.id,cells,neighbors,edges};derive(r,layer,faultMap);byLayer.push(groups);return layer;
  });
  const connections=r.connections.map(c=>{
    const a=byLayer[c.fromLayer-1][c.fromCell],b=byLayer[c.toLayer-1][c.toCell];let fromCell=a[0],toCell=b[0],d=Infinity;
    for(const i of a)for(const j of b){const v=distance(layers[c.fromLayer-1].cells[i].point,layers[c.toLayer-1].cells[j].point);if(v<d){d=v;fromCell=i;toCell=j;}}
    return {...c,fromCell,toCell};
  });
  return {schema:1,reference:r.fingerprint,geologyKey:geologyKey(r),seed,layers,connections};
}
export function terrainCellAt(t:UndergroundTerrain,layerId:number,reference:number,x:number,y:number):number|undefined {
  const l=t.layers[layerId-1];if(!l)return;let best:number|undefined,d=Infinity;
  // Sorted reference IDs: binary search then inspect at most two local sites.
  let lo=0,hi=l.cells.length;while(lo<hi){const m=(lo+hi)>>>1;if(l.cells[m].reference<reference)lo=m+1;else hi=m;}
  for(let i=lo;i<l.cells.length&&l.cells[i].reference===reference;i++){const v=distance(l.cells[i].point,[x,y]);if(v<d){d=v;best=i;}}return best;
}
export function editTerrain(r:UndergroundRegistry,layerId:number,cellId:number,floorDepth:number,ceilingDepth:number):void {
  const l=r.terrain?.layers[layerId-1],c=l?.cells[cellId];if(!l||!c||!Number.isInteger(cellId))throw new Error("Select a valid terrain cell");
  const [lo,hi]=siteBounds(r,layerId-1,c.reference,r.layers.map((_,i)=>bands(r,i)));floorDepth=round(floorDepth);ceilingDepth=round(ceilingDepth);
  if(!Number.isFinite(floorDepth)||!Number.isFinite(ceilingDepth)||ceilingDepth<lo||floorDepth>hi||floorDepth<=ceilingDepth)throw new Error(`Use ordered depths within ${lo}–${hi} ft`);
  c.floorDepth=floorDepth;c.ceilingDepth=ceilingDepth;derive(r,l,faults(r));
}
export function validateTerrain(t:UndergroundTerrain,r:UndergroundRegistry):void {
  const bad=()=>{throw new Error("Invalid UFCP underground terrain registry");};
  if(!t||t.schema!==1||!r.geology||t.reference!==r.fingerprint||t.geologyKey!==geologyKey(r)||typeof t.seed!=="string"||!Array.isArray(t.layers)||t.layers.length!==r.layers.length||!Array.isArray(t.connections))return bad();
  let total=0;const fm=faults(r), allBands=r.layers.map((_,i)=>bands(r,i));
  for(let k=0;k<t.layers.length;k++){
    const l=t.layers[k];if(!l||l.id!==k+1||!Array.isArray(l.cells)||!Array.isArray(l.neighbors)||!Array.isArray(l.edges)||l.cells.length!==l.neighbors.length||l.cells.length<r.points.length||l.cells.length>2*r.points.length||(total+=l.cells.length)>MAX_SITES)return bad();
    let prev=-1,repeats=0;
    for(const c of l.cells){if(!c||!Number.isInteger(c.reference)||c.reference<0||c.reference>=r.points.length||c.reference<prev||c.reference>prev+1||!Array.isArray(c.point)||c.point.length!==2||!c.point.every(Number.isFinite)||!Number.isFinite(c.floorDepth)||!Number.isFinite(c.ceilingDepth)||c.floorDepth<=c.ceilingDepth)return bad();const [lo,hi]=siteBounds(r,k,c.reference,allBands);if(c.floorDepth>hi||c.ceilingDepth<lo)return bad();if(c.reference===prev){if(++repeats>1)return bad();}else repeats=0;prev=c.reference;}
    if(prev!==r.points.length-1)return bad();
    const index=(v:number)=>Number.isInteger(v)&&v>=0&&v<l.cells.length;const es=new Set<string>();
    for(const e of l.edges){if(!e||!index(e.a)||!index(e.b)||e.a>=e.b||es.has(key(e.a,e.b)))return bad();es.add(key(e.a,e.b));}
    let degree=0;for(let i=0;i<l.neighbors.length;i++){const row=l.neighbors[i];if(!Array.isArray(row)||new Set(row).size!==row.length||row.some(j=>!index(j)||!es.has(key(i,j))))return bad();degree+=row.length;}
    if(degree!==2*es.size)return bad();for(const e of l.edges)if(!l.neighbors[e.a].includes(e.b)||!l.neighbors[e.b].includes(e.a))return bad();
    // Recompute derived fields to reject corrupt basins, gradients, geology or barriers.
    const copy:UndergroundTerrainLayer={id:l.id,cells:l.cells.map(c=>({...c})),edges:l.edges.map(e=>({...e})),neighbors:l.neighbors};derive(r,copy,fm);
    for(let i=0;i<l.cells.length;i++)for(const f of ["stratum","material","formation","fracture","terrain","basin","downhill"] as const)if(l.cells[i][f]!==copy.cells[i][f])return bad();
    for(let i=0;i<l.edges.length;i++)for(const f of ["fault","boundary","barrier","gradient"] as const)if(l.edges[i][f]!==copy.edges[i][f])return bad();
  }
  if(t.connections.length!==r.connections.length)return bad();
  for(let i=0;i<t.connections.length;i++){const c=t.connections[i],ref=r.connections[i];if(!c||c.kind!=="candidate"||c.fromLayer!==ref.fromLayer||c.toLayer!==ref.toLayer||!Number.isInteger(c.fromCell)||!Number.isInteger(c.toCell)||t.layers[c.fromLayer-1].cells[c.fromCell]?.reference!==ref.fromCell||t.layers[c.toLayer-1].cells[c.toCell]?.reference!==ref.toCell)return bad();}
}
