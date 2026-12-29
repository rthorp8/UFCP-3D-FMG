import { expect, it } from "vitest";
import { Underground } from "@/model/underground/registry";
import { parseUnderground } from "@/model/underground/geography";
import { validateVertical } from "@/model/underground/vertical";
import { generateMap } from "./real-map.testing";

it("generates vertical geography without replacing the native surface world", async () => {
  await generateMap({seed:"UFCP-3D-REV01B6-native",points:3000});
  Underground.generate();Underground.geology();Underground.terrain();Underground.caverns();Underground.hydrology();
  const world=()=>JSON.stringify({height:Array.from(grid.cells.h),burgs:pack.burgs,slots:Array.from(pack.cells.burg),rivers:pack.rivers,routes:pack.routes,states:pack.states,markets:pack.markets});
  const before=world(), v=Underground.vertical();
  expect(JSON.stringify(Underground.vertical())).toBe(JSON.stringify(v));
  const r=pack.underground!;validateVertical(v,r);
  const saved=JSON.stringify(r);Underground.adopt(parseUnderground(saved));expect(JSON.stringify(pack.underground)).toBe(saved);
  expect(world()).toBe(before);
},30000);
