# UFCP-3D-REV01.B.4 — Natural Caverns, Passages and Inhabitable Voids

**Disposition:** source development candidate; not a compiled or desktop-accepted release.

## Baseline and scope

Derived from the supplied `UFCP-3D-REV01.B.3-source.zip` (FMG 1.164.0). Earlier settlement, geography, geology and terrain modules are retained. New code does not change existing surface or sky burg identities, underground burg depths, surface slots, or market and route records. No new dependencies or external artwork have been added. The source archive contains all earlier revision folders, the new B.4 implementation, smoke tests, actual output, and a native-map scenario test awaiting runtime dependencies.

## B.4A–K implementation

| Branch | Implementation |
|---|---|
| A | One modeled natural chamber record per B.3 terrain site, explicitly solid, open, or collapsed. |
| B | Dissolution likelihood from the B.2 material and nearby materials; dissolution and mixed origins. |
| C | Fracture-weighted passage candidates on actual B.3 terrain edges; no invented shortcuts. |
| D | Chamber width, length and height in feet; height bounded by terrain envelope; ellipsoid volume estimate for open chambers. |
| E | Great chambers and great complexes identified by dimensions or connected chamber count. |
| F | Dimensionless stability and ceiling support proxies from the material, fracture and chamber dimensions. |
| G | Natural collapse and obstructions; seals, barriers, collapsed endpoints and small clearance prevent traversal. |
| H | Deterministic connected components of open passages, including isolated open chambers. |
| I | Separate traversability and physical habitat potential flags; no claim of safe air, water, food or sustainable population. |
| J | Native Burgs Overview generation, diagnostic views, chamber dimensions/state editor, passage seal/unseal, native save extension and parser validation. |
| K | Four-layer pilot JSON and twelve-view atlas from actual data. |

## Data contract

`pack.underground.caverns` (schema 1): reference fingerprint, terrainKey, independent deterministic seed, layers. Layer IDs correspond to B.3. `chambers[i]` corresponds to B.3 terrain cell i. Each chamber records state, origin, width, length, height, volume, stability, support, traversable, habitatPotential, network, great and manual. `passages` contains canonical same-layer terrain edge endpoints, origin, state, obstruction reason, width and height; `sealed` stores user-sealed endpoint pairs. `networks` contains component ID (smallest terrain site ID in component), chamber count, volume, great and isolated flags. Component IDs are derived and can change when connectivity changes. Burgs retain B.3 `undergroundTerrainCell` references; an existing burg may be associated with solid, collapsed or otherwise unsuitable terrain. No burg is moved or removed automatically.

The deterministic generator does not consume the native random sequence. Optional generation-pipeline context `undergroundCaverns: true` requires `undergroundDepths`, `undergroundGeology` and `undergroundTerrain: true`. Normal map generation remains unchanged. Manual generation via the editor is available without changing new-world defaults.

## Modeling standards (procedural proxies)

- Chance of a void depends on rock dissolution, fracture intensity and local mean dissolution. Collapse likelihood is based on material stability and fracture intensity; it is not an evolving geological simulation.
- Chamber dimensions are generated local estimates, not georeferenced polygon extents. `height <= floorDepth - ceilingDepth`. Open volume = pi/6 × width × length × height, rounded to two decimals. Collapsed and solid sites contribute zero modeled open volume. No tunnel volume is added. No volume or geometric overlap validation of distinct sites is claimed.
- Structural support index is bounded 0–100; the estimate penalizes fractures, broad spans and span-to-height ratio. Classes competent (>=65), jointed (40–64.99), weak (<40). Not an engineering safety assessment.
- Open chamber traversal proxy: at least 3 ft width, 3 ft length and 4 ft height. Open passage: both endpoints traversable, width >=3 ft, height >=4 ft, no terrain barrier, collapse or user seal. Passage length, detailed slope and actual travel time are not simulated. Low-clearance chambers may remain isolated network records.
- Great chamber: width and length >=100 ft and height >=30 ft. Great network: contains a great chamber or at least eight connected open chambers.
- Physical habitat potential: traversable, width and length >=20 ft, height >=8 ft and stability >=45. It means physical space only; future ecology and hydrology determine actual inhabitability. Thresholds are chosen design defaults, not universal fantasy population restrictions.
- B.3 vertical candidates are preserved but are not treated as open passages, shafts or travel links. B.6 will address vertical/surface connections. B.5 will add water; B.7–B.8 will add environmental characteristics and ecology.

## Operating procedure (source candidate)

1. In an installed development environment with Node >=24 and the source's required npm dependencies, run `npm ci`, then `npm run dev` (or build using `npm run build`). These commands were not successfully completed in this environment. For the full native scenario, run `npm run test:scenarios -- src/model/underground-caverns.scenarios.test.ts` after dependencies are installed.
2. Open a map and Burgs Overview. For a new underground geography, use Generate below, Generate geology, Generate terrain. Existing B.3 maps can skip these stages if their registry is attached and valid.
3. Click Generate caverns. Select Underground L1–L4 in the vertical view. The native Underground geography layer offers Natural caverns, Cavern networks and Habitat potential views. Markers identify sites, not physical footprints; lines distinguish open and obstructed modeled passages. Large maps may be sampled in diagnostic visualization only.
4. Enter a terrain site ID, click Read cavern at site. Inspect state, origin, stability, estimated volume, network, and connected passage endpoint IDs. Change state/dimensions and Apply chamber. Solid ignores dimensions and becomes zero-size. To close or reopen an existing natural passage, enter the other site ID, then Seal or Unseal. Unseal only removes a manual seal; natural barriers and insufficient clearance remain obstructions. All edits update components and derived flags. Native UI disables mutation in view-only mode.
5. Save using the native map save. The optional B.1 extension record at index 57 includes the new nested cavern registry, and existing full JSON export includes it. No additional map line is required. B.3 files without caves remain valid. Parsing rejects stale terrain keys and corrupt derived records. Direct B.1–B.3 source versions will not implement B.4 behavior.
6. Explicitly replacing geography, geology or terrain discards dependent cave records. Editing B.3 terrain heights also invalidates the cave registry; the editor asks for confirmation before such changes. This avoids preserving stale chamber elevations but does mean manual cavern edits must be recreated after intentional terrain changes. A detached reference retains saved cave data but prevents edits and generation until attached again. Earlier surface/sky and burg records are retained by these operations.

## Pilot: actual generated data

| Layer | Sites | Solid | Open | Collapsed | Great | Open passages | Obstructions | Networks | Isolated | Physical habitat |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| U1 |121|51|60|10|0|26|29|35|18|2|
| U2 |126|59|61|6|22|24|22|38|28|14|
| U3 |122|65|50|7|18|12|18|38|32|17|
| U4 |116|84|32|0|8|4|5|28|24|18|
| Total |485|259|203|23|48|66|74|139|102|51|

32 networks meet the great-complex definition; largest connected component is ten chambers (U2). Estimated open chamber volume totals 137,851,142.02 ft³, excluding passages. Ten preexisting vertical candidates remain structural only. The pilot is based on the deterministic 96-cell synthetic reference used in previous revisions. It is a data registry, not a complete playable .map world. The atlas visualizes actual registry site coordinates and graph connectivity.

## Verification

- A: 11 focused settlement tests passed.
- B.1: 11 geography tests passed.
- B.2: 10 geology tests passed.
- B.3: 12 terrain tests passed.
- B.4: 13 cavern checks passed (determinism, natural states, dimensions, actual terrain edges, components, habitat thresholds, manual edits, seals, native save/split/parse, malformed data, detachment, invalidation, renderer and singleton input).
- Total 57 focused checks passed. Tests execute actual TypeScript model code and native serializer/splitter with application doubles. Renderer uses DOM doubles. Strict standalone typecheck passed for the model dependency chain. Syntax check covers changed/new TypeScript files. Four earlier test loaders were extended to resolve the new cavern module; their test assertions were unchanged.
- Full build attempt failed at TS2688: missing `node` and `vite/client` type definitions; environment Node v22.16.0 versus required >=24. Full application semantic checking, browser UI interactions, native full-map loopback, larger-world performance and Windows/Linux desktop acceptance remain unverified. The new native-map scenario test is supplied but was not executed. No successful build or distribution is claimed.
- Run focused checks from source root using `NODE_PATH=$(npm root -g) node ufcp-rev01b4/cavern-smoke.cjs` if TypeScript is globally installed, or `node ufcp-rev01b4/cavern-smoke.cjs` with local dependencies. Atlas is reproducible with `python ufcp-rev01b4/render-pilot.py` (Matplotlib, NumPy).

## Next production operation

REV01.B.5 — Aquifers, Rivers, Lakes and Underground Hydrology. Consume B.2 permeability/dissolution, B.3 absolute floor elevations and basin sinks, and B.4 open spaces, passage obstructions and available volume. Distinguish groundwater through porous material from free-flowing cavern water, model infiltration and storage, identify underground drainage and lakes, reconcile water volume with chamber volume, and retain surface hydrology unless explicitly recalculated. B.6 will promote appropriate cross-layer/surface connection candidates into explicit physical links.
