# UFCP-3D-REV01.B.3 — Underground Cell Graphs and Heightmaps

**Disposition:** source development candidate, based on the exact supplied REV01.B.2 source ZIP (FMG 1.164.0). Original archives unchanged. All previous revisions retained. Twelve new focused checks and 32 prior checks passed. Strict standalone terrain/geology/geography TypeScript validation passed. Ten modified/new TypeScript files have zero parse errors. Full build, native browser operation and desktop acceptance remain unverified.

## Operations delivered

| ID | Implementation |
|---|---|
| B.3A | Each layer has its own independently positioned site graph, with one or two sites per original reference cell. Geology-driven local subdivision, nearest site bridges along reference edges, reciprocal adjacency and canonical edge IDs. |
| B.3B | Samples B.2 geological columns at each site's refined envelope midpoint. Classifies competent, weak, soluble and fractured substrate. |
| B.3C | Independent floor depths in feet; absolute floor elevation = original reference elevation minus floor depth. |
| B.3D | Independent ceiling depths in feet, with ordered nonoverlapping depth envelopes. |
| B.3E | Formation boundaries and structural barrier flags on edges. Strong faults (65+) or large hardness contrast (35+) across formation boundaries classify barriers. |
| B.3F | Gradient proxy in feet per map-coordinate unit. Strict downhill graph drainage excluding structural barriers identifies potential basin sinks. No water movement is simulated. |
| B.3G | Signed geological throw proxies adjust local relief; fracture and dissolution indices influence site refinement, strong fault edges can add a second local bridge. |
| B.3H | Existing B.1 vertical candidates are remapped to closest compatible terrain-site pairs; B.1 references preserved. Burgs receive an additional terrain-cell reference without changing their declared depth, position, state or ownership. |
| B.3I | Native Burgs Overview generation command, numeric site height editor, read/selection highlight, graph, floor, ceiling, substrate, gradient and basin views. |
| B.3J | Optional terrain registry persisted through existing native underground save record and JSON exports; parser validates topology, geology and derived fields; deterministic pilot data and rendered atlas. |

## Model contract

`pack.underground.terrain` is an optional nested schema 1 record. Earlier B.1 and B.2 maps need no migration. Native record 57 (zero-based) remains the existing underground registry. The terrain registry stores `schema`, `reference`, `geologyKey`, `seed`, `layers`, and `connections`. Every layer has local `cells`, `neighbors`, `edges` and `id`; local IDs are zero-based array indexes. Site records store `reference`, `point`, `floorDepth`, `ceilingDepth`, `stratum`, `material`, `formation`, `fracture`, `terrain`, `basin`, `downhill`. `downhill=-1` is a potential sink; `basin` points to the local sink. Edges store canonical `a`, `b`, `fault`, `boundary`, `barrier`, `gradient`. Candidate connections preserve the original B.1 endpoints' reference identities but use new local site IDs.

`Burg.undergroundCell` continues to identify the original-grid reference; `Burg.undergroundTerrainCell` is the independently indexed B.3 site. Associations choose the nearest site within the burg's original reference column. Depth is not automatically changed and does not imply occupancy of a proven void. Site IDs reproduce for identical inputs; explicit regeneration may change them. Replacing geography or geology discards derived terrain, including manual edits (confirmation in native controls). Explicit regeneration re-associates burgs. Detached geography preserves the saved terrain data while clearing live associations. Save parser recomputes terrain-derived material classification, barrier, gradient and basin fields and rejects inconsistent data.

Generation uses independent seed `${registry.seed}:terrain-v1`, does not consume global random state, and does not modify surface geography or surface ownership, routes, states or markets. The geology content key is a deterministic 32-bit hash, not a cryptographic checksum. Terrain site budget is 400,000, separate from the B.1 reference layer-cell budget; near the cap some or all local subdivision is omitted. The current graph is a locally refined site mesh anchored to the original grid, not an independently tessellated Voronoi polygon graph. No new third-party dependencies or external art assets. Terrain positions are generated procedurally near reference points and are not survey-quality geometry. Depth envelopes are provisional geological terrain, not cavern voids. Absolute elevation uses the reference column's existing height conversion, not interpolated surface topography. A site height edit recalculates the complete affected layer's derived data; large-map editing and save-size performance are not benchmarked.

## Native use after successful build

1. Open a disposable native map. Tools > Burgs Overview (Shift+T). Generate below if no attached B.1 geography; Generate geology if no B.2 geology. Retain existing saved geography/geology if present.
2. Click **Generate terrain**. An explicit confirmation protects existing terrain and manual height edits. Select an underground layer (U1–U4) and a new overlay: Independent terrain graph, Floor elevation, Ceiling elevation, Geological terrain, Terrain gradient, or Potential basins.
3. To edit the selected layer, enter its local terrain-site index in **Terrain site**, click **Read site**, review the reference ID and x/y coordinates plus the cyan map selection, and enter both depths in feet. Click **Apply heights**. The floor must be deeper than the ceiling and both must remain inside the permissible original layer envelope. The editor works by local site ID, not freehand painting. Graph overlays use sampled colored points/edges, not polygon fills. Potential basins are hypothetical relief sinks, not generated lakes.
4. Save a new `.map`, reload, compare terrain and burg records, and export Full JSON. Keep original backups; unmodified upstream FMG and previous candidates have not been shown to preserve this extension.
5. Verify existing ground and flying settlements and all established surface features remain unchanged. Test regenerated substrate/terrain only on a copy.

Optional new-world API: `GenerationPipeline.run({undergroundDepths:[150,800,2000,5000],undergroundGeology:{fantasy:false},undergroundTerrain:true})`. Ordinary world generation remains opt-out.

## Validation

- `ufcp-rev01b3/terrain-smoke.cjs`: 12 focused checks, actual TypeScript model, native `Save.prepareMapData`, native `splitRecords`, and actual overlay renderer with application/DOM doubles. Deterministic and alternative seeds, local topology, floor/ceiling constraints, material reconciliation, fault edges and barriers, strict-downhill basins, vertical endpoint references, burg association and detachment, height edits and serialization, malformed rejection and legacy compatibility, geological replacement, singleton graph, and SVG emission.
- REV01.A 11, B.1 11, B.2 10 checks passed again. Previous test loaders changed only to resolve the new terrain module. Total 44 focused checks passed.
- Strict standalone `tsc -p ufcp-rev01b3/tsconfig.foundation.json` passed; syntax check covers all ten changed/new TS files. Full build attempted: TS2688 missing `node` and `vite/client` types. Available Node 22.16.0 is below required >=24. No native browser or desktop test execution. A native generated-map scenario is included but not executed here.
- `pilot-registry.json` is actual deterministic synthetic 96-reference-cell registry; four layers, 485 terrain sites (121/126/122/116), 798 edges, 166 structural barriers, 109 potential basin sinks and 10 vertical candidates. `pilot-atlas.png` renders the actual data as graph, floor and ceiling panels. This is not a full playable native `.map` or application screenshot.

On a compatible development machine with dependencies:

```sh
npm ci
npm run build
npm run test:scenarios -- src/model/underground-terrain.scenarios.test.ts src/model/underground-geology-materials.scenarios.test.ts src/model/underground-geography.scenarios.test.ts src/model/underground-burgs.scenarios.test.ts src/model/skyburg-sync.scenarios.test.ts
node ufcp-rev01b3/terrain-smoke.cjs
node ufcp-rev01b2/geology-smoke.cjs
node ufcp-rev01b1/geography-smoke.cjs
node ufcp-rev01a/model-smoke.cjs
npm run dev
```

## Next development

REV01.B.4 — Natural Caverns, Passages and Inhabitable Voids. Use geological material, fracture, dissolution, stability, depth envelopes, and barrier-aware terrain relationships to distinguish actual open volumes from solid rock. Generate connected and isolated cave systems, passages, ceiling support, collapse candidates, and traversable connectivity. Retain B.3 graphs and existing burg identities; do not treat every B.3 edge as a tunnel or every envelope as habitable.
