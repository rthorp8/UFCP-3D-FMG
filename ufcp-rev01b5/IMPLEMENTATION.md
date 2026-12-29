# UFCP-3D-REV01.B.5 — Aquifers, Rivers, Lakes and Underground Hydrology

**Disposition:** source development candidate, derived from UFCP-3D-REV01.B.4-source.zip (FMG 1.164.0). No compiled release or desktop acceptance claimed. Original archive unchanged. No new runtime dependencies or external art added.

## Scope and implemented operations

| Branch | Implementation |
|---|---|
| B.5A | Optional native `pack.underground.hydrology` registry, schema 1. |
| B.5B | Effective recharge from geological material permeability and site fracture intensity, shared among layers and subdivisions of each reference column. |
| B.5C | Same-formation connected aquifer candidates with porosity, groundwater storage and recharge estimates. |
| B.5D | Local estimated water-table elevation in feet relative to sea level, within each terrain envelope. |
| B.5E | Actual cavern-drainage basin IDs derived from strictly downhill open passages; original potential B.3 basin retained separately. |
| B.5F | Annual flow routed down open passages; discharge and stream/river-class classifications. |
| B.5G | Terminal natural standing water; manually designated terminal reservoirs with residence-time controls. No dam construction simulation. |
| B.5H | Chamber water-depth and standing-volume limits; partial and full flooding; dry-traversal flag. |
| B.5I | Waterfall and sump candidates; terminal overflow recorded as unresolved discharge, not automatically routed into surface or deeper systems. |
| B.5J | Conservative navigation-candidate classification for wet, sufficiently wide, low-drop, non-submerged passages. Not native journey/trade routes. |
| B.5K | B.4 physical habitat candidates reconciled with water presence and dry clearance; existing burg associations unchanged. |
| B.5L | Native editor, six diagnostic overlays, explicit invalidation, save/JSON export and validation. |
| B.5M | Deterministic default pilot, alternate water configuration with one manual reservoir, and data-derived atlas. |

## Data contract and dependency chain

`pack.underground.hydrology` includes `schema`, `reference`, `cavernKey`, independent deterministic `seed`, `config`, ordered `overrides`, and `layers`. Each layer ID and cell ordinal refers to the existing B.3 terrain and B.4 chamber. No new burg identities or surface cell slots are introduced.

- `cells`: `recharge`, `aquiferRecharge`, `diffuseRecharge`, `cavernRecharge` (ft³/year); `aquifer`, `waterTable` (ft absolute elevation or null), `groundwaterStorage` (ft³); `terrainBasin` (B.3), `basin` (B.5 terminal site ID), `downstream` (site ID or -1), `annualFlow`, `waterDepth`, `standingVolume`, `overflow`, `state`, `dryTraversal`, `habitatPotential`.
- `aquifers`: component IDs (lowest site ordinal), count, formation ID, estimated storage and annual recharge.
- `basins`: terminal site ID, number of open chamber sites, annual cavern recharge, standing volume and annual overflow.
- `waterways`: directed site endpoints on real B.4 open passages, annual flow (ft³/year), discharge (ft³/s), elevation drop (ft), estimated passage water depth, kind (stream, river, waterfall, sump), navigation candidate.
- `overrides`: layer and cell, local recharge multiplier, optional terminal water residence time and reservoir designation. Changes are recomputed atomically; rejected edits preserve current data.

Generation and save validation derive hydrology from B.1 reference elevations, B.2 catalog and fracture properties, B.3 terrain and B.4 open passages/void volumes. Default generation does not consume the native global RNG. Ordinary new-world generation is unchanged. Optional pipeline configuration: `undergroundDepths`, `undergroundGeology`, `undergroundTerrain:true`, `undergroundCaverns:true`, `undergroundHydrology:true` (or a HydrologyConfig object).

## Modeling decisions and units

The current operation is a deterministic **static procedural water budget**, not a transient hydrogeological simulation or surveyed water resource model. Defaults are chosen development settings, not inferred properties of a particular world.

| Config | Default | Allowed |
|---|---:|---:|
| Effective recharge input | 0.6 ft/year | 0–20 |
| Reference catchment area | 20,000,000 ft² | 1–10,000,000,000 |
| Terminal water retention | 3 days | 0–3650 |
| Local recharge factor | 1 | 0–5 |

Recharge is a configurable effective input, **not imported surface precipitation**. Reference catchment area is a model scale, not FMG map area conversion. Each column receives a seeded spatial modifier (0.65–1.35), its budget is partitioned among layer weights 1/(1+nominalDepth/900)^1.4, then divided among subdivided sites. Site effective permeability is material permeability plus one quarter of the fracture index (clamped 0–100). Local recharge edits can change that budget deliberately. Open chamber recharge share uses the fracture and dissolution indices (max 0.85); the remainder is assigned to eligible aquifer or unresolved diffuse recharge. No surface water is removed.

Aquifer candidate threshold: effective permeability >=25. Candidate sites connect only through non-barrier edges in the same formation. Porosity proxy = permeability × 0.0025, bounded .02–.25. Storage capacity uses allocated site area × envelope thickness × porosity, less the local open void volume × porosity (floored at zero). Saturation proxy = ten years of aquifer recharge/capacity, bounded 0–1. Estimated water-table elevation is floor elevation plus saturated thickness; null for zero saturation. Aquifers are static surrounding-rock estimates, not a hydraulic-head solution or inter-layer water transfer.

Cave-water routing uses strictly descending absolute floor elevations, minimum drop >0.01 ft, only open B.4 passages. Each site selects its lowest reachable immediate neighbor (ties by site ID); sink basin IDs are derived. This single-direction graph does not allow backwater, equal-level flow, splits, closed-loop flow or pressurized ascent. At each sink standing storage = min(open chamber volume, annual flow × residence time in years). Water depth is proportional to filled volume using a constant equivalent cross-section; this is not detailed chamber bathymetry. Annual overflow = annual flow less standing volume/residence years (for zero residence all flow is unresolved overflow). Stored water is a snapshot, not annual water accumulation. Residence turnover and overflow are not assigned external destinations.

Nonterminal flow depth uses a fixed proxy velocity of 0.25 ft/s and half passage width (minimum 1 ft), capped by passage and chamber heights. Flow depth/volume in channels are not a full hydraulic continuity solver. The river-class label uses discharge >=0.1 ft³/s when no fall/sump classification applies: this deliberately low procedural threshold distinguishes relatively larger flows in this pilot, not a scientific river definition. Drops >=12 ft are waterfall candidates unless a sump candidate takes precedence. A saturated passage or fully flooded endpoint is conservatively classified as a sump candidate; exact underwater passage geometry is not known. Navigation candidate requires no fall/sump, drop <=3 ft, width >=6 ft, water depth >=2 ft, remaining passage clearance >=4 ft, downstream water depth >=2 ft and downstream clearance >=4 ft. No boat class, actual navigability, distances, travel time or economic transport are established. No navigation in default/wetter pilots is forced; the positive navigation case uses a controlled model fixture with adjusted geometry.

A lake means positive standing water with unfilled chamber headspace. Reservoir designation is a manual terminal override, not automatically constructed. Full chamber fill takes precedence over lake/reservoir naming. A dry traversal candidate needs B.4 traversability, <1 ft water and >=4 ft remaining height. Water-aware habitat potential additionally needs B.4 physical habitat criteria and local water recharge, routed flow or modeled groundwater storage. These are physical screening proxies, not safe drinking water, breathable air, sustainable ecosystems or population capacity. Existing burgs can remain in unsuitable sites; the editor reports associated burgs without relocating or deleting them.

## Native operation

1. Install required runtime dependencies in a Node >=24 environment; `npm ci`, `npm run dev` or `npm run build`. This environment could not complete the full build. Source candidate only.
2. Open Burgs Overview. If no attached underground registry exists, generate below → geology → terrain → caverns. Existing attached B.4 records can be used directly.
3. Enter effective recharge (ft/year), reference catchment area (ft²), and terminal retention (days), then Generate hydrology. Choose an underground level L1–L4. Overlays: Underground water, Aquifer regions, Water table elevation, Cavern drainage basins, Navigation candidates, Water and habitat. Views are point/edge diagnostics, sampled for very large layers; not bathymetric polygon maps.
4. Enter a terrain site ID and Read water at site. Inspect recharge, flow, water depth, standing volume, aquifer, water-table elevation, basin, water-aware habitat and associated burgs. Apply water settings to alter local recharge factor; retention/reservoir settings are allowed only at a terminal open chamber. Clear local retention to use the global value. Reservoir checkbox is a designation only.
5. Save using native map save. The nested registry is serialized in existing extension record 57 and full JSON export. No additional map line is required. B.4 files without hydrology remain readable. Parser recomputes the derived water budget and rejects stale or malformed data rather than silently using it. Canonical serialization ordering is used, as in prior model validators. Earlier source revisions do not implement B.5 behavior.
6. Replacing geography, geology, terrain or caverns, editing terrain/chamber heights, or sealing/unsealing a passage invalidates dependent hydrology. Native UI asks for confirmation; manual water overrides must be recreated after intentional upstream changes. Invalid edits preserve existing hydrology. Detached geography retains saved hydrology but cannot regenerate or edit. Existing surface/flying/underground burgs, surface rivers, markets and routes remain unchanged.

## Actual default pilot

Same 96-reference-cell synthetic geography as earlier revisions (485 terrain sites, 203 open chambers). Default settings, no manual overrides.

| Layer | Sites | Aquifer candidates | Drainage basins | Lake chambers | Full chambers | Flow links | Stream links | River-class | Fall candidates | Sump candidates | Navigation | Water-aware habitat |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| U1 |121|58|36|26|10|24|4|0|14|6|0|0|
| U2 |126|61|42|41|1|19|1|0|17|1|0|10|
| U3 |122|45|41|41|0|9|0|0|9|0|0|13|
| U4 |116|35|28|28|0|4|0|0|4|0|0|18|
| Total |485|199|147|136|11|56|5|0|44|7|0|41|

Estimated standing water: 1,352,983.59 ft³. Groundwater storage proxy: 3,716,646,144.36 ft³ (large value reflects modeled catchment scale and ten-year saturation proxy). Total effective annual recharge: 607,347,907.28 ft³/year, partitioned among cave, aquifer and diffuse recharge. Zero river-class or navigable links in the default pilot is a result of the actual thresholds and geometry, not a failed generator.

Alternate scenario: same geography/caverns; recharge 1.2 ft/year, catchment 30,000,000 ft², retention 0.2 days, one local terminal reservoir override. Four river-class links, 48 fall candidates, three sump candidates, one stream link, 143 lake chambers, three fully flooded chambers, one manually designated reservoir. No default or alternate pilot navigation candidates. Controlled fixture demonstrates positive navigation and obstruction behavior. Both registries and the 16-panel atlas are in the package. They are generated data registries, not complete playable FMG map files.

## Verification

- Previous regression suites: A 11, B.1 11, B.2 10, B.3 12, B.4 13 = 57 checks passed. Earlier loaders extended to resolve the hydrology module; assertions unchanged.
- B.5: 17 checks passed, including deterministic regeneration, budget conservation, aquifer membership/storage bounds, passage-bound strict downhill graph, basin termination and sink accounting, floods/clearance, zero-recharge case, reservoir edits, invalid edits, native serializer/splitter and legacy save compatibility, parser rejection, actual SVG renderer with DOM doubles, detachment, dependency invalidation, controlled navigation, and wetter actual pilot with river-class links.
- Total **74 focused checks passed**. Actual source model executed using application doubles; not full application runtime. Standalone strict TypeScript model-chain validation passed; syntax checks for eight new/changed TS files returned zero errors. Native scenario test supplied but not run.
- Full `npm run build` stopped at TS2688 (missing `node` and `vite/client` type definitions). Node v22.16.0 is below required >=24. Full application semantic checking, actual browser interactions and complete map loopback, large-world performance, Windows/Linux desktop acceptance remain open.
- To reproduce from source root: `NODE_PATH=$(npm root -g) node ufcp-rev01b5/hydrology-smoke.cjs` (global TypeScript) or `node ufcp-rev01b5/hydrology-smoke.cjs` (installed dependencies); `tsc -p ufcp-rev01b5/tsconfig.foundation.json`; `python ufcp-rev01b5/render-pilot.py` (NumPy, Matplotlib). Native runtime scenario: `npm run test:scenarios -- src/model/underground-hydrology.scenarios.test.ts` after installing dependencies.

## Next operation

REV01.B.6 — Surface Connections and Vertical Geography. Reconcile B.3 structural candidates with B.4 chamber endpoints and B.5 water budget. Introduce validated surface entrances, vertical shafts, groundwater recharge points, sinkholes, water transfer, springs and outlets, and connected/isolated underground systems. Maintain explicit separate connections for human travel and water transfer; do not silently alter existing native surface rivers or settlements. Any surface hydrology recalculation should be an explicit subsequent operation with before/after comparisons. 
