# UFCP-3D-REV01.B.1 — Native Multi-Layer Geographical Foundation

**Disposition:** source development candidate; 22 focused checks passed, standalone geography strict type check passed. Full application build, native browser loopback, and Windows/Linux acceptance are open.

**Base:** exact supplied `UFCP-3D-REV01.A-source.zip`, FMG 1.164.0. Original source archives untouched. Upstream version and MIT licensing unchanged. No external artwork or libraries added. This is not a rebase of an earlier private UFCP desktop distribution.

## Delivered

- `pack.underground` is an optional schema-1 registry. One shared snapshot of original grid coordinates and approximate reference elevations, plus one independently stored adjacency graph and depth envelope per layer. Grid ordinals are reused within a layer; global identity is the pair `(layer ID, local cell ID)`. This is a co-registered graph architecture, not a separate Voronoi tessellation for each level. Deep-ocean grid cells are included even if the packed graph omitted them.
- Default U1–U4 nominal depths are 150, 800, 2,000 and 5,000 feet. User can enter 1–4 increasing depths, minimum 20 ft, separated by at least 20 ft; no global fixed depth band is imposed on existing burgs. Floor and ceiling depths are positive below the local ground/seabed. Floor/ceiling elevations in feet can be derived with `cellGeometry`. Reference elevations use FMG's normalized-height conversion, not a surveyed geological model.
- Independently sampled, reciprocal horizontal adjacency (72% inclusion probability for original grid edges); adjacent-layer structural candidates (~3.5% probability per cell). These are **not verified voids, passages, entrances, traversable routes, hydrology or resource deposits**. No layer is required to be connected. Empty link sets are valid. B.2–B.6 will replace these provisional geometric relationships with geology-driven features.
- Deterministic hash sampling keyed by world seed, layer and cell/edge identity. Does not draw from FMG's surface random generator. Existing surface arrays, routes, and ordinary burgs are not edited by underground geography generation. Explicit optional `GenerationPipeline.run({undergroundDepths:[...]})` hook runs after native environmental generation, before population. Normal map generation remains opt-out; the normal application UI generates the registry explicitly after opening a map.
- Native `.map` extension: optional record **57** (zero-based; 58th record). Existing records retain their positions. No registry means ordinary 57-record serialization. Extension validation occurs before loaded options/graph adoption. Registry is read after native burg repair and associated with existing burg records. Full and Minimal JSON exports carry `pack.underground`; PackCells export carries it within its packed data object. No new dedicated GeoJSON or CSV geography export in B.1.
- Existing underground burgs gain `undergroundCell` (zero is valid), assigned through their actual position on the original grid and `undergroundLayer`. Creation, relocation, depth/layer editing and removal call the association code. Existing depth, population, name and layer values are preserved, even when outside the provisional layer envelope. Spatial association is not validation of habitability or exact floor depth. Out-of-range layers stay unassociated. Surface and sky burgs are not associated. The packed cell remains the native horizontal anchor and primary surface ownership is unchanged.
- Registry survives ordinary native burg regeneration. Risk heightmap restoration and resampling retain the old registry and reconcile links. A reference fingerprint (coordinates, adjacency, normalized heights and height exponent) plus coordinate checks detaches mismatched geography rather than silently transforming it. Its registry remains saved; association is cleared on reconciliation. Subsequent explicit generation replaces it. Intentional full-map generation/Erase heightmap operations clear the registry along with other world collections; do not use them to preserve canon. Changing the height exponent outside graph restoration can cause a stale association until reconciliation (load, restoration, explicit geography generation, or individual burg edit); the renderer checks attachment before drawing.
- `Underground geography` native layer overlays color-coded depth envelope points, horizontal candidate edges and cyan crosses for vertical candidates. It follows the selected numeric burg layer, can be toggled in Layers, and is sampled beyond 12,000 displayed points for responsiveness; all data remains in the registry. When toggled manually without a numeric selection, it displays U1. The existing burg vertical selector resets to Surface + sky on load, so select the intended layer again. No physical cave polygon or 3D terrain rendering yet. The fixed diagnostic colors have no dedicated style editor in B.1.

## Use in the application (after a successful build)

1. Start the candidate with a disposable generated map or a copy of an existing map. Do not overwrite a canon map during acceptance.
2. Open Tools > Burgs Overview (Shift+T). A new row contains **Layer depths (ft)** and **Generate below**. Keep the defaults or enter e.g. `150, 800, 2000`. Click Generate below. It adds only underground reference geography; replacement of an existing registry requires an explicit confirmation.
3. Inspect the status (layer count, cells per layer, vertical candidates, detached warning). Use **Underground L1–L4** in the vertical view selector. The diagnostic overlay is in Layers > Underground geography; select Surface + sky to turn it off. Individual layer selection also changes which burg icons/labels display.
4. Click **3D Pilot** and click a land cell containing a ground burg. Upper Hall and Deep Vault should associate with U1 and U2; Skyhold remains flying. Existing ground burg still owns the primary surface slot. For individual burgs use +Below. Edit the underground burg's depth or layer in the Burg Editor. A B.1 association is a spatial reference, not a rule that its manually chosen depth must be within the provisional envelope.
5. Save a new `.map`, reload in this candidate, inspect the layers and burgs, and export Full JSON. Confirm registry and associations are preserved. Check ordinary maps without underground data load without leakage. Do not reopen or re-save B.1 maps in unmodified FMG: it may ignore the appended registry and misinterpret underground burgs because the upstream version is intentionally unchanged.
6. Test native Risk heightmap edit on a disposable copy, confirm the registry is retained but detached when the reference changes, then test explicit regeneration and association. Do not use Erase or full new-world generation as preservation operations.

## Validation

Executed `ufcp-rev01b1/geography-smoke.cjs` (11 checks) against actual geography/registry code, actual native `Save.prepareMapData` and `splitRecords`, with explicit doubles for the application globals and dependencies. A 96-cell synthetic grid has 384 layer-local cells and 10 vertical candidates. `pilot-registry.json` is its generated registry, **not** a native `.map` or complete FMG world.

Executed extended `ufcp-rev01a/model-smoke.cjs` (11 checks: ten previous A regressions plus actual Burgs.add/move/setUndergroundPosition/remove integration with B.1). Standalone `tsc -p ufcp-rev01b1/tsconfig.foundation.json` passed; 19 modified/new TypeScript files parse without syntax errors. These checks are not full application typechecking or native browser map load. Actual load orchestration and rendering are wired but not executed end-to-end. An additional generated-world test `src/model/underground-geography.scenarios.test.ts` is provided, but not executed.

`npm run build` was attempted and fails before full semantic checking: missing `node` and `vite/client` type packages. Node 22.16 is below the source requirement of >=24. No compiled app is included. After dependencies are available on a compatible machine:

```sh
npm ci
npm run build
npm run test:scenarios -- src/model/underground-geography.scenarios.test.ts src/model/underground-burgs.scenarios.test.ts src/model/skyburg-sync.scenarios.test.ts
node ufcp-rev01b1/geography-smoke.cjs
node ufcp-rev01a/model-smoke.cjs
npm run dev
```

The current registry has an explicit 400,000 total layer-cell limit to bound memory/save sizes (up to 100,000 original cells at four levels). Larger maps require fewer layers or a smaller pilot; a more compact storage design is needed for massive FMG worlds. This is an implementation limit, not a canon limit. Saving large pilot worlds and viewport performance remain unbenchmarked.

## Next operation

**REV01.B.2 — Bedrock, Geology and Stratification**: geological substrate, rock properties, fractures, permeability, stratigraphic continuity, and independently seeded formation data. B.3–B.6 can then refine underground cell geometry and convert candidate connectivity into actual natural/constructed caverns and water networks. Keep B.1 native records and compatibility safeguards.
