import { expect, it } from "vitest";
import { Underground } from "@/model/underground/registry";
import { parseUnderground } from "@/model/underground/geography";
import { validateCaverns } from "@/model/underground/caverns";
import { generateMap } from "./real-map.testing";

it("generates native cavern networks, preserves civilization and round-trips manual chamber edits", async () => {
  await generateMap({seed:"UFCP-3D-REV01B4-native",points:3000});
  Underground.generate();Underground.geology();Underground.terrain();
  const world=()=>JSON.stringify({height:Array.from(grid.cells.h),burgs:pack.burgs,slots:Array.from(pack.cells.burg),routes:pack.routes,states:pack.states,markets:pack.markets});
  const before=world();const caves=Underground.caverns();
  expect(caves.layers).toHaveLength(4);
  expect(JSON.stringify(Underground.caverns())).toBe(JSON.stringify(caves));
  const r=pack.underground!, mesh=r.terrain!.layers[0], site=mesh.cells[0];
  Underground.chamberEdit(1,0,"open",20,20,Math.min(10,Math.floor((site.floorDepth-site.ceilingDepth)*100)/100));
  const saved=JSON.stringify(r);Underground.adopt(parseUnderground(saved));
  expect(JSON.stringify(pack.underground)).toBe(saved);
  expect(pack.underground!.caverns!.layers[0].chambers[0].manual).toBe(true);
  validateCaverns(pack.underground!.caverns!,pack.underground!);
  expect(world()).toBe(before);
},30000);
