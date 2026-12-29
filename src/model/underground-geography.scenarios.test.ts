import { expect, it } from "vitest";
import { Grid } from "@/model/graph/grid-generator";
import { Burgs } from "@/model/political/burgs-generator";
import { Underground } from "@/model/underground/registry";
import { generateMap } from "./real-map.testing";

it("adds four independent reference graphs to a native generated map without replacing surface data", async () => {
  await generateMap({seed:"UFCP-3D-REV01B1-native",points:3000});
  const ground=pack.burgs.find(b=>b.i&&!b.removed&&!b.flying&&!b.underground)!;
  const before=JSON.stringify({heights:Array.from(grid.cells.h),cells:Array.from(pack.cells.burg),burgs:pack.burgs,routes:pack.routes,states:pack.states,markets:pack.markets});
  const registry=Underground.generate();
  expect(registry.layers).toHaveLength(4);
  expect(registry.points).toHaveLength(grid.points.length);
  expect(Underground.attached()).toBe(true);
  expect(JSON.stringify({heights:Array.from(grid.cells.h),cells:Array.from(pack.cells.burg),burgs:pack.burgs,routes:pack.routes,states:pack.states,markets:pack.markets})).toBe(before);
  expect(JSON.stringify(Underground.generate())).toBe(JSON.stringify(registry));
  const [surface,upper,deep,sky]=Burgs.addVerticalPilot(ground.cell);
  expect(pack.burgs[upper].undergroundCell).toBe(Grid.findCell(pack.burgs[upper].x,pack.burgs[upper].y));
  expect(pack.burgs[deep].undergroundCell).toBe(pack.burgs[upper].undergroundCell);
  expect(pack.burgs[sky].undergroundCell).toBeUndefined();
  expect(pack.cells.burg[ground.cell]).toBe(surface);
  Burgs.setUndergroundPosition(upper, 2000, 3);
  expect(pack.burgs[upper].undergroundLayer).toBe(3);
  Underground.restore(JSON.stringify(registry));
  expect(pack.burgs[upper].undergroundCell).toBeDefined();
  expect(pack.burgs[upper].depth).toBe(2000);
},30000);
