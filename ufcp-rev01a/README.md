# UFCP-3D-REV01.A — Native Subterranean Settlement Foundation

**Status:** development candidate; model smoke tested, application build and desktop acceptance pending.

**Base:** supplied Fantasy Map Generator 1.164.0 archive, commit `ea0e237558c0e6503950933e8262ca07c6a5f6fd`. The upstream package version and MIT license remain unchanged. This is not a merge with any earlier private UFCP desktop distribution.

## Native operation

- `Burgs.add(x, y, {underground: true, depth: 150, undergroundLayer: 1})` creates a native burg, with its own ID, culture, population, group and other ordinary burg attributes. A positive depth is measured in feet below local ground or seabed. Layer is a positive integer ID, not a universal depth band.
- `Burgs.setUndergroundPosition(id, depth, layer)` edits depth and layer atomically. Relocation and removal use the normal Burg model methods. Underground and flying identity cannot be combined.
- `Burgs.addVerticalPilot(cell)` uses the existing surface primary (or creates a surface burg if none), then creates Upper Hall at 150 ft below, Deep Vault at 800 ft below, and Skyhold at 500 ft above. The three new special pilot records are locked. No existing surface burg is renamed or locked by the pilot. Choose a land cell. A repeated pilot placement creates more burgs.
- `pack.cells.burg` remains a primary surface index. Underground records remain in `pack.burgs` only. The native burg JSON save block includes all new properties automatically; repair and restoration distinguish underground from surface. Existing burg regeneration can renumber IDs; retained underground records preserve their attributes, not necessarily their original index.
- An underground settlement is initially neutral, has no surface province, market, sea port or skyport, and does not claim surface development. Political seats, subterranean transport and independent economic production are later stages. No cave generation or physical 3D terrain rendering is implemented. Manual culture assignment is retained across surface culture recalculation. The current 2D icon system reuses ordinary demographic icons; layer labels identify underground settlements. Display selection is session-only, and native load resets it to Surface + sky. CSV depth/layer columns are export-only in this revision; use the editor for changes.
- The legacy map version is unchanged, so older unmodified FMG installations may interpret underground records as ordinary ground burgs. Save pilots under a different filename and do not edit them using unmodified FMG until compatibility is established. Keep original map backups.

## In-application pilot (after building)

1. Launch the candidate, generate a disposable world or open a **copy** of an existing world. Do not overwrite a canonical map.
2. Open Tools > Burgs Overview (Shift+T). Click **3D Pilot** and click a land cell containing an existing ground burg. Alternatively click **+Below** to place individual underground settlements.
3. Search `UFCP Pilot` in Burgs Overview. Confirm the three new records and their unique IDs. The original surface burg has its original name, so clear search to see it. The Environment column identifies the position. Use the vertical view selector to choose Underground L1 or L2, or Surface + sky. All burgs are listed in the overview independently of the icon view.
4. Open Upper Hall using its pencil icon. Change Depth to 450 and Layer to 3; click Apply. Select its new layer in the overview. Confirm Deep Vault and Skyhold are unaffected. Because icons at the same x/y overlap in combined view, the layer selector and the overview are the intended ways to select co-located records.
5. Save to a new `.map` file. Close and reload it with this candidate. Verify the three new records, original surface slot, edited depth/layer, and sky altitude. The selector defaults to Surface + sky after reload.
6. In a disposable map, unlock the test underground record and regenerate burgs. Verify it remains; original FMG may renumber the burg IDs. Do not regenerate a canon map for this test.
7. Verify normal ground and sky placement, removal, movement, routes, and markets. Test existing maps and original skyburg scenario suite before promotion.

## Testing and build

**Executed:** `ufcp-rev01a/model-smoke.cjs` runs the actual modified TypeScript model code after transpilation, with explicit doubles for map geometry, D3, randomness, routes and development. Ten checks passed. The harness uses the native burg JSON representation and executes the actual burg-repair method. It does not exercise the complete `.map` serializer, browser interaction, full geographic restoration, economy pipeline, or desktop application. `syntax-check.txt` records TypeScript syntax parsing, not full semantic type-checking.

**Not executed:** native generated-world scenario (`src/model/underground-burgs.scenarios.test.ts`), browser save/reload, full upstream tests, and Windows/Linux runtime acceptance. The complete build attempt failed before TypeScript checking because `node` and `vite/client` type packages are missing. npm registry request timed out. This environment has Node 22.16 and TypeScript 5.8.3; the source requires Node >=24 and its locked dependencies. No compiled desktop or web distribution is included.

On a machine with Node >=24 and access to the npm registry, use the upstream build commands from the source root:

```
npm ci
npm run build
npm run test:scenarios -- src/model/underground-burgs.scenarios.test.ts src/model/skyburg-sync.scenarios.test.ts
npm run dev
```

The smoke harness can be rerun with `node ufcp-rev01a/model-smoke.cjs` after dependencies are installed. See `build-attempt.txt`, `model-smoke-results.txt`, `syntax-check.txt`, and `changed-files.txt`. Run the full suite and browser/desktop loopback before promoting.

## Deliberate scope boundaries

REV01.A establishes identity, vertical placement and editor-level data management. REV01.B–J will introduce actual underground geography, environmental constraints, network routing, government, production, ecology, differentiated art, and desktop release integration. The safeguards in this revision prevent underground settlements from being assigned to the surface's infrastructure while those independent systems are developed.
