import { expect, it } from "vitest";
import { Underground } from "@/model/underground/registry";
import { parseUnderground } from "@/model/underground/geography";
import { validateEcology } from "@/model/underground/ecology";
import { generateMap } from "./real-map.testing";

it("generates the complete underground world on native FMG geography", async () => {
  await generateMap({ seed: "UFCP-INFRA-B8", points: 3000 });
  const surface = () => JSON.stringify({ heights: Array.from(grid.cells.h), slots: Array.from(pack.cells.burg), burgs: pack.burgs, states: pack.states, routes: pack.routes, rivers: pack.rivers, markets: pack.markets });
  const before = surface();
  const registry = Underground.generate();
  Underground.geology(); Underground.terrain(); Underground.caverns(); Underground.hydrology();
  Underground.vertical(); Underground.environment();
  const ecology = Underground.ecology();
  validateEcology(ecology, registry);
  expect(ecology.layers).toHaveLength(4);
  expect(JSON.stringify(Underground.ecology())).toBe(JSON.stringify(ecology));
  const serialized = JSON.stringify(registry);
  Underground.adopt(parseUnderground(serialized));
  expect(JSON.stringify(pack.underground)).toBe(serialized);
  expect(surface()).toBe(before);
}, 120000);
