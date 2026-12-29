import { expect, it } from "vitest";
import { Burgs } from "@/model/political/burgs-generator";
import { Underground } from "@/model/underground/registry";
import { parseUnderground } from "@/model/underground/geography";
import { generateMap } from "./real-map.testing";

it("generates independent underground site graphs on a native map and preserves existing civilization", async () => {
  await generateMap({seed:"UFCP-3D-REV01B3-native",points:3000});
  const registry=Underground.generate();
  Underground.geology();
  const ground=pack.burgs.find(b=>b.i&&!b.removed&&!b.flying&&!b.underground)!;
  const [,upper,deep,sky]=Burgs.addVerticalPilot(ground.cell);
  const before=JSON.stringify({height:Array.from(grid.cells.h),slots:Array.from(pack.cells.burg),routes:pack.routes,states:pack.states,markets:pack.markets});
  const terrain=Underground.terrain();
  expect(terrain.layers).toHaveLength(4);
  expect(terrain.layers.every(l=>l.cells.length>=registry.points.length)).toBe(true);
  expect(JSON.stringify(Underground.terrain())).toBe(JSON.stringify(terrain));
  expect(pack.burgs[upper].undergroundTerrainCell).toBeDefined();
  expect(pack.burgs[deep].undergroundTerrainCell).toBeDefined();
  expect(pack.burgs[sky].undergroundTerrainCell).toBeUndefined();
  const c=pack.underground!.terrain!.layers[0].cells[0];
  Underground.terrainEdit(1,0,c.floorDepth,c.ceilingDepth);
  Underground.adopt(parseUnderground(JSON.stringify(pack.underground)));
  expect(pack.underground?.terrain?.layers[0].cells[0].floorDepth).toBe(c.floorDepth);
  expect(JSON.stringify({height:Array.from(grid.cells.h),slots:Array.from(pack.cells.burg),routes:pack.routes,states:pack.states,markets:pack.markets})).toBe(before);
},30000);
