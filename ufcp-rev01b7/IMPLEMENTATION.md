# UFCP-3D-REV01.B.7 — Underground Climate and Environmental Characteristics

**Disposition:** Development candidate based on the exact supplied REV01.B.6 archive (FMG 1.164.0). Original archives untouched. 107 focused checks passed (90 carried forward, 17 new). Full native/browser/desktop runtime acceptance remains open.

## Scope and architecture

All B.7A–M branches have model or source implementation. The native record is `pack.underground.environment` (schema 1), with a fingerprint, upstream dependency key, independent seed, saved original-grid surface temperature snapshot, configuration, local overrides, per-terrain-site cells and connected climate regions. It extends B.1–B.6 records, never overwrites them. Native map serialization already writes the complete underground registry in record 58 (zero-based index 57), and full JSON exports include it. `parseUnderground` validates the new optional field; older saves remain accepted. The parser regenerates the derived environmental registry and compares it exactly, rather than silently accepting stale or corrupt values. The opt-in generation pipeline step `undergroundEnvironment` runs after vertical geography and requires every upstream underground option. Ordinary generation remains unchanged.

| Branch | Delivered behavior |
|---|---|
| B.7A | Native optional environment registry and validation |
| B.7B | Annual reference temperatures in Celsius; local rock/geothermal and chamber temperature |
| B.7C | Atmospheric graph with separate natural and supplied ventilation propagation |
| B.7D | Air-quality index, atmospheric components, stagnation and poor-air flags |
| B.7E | Relative humidity and dew-point estimate, condensation proxy |
| B.7F | Chamber-water temperature, water fraction, humidity/thermal influence |
| B.7G | Entrance daylight attenuation and dark chambers |
| B.7H | Explicit opt-in illumination for existing fantasy geology; no invented natural energy source |
| B.7I | Thermal, fracture/geothermal, stability, condensation, air and flooding hazards |
| B.7J | Connected same-class climatic regions, including across vertical links |
| B.7K | Reconciliation with B.6 physical/water habitat screening |
| B.7L | Native controller controls, seven diagnostic views, persistence and validation |
| B.7M | Natural and managed geographical pilot registries and 20-panel atlas |

## Generation parameters and conventions

- `geothermalCPerKm`: default 25, allowed 0–150 °C/km. The model reads **actual FMG `grid.cells.temp` annual Celsius values**, not its display unit. Reference rock temperature = surface annual temperature + floor depth in ft × 0.0003048 × geothermal gradient. This is a simplified configurable approximation, including below seabed. It does not model long-term rock heat diffusion. The pilot uses a synthetic 8–27 °C reference field over the earlier 96-point test grid; not a real generated FMG surface climate.
- `surfaceHumidity`: default 65%, allowed 0–100%; a reference assumption, not a measured or native FMG humidity field. The existing hydrology budget is reused unchanged.
- `fantasyLight`: default false, affects only air-containing sites in existing fantasy geological materials. No light production in normal rock. Illumination is a dimensionless index, not lux, photosynthetically active radiation or energy.
- Local environmental overrides: heat offset −50 to +50 °C, supplied ventilation and light indices 0–100; only valid air-containing chambers. Ventilation is propagated along the atmospheric graph; supplied light is local. These are authored scenario inputs, not proof of constructed equipment, magic, fuel or labor. The supplied ventilation proxy assumes the same reference thermal/humidity influence as natural ventilation.

## Atmospheric graph and local environment

An air-containing chamber is an open B.4 chamber with at least 0.5 ft modeled remaining headspace after B.6 water reconciliation. This is only a graph threshold, not human traversability or safety. Horizontal links require open B.4 passages and modeled air clearance. Vertical links require open B.6 links, exclude spring outlets and active overflow links, and require air clearance at both endpoints. This allows air connectivity independent of B.6 foot/climbing access. It is deliberately conservative around flowing vertical water. Surface apertures and link rise determine source strength; a max-heap propagation selects the strongest attenuated path, so cycles cannot amplify values. Air-containing components and same-climate connected regions are labeled independently; `surfaceAir` is a modeled surface influence of at least 0.01 index, not a guarantee of airflow. No gas mixing, wind pressure, barometric pressure, stack ventilation, chemical analysis, oxygen percentage or radon simulation is implied.

Water temperature is a rock/reference blend; chamber temperature includes ventilation, standing water and a hot fractured igneous proxy. Humidity is a bounded 0–100 proxy combining local water, ventilation and the reference humidity assumption. Dew point is estimated only between −80 and 80 °C; outside that range it is null. Condensation is a proxy based on dew-point proximity. Surface daylight attenuates sharply with rise and successive passage links; nonzero index can be negligible. `light` is the maximum of daylight, fantasy and local supplied light, not additive irradiance. Default fantasy illumination is disabled. Geological hazards include unstable chamber (stability <40), fractured igneous heat proxy, freezing/cold, >35 °C heat, poor/stagnant air, condensation and flooding. No physical eruption, collapse, or toxic gas concentrations are simulated.

Climatic classes: rock, flooded/no modeled air, frozen, cold, temperate-dry, temperate-humid, warm-dry, warm-humid and hot. Regions are graph components of air-containing chambers sharing a climate class, with layer IDs. Environmental habitat = B.6 water-aware physical habitat, air-containing, temperature 5–32 °C, modeled air index ≥45, and no unstable-rock flag. These thresholds are development choices, not medical or biological safety standards. This is a screening layer only; darkness is not disqualifying, but food, drinking water quality, life-support energy, species-specific tolerance, sustainable population, and biological ecology are not established. Existing burgs are never relocated or removed by environmental screening.

## Operating the source candidate

Use an already functioning FMG 1.164.0 developer environment with Node >=24 and its pinned npm dependencies. The included package is source, not a compiled Windows/Linux distribution. Follow the upstream build instructions. In the native Burgs Overview, establish B.1 geography → geology → terrain → caverns → hydrology → vertical connections. Select **Generate underground environment** after setting the gradient, reference RH and optional fantasy material light. Pick an underground layer and a terrain site ID in the existing terrain editor. **Read environment at site** displays temperature, ventilation, air quality, RH, light, hazard flags and habitat status. Modify heat offset, supplied ventilation and supplied light, then **Apply environment settings**. Read again before editing another site. The native Burg Editor appends an environmental status to the vertical access report. Seven native map overlays are selectable: temperature, air quality, humidity, illumination, environmental hazards, climatic regions, environmental habitat. These use grouped point paths, not detailed chamber geometry.

A successful edit or regeneration of any upstream underground stage invalidates dependent environmental data; confirmation messages warn about this in the native editor. Invalid input does not replace the existing registry. A surface climate change retains the stored environmental snapshot but marks it stale; native environmental editing and diagnostic drawing require refresh. Regeneration intentionally replaces manual overrides (confirmation). Native save/loading uses the existing record extension; no new record number or format bump. No changes to surface rivers, surface climate, burg identity, culture or politics are performed. Existing source distributions and archives are unmodified.

## Pilot results (actual model output)

Two registries share identical geography, geology, caverns, hydrology and B.6 vertical geography. Natural scenario uses default settings; managed scenario authors one local override at U2:4 (ventilation 100, light 60, heat offset about +5.79 °C). Its supplied-air assumption is not a simulated ventilation installation.

| Layer | Sites | Air-containing | Surface air influence | Stagnant | Poor air | Mean °C | Mean RH | Natural habitat | Managed habitat |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| U1 | 121 | 50 | 42 | 9 | 13 | 19.17 | 79.44% | 0 | 0 |
| U2 | 126 | 60 | 21 | 40 | 55 | 24.98 | 93.83% | 2 | 3 |
| U3 | 122 | 50 | 11 | 48 | 50 | 33.19 | 95.92% | 0 | 0 |
| U4 | 116 | 32 | 1 | 32 | 32 | 56.51 | 96.12% | 0 | 0 |
| Total | 485 | 192 | 75 | 129 | 150 | — | — | 2 | 3 |

Natural: 105 atmospheric components, 141 climatic regions, 38 sites with nonzero daylight index (all U1; often very dim), 128 condensation candidates, 11 airless flooded chambers. Prior B.6 habitat screening: 41 sites. 2/41 pass the stricter natural model, 3/41 after the managed scenario. Low counts are not artificially increased. All 32 air-containing U4 chambers are hot (>35 °C). The largest prior records remain available; the pilots are registry JSON, **not playable native maps**. `pilot-summary.json` supplies exact per-layer values, and `pilot-atlas.png` plots actual terrain sites and model output.

## Validation and build

All earlier test scripts were rerun successfully: A 11; B.1 11; B.2 10; B.3 12; B.4 13; B.5 17; B.6 16 = 90. `environment-smoke.cjs` adds 17 checks (see exact console logs): deterministic generation and unchanged world, bounds, geothermal conversion, rock/flooded exclusions, atmospheric graph, sealed links, water microclimate, RH/condensation, light separation and controlled fantasy opt-in, region consistency, habitat constraints, manual overrides, atomic invalid inputs, native save/record split and corrupt data rejection, all seven render modes, stale surface climate, and upstream invalidation. Controlled tests include manipulated graph/rock fixtures to exercise specific branches; those fixtures are not claimed as native geological pilot records. Tests use actual TypeScript code with dependency doubles, not full native UI or application runtime. To repeat in a developer environment: `node ufcp-rev01b7/environment-smoke.cjs` with TypeScript installed; `tsc -p ufcp-rev01b7/tsconfig.foundation.json`. Global TypeScript used in the supplied runtime via NODE_PATH. Standalone strict typecheck (including environment and its type dependencies) passed. Transpile diagnostics for eight modified/added TS files: zero syntax errors. Full `npm run build` was attempted and failed with TS2688 missing `node` and `vite/client` declarations; runtime Node v22.16.0 is below >=24 requirement. No dependencies were installed. Full project typecheck, browser/desktop UI, complete native map load/reload, large-world memory/performance and platform acceptance remain unverified. The save tests exercise the real serializer, splitter and registry parser with doubles. The atlas is not a browser screenshot.

## Next operation

REV01.B.8 — Subterranean Biomes, Ecology and Resources: environmental ecological classification, energy sources, food webs, microbial and fungal ecology, fauna, aquatic communities, biological resources, carrying capacity, hazards and habitat adaptation. Use B.7 indices as explicit procedural inputs rather than physical facts; retain existing worlds and distinct population tolerances. Do not default all dark caves to productive biomes.
