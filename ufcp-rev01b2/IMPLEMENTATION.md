# UFCP-3D-REV01.B.2 — Bedrock, Geology and Stratification

**Disposition:** source development candidate. Ten new geology checks and 22 previous model checks passed. Standalone strict TypeScript check passed. Eight changed/new TypeScript files parsed with zero syntax diagnostics. Complete FMG build, native browser load/render, and Windows/Linux desktop acceptance remain open.

**Base:** exact `UFCP-3D-REV01.B.1-source.zip`, FMG 1.164.0, with REV01.A retained. Original archives untouched. Upstream version and licensing unchanged; original procedural catalogue and code, no external assets or dependencies. This is not a rebase of an earlier private UFCP desktop package.

## Delivered operations

| ID | Implementation |
| --- | --- |
| B.2A | Stable material IDs 1–19; 16 natural rock materials, 3 optional original fantasy materials. Catalogue includes family, map color, hardness, stability, permeability, dissolution, indicative minerals and mineral potential. |
| B.2B | Coherent seed-keyed regional value-noise fields coupled to normalized native grid heights; generated beneath both land and seabed. |
| B.2C | Three geological intervals in each column, separated by two increasing depth interfaces. Connected same-material formations computed over original grid adjacency within each interval. Each layer samples its own depth-envelope midpoint. IDs derive from interval and minimum member cell, so formation IDs are reproducible for identical inputs, not stable across explicit regeneration. |
| B.2D | Hardness and stability indices; fracture damage reduces stability. |
| B.2E | Canonical original-grid edge fault candidates derived from coherent regional field contour crossings, with strength, signed relative throw proxy and a neighboring fracture halo. |
| B.2F | Base dissolution and fracture-adjusted permeability indices. |
| B.2G | Sedimentary, igneous and metamorphic material families represented in the catalogue and generated column substrate. |
| B.2H | Lumenstone, Aetherglass, Embervein are optional fantasy candidates. Explicit checkbox/API opt-in; default natural only; rare regional patches may not occur in a specific world. |
| B.2I | Indicative mineral associations and relative mineral formation potential per layer cell. No ore deposits, quantity, reserves, extraction or market supply is generated. |
| B.2J | Native overlay views, catalogue legend, native persistence and JSON export via existing underground registry record. |

## Data contract

`pack.underground.geology` is optional; geological schema 1 nested within B.1 schema 1. Existing B.1 maps need no migration and remain readable. Native map record 57 (zero-based, 58th line) and full/minimal JSON export retain geological data through the existing B.1 serialization path. The persisted catalogue makes exported material IDs self-describing. Parser rejects unsupported schemas, incorrect reference IDs, malformed or unordered interfaces, inconsistent material/formation references, invalid fault indices, duplicate fault edges, out-of-range indices and inconsistent derived stability/permeability. Load validates structure; original-grid fault adjacency is checked at generation, not reconstructed from the saved B.1 sampled candidate graph. Native browser load orchestration remains untested.

Column records: `interfaces` (two arrays of positive depths in ft), `columnMaterial`, `columnFormation` (three arrays each). Layer records: `id`, `stratum`, `material`, `formation`, `hardness`, `stability`, `fracture`, `permeability`, `dissolution`, `mineralPotential`. Faults: `a`, `b`, `strength`, `throwFeet`. All per-layer indices are dimensionless integer 0–100 proxies. Material-specific mineral associations are candidates, not proven ore resources. The three intervals are stratigraphic samples, not a finite-element tectonic model; faults are contour-crossing graph edges, not surveyed fault planes or actual displaced layers. Formation continuity is lateral within each interval; two layers in the same column interval share its formation ID. A layer samples its midpoint only; mixed materials within one depth envelope are not resolved yet.

The independent geology seed is `${registry.seed}:geology-v1`. No calls to the surface random stream. No edits to reference elevation, surface heights, packed slots, existing burgs, markets, state records or B.1 candidate connections. Explicit geology generation replaces only the optional geological object after validation. Detached B.1 reference geography is preserved and cannot regenerate geology until reattached. Explicit **Generate below** replaces geography and any attached geology with user confirmation. Existing B.1 400,000 layer-cell limit remains; geological arrays increase memory/save sizes, and maximum-size browser performance has not been benchmarked.

## Use after a successful build

1. Open a disposable map or copy of an existing map. Tools > Burgs Overview (Shift+T). If needed, enter depths and click **Generate below** to establish B.1 registry. If a B.1 registry is already attached, keep it and skip this action.
2. Leave **Fantasy geology** unchecked for ordinary rock, or explicitly check it to permit fantasy materials. Click **Generate geology**. Replacing an existing geology requires confirmation. The selected view becomes U1 rock material.
3. Select Underground L1–L4 and use the geological overlay selector: depth envelope, rock material, formation, hardness, stability, fractures, permeability, dissolution, mineral potential. Native map overlay shows colored reference points and red fault candidate edges; legend appears in Burgs Overview. Formation hues are diagnostic and may repeat. The overlay is sampled on large maps, not polygon rendering or a true 3D geology view. The current overlay choice is UI state, not saved canon.
4. Save to a new `.map` in this candidate, reload, compare layer records and burgs. Export Full JSON. Do not re-save canonical B.2 worlds using upstream unmodified FMG or earlier candidates as preservation is not established.
5. Confirm existing surface and flying burgs, roads, routes, market assignments and existing underground burg identities remain unchanged. Test reference changes on a disposable copy only.

Optional programmatic new-world hook: `GenerationPipeline.run({undergroundDepths:[150,800,2000,5000],undergroundGeology:{fantasy:false}})`; both options are needed. Normal native generation stays opt-out. Existing maps use the explicit toolbar action.

## Validation and deliverables

- `ufcp-rev01b2/geology-smoke.cjs`: 10 actual geology model checks using application doubles, including native `Save.prepareMapData` and `splitRecords` execution; seed reproducibility, column order, formation continuity, canonical faults, property ranges, fantasy opt-in, native serialization, malformed data rejection, detachment and preservation. Actual full loader and browser rendering not exercised.
- `ufcp-rev01a/model-smoke.cjs`: 11 checks passed. `ufcp-rev01b1/geography-smoke.cjs`: 11 checks passed. Both harnesses updated only to resolve the new geology dependency.
- Standalone strict `tsc -p ufcp-rev01b2/tsconfig.foundation.json` passed. Eight changed/new TS files have zero syntax errors. Full build attempted and blocked by missing `node` and `vite/client` type definitions; available Node 22.16.0 is below project requirement >=24. No compiled application or runtime acceptance claimed.
- `pilot-registry.json`: natural-only deterministic 96-cell synthetic grid, four layers, 384 layer cells, 16 catalogue materials actually sampled across layers, 130 connected column formations, 36 fault candidates. `pilot-summary.json` includes layer material counts. `pilot-atlas.png` renders actual pilot data (not native application screenshots). This is not a complete `.map` world.
- `src/model/underground-geology-materials.scenarios.test.ts` provides native generated-map integration scenario; not executed without dependencies.

On a compatible development machine with dependencies installed:

```sh
npm ci
npm run build
npm run test:scenarios -- src/model/underground-geology-materials.scenarios.test.ts src/model/underground-geography.scenarios.test.ts src/model/underground-burgs.scenarios.test.ts src/model/skyburg-sync.scenarios.test.ts
node ufcp-rev01b2/geology-smoke.cjs
node ufcp-rev01b1/geography-smoke.cjs
node ufcp-rev01a/model-smoke.cjs
npm run dev
```

## Scope and next development

B.2 does not generate caverns, aquifers, actual water movement, proven ore deposits, habitable voids, independent Voronoi tessellations or transportation routes. B.1 floor/ceiling envelopes remain provisional. Proceed to REV01.B.3 — Underground Cell Graphs and Heightmaps, using stratigraphic interfaces, regional formations and fracture fields to refine independent layer topology before B.4 natural cavern and passage generation. Preserve native surface and flying systems and existing canon throughout.
