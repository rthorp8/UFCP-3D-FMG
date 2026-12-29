# UFCP-3D-REV01.B.6 — Surface Connections and Vertical Geography

**Disposition:** development candidate, FMG 1.164.0. Built on the supplied REV01.B.5 source archive. Prior archives unchanged. No compiled desktop distribution is claimed.

## Implemented scope

| Operation | Result |
|---|---|
| B.6A | Native `pack.underground.vertical` extension; endpoint identity `layer:cell`; S0 uses original grid, U1–U4 use B.3 terrain site IDs. |
| B.6B | Deterministic shallow natural land entrances into open U1 chambers, influenced by soluble material and fracture intensity. |
| B.6C | Sinkhole classification from fracture/depth thresholds; not a modification of the native heightmap. |
| B.6D | Natural shafts between adjacent underground levels; reuse B.3 candidate edges and nearby co-referenced sites. |
| B.6E | Explicit modeled vertical link graph; dry-access components independent of B.4 horizontal components. |
| B.6F | Infiltration attribution to one surface opening per receiving chamber, using existing B.5 recharge rather than introducing water. |
| B.6G | Gravity-directed vertical overflow and waterfall/drain classification. |
| B.6H | Gravity spring outlets to lower nearby land reference cells, with computed annual discharge. |
| B.6I | Effective chamber flow, standing volume, water depth, overflow and habitat overlay; conservative global water accounting. |
| B.6J | User-defined constructed entrances, stairways and shafts; seal/unseal via open toggle. |
| B.6K | Foot vs climbing surface reachability, dry network IDs and burg site assessment; no burg relocation or deletion. |
| B.6L | Native overview controls and three diagnostic views; persistence in existing optional save record, JSON exports, parser validation and manual overrides. |
| B.6M | Default and manually edited four-layer pilot registries and sixteen-panel data-derived atlas. |

## Architecture and numerical conventions

- S0 endpoints use original grid cell IDs, not packed surface burg cells. Underground endpoints use independent layer-local terrain IDs. Link ID `a.layer:a.cell>b.layer:b.cell` is canonical, with shallower layer first; water source and target are independent of this ordering. The generator links only adjacent levels, including S0–U1. Manual overrides use the same rule.
- Width, clearance and absolute floor/surface elevation difference (rise) are feet. A modeled shaft is an endpoint relationship, not a surveyed tunnel trajectory. Natural opening candidates use the B.2 dissolution/fracture properties, B.3 envelope and B.4 open state; width and height are constrained by endpoint chamber dimensions. The same seed reproduces the same graph without consuming FMG's surface RNG. Springs are gravity-only, to nearby lower land within the B.1 reference adjacency subset. Natural entrances are not generated under the sea. Underground shafts can occur beneath oceans. Manual connections may join arbitrary valid sites on adjacent layers and are not subject to natural proximity checks; the user supplies their fictional construction geometry.
- Dry graph: horizontal passage requires open state, at least 3 ft width, at least 4 ft remaining clearance and dry traversability at both chambers. Vertical link requires open state, at least 3 ft width, at least 4 ft remaining clearance, dry endpoints, and no active overflow. Stairways and constructed entrances are foot links; natural entrances qualify for foot access only with rise <=20 ft. Other qualifying links are climb-class. Water-only means reserved for water or unsuitable for ordinary movement, not necessarily flowing. Springs are water-only. Climbing access is a modeled capability requirement, not a real-world safety judgment.
- Surface reachability BFS uses the existing horizontal open passages plus eligible vertical links. `footSurface` means foot-only reachable; `climbSurface` includes foot-reachable sites. Underground network components exclude S0 transit. Burg editor reports terrain mismatch, solid/collapsed site or water-aware access without altering the existing settlement's identity or declared depth.
- Hydrology is a static conservation model. B.5 cavern recharge is the sole input. The B.5 horizontal downhill routes are preserved, but effective chamber annual flow, standing storage, overflow and habitat are calculated again in absolute elevation order. At terminal chambers, retention first fills the available modeled volume; remaining overflow can select one strictly lower eligible vertical drain (lowest target). Receiving layers accept the transfer into their own downhill network. Gravity springs discharge out of the underground system. No water is counted twice. `retainedAnnual` is a modeled annual retention-equivalent sink, not a measured evaporation or extraction rate; `standingVolume` is ft³. `interlayerTransfer` is a sum across links, so a parcel passing through several links can contribute several times to this throughput statistic; it is not added to the conserved external budget. Infiltration attribution is also a subset of recharge, not an additional term. Aquifers and diffuse groundwater retain B.5 values; no new groundwater pumping, pressure solver, direct FMG precipitation extraction, or surface river recalculation is included.
- `vertical.layers` is the effective integrated water/access overlay; `hydrology.layers` remains the original B.5 snapshot. Effective vertical flow is shown in the vertical water view; B.5 water views continue showing their own baseline. Actual surface springs are native extension records, not generated `pack.rivers` or FMG markers. Horizontal effective flow is represented by chamber values and existing B.5 downstream references, not separate replacement waterway records.
- Dependency key fingerprints upstream terrain, caverns and hydrology. Native parsing reconstructs and validates the derived record, including land mask, endpoints, overrides and budget. Editing an upstream stage invalidates the vertical extension only after successful completion; confirmations warn that manual vertical edits will be discarded. Detached geography is preserved, but regeneration/editing requires attached reference data. Native old maps with no B.6 record remain compatible.

## Native controls

After extracting the source, use the normal FMG development installation workflow on a supported Node 24+ environment with the package dependencies available (`npm ci`, then `npm run dev`, or `npm run build` for the web build). This is not a standalone desktop executable. The browser UI has not yet been accepted in this environment.

1. Open a copy of a map. Tools > Burgs overview (native burg overview). Generate underground geography, geology, terrain, caverns and hydrology in sequence if missing. Do not regenerate established upstream data unless desired.
2. Select **Generate vertical connections**. U1 is selected and the new underground overlay is enabled.
3. Select a layer and view: **Vertical connections**, **Vertical water transfers**, or **Surface accessibility**.
4. Enter From layer/cell and To layer/cell (shallower first). Layer 0 cell is an original reference grid ID. Other cells are B.3 terrain site IDs, not burg IDs. Use **Read link** to inspect an existing record; if none exists, the editor allows a new record.
5. Choose link kind, width, clearance, Open and Conducts water, then **Add / replace link**. For a closed link, clear Open. For an ordinary dry stairway, leave Conducts water unchecked. Dimensions must fit endpoint chambers; use valid land for S0, and valid open chambers below. Native hydrology and accessibility are recomputed, retaining existing map data.
6. Save a new native map and reload it to complete full application acceptance. JSON export contains the underground extension. Do not assume the current pilot registry is itself a playable native .map.
7. Inspect an underground burg's depth/layer editor for its vertical site status. Foot/climbing access, water-aware habitat, declared depth mismatch and solid/collapsed site warnings do not relocate it.

Optional new-world pipeline context: `undergroundDepths`, `undergroundGeology`, `undergroundTerrain`, `undergroundCaverns`, `undergroundHydrology`, `undergroundVertical: true`. No change to ordinary generation when not opted in. Explicit native erase mode remains unchanged.

## Actual pilot statistics

96 reference cells; 485 terrain sites; 203 open chambers. Default configuration uses B.5 0.6 ft/year recharge, 20 million ft² nominal catchment and 3-day retention. Both pilots have identical geography, geology, terrain, caverns, B.5 hydrology and 85 link endpoints. The edited pilot replaces three links with a constructed entrance, stairway and closed constructed shaft.

| Measure | Natural pilot | Edited pilot |
|---|---:|---:|
| Natural entrance | 11 | 10 |
| Sinkhole | 30 | 30 |
| Natural shaft | 43 | 41 |
| Spring | 1 | 1 |
| Constructed entrance / stairway / shaft | 0 | 3 |
| Foot-class links | 0 | 2 |
| Climb-class links | 45 | 43 |
| Water-only links | 40 | 39 |
| Closed links | 0 | 1 |
| Active overflow transfers (including spring) | 3 | 2 |
| Surface reachable chambers (climbing included) | 34 | 34 |
| Foot-only reachable chambers | 0 | 1 |
| Physical/water habitat candidates | 41 | 41 |

Natural pilot surface reachability U1 20, U2 11, U3 3, U4 0. U4 has internal shaft relationships but no continuous dry route to S0 in this seed. No artificial accessibility was forced. The edited stairway is a foot-class connection but does not by itself create a continuous foot route from S0.

Water budget, ft³/year, rounded to nearest whole unit:

| Measure | Natural | Edited |
|---|---:|---:|
| Cavern recharge | 193,302,972 | 193,302,972 |
| Retention equivalent | 171,714,447 | 165,191,345 |
| Spring discharge | 1,930,535 | 1,930,535 |
| Unresolved overflow | 19,657,990 | 26,181,092 |
| Inter-layer throughput | 7,101,443 | 578,341 |
| Attributed infiltration (subset) | 80,442,275 | 79,088,835 |

The first four rows satisfy recharge = retention equivalent + discharge + unresolved overflow (within numerical tolerance). Closing the shaft reduces throughput without changing the input budget. This is a procedural static approximation, not physical aquifer engineering.

## Validation

All 90 focused checks executed on this source: A 11, B.1 11, B.2 10, B.3 12, B.4 13, B.5 17, B.6 16. B.6 tests determinism, endpoint validity, unique infiltration attribution, strictly downhill terminal routing, conservation, access graph, manual construction/closure, rejection of invalid edits, native serializer and record splitter with application doubles, malformed data, three actual renderer modes with DOM doubles, burg status, zero recharge, detachment and dependency invalidation. See `rev01*-results.txt`, `vertical-smoke-results.txt`, `foundation-typecheck.txt` and `syntax-check.txt`. Nine TypeScript files changed/added; zero syntax diagnostics; strict standalone geography dependency tree passed. New full-runtime scenario `src/model/underground-vertical.scenarios.test.ts` added but not executed.

To reproduce the focused tests in an environment with TypeScript installed, from the source root run `node ufcp-rev01b6/vertical-smoke.cjs` and the equivalent prior smoke scripts. The container used `NODE_PATH=$(npm root -g)` to make globally installed TypeScript available. Run `tsc -p ufcp-rev01b6/tsconfig.foundation.json` for standalone strict verification. `render-pilot.py` renders the registry data with Python and matplotlib.

**Blocker:** attempted `npm run build` failed (exit 2), missing `node` and `vite/client` types; local Node v22.16.0 is below the package's >=24 requirement. Complete application TypeScript checking, browser interactions, full native map reload and Windows/Linux desktop acceptance are unverified. Large-world performance and source interoperability outside this revision have not been assessed. The full native source remains based on the supplied FMG 1.164.0 branch, not the prior private desktop package.

## Next operation

B.7 — Underground Climate and Environmental Characteristics: atmospheric connectivity and ventilation, temperature and geothermal influences, humidity, pressure/environmental proxies, air quality and stagnant pockets, natural and magical light, environmental hazards, climate microregions, habitat reconciliation and editor/visualization/persistence. Use B.6 access/physical connection geometry and B.5/B.6 water conditions as inputs. No automatic settlement replacement.
