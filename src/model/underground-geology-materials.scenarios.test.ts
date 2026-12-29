import { expect, it } from "vitest";
import { Underground } from "@/model/underground/registry";
import { parseUnderground } from "@/model/underground/geography";
import { generateMap } from "./real-map.testing";

it("generates and persists geological strata on native geography without changing civilization", async () => {
  await generateMap({seed:"UFCP-3D-REV01B2-native",points:3000});
  const registry=Underground.generate();
  const before=JSON.stringify({height:Array.from(grid.cells.h),burgs:pack.burgs,slots:Array.from(pack.cells.burg),routes:pack.routes,states:pack.states,markets:pack.markets});
  const geometry=JSON.stringify(registry);
  const geology=Underground.geology();
  expect(geology.layers).toHaveLength(4);
  expect(geology.catalog).toHaveLength(16);
  expect(geology.layers.every(l=>l.material.length===grid.points.length)).toBe(true);
  expect(JSON.stringify({...registry,geology:undefined})).toBe(geometry);
  expect(JSON.stringify(Underground.geology())).toBe(JSON.stringify(geology));
  expect(JSON.stringify({height:Array.from(grid.cells.h),burgs:pack.burgs,slots:Array.from(pack.cells.burg),routes:pack.routes,states:pack.states,markets:pack.markets})).toBe(before);
  Underground.adopt(parseUnderground(JSON.stringify(registry)));
  expect(JSON.stringify(pack.underground?.geology)).toBe(JSON.stringify(geology));
  expect(Underground.geology(true).catalog).toHaveLength(19);
},30000);
