import { expect, it } from "vitest";
import { Underground } from "@/model/underground/registry";
import { parseUnderground } from "@/model/underground/geography";
import { validateHydrology } from "@/model/underground/hydrology";
import { generateMap } from "./real-map.testing";

it("generates native hydrology, retains the existing world and round-trips water edits", async () => {
  await generateMap({seed:"UFCP-3D-REV01B5-native",points:3000});
  Underground.generate();Underground.geology();Underground.terrain();Underground.caverns();
  const world=()=>JSON.stringify({height:Array.from(grid.cells.h),burgs:pack.burgs,slots:Array.from(pack.cells.burg),rivers:pack.rivers,routes:pack.routes,states:pack.states,markets:pack.markets});
  const before=world(), h=Underground.hydrology();
  expect(h.layers).toHaveLength(4);
  expect(JSON.stringify(Underground.hydrology())).toBe(JSON.stringify(h));
  Underground.hydrologyEdit({layer:1,cell:0,rechargeFactor:.5,reservoir:false});
  const saved=JSON.stringify(pack.underground);Underground.adopt(parseUnderground(saved));
  expect(JSON.stringify(pack.underground)).toBe(saved);
  const registry=pack.underground!;
  expect(registry.hydrology!.overrides[0].rechargeFactor).toBe(.5);
  validateHydrology(registry.hydrology!,registry);
  expect(world()).toBe(before);
},30000);
