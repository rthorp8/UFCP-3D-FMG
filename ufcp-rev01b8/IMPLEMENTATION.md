# UFCP-3D-REV01.B.8 — Subterranean Biomes, Ecology and Resources

**Disposition:** source development candidate; FMG 1.164.0, based on the supplied B.7 source. The previous ZIPs are not overwritten. B.1–B.7 and REV01.A remain in the source. No compiled desktop binary is supplied.

## Scope and implementation inventory

| Operation | Implementation |
|---|---|
| B.8A | `pack.underground.ecology`: schema, deterministic seed, dependency identity, layer-local cell records, region records. |
| B.8B | Four distinct finite annual energy inputs: external organic detritus, daylight, reactive-mineral chemical energy proxy, optional fantasy flux. |
| B.8C | Microbial and fungal decomposition guilds, with unassimilated energy accounted for. |
| B.8D | Fungal and entrance photosynthetic assemblages, linked to actual producer energy. |
| B.8E | Terrestrial detritivores and predators in air-containing dry space. |
| B.8F | Aquatic grazer and predator candidates with wet chamber area and available energy. |
| B.8G | Directed trophic flows, transfer efficiencies, residual production, harvest fractions. |
| B.8H | Explicit fantasy ecology flag and finite fantasy-energy parameter; existing B.7 fantasy light and materials must be enabled. |
| B.8I | Food, fungal material and plant-fibre candidates, energy-equivalent annual harvest estimates. |
| B.8J | Deterministic mineral occurrence prospects keyed by reference column and rock stratum; exposure and material/formation links. |
| B.8K | Local managed fungal and plant cultivation, explicit imported substrate, powered-light energy, provisions and treated water. |
| B.8L | Configurable example population profiles and environment-specific suitability reasons; no automatic ancestry assignment. |
| B.8M | Per-profile local adult-equivalent capacity limited by edible energy, candidate renewable water and space. |
| B.8N | Food scarcity, low air, flooding, thermal stress, collapse, spores, stagnant water and disturbance flags. |
| B.8O | Native pipeline opt-in, Burgs Overview editor and six diagnostic map views; native save/restore validation and burg status. |
| B.8P | Three generated registries, summary, data-derived twenty-panel atlas and 19 focused checks. |

## Data architecture

The `UndergroundEcology` registry (schema 1) is an optional child of the B.1 underground registry. It depends on B.2 geology, B.3 terrain, B.4 caverns, B.5 hydrology, B.6 vertical geography and B.7 environment. IDs remain layer plus local terrain site. Existing burg IDs, populations and surface data are not edited by ecology generation. No native market or goods ledger is changed; B.9 and later economic integration must decide actual settlement placement, resource exploitation and trade.

The cell record stores `biome`, `region`, `areaFt2`, `dryAreaFt2`, `energy`, `guilds`, `communities`, `foodWeb`, `resources`, `deposit`, `managed`, `wildFoodMJ`, `foodMJ`, `renewableWaterFt3`, `suitability`, and `hazards`. Regional records are connected components of the same biome through open natural or vertical passages. These are ecological grouping proxies, not verified species migration paths. Rock and collapsed sites have no open-community production; they may still link to a geological prospect.

Biomes: rock, barren, entrance, detrital, fungal, chemosynthetic, stream, lake, submerged, fantasy. Biome labels are dominant habitat categories, not exclusive guild memberships. Nine possible assemblages (eight natural, one fantasy) have example taxa descriptions, not exact species occurrence, density or individual organisms. Examples include bacterial films, saprotrophic fungi, algae, mosses, ferns, mineral microbial mats, cave springtails, mites, isopods, aquatic snails and amphipods, spiders, beetles, small cave fish and optional original lumen moss/aether mycelium.

## Energy and food web conventions

All annual energy values are MJ/year, not standing biomass. No conversion from B.7 illumination index to watts is asserted. The configured per-area daylight and chemical fluxes are worldbuilding assumptions. Default configuration:

| Field | Default | Meaning |
|---|---:|---|
| organicMJPerColumn | 10000 | Maximum external organic energy per reference column across all levels and subdivisions |
| daylightMJPerFt2 | 0.5 | Potential annual input at daylight index 100 |
| chemicalMJPerFt2 | 0.1 | Reactive-mineral energy potential per chamber area |
| fantasy | false | Enable optional fantasy ecology |
| fantasyMJPerFt2 | 0 | Explicit annual fantasy energy flux at fantasy-light index 100 |

Organic allocation weights direct open surface links and local cavern recharge/incoming water, dividing each column's budget by at least the total weight. It is an attribution proxy rather than actual measured detrital transport. Habitat factor attenuates production based on thermal range and stability. Chemical input requires reactive mineral association, moisture and flow or ventilation; a reactive mineral alone does not generate energy. This is a potential chemical pathway, not a geochemical redox simulation. Fantasy energy requires both ecology opt-in and B.7 fantasy illumination, with positive configured flux. Ordinary supplied-light index does not create biological energy.

Microbial and fungal organic production uses efficiencies below one. Flora, chemosynthetic and fantasy primary guilds have separate finite production efficiencies. Directed producer-to-grazer and grazer-to-predator flows subtract consumed energy from the prior pool and produce a smaller amount at the next trophic level. Residual energy plus `respiration` (which includes unassimilated energy and all modeled losses) equals input. Guild production totals are gross across trophic levels and must not be summed as net ecosystem output. Wild harvest uses small shares of final residual guild pools; edible status and water safety are not certified.

## Resources and management

Geological prospects are deterministic occurrence records with ID `reference:stratum`, geological formation, material, mineral association, potential index and cavern/buried exposure. No added terrain subdivision or vertical layer duplicates the same deposit identity. The record is a prospect rather than an ore reserve; quantities, grades, extraction, workforce and markets remain future work. Resource records include food and materials using annual energy-equivalent estimates, not a fabricated tonnage.

Managed habitat edits require a valid open site. Farm area cannot exceed the estimated dry footprint (elliptical floor proxy, reduced by modeled water fraction). The user supplies annual substrate energy, powered-light energy, provisions and treated-water volume. The farm footprint is split between fungal and plant production if both inputs are supplied. Fungal food is capped by 25% of substrate energy and 8 MJ/ft²/year; plant food by 8% of powered-light energy and 10 MJ/ft²/year. Environmental farming thresholds are separate from population suitability. These are static configurable-scenario proxies, not engineering designs, crop yields or a real power budget for lighting, heating, or pumping. Agriculture does not autonomously construct farms or transport supplies. Managed farmland is excluded from living-space capacity; explicit water and provisions can support compatible chambers.

## Population profiles and carrying capacity

Three example profiles are included for immediate testing. These are **not canon ancestry profiles**, are not inferred from names or cultures, and can be replaced or extended using the native profile JSON editor or pipeline config. A later PAH/ancestry ID crosswalk can link approved profiles to native cultures without changing the ecology model.

| ID | Temperature °C | Minimum air index | Maximum wet fraction | Stability index minimum | Food MJ/year | Water ft³/year | Space ft² |
|---|---|---:|---:|---:|---:|---:|---:|
| surface-baseline | 5–32 | 45 | 0.40 | 40 | 3800 | 65 | 100 |
| cavern-adapted | 0–38 | 30 | 0.55 | 35 | 3200 | 55 | 80 |
| heat-adapted | 15–60 | 35 | 0.40 | 40 | 4000 | 85 | 100 |

For each profile, environmental compatibility checks air, temperature, water occupancy and stability. Capacity equals the floored minimum of food/annual need, local renewable-water proxy/annual need, and usable space/space requirement; incompatible chambers yield zero under that profile. Natural capacity uses wild harvest only. Supported capacity also includes managed edible production and declared provisions, water supply and farm-space deduction. Candidate renewable water is 1% of B.5 local cavern recharge, not repeated downstream flow or standing stock; it is untreated and not guaranteed potable. These calculations do not prove breathable atmosphere or nutritional adequacy, and profile results are alternatives, not additive populations. Existing burgs are not removed or relocated because of this estimate. Hazards report natural food scarcity even when provisions support a managed habitat. No birth/death, crop seasonality, animal population dynamics, or active disturbance simulation is included.

## Native operation and persistence

Build with the original project requirements (Node >=24 and installed locked dependencies). In a working source installation, use the existing Burgs Overview underground workflow: select the layer and generate geography, geology, terrain, caverns, hydrology, vertical connections and environment in order, then **Generate underground ecology**. Set the annual energy configuration and optional profile JSON before generating. To edit a local site, select its layer and terrain-site ID, click **Read ecology at site**, enter managed inputs and click **Apply managed habitat**. Read-before-edit identity checks reject stale selections. The six views are Underground biomes, Ecological productivity, Mineral prospects, Supported capacity (any configured profile), Ecological hazards, and Managed habitats. The Burg Editor reports ecology at the linked terrain site. Map view legends distinguish diagnostics from native economic production.

The opt-in `undergroundEcology: true | EcologyConfig` pipeline step follows B.7; all upstream underground stages must be enabled. Normal new worlds remain unchanged. Ecology generation does not use global random state. The existing underground map record (58th save record, index 57) serializes the nested ecology registry; full JSON export retains it. Legacy saves lacking ecology remain readable. Validation regenerates the ecological records from configuration, overrides and saved dependencies and compares them; modified invalid records are rejected. Climate changes make existing saved ecology stale without automatically overwriting it. Explicit upstream edits/regeneration discard dependent ecology and managed edits; native UI warnings were extended. This is consistent with earlier development candidates. Export important managed settings before explicit regeneration.

## Pilot results (actual generated records)

Natural pilot: 96 reference cells, 485 terrain sites, 203 open chambers, 165 ecological regions. Natural/managed pilot biomes: 282 rock (includes collapsed), 114 fungal, 53 stream, 10 lake, 10 submerged, 9 barren, 7 chemosynthetic. No entrance-dominant or detrital-dominant sites in this default run; daylight-only controlled test verifies entrance classification. Guild presence is not abundance: microbial sites 194, fungal 184, flora 35, chemosynthetic 61, terrestrial detritivores 184, aquatic grazers 194, predators 194. Prospects: 57 unique, 27 cavern-exposed; includes iron, silica, nickel, mica, zinc, copper, salt and other associations.

Natural annual budget: 299,523.07 organic MJ, 261.31 daylight MJ, 11,878.02 chemical MJ, zero fantasy. Residual 50,818.18 MJ, modeled loss 260,844.22 MJ, wild food candidates 1,449.67 MJ/year. Per-site natural capacity is zero for all example profiles. Surface baseline compatible sites 7, cavern-adapted 19, heat-adapted 8. This broader profile test is not identical to B.7 generic habitat screening and does not certify occupancy.

Managed pilot modifies U1:3 only, same upstream geography and natural energy. Farm area 13,041 ft², imported substrate 100,000 MJ/year, powered light 100,000 MJ/year, provisions 38,000 MJ/year, treated water 6,500 ft³/year. Fungal edible output 25,000 MJ/year, plant edible output 8,000 MJ/year. Supported capacity 18 surface-baseline or 22 cavern-adapted adult equivalents at that site, not 40 combined. Heat-adapted example is not compatible there. This is a supplied scenario; it does not demonstrate self-sufficiency.

Fantasy pilot regenerates geology with fantasy materials enabled (same original reference grid; different derived cavern geography), turns on B.7 fantasy light, enables ecology fantasy and specifies 10 MJ/ft²/year at fantasy index 100. 9 fantasy-biome sites, 167 ecological regions, 58 mineral prospects (29 exposed), 93,508.72 MJ/year fantasy energy. This is not a same-geology comparison; no automatic food or population increase is promised. Fantasy biological energy is deliberately explicit.

## Validation

All 107 previous focused checks reran successfully from the retained scripts (11/11/10/12/13/17/16/17). 19 B.8 focused checks pass, total 126. The B.8 harness executes real transpiled TypeScript model, serializer, record splitter and renderer using application dependency doubles. Checks cover deterministic output, complete coverage, zero energy, column sharing, conservation, food webs, natural/fantasy communities, prospect identity, biome regions, profile limits, managed input/yields, no free food from light, invalid edit rejection, hazards, serialization and legacy compatibility, diagnostic renderer modes, climate staleness and invalidation, daylight-only ecology, full opt-in fantasy model pipeline. See text results and scripts. Standalone strict TypeScript foundation check passed; transpile syntax diagnostics for all eight modified/new files zero. Whole-project TypeScript check fails on missing `node` and `vite/client` type definitions; Node 22.16.0 is below the declared Node >=24 requirement. An npm build attempt also did not complete within the combined regression/build command time limit. No browser or desktop acceptance, large map performance testing, or complete native UI interaction was performed. Pilot registries are synthetic test data (same 96-cell test grid as earlier operations), not complete playable `.map` files. Atlas is plotted from registry records, not a native FMG screenshot.

## Next operation

REV01.B.9 — Geographic Settlement Suitability and Burg Integration: integrate approved ancestry profile crosswalks, actual chamber footprints and habitat, mineral/resource geography, managed production and external supply; generate opt-in subterranean burgs with persistent native IDs, deliberate distinct settlement functions and local civilizational networks. Keep all existing manually established burgs and preserve surface/flying ownership and native map compatibility. Treat resources and carrying capacity as adjustable settlement inputs rather than automatic prohibitions. Full application acceptance remains open.
