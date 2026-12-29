import { DEFAULT_ECOLOGY } from "@/model/underground/ecology";
import { DEFAULT_ENVIRONMENT } from "@/model/underground/environment";
import type { VerticalKind, EcologyPopulationProfile } from "@/types/underground";
import { DEFAULT_HYDROLOGY } from "@/model/underground/hydrology";
import { ECOLOGY_COLORS, isEcologyView, ENVIRONMENT_SCALE, ENVIRONMENT_COLORS, isEnvironmentView, VERTICAL_COLORS, isVerticalView, WATER_COLORS, WATER_SCALE, isHydrologyView, CAVERN_COLORS, isCavernView, GEOLOGY_SCALE, TERRAIN_COLORS, isTerrainView, selectTerrainSite, clearTerrainSelection, getGeologyView, setGeologyView } from "@/renderers/draw-underground";
import { Underground } from "@/model/underground/registry";
import type { HierarchyCircularNode } from "d3";
import { pack as packLayout, select, stratify } from "d3";
import { Controllers } from "@/controllers";
import { Markets } from "@/model/economy/markets-generator";
import { Prosperity } from "@/model/economy/prosperity";
import { BurgPreview } from "@/model/political/burg-preview/burg-preview";
import { burgEnvironment, getBurgVerticalView, setBurgVerticalView, verticalPositionLabel } from "@/model/political/burg-environment";
import { Burgs } from "@/model/political/burgs-generator";
import { Meanings } from "@/model/society/names/meanings";
import { Tags } from "@/model/tags";
import { convertTemperature, getHeight, getTemperatureLikeness } from "@/model/units";
import { removeEmblem } from "@/renderers/draw-emblems";
import { Layers } from "@/renderers/layers";
import { Csv } from "@/services/io/csv";
import type { Burg } from "@/types/burg";
import { developmentTip } from "@/ui/development-view";
import { Dialog } from "@/ui/dialog/dialog";
import { closeEntityDialogs } from "@/ui/dialog/dialog-helpers";
import { applyLineHighlighting } from "@/ui/dialog/highlighting";
import { bindColumnSorting, sortDataByColumns } from "@/ui/dialog/sorting";
import { dialogState } from "@/ui/dialog/state";
import {
  type EditorColumn,
  initColumnVisibility,
  initEditorTable,
  renderEditorHeader,
  renderEditorPagination,
  type TableView
} from "@/ui/dialog/table";
import {
  adjustmentsFromText,
  adjustmentsToText,
  BURG_FIGURES,
  EconomyTerms,
  getBurgFigures,
  getFlows,
  prosperityTip,
  renderProsperityPercent
} from "@/ui/economy-view";
import { Tooltip } from "@/ui/hover-tooltip";
import { Camera } from "@/ui/map/camera";
import { toast } from "@/ui/toasts";
import { getLatitude, getLongitude } from "@/utils/common-utils";
import { sentences, t } from "@/utils/i18n";
import { ensureEl, findEl } from "@/utils/node-utils";
import { rn, si } from "@/utils/number-utils";

type Filters = { stateId?: number | null; cultureId?: number | null };
type FilterState = { search: string; stateId: number; cultureId: number };

const dialogId = "burgsOverview" as const;
const CSV_COLUMNS = [
  "Id",
  "Burg",
  "Meaning",
  "Province",
  "Province Full Name",
  "State",
  "State Full Name",
  "Culture",
  "Religion",
  "Group",
  "Type",
  "Population",
  "Market",
  "Product",
  "Wealth",
  "Prosperity",
  "Balance",
  "Adjustments",
  "X",
  "Y",
  "Latitude",
  "Longitude",
  "Elevation",
  "Altitude (ft)",
  "Environment",
  "Depth (ft)",
  "Underground layer",
  "Temperature",
  "Temperature likeness",
  "Capital",
  "Port",
  "Citadel",
  "Walls",
  "Plaza",
  "Temple",
  "Shanty Town",
  "Emblem",
  "Preview link",
  "Tags"
];
const position = { my: "right top", at: "right-10 top+10", of: "svg" };
let filterState: FilterState;

const columns: EditorColumn<Burg>[] = [
  { key: "locate", width: "0.8em", permanent: true },
  {
    key: "name",
    label: t("Burg"),
    width: "8em",
    permanent: true,
    sortBy: b => b.name || "",
    sortType: "alpha"
  },
  {
    key: "environment",
    label: "Environment",
    width: "11em",
    sortBy: b => verticalPositionLabel(b),
    sortType: "alpha"
  },
  {
    key: "province",
    label: t("Province"),
    width: "8em",
    hidden: true,
    mobileHidden: true,
    sortType: "alpha",
    sortBy: b => {
      const p = b.underground ? 0 : pack.cells.province[b.cell];
      return p ? pack.provinces[p]?.name || "" : "";
    }
  },
  {
    key: "state",
    label: t("State"),
    width: "7em",
    sortBy: b => pack.states[b.state!]?.name || "",
    sortType: "alpha"
  },
  {
    key: "culture",
    label: t("Culture"),
    width: "7em",
    mobileHidden: true,
    sortBy: b => pack.cultures[b.culture!]?.name || "",
    sortType: "alpha"
  },
  {
    key: "group",
    label: t("Group"),
    width: "7em",
    mobileHidden: true,
    sortBy: b => b.group || "",
    sortType: "alpha"
  },
  {
    key: "population",
    label: t("Population"),
    width: "7em",
    defaultSort: "desc",
    sortBy: b => b.population! * options.map.units.population.scale * options.map.units.population.urbanization.rate
  },
  {
    key: "grossproduct",
    label: t("Product"),
    width: "6.5em",
    hidden: true,
    mobileHidden: true,
    sortBy: b => rn(b.product || 0, 2)
  },
  {
    key: "prosperity",
    label: t("Prosperity"),
    width: "6.5em",
    mobileHidden: true,
    tip: sentences(EconomyTerms.prosperity(), EconomyTerms.openValue()),
    sortBy: b => Prosperity.getBurg(b.i!)?.prosperity ?? -1
  },
  {
    key: "development",
    label: t("Development"),
    width: "7.5em",
    hidden: true,
    mobileHidden: true,
    tip: t("Development of the burg's land, 0–100, and its era"),
    sortBy: b => pack.cells.development?.[b.cell] ?? -1
  },
  {
    key: "productpercapita",
    label: t("Wealth"),
    width: "6.5em",
    mobileHidden: true,
    tip: sentences(EconomyTerms.wealth(), EconomyTerms.openValue()),
    sortBy: b => rn(b.population! > 0 ? (b.product || 0) / b.population! : 0, 2)
  },
  {
    key: "treasury",
    label: t("Balance"),
    width: "6.5em",
    hidden: true,
    mobileHidden: true,
    sortBy: b => rn(b.treasury || 0, 2)
  },
  {
    key: "capital",
    label: t("Capital"),
    icon: "icon-star-empty",
    width: "2.2em",
    mobileHidden: true,
    sortBy: b => (b.capital ? 1 : 0)
  },
  {
    key: "port",
    label: t("Port"),
    icon: "icon-anchor",
    width: "2.2em",
    mobileHidden: true,
    sortBy: b => (b.port ? 1 : 0)
  },
  {
    key: "market",
    label: t("Market"),
    icon: "icon-store",
    width: "2.2em",
    mobileHidden: true,
    sortBy: b => (getCenteredMarket(b) ? 1 : 0)
  },
  {
    key: "tags",
    label: t("Tags"),
    width: "10em",
    hidden: true,
    sortBy: b => Tags.format(b.tags),
    sortType: "alpha"
  },
  { key: "edit", width: "1.1em" },
  { key: "lock", width: "1.1em" },
  { key: "remove", width: "1.4em", permanent: true }
];

const burgsTable = initEditorTable<Burg>({
  dialogId,
  getData: () => sortDataByColumns(dialogId, getFilteredBurgs(), columns),
  onUpdate: renderBurgsPage
});

function open(filters: Filters = {}): void {
  if (options.app.mode) return;
  filterState = dialogState.get(dialogId, "filters", () => ({ search: "", stateId: -1, cultureId: -1 }));
  Dialog.closeAll(`#${dialogId}, .stable`);
  Layers.show("burgIcons", "labels");

  if (filters.stateId != null) filterState.stateId = filters.stateId;
  if (filters.cultureId != null) filterState.cultureId = filters.cultureId;
  renderDialog();
  updateFilter();
  updateLockAllIcon();
  burgsTable.reset();

  Dialog.open(dialogId, {
    title: t("Burgs Overview"),
    onClose: closeBurgsOverview,
    width: "fit-content",
    position,
    onRefresh: refreshBurgsEditor
  });
}

function renderDialog(): void {
  Dialog.destroy("burgsOverview");
  const HTML = /* html */ `<div id="burgsOverview" class="dialog stable editorDialog">
      <div id="burgsBody" class="table">${renderEditorHeader({ dialogId, columns })}</div>
      <div id="burgsFilters" data-tip="${t("Apply a filter")}" class="editorFilters">
        <label for="burgsSearch" data-tip="${t("Filter by name, province, state, culture, group, or tag")}"
          >${t("Search")}: <input id="burgsSearch" type="search"
        /></label>
        <label for="burgsFilterState"
          >${t("State")}:
          <select id="burgsFilterState"></select
        ></label>
        <label for="burgsFilterCulture"
          >${t("Culture")}:
          <select id="burgsFilterCulture"></select
        ></label>
      </div>
      <div id="burgsFooter" class="totalLine">
        <div data-tip="${t("Burgs displayed")}" style="margin-left: 5px">
          ${t("Burgs")}:&nbsp;<span id="burgsFooterBurgs">${t("{{shown}} of {{total}}", { shown: 0, total: 0 })}</span>
        </div>
        <div data-tip="${t("Average population")}" style="margin-left: 12px" data-col="population">
          ${t("Avg population")}:&nbsp;<span id="burgsFooterPopulation" style="line-height: 1.4em">0</span>
        </div>
        <div data-tip="${EconomyTerms.prosperity()}" style="margin-left: 12px" data-col="prosperity">
          ${t("Avg prosperity")}:&nbsp;<span id="burgsFooterProsperity">0</span>
        </div>
        <div data-tip="${EconomyTerms.product()}" style="margin-left: 12px" data-col="grossproduct">
          ${t("Avg product")}:&nbsp;<span id="burgsFooterGrossProduct">0</span> 🟡
        </div>
        <div data-tip="${EconomyTerms.wealth()}" style="margin-left: 12px" data-col="productpercapita">
          ${t("Avg wealth")}:&nbsp;<span id="burgsFooterProductPerCapita">0</span> 🟡
        </div>
        <div data-tip="${EconomyTerms.treasury()}" style="margin-left: 12px" data-col="treasury">
          ${t("Avg balance")}:&nbsp;<span id="burgsFooterTreasury">0</span> 🟡
        </div>
      </div>
      <div class="editorToolbar" style="flex-wrap:wrap">
        <label for="undergroundDepths">Layer depths (ft): <input id="undergroundDepths" style="width:12em" value="150, 800, 2000, 5000" /></label>
        <button id="generateUndergroundGeography" data-tip="Generate or explicitly replace the underground reference graphs">Generate below</button>
        <label><input type="checkbox" id="undergroundFantasyGeology" /> Fantasy geology</label>
        <button id="generateUndergroundGeology" data-tip="Generate geological substrate without changing settlements or reference geometry">Generate geology</button>
        <button id="generateUndergroundTerrain" data-tip="Generate independent layer terrain sites from geology">Generate terrain</button>
        <button id="generateUndergroundCaverns" data-tip="Generate modeled natural voids and passages">Generate caverns</button>
        <button id="generateUndergroundHydrology" data-tip="Generate a static subterranean water budget">Generate hydrology</button>
        <select id="undergroundGeologyView" data-tip="Select geological diagnostic overlay">
          <option value="envelope">Depth envelope</option><option value="material">Rock material</option><option value="formation">Formation</option><option value="hardness">Hardness</option><option value="stability">Stability</option><option value="fracture">Fractures</option><option value="permeability">Permeability</option><option value="dissolution">Dissolution</option><option value="mineralPotential">Mineral potential</option><option value="terrainGraph">Independent terrain graph</option><option value="floor">Floor elevation</option><option value="ceiling">Ceiling elevation</option><option value="substrate">Geological terrain</option><option value="gradient">Terrain gradient</option><option value="basin">Potential basins</option><option value="caverns">Natural caverns</option><option value="cavernNetworks">Cavern networks</option><option value="cavernHabitat">Habitat potential</option><option value="hydrology">Underground water</option><option value="aquifers">Aquifer regions</option><option value="waterTable">Water table elevation</option><option value="waterBasins">Cavern drainage basins</option><option value="waterNavigation">Navigation candidates</option><option value="waterHabitat">Water and habitat</option><option value="verticalConnections">Vertical connections</option><option value="verticalWater">Vertical water transfers</option><option value="verticalAccess">Surface accessibility</option><option value="environmentTemperature">Underground temperature</option><option value="environmentAir">Air quality</option><option value="environmentHumidity">Humidity</option><option value="environmentLight">Illumination</option><option value="environmentHazards">Environmental hazards</option><option value="environmentRegions">Climatic regions</option><option value="environmentHabitat">Environmental habitat</option><option value="ecologyBiome">Underground biomes</option><option value="ecologyProductivity">Ecological productivity</option><option value="ecologyMinerals">Mineral prospects</option><option value="ecologyCapacity">Supported capacity</option><option value="ecologyHazards">Ecological hazards</option><option value="ecologyManaged">Managed habitats</option>
        </select>
        <div id="undergroundTerrainEditor" style="display:flex;gap:6px;flex-wrap:wrap;width:100%;align-items:center">
          <label>Terrain site <input id="undergroundTerrainSite" type="number" min="0" step="1" value="0" style="width:6em" /></label>
          <button id="readUndergroundTerrainSite">Read site</button>
          <label>Floor depth (ft) <input id="undergroundTerrainFloor" type="number" step="0.01" style="width:7em" /></label>
          <label>Ceiling depth (ft) <input id="undergroundTerrainCeiling" type="number" step="0.01" style="width:7em" /></label>
          <button id="applyUndergroundTerrainSite">Apply heights</button>
          <span id="undergroundTerrainSiteInfo" style="font-size:.85em"></span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;width:100%;align-items:center">
          <button id="readUndergroundChamber">Read cavern at site</button>
          <select id="undergroundChamberState"><option value="solid">Solid</option><option value="open">Open chamber</option><option value="collapsed">Collapsed</option></select>
          <label>Width (ft) <input id="undergroundChamberWidth" type="number" min="0" step="0.01" style="width:6em" /></label>
          <label>Length (ft) <input id="undergroundChamberLength" type="number" min="0" step="0.01" style="width:6em" /></label>
          <label>Height (ft) <input id="undergroundChamberHeight" type="number" min="0" step="0.01" style="width:6em" /></label>
          <button id="applyUndergroundChamber">Apply chamber</button>
          <label>Passage to site <input id="undergroundPassageTo" type="number" min="0" step="1" style="width:6em" /></label>
          <button id="sealUndergroundPassage">Seal</button><button id="unsealUndergroundPassage">Unseal</button>
          <span id="undergroundChamberInfo" style="font-size:.85em"></span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;width:100%;align-items:center">
          <label>Recharge (ft/year) <input id="undergroundRecharge" type="number" min="0" max="20" step="0.1" value="0.6" style="width:6em" /></label>
          <label>Reference catchment (ft²) <input id="undergroundCatchment" type="number" min="1" max="10000000000" step="1" value="20000000" style="width:9em" /></label>
          <label>Retention (days) <input id="undergroundRetention" type="number" min="0" max="3650" step="0.1" value="3" style="width:6em" /></label>
          <button id="readUndergroundWater">Read water at site</button>
          <label>Local recharge factor <input id="undergroundWaterFactor" type="number" min="0" max="5" step="0.1" value="1" style="width:5em" /></label>
          <label>Local retention (days, terminal only) <input id="undergroundWaterRetention" type="number" min="0" max="3650" step="0.1" style="width:6em" /></label>
          <label><input id="undergroundReservoir" type="checkbox" /> Reservoir (terminal only)</label>
          <button id="applyUndergroundWater">Apply water settings</button>
          <span id="undergroundWaterInfo" style="font-size:.85em"></span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;width:100%;align-items:center">
          <button id="generateUndergroundVertical">Generate vertical connections</button>
          <label>From layer (0=surface) <input id="verticalFromLayer" type="number" min="0" max="3" value="0" style="width:4em" /></label>
          <label>From cell <input id="verticalFromCell" type="number" min="0" step="1" style="width:6em" /></label>
          <label>To layer <input id="verticalToLayer" type="number" min="1" max="4" value="1" style="width:4em" /></label>
          <label>To cell <input id="verticalToCell" type="number" min="0" step="1" style="width:6em" /></label>
          <button id="readVerticalLink">Read link</button>
          <select id="verticalKind"><option value="entrance">Natural entrance</option><option value="sinkhole">Sinkhole</option><option value="naturalShaft">Natural shaft</option><option value="spring">Spring outlet</option><option value="constructedEntrance">Constructed entrance</option><option value="stairway">Stairway</option><option value="constructedShaft">Constructed shaft</option></select>
          <label>Width (ft) <input id="verticalWidth" type="number" min="0.01" value="8" step="0.01" style="width:5em" /></label>
          <label>Clearance (ft) <input id="verticalHeight" type="number" min="0.01" value="8" step="0.01" style="width:5em" /></label>
          <label><input id="verticalOpen" type="checkbox" checked /> Open</label>
          <label><input id="verticalWater" type="checkbox" /> Conducts water</label>
          <button id="applyVerticalLink">Add / replace link</button>
          <span id="verticalLinkInfo" style="font-size:.85em"></span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;width:100%;align-items:center">
          <button id="generateUndergroundEnvironment">Generate underground environment</button>
          <label>Geothermal °C/km <input id="environmentGradient" type="number" min="0" max="150" value="25" step="1" style="width:5em" /></label>
          <label>Reference RH % <input id="environmentHumidity" type="number" min="0" max="100" value="65" style="width:5em" /></label>
          <label><input id="environmentFantasyLight" type="checkbox" /> Fantasy material illumination</label>
          <button id="readEnvironmentSite">Read environment at site</button>
          <label>Heat offset °C <input id="environmentHeat" type="number" min="-50" max="50" value="0" style="width:5em" /></label>
          <label>Supplied ventilation index <input id="environmentVent" type="number" min="0" max="100" value="0" style="width:5em" /></label>
          <label>Supplied light index <input id="environmentLight" type="number" min="0" max="100" value="0" style="width:5em" /></label>
          <button id="applyEnvironmentSite">Apply environment settings</button>
          <span id="environmentSiteInfo" style="font-size:.85em"></span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;width:100%;align-items:center">
          <button id="generateUndergroundEcology">Generate underground ecology</button>
          <label>Organic MJ/column/year <input id="ecologyOrganic" type="number" min="0" value="10000" style="width:7em" /></label>
          <label>Daylight MJ/ft²/year <input id="ecologyDaylight" type="number" min="0" step="0.1" value="0.5" style="width:5em" /></label>
          <label>Chemical MJ/ft²/year <input id="ecologyChemical" type="number" min="0" step="0.1" value="0.1" style="width:5em" /></label>
          <label><input id="ecologyFantasy" type="checkbox" /> Fantasy ecology</label>
          <label>Fantasy MJ/ft²/year <input id="ecologyFantasyEnergy" type="number" min="0" step="0.1" value="0" style="width:5em" /></label>
          <details><summary>Population profiles (JSON)</summary><textarea id="ecologyProfiles" rows="5" cols="45"></textarea></details>
          <button id="readEcologySite">Read ecology at site</button>
          <label>Farm ft² <input id="ecologyFarm" type="number" min="0" value="0" style="width:7em" /></label>
          <label>Substrate MJ/year <input id="ecologySubstrate" type="number" min="0" value="0" style="width:7em" /></label>
          <label>Powered light MJ/year <input id="ecologyPower" type="number" min="0" value="0" style="width:7em" /></label>
          <label>Provisions MJ/year <input id="ecologyProvisions" type="number" min="0" value="0" style="width:7em" /></label>
          <label>Treated water ft³/year <input id="ecologyWater" type="number" min="0" value="0" style="width:7em" /></label>
          <button id="applyEcologySite">Apply managed habitat</button>
          <span id="ecologySiteInfo" style="font-size:.85em"></span>
        </div>
        <span id="undergroundGeographyStatus" style="font-size:.9em"></span>
        <div id="undergroundGeologyLegend" style="display:flex;gap:6px;flex-wrap:wrap;width:100%;font-size:.8em"></div>
      </div>
      <div id="burgsBottom" class="editorToolbar">
        <button id="burgsOverviewRefresh" data-tip="${t("Refresh")}" class="icon-cw"></button>
        <button id="burgsGroupsEditorButton" data-tip="${t("Edit burg groups")}" class="icon-cog"></button>
        <button id="burgsChart" data-tip="${t("Burgs bubble chart")}" class="icon-chart-area"></button>
        <button
          id="regenerateBurgNames"
          data-tip="${t("Regenerate burg names based on assigned culture")}"
          class="icon-retweet"
        ></button>
        <button id="addNewBurg" data-tip="Add a new burg. Hold Shift to add multiple" class="icon-plus"></button>
        <button id="addNewUndergroundBurg" data-tip="Add a subterranean settlement" style="font-weight: bold">+Below</button>
        <button id="addVerticalPilot" data-tip="Create a four-burg vertical pilot on a chosen land cell">3D Pilot</button>
        <select id="burgVerticalView" data-tip="Display burgs by vertical environment; does not change map data"></select>
        <button id="addNewSkyBurg" data-tip="Add a flying sky-city. Can be placed over land or water. Hold Shift to add multiple" class="icon-cloud"></button>
        <button
          id="burgsExport"
          data-tip="${t("Save data as a CSV file")}"
          class="icon-download"
        ></button>
        <button id="burgsImport" data-tip="${t("Upload data from a CSV file")}" class="icon-upload"></button>
        <button id="burgsLockAll" data-tip="${t("Lock or unlock all burgs")}" class="icon-lock"></button>
        <button
          id="burgsRemoveAll"
          data-tip="${t("Remove all unlocked burgs except for capitals. To remove a capital remove its state first")}"
          class="icon-trash"
        ></button>
      </div>
    </div>`;
  ensureEl("dialogs").insertAdjacentHTML("beforeend", HTML);
  ensureEl<HTMLInputElement>("burgsSearch").value = filterState.search;
  bindColumnSorting(dialogId, burgsTable.reset);
  applyLineHighlighting(dialogId, ({ target, cellId }) => {
    const burg = target.closest<SVGElement>(
      "[data-layer=labels] [data-label-type='burg'][data-id], [data-layer=burgIcons] [data-id]"
    );
    return burg ? Number(burg.dataset.id) : pack.cells.burg[cellId] || undefined;
  });

  initColumnVisibility({
    dialogId,
    columns,
    onUpdate: () => Dialog.update(dialogId, { width: "fit-content", position })
  });

  ensureEl("burgsOverviewRefresh").addEventListener("click", refreshBurgsEditor);
  ensureEl("burgsGroupsEditorButton").addEventListener("click", () => Controllers.BurgGroupEditor.open());
  ensureEl("burgsChart").addEventListener("click", showBurgsChart);
  ensureEl("burgsFilterState").addEventListener("change", onFilterChange);
  ensureEl("burgsFilterCulture").addEventListener("change", onFilterChange);
  ensureEl("burgsSearch").addEventListener("input", onFilterChange);
  ensureEl("regenerateBurgNames").addEventListener("click", regenerateNames);
  ensureEl("addNewBurg").addEventListener("click", () => void Controllers.BurgCreator.toggle());
  ensureEl("addNewUndergroundBurg").addEventListener("click", () => Controllers.BurgCreator.toggleUnderground());
  ensureEl("addVerticalPilot").addEventListener("click", () => Controllers.BurgCreator.toggleVerticalPilot());
  ensureEl("generateUndergroundGeography").addEventListener("click", () => {
    if (options.map.viewOnly || options.app.mode) return;
    const input = ensureEl<HTMLInputElement>("undergroundDepths");
    const depths = input.value.split(",").map(s => Number(s.trim()));
    if (pack.underground && !window.confirm("Replace the saved underground geography and its geology, terrain, caverns, hydrology and vertical connections and environmental and ecological data? Existing burgs and their depth/layer values will be preserved and re-associated.")) return;
    try {
      Underground.generate(depths);
      setBurgVerticalView("1");
      Layers.show("undergroundGeography");
      Layers.draw("undergroundGeography", "burgIcons", "labels");
      refreshBurgsEditor();
      toast("Underground reference graphs generated", "success");
    } catch (error) { toast(error instanceof Error ? error.message : String(error), "error"); }
  });
  ensureEl("generateUndergroundGeology").addEventListener("click", () => {
    if(options.map.viewOnly||options.app.mode)return;
    if(pack.underground?.geology&&!window.confirm("Replace saved geological formations and discard derived terrain, caverns, hydrology and vertical connections and environmental and ecological data (including manual edits)? Burgs and reference geometry remain unchanged."))return;
    try{
      Underground.geology(ensureEl<HTMLInputElement>("undergroundFantasyGeology").checked);
      setGeologyView("material");setBurgVerticalView("1");Layers.show("undergroundGeography");
      Layers.draw("undergroundGeography","burgIcons","labels");refreshBurgsEditor();toast("Underground geology generated","success");
    }catch(error){toast(error instanceof Error?error.message:String(error),"error");}
  });
  ensureEl("generateUndergroundTerrain").addEventListener("click",()=>{
    if(options.map.viewOnly||options.app.mode)return;
    if(pack.underground?.terrain&&!window.confirm("Replace terrain and discard its manual height edits and derived caverns, hydrology and vertical connections and environmental and ecological data? Existing burgs and geology remain unchanged."))return;
    try{Underground.terrain();setGeologyView("terrainGraph");setBurgVerticalView("1");Layers.show("undergroundGeography");Layers.draw("undergroundGeography","burgIcons","labels");refreshBurgsEditor();toast("Independent underground terrain generated","success");}catch(error){toast(error instanceof Error?error.message:String(error),"error");}
  });
  let loadedSite="";
  const selectedTerrainSite=()=>{
    const l=Number(getBurgVerticalView()), id=Number(ensureEl<HTMLInputElement>("undergroundTerrainSite").value);
    const terrain=pack.underground?.terrain, c=terrain?.layers[l-1]?.cells[id];
    if(!Number.isInteger(l)||!Number.isInteger(id)||!c||!Underground.attached())throw new Error("Select an underground layer and valid terrain site");
    return {l,id,c,terrain};
  };
  let loadedTerrain:unknown;
  const clearTerrainEdit=()=>{loadedSite="";loadedTerrain=undefined;clearTerrainSelection();Layers.draw("undergroundGeography");ensureEl<HTMLInputElement>("undergroundTerrainFloor").value="";ensureEl<HTMLInputElement>("undergroundTerrainCeiling").value="";ensureEl("undergroundTerrainSiteInfo").textContent="Read a site before editing";};
  ensureEl("undergroundTerrainSite").addEventListener("input",clearTerrainEdit);
  ensureEl("readUndergroundTerrainSite").addEventListener("click",()=>{try{
    const {l,id,c,terrain}=selectedTerrainSite();loadedSite=`${l}:${id}`;loadedTerrain=terrain;selectTerrainSite(terrain,l,id);setGeologyView("terrainGraph");ensureEl<HTMLSelectElement>("undergroundGeologyView").value="terrainGraph";Layers.show("undergroundGeography");Layers.draw("undergroundGeography");updateGeologyLegend();
    ensureEl<HTMLInputElement>("undergroundTerrainFloor").value=String(c.floorDepth);ensureEl<HTMLInputElement>("undergroundTerrainCeiling").value=String(c.ceilingDepth);
    ensureEl("undergroundTerrainSiteInfo").textContent=`U${l}:${id} / reference ${c.reference} / ${c.terrain} / basin ${c.basin} / x ${c.point[0].toFixed(1)}, y ${c.point[1].toFixed(1)}`;
  }catch(error){clearTerrainEdit();toast(error instanceof Error?error.message:String(error),"error");}});
  ensureEl("applyUndergroundTerrainSite").addEventListener("click",()=>{if(options.map.viewOnly||options.app.mode)return;try{
    const {l,id,terrain}=selectedTerrainSite();if(loadedSite!==`${l}:${id}`||loadedTerrain!==terrain)throw new Error("Read the selected site before editing");
    const floor=ensureEl<HTMLInputElement>("undergroundTerrainFloor").value,ceiling=ensureEl<HTMLInputElement>("undergroundTerrainCeiling").value;
    if(!floor.trim()||!ceiling.trim())throw new Error("Enter both depths");
    if(pack.underground?.caverns&&!window.confirm("Changing terrain invalidates saved caverns, chamber edits, hydrology and vertical connections and environmental and ecological data. Continue?"))return;
    Underground.terrainEdit(l,id,Number(floor),Number(ceiling));refreshBurgsEditor();Layers.draw("undergroundGeography");updateGeologyLegend();toast("Terrain heights updated","success");
  }catch(error){toast(error instanceof Error?error.message:String(error),"error");}});
  let loadedCavern:unknown, loadedChamber="";
  const readChamber=()=>{
    const {l,id,terrain}=selectedTerrainSite(),cave=pack.underground?.caverns,ch=cave?.layers[l-1]?.chambers[id];if(!ch||!cave)throw new Error("Generate caverns first");
    loadedCavern=cave;loadedChamber=`${l}:${id}`;selectTerrainSite(terrain,l,id);setGeologyView("caverns");ensureEl<HTMLSelectElement>("undergroundGeologyView").value="caverns";
    ensureEl<HTMLSelectElement>("undergroundChamberState").value=ch.state;
    for(const [field,v] of [["Width",ch.width],["Length",ch.length],["Height",ch.height]] as const)ensureEl<HTMLInputElement>(`undergroundChamber${field}`).value=String(v);
    const links=cave.layers[l-1].passages.filter(p=>p.a===id||p.b===id).map(p=>`${p.a===id?p.b:p.a} (${p.reason==="none"?"open":p.reason})`);
    ensureEl("undergroundChamberInfo").textContent=`U${l}:${id} / ${ch.origin} / stability ${ch.stability} / ${ch.volume.toLocaleString()} ft³ / network ${ch.network<0?"none":ch.network} / passages: ${links.join(", ")||"none"}`;
    Layers.show("undergroundGeography");Layers.draw("undergroundGeography");updateGeologyLegend();
  };
  const guarded=(fn:()=>void)=>()=>{try{fn();}catch(error){toast(error instanceof Error?error.message:String(error),"error");}};
  ensureEl("generateUndergroundCaverns").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;
    if(pack.underground?.caverns&&!window.confirm("Replace saved caverns, including manual chamber and passage edits, and discard derived hydrology and vertical connections and environmental and ecological data?"))return;
    Underground.caverns();loadedCavern=undefined;setGeologyView("caverns");setBurgVerticalView("1");Layers.show("undergroundGeography");Layers.draw("undergroundGeography","burgIcons","labels");refreshBurgsEditor();toast("Natural caverns generated","success");
  }));
  ensureEl("readUndergroundChamber").addEventListener("click",guarded(readChamber));
  const currentChamber=()=>{const {l,id}=selectedTerrainSite();if(loadedCavern!==pack.underground?.caverns||loadedChamber!==`${l}:${id}`)throw new Error("Read the selected chamber before editing");return {l,id};};
  ensureEl("applyUndergroundChamber").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;const {l,id}=currentChamber();const state=ensureEl<HTMLSelectElement>("undergroundChamberState").value as "solid"|"open"|"collapsed";
    const dims=["Width","Length","Height"].map(field=>Number(ensureEl<HTMLInputElement>(`undergroundChamber${field}`).value));
    if(pack.underground?.hydrology&&!window.confirm("Changing a chamber discards derived hydrology, water edits and vertical connections and environmental and ecological data. Continue?"))return;
    Underground.chamberEdit(l,id,state,dims[0],dims[1],dims[2]);readChamber();refreshBurgsEditor();
  }));
  for(const [name,sealed] of [["sealUndergroundPassage",true],["unsealUndergroundPassage",false]] as const)ensureEl(name).addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;const {l,id}=currentChamber();const value=ensureEl<HTMLInputElement>("undergroundPassageTo").value;if(!value.trim())throw new Error("Enter the other passage endpoint");if(pack.underground?.hydrology&&!window.confirm("Changing a passage discards derived hydrology, water edits and vertical connections and environmental and ecological data. Continue?"))return;Underground.passageSeal(l,id,Number(value),sealed);readChamber();refreshBurgsEditor();
  }));
  let loadedWater:unknown,loadedWaterSite="";
  const readWater=()=>{
    const {l,id,terrain}=selectedTerrainSite(),h=pack.underground?.hydrology,c=h?.layers[l-1]?.cells[id];if(!h||!c)throw new Error("Generate underground hydrology first");
    loadedWater=h;loadedWaterSite=`${l}:${id}`;selectTerrainSite(terrain,l,id);setGeologyView("hydrology");ensureEl<HTMLSelectElement>("undergroundGeologyView").value="hydrology";
    const override=h.overrides.find(o=>o.layer===l&&o.cell===id);const terminal=c.basin===id&&c.downstream===-1;
    ensureEl<HTMLInputElement>("undergroundWaterFactor").value=String(override?.rechargeFactor??1);
    const retention=ensureEl<HTMLInputElement>("undergroundWaterRetention"), reservoir=ensureEl<HTMLInputElement>("undergroundReservoir");retention.value=override?.retentionDays===undefined?"":String(override.retentionDays);reservoir.checked=override?.reservoir??false;retention.disabled=reservoir.disabled=!terminal||Boolean(options.map.viewOnly);
    ensureEl("undergroundWaterInfo").textContent=`U${l}:${id} / ${c.state} / recharge ${c.recharge.toFixed(1)} ft³/yr / flow ${c.annualFlow.toFixed(1)} ft³/yr / water ${c.waterDepth.toFixed(2)} ft / standing ${c.standingVolume.toFixed(1)} ft³ / aquifer ${c.aquifer<0?"none":c.aquifer} / water table ${c.waterTable===null?"none":c.waterTable.toFixed(1)+" ft"} / basin ${c.basin<0?"none":c.basin} / ${c.habitatPotential?"water-aware habitat candidate":"not a water-aware habitat candidate"}`;
    const residents=pack.burgs.filter(b=>b.i&&!b.removed&&b.underground&&b.undergroundLayer===l&&b.undergroundTerrainCell===id).map(b=>b.name);
    if(residents.length)ensureEl("undergroundWaterInfo").textContent+=` / associated burgs (unchanged): ${residents.join(", ")}`;
    Layers.show("undergroundGeography");Layers.draw("undergroundGeography");updateGeologyLegend();
  };
  const numberField=(id:string)=>{const value=ensureEl<HTMLInputElement>(id).value;if(!value.trim())throw new Error("Enter all required hydrology settings");return Number(value);};
  ensureEl("generateUndergroundHydrology").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;
    if(pack.underground?.hydrology&&!window.confirm("Replace hydrology and its manual water settings, and discard vertical connections and environmental and ecological data and their edits?"))return;
    Underground.hydrology({rechargeFeet:numberField("undergroundRecharge"),catchmentArea:numberField("undergroundCatchment"),retentionDays:numberField("undergroundRetention")});
    loadedWater=undefined;setGeologyView("hydrology");setBurgVerticalView("1");Layers.show("undergroundGeography");Layers.draw("undergroundGeography","burgIcons","labels");refreshBurgsEditor();toast("Underground hydrology generated","success");
  }));
  ensureEl("readUndergroundWater").addEventListener("click",guarded(readWater));
  ensureEl("applyUndergroundWater").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;const {l,id}=selectedTerrainSite();if(loadedWater!==pack.underground?.hydrology||loadedWaterSite!==`${l}:${id}`)throw new Error("Read the selected water site before editing");
    const retention=ensureEl<HTMLInputElement>("undergroundWaterRetention").value;
    if(pack.underground?.vertical&&!window.confirm("Water edits invalidate vertical connections and environmental and ecological data and their manual edits. Continue?"))return;
    Underground.hydrologyEdit({layer:l,cell:id,rechargeFactor:numberField("undergroundWaterFactor"),...(retention.trim()?{retentionDays:Number(retention)}:{}),reservoir:ensureEl<HTMLInputElement>("undergroundReservoir").checked});readWater();refreshBurgsEditor();
  }));
  const verticalEndpoints=()=>({a:{layer:numberField("verticalFromLayer"),cell:numberField("verticalFromCell")},b:{layer:numberField("verticalToLayer"),cell:numberField("verticalToCell")}});
  const verticalRead=()=>{
    const v=pack.underground?.vertical;if(!v)throw new Error("Generate vertical connections first");const {a,b}=verticalEndpoints();
    const l=v.links.find(l=>l.a.layer===a.layer&&l.a.cell===a.cell&&l.b.layer===b.layer&&l.b.cell===b.cell);
    if(!l){ensureEl("verticalLinkInfo").textContent="No existing link at these endpoints. Add a constructed connection or specify a natural feature.";return;}
    ensureEl<HTMLSelectElement>("verticalKind").value=l.kind;ensureEl<HTMLInputElement>("verticalWidth").value=String(l.width);ensureEl<HTMLInputElement>("verticalHeight").value=String(l.height);ensureEl<HTMLInputElement>("verticalOpen").checked=l.open;ensureEl<HTMLInputElement>("verticalWater").checked=l.water;
    ensureEl("verticalLinkInfo").textContent=`${l.id} · ${l.rise.toFixed(1)} ft rise · ${l.access} · ${l.waterKind} · ${Math.round(l.annualTransfer).toLocaleString()} ft³/year transferred · ${l.manual?"manual":"generated"}`;
  };
  const showVertical=(l=1)=>{setGeologyView("verticalConnections");setBurgVerticalView(String(l));Layers.show("undergroundGeography");Layers.draw("undergroundGeography","burgIcons","labels");refreshBurgsEditor();};
  ensureEl("generateUndergroundVertical").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;if(pack.underground?.vertical&&!window.confirm("Replace vertical connections and environmental and ecological data, including their manual edits?"))return;
    Underground.vertical();showVertical();toast("Vertical geography generated","success");
  }));
  ensureEl("readVerticalLink").addEventListener("click",guarded(verticalRead));
  ensureEl("applyVerticalLink").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;const {a,b}=verticalEndpoints();if(a.layer>=b.layer)throw new Error("Enter the shallower layer first");
    if(pack.underground?.environment&&!window.confirm("Changing a vertical link discards environmental and ecological data and manual environmental and ecological settings. Continue?"))return;
    Underground.verticalEdit({a,b,kind:ensureEl<HTMLSelectElement>("verticalKind").value as VerticalKind,width:numberField("verticalWidth"),height:numberField("verticalHeight"),open:ensureEl<HTMLInputElement>("verticalOpen").checked,water:ensureEl<HTMLInputElement>("verticalWater").checked});verticalRead();showVertical(b.layer);
  }));
  let loadedEnvironment:unknown,loadedEnvironmentSite="";
  const readEnvironment=()=>{
    const {l,id,terrain}=selectedTerrainSite(),e=pack.underground?.environment;if(!e||!Underground.environmentCurrent())throw new Error("Generate or refresh the underground environment first");const c=e.layers[l-1].cells[id],o=e.overrides.find(o=>o.layer===l&&o.cell===id);
    loadedEnvironment=e;loadedEnvironmentSite=`${l}:${id}`;selectTerrainSite(terrain,l,id);
    ensureEl<HTMLInputElement>("environmentHeat").value=String(o?.heatOffset??0);ensureEl<HTMLInputElement>("environmentVent").value=String(o?.ventilation??0);ensureEl<HTMLInputElement>("environmentLight").value=String(o?.light??0);
    ensureEl("environmentSiteInfo").textContent=`U${l}:${id} · ${c.climate} · ${c.temperature} °C · ventilation ${c.ventilation}/100 · air ${c.airQuality}/100 · RH ${c.humidity}% · light ${c.light}/100 · ${c.hazards.join(", ")||"no modeled hazards"} · ${c.habitatPotential?"habitat candidate":"not a habitat candidate"}`;
    setGeologyView("environmentAir");ensureEl<HTMLSelectElement>("undergroundGeologyView").value="environmentAir";Layers.show("undergroundGeography");Layers.draw("undergroundGeography");updateGeologyLegend();
  };
  ensureEl("generateUndergroundEnvironment").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;if(pack.underground?.environment&&!window.confirm("Replace environment and its manual settings, discarding ecology and managed habitats?"))return;
    Underground.environment({geothermalCPerKm:numberField("environmentGradient"),surfaceHumidity:numberField("environmentHumidity"),fantasyLight:ensureEl<HTMLInputElement>("environmentFantasyLight").checked});loadedEnvironment=undefined;setGeologyView("environmentTemperature");setBurgVerticalView("1");Layers.show("undergroundGeography");Layers.draw("undergroundGeography","burgIcons","labels");refreshBurgsEditor();toast("Underground environment generated","success");
  }));
  ensureEl("readEnvironmentSite").addEventListener("click",guarded(readEnvironment));
  ensureEl("applyEnvironmentSite").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;const {l,id}=selectedTerrainSite();if(loadedEnvironment!==pack.underground?.environment||loadedEnvironmentSite!==`${l}:${id}`)throw new Error("Read the selected environmental site before editing");
    if(pack.underground?.ecology&&!window.confirm("Environmental edits discard ecology and managed habitats. Continue?"))return;
    Underground.environmentEdit({layer:l,cell:id,heatOffset:numberField("environmentHeat"),ventilation:numberField("environmentVent"),light:numberField("environmentLight")});readEnvironment();refreshBurgsEditor();
  }));
  let loadedEcology:unknown,loadedEcologySite="";
  const readEcology=()=>{
    const {l,id,terrain}=selectedTerrainSite(),e=pack.underground?.ecology;if(!e||!Underground.ecologyCurrent())throw new Error("Generate or refresh ecology first");const c=e.layers[l-1].cells[id],o=e.overrides.find(o=>o.layer===l&&o.cell===id);loadedEcology=e;loadedEcologySite=`${l}:${id}`;selectTerrainSite(terrain,l,id);
    for(const [field,value] of [["ecologyFarm",o?.farmAreaFt2],["ecologySubstrate",o?.substrateMJ],["ecologyPower",o?.poweredLightMJ],["ecologyProvisions",o?.provisionsMJ],["ecologyWater",o?.treatedWaterFt3]] as const)ensureEl<HTMLInputElement>(field).value=String(value??0);
    ensureEl("ecologySiteInfo").textContent=`U${l}:${id} · ${c.biome} · ${Math.round(c.dryAreaFt2)} dry ft² · ${Math.round(c.energy.residual)} MJ/yr residual productivity · ${Math.round(c.wildFoodMJ)} wild food MJ/yr · ${c.deposit??"no mineral prospect"} · ${c.suitability.map(p=>`${p.profile}: ${p.suitable?"compatible":"limited"}, ${p.supportedCapacity} supported`).join(" / ")} · ${c.hazards.join(", ")}`;
    setGeologyView("ecologyBiome");ensureEl<HTMLSelectElement>("undergroundGeologyView").value="ecologyBiome";Layers.show("undergroundGeography");Layers.draw("undergroundGeography");updateGeologyLegend();
  };
  ensureEl("generateUndergroundEcology").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;if(pack.underground?.ecology&&!window.confirm("Replace ecology and its managed habitats?"))return;
    Underground.ecology({organicMJPerColumn:numberField("ecologyOrganic"),daylightMJPerFt2:numberField("ecologyDaylight"),chemicalMJPerFt2:numberField("ecologyChemical"),fantasy:ensureEl<HTMLInputElement>("ecologyFantasy").checked,fantasyMJPerFt2:numberField("ecologyFantasyEnergy"),profiles:JSON.parse(ensureEl<HTMLTextAreaElement>("ecologyProfiles").value) as EcologyPopulationProfile[]});loadedEcology=undefined;setGeologyView("ecologyBiome");setBurgVerticalView("1");Layers.show("undergroundGeography");Layers.draw("undergroundGeography","burgIcons","labels");refreshBurgsEditor();toast("Underground ecology generated","success");
  }));
  ensureEl("readEcologySite").addEventListener("click",guarded(readEcology));
  ensureEl("applyEcologySite").addEventListener("click",guarded(()=>{
    if(options.map.viewOnly||options.app.mode)return;const {l,id}=selectedTerrainSite();if(loadedEcology!==pack.underground?.ecology||loadedEcologySite!==`${l}:${id}`)throw new Error("Read the selected ecology site before editing");Underground.ecologyEdit({layer:l,cell:id,farmAreaFt2:numberField("ecologyFarm"),substrateMJ:numberField("ecologySubstrate"),poweredLightMJ:numberField("ecologyPower"),provisionsMJ:numberField("ecologyProvisions"),treatedWaterFt3:numberField("ecologyWater")});readEcology();refreshBurgsEditor();
  }));
  ensureEl("undergroundGeologyView").addEventListener("change",()=>{
    setGeologyView(ensureEl<HTMLSelectElement>("undergroundGeologyView").value);
    Layers.draw("undergroundGeography");updateGeologyLegend();
  });
  ensureEl("burgVerticalView").addEventListener("change", () => {
    clearTerrainEdit();
    const view = ensureEl<HTMLSelectElement>("burgVerticalView").value;
    setBurgVerticalView(view);
    if (pack.underground?.layers.some(l=>String(l.id)===view)) Layers.show("undergroundGeography");
    else Layers.hide("undergroundGeography");
    Layers.draw("undergroundGeography", "burgIcons", "labels");
  });
  ensureEl("addNewSkyBurg").addEventListener("click", () => void Controllers.BurgCreator.toggleSky());
  ensureEl("burgsImport").addEventListener("click", () => Csv.pick(uploadBurgsCsv));
  ensureEl("burgsExport").addEventListener("click", () => void downloadBurgsData());
  ensureEl("burgsLockAll").addEventListener("click", toggleLockAll);
  ensureEl("burgsRemoveAll").addEventListener("click", triggerAllBurgsRemove);
}

function closeBurgsOverview(): void {
  if (findEl("addBurgTool")?.classList.contains("pressed")) void Controllers.BurgCreator.stop();
  Dialog.destroy("burgsOverview");
}

function refreshBurgsEditor(): void {
  updateFilter();
  burgsTable.reset();
}

function updateFilter(): void {
  const stateFilter = ensureEl<HTMLSelectElement>("burgsFilterState");
  const validStateIds = new Set(pack.states.filter(state => !state.removed).map(state => state.i));
  if (!validStateIds.has(filterState.stateId)) filterState.stateId = -1;
  stateFilter.options.length = 0; // remove all options
  stateFilter.options.add(new Option(t("All"), "-1", false, filterState.stateId === -1));
  stateFilter.options.add(new Option(pack.states[0].name, "0", false, filterState.stateId === 0));
  const statesSorted = pack.states.filter(s => s.i && !s.removed).sort((a, b) => (a.name > b.name ? 1 : -1));
  statesSorted.forEach(
    s => void stateFilter.options.add(new Option(s.name, String(s.i), false, s.i === filterState.stateId))
  );

  const cultureFilter = ensureEl<HTMLSelectElement>("burgsFilterCulture");
  const validCultureIds = new Set(pack.cultures.filter(culture => !culture.removed).map(culture => culture.i));
  if (!validCultureIds.has(filterState.cultureId)) filterState.cultureId = -1;
  cultureFilter.options.length = 0; // remove all options
  cultureFilter.options.add(new Option(t("All"), "-1", false, filterState.cultureId === -1));
  cultureFilter.options.add(new Option(pack.cultures[0].name, "0", false, filterState.cultureId === 0));
  const culturesSorted = pack.cultures.filter(c => c.i && !c.removed).sort((a, b) => (a.name > b.name ? 1 : -1));
  culturesSorted.forEach(
    c => void cultureFilter.options.add(new Option(c.name, String(c.i), false, c.i === filterState.cultureId))
  );
  dialogState.set(dialogId, "filters", filterState);
}

function onFilterChange(): void {
  filterState.search = ensureEl<HTMLInputElement>("burgsSearch").value;
  filterState.stateId = +ensureEl<HTMLSelectElement>("burgsFilterState").value;
  filterState.cultureId = +ensureEl<HTMLSelectElement>("burgsFilterCulture").value;
  dialogState.set(dialogId, "filters", filterState);
  burgsTable.reset();
}

function getFilteredBurgs(): Burg[] {
  const searchText = filterState.search.toLowerCase().trim();

  let filtered = pack.burgs.filter(b => b.i && !b.removed);

  if (searchText) {
    // filter by search text
    filtered = filtered.filter(b => {
      const state = pack.states[b.state!]?.name || "";
      const prov = b.underground ? 0 : pack.cells.province[b.cell];
      const province = prov ? pack.provinces[prov]?.name || "" : "";
      const culture = pack.cultures[b.culture!]?.name || "";
      return Tags.matches(searchText, b.name, b.tags, [state, province, culture, b.group, verticalPositionLabel(b)]);
    });
  }
  if (filterState.stateId !== -1) filtered = filtered.filter(b => b.state === filterState.stateId); // filtered by state
  if (filterState.cultureId !== -1) filtered = filtered.filter(b => b.culture === filterState.cultureId); // filtered by culture
  return filtered;
}

function updateGeologyLegend():void {
  const legend=ensureEl("undergroundGeologyLegend"), g=pack.underground?.geology, mode=getGeologyView();
  legend.replaceChildren();
  if(!g||mode==="envelope")return;
  const item=(name:string,color:string)=>{const span=document.createElement("span"),mark=document.createElement("span");mark.style.cssText=`display:inline-block;width:.8em;height:.8em;margin-right:.3em;background:${color}`;span.append(mark,document.createTextNode(name));legend.append(span);};
  if(isEcologyView(mode)){
    if(!Underground.ecologyCurrent()){legend.append(document.createTextNode("Generate or refresh ecology first."));return;}
    if(mode==="ecologyBiome")Object.entries(ECOLOGY_COLORS).forEach(([name,color])=>item(name,color));
    else if(mode==="ecologyMinerals"){item("Mineral prospect", "#e0b158");item("No linked prospect", "#77757b");}
    else if(mode==="ecologyProductivity"){item("Zero", "#ad9885");item("0–100 MJ/yr", "#d7bd80");item("100–1000 MJ/yr", "#9acb77");item("Over 1000 MJ/yr", "#4e9f79");}
    else if(mode==="ecologyCapacity"){item("Supported capacity >0", "#4e9f79");item("Compatible, no capacity", "#d7bd80");item("No compatible profile", "#b86d69");}
    else if(mode==="ecologyManaged"){item("Food production", "#4e9f79");item("Managed area or provisions", "#d7bd80");item("Unmanaged", "#ad9885");}
    else {item("Modeled hazard", "#b86d69");item("No modeled hazard", "#4e9f79");}return;
  }
  if(isEnvironmentView(mode)){
    if(!Underground.environmentCurrent()){legend.append(document.createTextNode("Generate or refresh underground environment first."));return;}
    item("Solid rock",ENVIRONMENT_COLORS.rock);item("Flooded / no modeled air",ENVIRONMENT_COLORS.flooded);
    if(mode==="environmentTemperature")ENVIRONMENT_SCALE.forEach((c,i)=>item(["Below 0 °C","0–9.9 °C","10–23.9 °C","24–35 °C","Above 35 °C"][i],c));
    else if(mode==="environmentAir"||mode==="environmentHumidity")ENVIRONMENT_SCALE.forEach((c,i)=>item(mode==="environmentAir"?`${100-i*20}–${80-i*20} air index`:`${i*20}–${(i+1)*20}% RH`,c));
    else if(mode==="environmentLight"){item("Dark",ENVIRONMENT_COLORS.dark);item("Dim", "#8f789c");item("Illuminated",ENVIRONMENT_COLORS.light);}
    else if(mode==="environmentRegions")legend.append(document.createTextNode("Colors distinguish connected climate regions (may repeat)."));
    else if(mode==="environmentHazards"){item("Modeled hazard",ENVIRONMENT_COLORS.poor);item("No modeled hazard",ENVIRONMENT_COLORS.good);}
    else item("Environmental habitat candidate",ENVIRONMENT_COLORS.good);
    return;
  }
  if(isVerticalView(mode)){
    if(!pack.underground?.vertical){legend.append(document.createTextNode("Generate vertical connections first."));return;}
    if(mode==="verticalAccess"){item("Foot access",VERTICAL_COLORS.foot);item("Climbing access",VERTICAL_COLORS.climb);item("No modeled surface access",VERTICAL_COLORS.isolated);item("Water-only",VERTICAL_COLORS.water);}
    else if(mode==="verticalWater"){item("Recharge attribution / overflow transfer",VERTICAL_COLORS.water);}
    else {item("Entrance",VERTICAL_COLORS.entrance);item("Sinkhole",VERTICAL_COLORS.sinkhole);item("Natural shaft",VERTICAL_COLORS.naturalShaft);item("Spring",VERTICAL_COLORS.spring);item("Constructed",VERTICAL_COLORS.stairway);item("Closed",VERTICAL_COLORS.closed);}
    return;
  }
  if(isHydrologyView(mode)){
    const r=pack.underground,h=r?.hydrology,l=h?.layers.find(l=>String(l.id)===getBurgVerticalView())??h?.layers[0];if(!l){legend.append(document.createTextNode("Generate underground hydrology first."));return;}
    if(mode==="aquifers"||mode==="waterBasins")legend.append(document.createTextNode("Colors distinguish region IDs (may repeat); gray = none."));
    else if(mode==="waterTable"){let lo=Infinity,hi=-Infinity;for(const c of l.cells)if(c.waterTable!==null){lo=Math.min(lo,c.waterTable);hi=Math.max(hi,c.waterTable);}if(lo===Infinity)legend.append(document.createTextNode("No modeled water table."));else WATER_SCALE.forEach((color,i)=>item(`${(lo+(hi-lo)*i/5).toFixed(1)}–${(lo+(hi-lo)*(i+1)/5).toFixed(1)} ft`,color));}
    else {for(const state of ["rock","dry","stream","lake","reservoir","flooded"] as const)item(state,WATER_COLORS[state]);if(mode==="waterNavigation"){item("Navigation candidate",WATER_COLORS.navigable);item("Non-navigable flow","#9b9493");}else{for(const kind of ["river","waterfall","sump"] as const)item(kind,WATER_COLORS[kind]);}if(mode==="waterHabitat")item("Water-aware physical habitat",WATER_COLORS.habitat);}
    return;
  }
  if(isCavernView(mode)){
    if(!pack.underground?.caverns){legend.append(document.createTextNode("Generate caverns first."));return;}
    item("Solid rock",CAVERN_COLORS.solid);item("Open chamber",CAVERN_COLORS.open);item("Great chamber",CAVERN_COLORS.great);item("Collapsed chamber",CAVERN_COLORS.collapsed);item("Open passage",CAVERN_COLORS.passage);item("Obstructed passage",CAVERN_COLORS.obstruction);
    if(mode==="cavernHabitat")item("Physical habitat potential",CAVERN_COLORS.habitat);if(mode==="cavernNetworks")legend.append(document.createTextNode("Open chambers colored by connected component (colors may repeat)."));return;
  }
  if(isTerrainView(mode)){
    const r=pack.underground,l=r?.terrain?.layers.find(l=>String(l.id)===getBurgVerticalView())??r?.terrain?.layers[0];
    if(!l||!r){legend.append(document.createTextNode("Generate terrain first."));return;}
    if(mode==="terrainGraph"||mode==="substrate"){Object.entries(TERRAIN_COLORS).forEach(([name,color])=>item(name,color));if(mode==="terrainGraph"){item("Formation boundary","#c49c57");item("Structural barrier","#d6534a");item("Vertical candidate","#31b6cf");}}
    else if(mode==="basin")legend.append(document.createTextNode("Colors distinguish potential floor-drainage sinks (may repeat). No water generated."));
    else{let lo=Infinity,hi=-Infinity;for(const c of l.cells){const v=r.referenceElevation[c.reference]-(mode==="ceiling"?c.ceilingDepth:c.floorDepth);lo=Math.min(lo,v);hi=Math.max(hi,v);}if(mode==="gradient"){lo=0;hi=0;for(const e of l.edges)hi=Math.max(hi,e.gradient);}GEOLOGY_SCALE.forEach((c,i)=>item(`${(lo+(hi-lo)*i/5).toFixed(1)}–${(lo+(hi-lo)*(i+1)/5).toFixed(1)}`,c));legend.append(document.createTextNode(mode==="gradient"?"ft per map unit (proxy)":"ft relative to sea level"));}
    return;
  }
  if(mode==="material")g.catalog.forEach(m=>item(m.name,m.color));
  else if(mode==="formation")legend.append(document.createTextNode("Colors distinguish formation IDs (may repeat)."));
  else GEOLOGY_SCALE.forEach((c,i)=>item(`${i*20}–${i===4?100:i*20+19}`,c));
  item("Fault candidate","#dc463e");
}

// totals and footer span the full filtered set, not just the current page
function renderBurgsPage(view: TableView<Burg>): void {
  const selector = ensureEl<HTMLSelectElement>("burgVerticalView");
  const registry = pack.underground;
  const layers = [...new Set([...(registry?.layers.map(l=>l.id) ?? []), ...pack.burgs.filter(b => b.i && !b.removed && b.underground).map(b => b.undergroundLayer!)])].sort((a,b) => a-b);
  const status = ensureEl("undergroundGeographyStatus");
  status.textContent = registry ? `${registry.layers.length} layers / ${registry.points.length.toLocaleString()} cells each / ${registry.connections.length.toLocaleString()} vertical candidates${Underground.attached() ? "" : " — detached: reference changed"}` : "No underground geography yet";
  if(registry?.geology)status.textContent += ` / ${registry.geology.faults.length.toLocaleString()} fault candidates`;
  if(registry?.terrain)status.textContent+=` / ${registry.terrain.layers.reduce((sum,l)=>sum+l.cells.length,0).toLocaleString()} independent terrain sites`;
  if(registry?.caverns)status.textContent+=` / ${registry.caverns.layers.reduce((sum,l)=>sum+l.chambers.filter(c=>c.state==="open").length,0).toLocaleString()} open chambers`;
  if(registry?.hydrology)status.textContent+=` / ${registry.hydrology.layers.reduce((sum,l)=>sum+l.waterways.length,0)} flowing waterways`;
  if(registry?.vertical)status.textContent+=` / ${registry.vertical.links.length} vertical links / ${registry.vertical.layers.reduce((n,l)=>n+l.cells.filter(c=>c.footSurface||c.climbSurface).length,0)} surface-accessible chambers`;
  if(registry?.environment)status.textContent+=` / ${registry.environment.regions.length} climatic regions${Underground.environmentCurrent()?"":" — saved environment stale: surface climate or reference changed"}`;
  const ecReady=Underground.ecologyCurrent(),ecCfg=registry?.ecology?.config??DEFAULT_ECOLOGY;
  if(registry?.ecology)status.textContent+=` / ${registry.ecology.regions.length} biome regions / ${registry.ecology.deposits.length} mineral prospects${ecReady?"":" — ecology stale"}`;
  ensureEl<HTMLButtonElement>("generateUndergroundEcology").disabled=Boolean(options.map.viewOnly||!Underground.environmentCurrent());
  ensureEl<HTMLButtonElement>("readEcologySite").disabled=!ecReady;
  ensureEl<HTMLButtonElement>("applyEcologySite").disabled=!ecReady||Boolean(options.map.viewOnly);
  for(const [id,v] of [["ecologyOrganic",ecCfg.organicMJPerColumn],["ecologyDaylight",ecCfg.daylightMJPerFt2],["ecologyChemical",ecCfg.chemicalMJPerFt2],["ecologyFantasyEnergy",ecCfg.fantasyMJPerFt2]] as const){const el=ensureEl<HTMLInputElement>(id);if(el.dataset.ecValue!==String(v)){el.value=String(v);el.dataset.ecValue=String(v);}}
  const profilesEl=ensureEl<HTMLTextAreaElement>("ecologyProfiles"),profilesJSON=JSON.stringify(ecCfg.profiles,null,2);if(profilesEl.dataset.ecValue!==profilesJSON){profilesEl.value=profilesJSON;profilesEl.dataset.ecValue=profilesJSON;}
  const ecFantasy=ensureEl<HTMLInputElement>("ecologyFantasy");if(ecFantasy.dataset.ecValue!==String(ecCfg.fantasy)){ecFantasy.checked=ecCfg.fantasy;ecFantasy.dataset.ecValue=String(ecCfg.fantasy);}
  const envReady=Underground.environmentCurrent(),envCfg=registry?.environment?.config??DEFAULT_ENVIRONMENT;
  ensureEl<HTMLButtonElement>("generateUndergroundEnvironment").disabled=Boolean(options.map.viewOnly||!registry?.vertical||!Underground.attached());
  ensureEl<HTMLButtonElement>("readEnvironmentSite").disabled=!envReady;
  ensureEl<HTMLButtonElement>("applyEnvironmentSite").disabled=!envReady||Boolean(options.map.viewOnly);
  for(const [id,v] of [["environmentGradient",envCfg.geothermalCPerKm],["environmentHumidity",envCfg.surfaceHumidity]] as const){const el=ensureEl<HTMLInputElement>(id);if(el.dataset.envValue!==String(v)){el.value=String(v);el.dataset.envValue=String(v);}}
  const envFantasy=ensureEl<HTMLInputElement>("environmentFantasyLight");if(envFantasy.dataset.envValue!==String(envCfg.fantasyLight)){envFantasy.checked=envCfg.fantasyLight;envFantasy.dataset.envValue=String(envCfg.fantasyLight);}
  ensureEl<HTMLButtonElement>("generateUndergroundVertical").disabled=Boolean(options.map.viewOnly||!registry?.hydrology||!Underground.attached());
  ensureEl<HTMLButtonElement>("readVerticalLink").disabled=!registry?.vertical||!Underground.attached();
  ensureEl<HTMLButtonElement>("applyVerticalLink").disabled=!registry?.vertical||!Underground.attached()||Boolean(options.map.viewOnly);
  const waterReady=Boolean(registry?.hydrology&&Underground.attached());
  ensureEl<HTMLButtonElement>("generateUndergroundHydrology").disabled=Boolean(options.map.viewOnly||!registry?.caverns||!Underground.attached());
  ensureEl<HTMLButtonElement>("readUndergroundWater").disabled=!waterReady;
  ensureEl<HTMLButtonElement>("applyUndergroundWater").disabled=!waterReady||Boolean(options.map.viewOnly);
  const cfg=registry?.hydrology?.config??DEFAULT_HYDROLOGY;
  for(const [id,v] of [["undergroundRecharge",cfg.rechargeFeet],["undergroundCatchment",cfg.catchmentArea],["undergroundRetention",cfg.retentionDays]] as const){const el=ensureEl<HTMLInputElement>(id);if(el.dataset.hydrologyValue!==String(v)){el.value=String(v);el.dataset.hydrologyValue=String(v);}}
  const caveReady=Boolean(registry?.caverns&&Underground.attached());
  ensureEl<HTMLButtonElement>("generateUndergroundCaverns").disabled=Boolean(options.map.viewOnly||!registry?.terrain||!Underground.attached());
  ensureEl<HTMLButtonElement>("readUndergroundChamber").disabled=!caveReady;
  for(const id of ["applyUndergroundChamber","sealUndergroundPassage","unsealUndergroundPassage"])ensureEl<HTMLButtonElement>(id).disabled=!caveReady||Boolean(options.map.viewOnly);
  const terrainReady=Boolean(registry?.terrain&&Underground.attached());
  ensureEl<HTMLButtonElement>("generateUndergroundTerrain").disabled=Boolean(options.map.viewOnly||!registry?.geology||!Underground.attached());
  ensureEl<HTMLButtonElement>("readUndergroundTerrainSite").disabled=!terrainReady;
  ensureEl<HTMLButtonElement>("applyUndergroundTerrainSite").disabled=!terrainReady||Boolean(options.map.viewOnly);
  const fantasy=ensureEl<HTMLInputElement>("undergroundFantasyGeology");
  if(!fantasy.dataset.initialized){fantasy.checked=registry?.geology?.fantasy??false;fantasy.dataset.initialized="1";}
  ensureEl<HTMLButtonElement>("generateUndergroundGeology").disabled=Boolean(options.map.viewOnly||!registry||!Underground.attached());
  ensureEl<HTMLSelectElement>("undergroundGeologyView").value=getGeologyView();
  updateGeologyLegend();
  const depths = ensureEl<HTMLInputElement>("undergroundDepths");
  if (registry && !depths.dataset.initialized) depths.value = registry.layers.map(l=>l.nominalDepth).join(", ");
  depths.dataset.initialized = "1";
  ensureEl<HTMLButtonElement>("generateUndergroundGeography").disabled = Boolean(options.map.viewOnly);
  selector.replaceChildren(new Option("Surface + sky", "above"), new Option("All burgs", "all"), new Option("Underground", "below"),
    ...layers.map(layer => new Option(`Underground L${layer}`, String(layer))));
  selector.value = getBurgVerticalView();
  if (!selector.value) { selector.value = "above"; setBurgVerticalView("above"); }

  const body = ensureEl("burgsBody");
  const validCount = pack.burgs.filter(b => b.i && !b.removed).length;

  body.querySelectorAll(":scope > .states").forEach(row => {
    row.remove();
  });
  let lines = "";
  let totalPopulation = 0;
  let totalProduct = 0;
  let totalProductPerCapita = 0;
  let totalTreasury = 0;
  let totalProsperity = 0;
  let measured = 0;

  for (const b of view.all) {
    const population =
      b.population! * options.map.units.population.scale * options.map.units.population.urbanization.rate;
    const grossProduct = rn(b.product || 0, 2);
    const productPerCapita = rn(b.population! > 0 ? (b.product || 0) / b.population! : 0, 2);
    const treasury = rn(b.treasury || 0, 2);
    totalPopulation += population;
    totalProduct += grossProduct;
    totalProductPerCapita += productPerCapita;
    totalTreasury += treasury;
    const living = Prosperity.getBurg(b.i!);
    if (living) {
      totalProsperity += living.prosperity;
      measured++;
    }
  }

  const treasuryTip = EconomyTerms.treasury();
  const openTip = EconomyTerms.open();
  for (const b of view.rows) {
    const population =
      b.population! * options.map.units.population.scale * options.map.units.population.urbanization.rate;
    const grossProduct = rn(b.product || 0, 2);
    const productPerCapita = rn(b.population! > 0 ? (b.product || 0) / b.population! : 0, 2);
    const treasury = rn(b.treasury || 0, 2);
    const living = Prosperity.getBurg(b.i!);
    const market = getCenteredMarket(b);
    const state = pack.states[b.state!].name;
    const prov = b.underground ? 0 : pack.cells.province[b.cell];
    const province = prov ? pack.provinces[prov].name : "";
    const culture = pack.cultures[b.culture!].name;

    lines += /* html */ `<div
        class="states"
        data-id=${b.i}
        data-name="${b.name}"
        data-state="${state}"
        data-province="${province}"
        data-culture="${culture}"
        data-group="${b.group}"
        data-population=${population}
        data-grossproduct=${grossProduct}
        data-productpercapita=${productPerCapita}
        data-prosperity="${living ? rn(living.prosperity * 100) : ""}"
        data-treasury=${treasury}
      >
        <span data-tip="Click to zoom into view" class="icon-dot-circled pointer" data-col="locate"></span>
        <input data-tip="${t("Burg name")}" class="burgName" value="${b.name}" data-col="name" disabled />
        <input data-tip="Vertical settlement environment" value="${verticalPositionLabel(b)}" data-col="environment" disabled />
        <input data-tip="Burg province" value="${province}" data-col="province" disabled />
        <input data-tip="Burg state" value="${state}" data-col="state" disabled />
        <input data-tip="Dominant culture" value="${culture}" data-col="culture" disabled />
        <input data-tip="Burg group" value="${b.group}" data-col="group" disabled />
        <div data-col="population">
          <span data-tip="${t("Burg population")}" class="icon-male"></span>
          <input data-tip="${t("Burg population")}" value=${si(population)} disabled />
        </div>
        <div data-col="grossproduct" class="burgEconomy pointer" data-tip="${sentences(EconomyTerms.product(), openTip)}">
          <span>🟡</span>
          <input class="pointer" value=${grossProduct} readonly />
        </div>
        <div data-col="prosperity" class="burgEconomy pointer" data-tip="${living ? sentences(prosperityTip(living.prosperity), openTip) : EconomyTerms.noData()}">
          ${living ? renderProsperityPercent(living.prosperity) : "—"}
        </div>
        ${
          pack.cells.development
            ? `<div data-tip="${developmentTip(pack.cells.development[b.cell])}" data-col="development">${pack.cells.development[b.cell]}</div>`
            : `<div class="placeholder" data-col="development"></div>`
        }
        <div data-col="productpercapita" class="burgEconomy pointer" data-tip="${sentences(EconomyTerms.wealth(), openTip)}">
          <span>🟡</span>
          <input class="pointer" value=${productPerCapita} readonly />
        </div>
        <div data-col="treasury" class="burgEconomy pointer" data-tip="${sentences(treasuryTip, openTip)}">
          <span>🟡</span>
          <input class="pointer" value=${treasury} readonly />
        </div>
        <span data-col="capital"
          data-tip="${b.capital ? t("This burg is a state capital") : t("This burg is NOT a state capital")}"
          class="icon-star-empty${b.capital ? "" : " inactive"}"></span>
        <span data-col="port" data-tip="${b.port ? t("This burg is a port") : t("This burg is NOT a port")}"
          class="icon-anchor${b.port ? "" : " inactive"}"></span>
        <span data-col="market"
          data-tip="${market ? t("Center of the {{market}} market. Click to open", { market: Markets.getName(market) }) : t("This burg is NOT a market center")}"
          class="icon-store${market ? " pointer" : " inactive"}" data-market="${market?.i ?? ""}"></span>
        <div data-col="tags">
          <input
            data-tip="${t("Tags (comma-separated)")}"
            class="burgTags"
            value="${Tags.format(b.tags)}"
            placeholder="${t("Tags")}"
            autocorrect="off"
            spellcheck="false"
          />
        </div>
        <span data-col="edit" data-tip="${t("Edit Burg")}" class="icon-pencil"></span>
        <span data-col="lock" class="locks pointer ${
          b.lock ? "icon-lock" : "icon-lock-open inactive"
        }" data-lock-tip></span>
        <span data-col="remove" data-tip="${t("Remove")}" class="icon-trash-empty"></span>
      </div>`;
  }
  body.insertAdjacentHTML("beforeend", lines);

  ensureEl("burgsFooterBurgs").innerHTML = t("{{shown}} of {{total}}", { shown: view.all.length, total: validCount });
  ensureEl("burgsFooterPopulation").innerHTML = view.all.length ? si(totalPopulation / view.all.length) : "0";
  ensureEl("burgsFooterGrossProduct").innerHTML = view.all.length ? String(rn(totalProduct / view.all.length, 2)) : "0";
  ensureEl("burgsFooterProductPerCapita").innerHTML = view.all.length
    ? String(rn(totalProductPerCapita / view.all.length, 2))
    : "0";
  ensureEl("burgsFooterTreasury").innerHTML = view.all.length ? String(rn(totalTreasury / view.all.length, 2)) : "0";
  ensureEl("burgsFooterProsperity").innerHTML = measured ? renderProsperityPercent(totalProsperity / measured) : "—";

  renderEditorPagination(ensureEl("burgsFooter"), view, burgsTable.goto);

  // add listeners
  body.querySelectorAll("div.states").forEach(el => void el.addEventListener("mouseenter", ev => burgHighlightOn(ev)));
  body.querySelectorAll("div.states").forEach(el => void el.addEventListener("mouseleave", () => burgHighlightOff()));
  body.querySelectorAll("div > span.icon-dot-circled").forEach(el => void el.addEventListener("click", zoomIntoBurg));
  body.querySelectorAll("div > span.locks").forEach(el => void el.addEventListener("click", toggleBurgLockStatus));
  body.querySelectorAll("div > span.icon-pencil").forEach(el => void el.addEventListener("click", openBurgEditor));
  body.querySelectorAll<HTMLElement>(".burgEconomy").forEach(el => {
    el.addEventListener("click", () =>
      Controllers.BurgEconomyOverview.open(+(el.closest(".states") as HTMLElement).dataset.id!)
    );
  });
  body.querySelectorAll<HTMLElement>("span.icon-store[data-market]").forEach(el => {
    if (el.dataset.market) el.addEventListener("click", () => Controllers.MarketOverview.open(+el.dataset.market!));
  });
  body.querySelectorAll("div > input.burgTags").forEach(el => void el.addEventListener("change", burgChangeTags));
  body
    .querySelectorAll("div > span.icon-trash-empty")
    .forEach(el => void el.addEventListener("click", triggerBurgRemove));
}

function getCenteredMarket(burg: Burg) {
  return pack.markets.find(market => market.centerBurgId === burg.i);
}

function burgChangeTags(this: HTMLInputElement): void {
  const line = this.closest(".states") as HTMLElement;
  const burgId = Number(line.dataset.id);
  const burg = pack.burgs[burgId];
  if (!burg) return;

  Tags.set(burg, this.value);
  this.value = Tags.format(burg.tags);
  if (filterState.search) burgsTable.refresh();
}

function burgHighlightOn(event: Event): void {
  const burg = +(event.target as HTMLElement).dataset.id!;
  const label = select(Layers.get("labels").find()).select(`[data-label-type='burg'][data-id='${burg}']`);
  if (label.size()) label.classed("drag", true);
}

function burgHighlightOff(): void {
  select(Layers.get("labels").find()).selectAll("text[data-label-type='burg'].drag").classed("drag", false);
}

function zoomIntoBurg(this: HTMLElement): void {
  const burg = +(this.closest(".states") as HTMLElement).dataset.id!;
  const { x, y } = pack.burgs[burg];
  Camera.zoomTo(x, y, 8, 2000);
}

function toggleBurgLockStatus(this: HTMLElement): void {
  const burgId = +(this.closest(".states") as HTMLElement).dataset.id!;

  Burgs.setLocked(burgId, !pack.burgs[burgId].lock);

  if (this.classList.contains("icon-lock")) {
    this.classList.remove("icon-lock");
    this.classList.add("icon-lock-open");
    this.classList.add("inactive");
  } else {
    this.classList.remove("icon-lock-open");
    this.classList.add("icon-lock");
    this.classList.remove("inactive");
  }
}

function openBurgEditor(this: HTMLElement): void {
  const burg = +(this.closest(".states") as HTMLElement).dataset.id!;
  Controllers.BurgEditor.open(burg);
}

function triggerBurgRemove(this: HTMLElement): void {
  const burgId = +(this.closest(".states") as HTMLElement).dataset.id!;
  if (pack.burgs[burgId].capital) {
    toast(sentences(t("You cannot remove the capital"), t("You must change the state capital first")), "error");
    return;
  }
  if (pack.markets?.some(m => m.centerBurgId === burgId)) {
    toast(t("You cannot remove a market center burg. Please remove the market first"), "error");
    return;
  }

  Dialog.confirm({
    title: t("Remove"),
    message: `${t("Are you sure you want to remove the burg?")}<br>${t("This action cannot be reverted")}`,
    confirm: t("Remove"),
    onConfirm: () => {
      Burgs.remove(burgId);
      closeEntityDialogs();
      removeEmblem("burg", burgId);
      burgsTable.refresh();
      Layers.draw("burgIcons", "labels", "goods", "trade");
    }
  });
}

function regenerateNames(): void {
  // regenerate across the full filtered set (all pages), not just the visible page
  Burgs.regenerateNames(getFilteredBurgs().filter(({ lock }) => !lock));

  burgsTable.refresh();
  Layers.draw("labels");
}

// a group (state, culture, province) or a burg in the bubble chart; the parent field depends on the grouping
type BubbleDatum = {
  id: number;
  name?: string;
  color?: string;
  i?: number;
  state?: number | null;
  culture?: number | null;
  province?: number | null;
  parent?: number | null;
  population?: number;
  capital?: number;
  x?: number;
  y?: number;
};
type Bubble = HierarchyCircularNode<BubbleDatum>;

const stratifyBubbles = (data: BubbleDatum[], parentOf: (d: BubbleDatum) => number | null | undefined) =>
  stratify<BubbleDatum>()
    .id(d => String(d.id))
    .parentId(d => {
      const parent = parentOf(d);
      return parent == null ? parent : String(parent);
    })(data)
    .sum(d => d.population ?? 0)
    .sort((a, b) => b.value! - a.value!);

function showBurgsChart(): void {
  // build hierarchy tree
  const states = pack.states.map(s => {
    const color = s.color ? s.color : "#ccc";
    const name = s.fullName ? s.fullName : s.name;
    return { id: s.i, state: s.i ? 0 : null, color, name };
  });

  const burgs = pack.burgs
    .filter(b => b.i && !b.removed)
    .map(b => {
      const id = b.i + states.length - 1;
      const population = b.population;
      const capital = b.capital;
      const province = pack.cells.province[b.cell];
      const parent = province ? province + states.length - 1 : b.state;
      return {
        id,
        i: b.i,
        state: b.state,
        culture: b.culture,
        province,
        parent,
        name: b.name,
        population,
        capital,
        x: b.x,
        y: b.y
      };
    });
  const data: BubbleDatum[] = [...states, ...burgs];
  if (data.length < 2) {
    toast(t("No burgs to show"), "error");
    return;
  }

  const root = stratifyBubbles(data, d => d.state);

  const uiSize = ensureEl<HTMLInputElement>("uiSize").valueAsNumber;
  const width = 150 + 200 * uiSize;
  const height = 150 + 200 * uiSize;
  const margin = { top: 0, right: -50, bottom: -10, left: -50 };
  const w = width - margin.left - margin.right;
  const h = height - margin.top - margin.bottom;
  const treeLayout = packLayout<BubbleDatum>().size([w, h]).padding(3);

  // prepare svg
  const chart = document.createElement("div");
  chart.innerHTML = /* html */ `<select id="burgsTreeType" style="display:block; margin-left:13px; font-size:11px">
      <option value="states" selected>${t("Group by state")}</option>
      <option value="cultures">${t("Group by culture")}</option>
      <option value="parent">${t("Group by province and state")}</option>
      <option value="provinces">${t("Group by province")}</option>
    </select><div id='burgsInfo' style='text-align: center; font-family: var(--sans-serif); font-style: italic; font-size: 12px'>&#8205;</div>`;
  const svg = select(chart)
    .insert("svg", "#burgsInfo")
    .attr("id", "burgsTree")
    .attr("width", width)
    .attr("height", height - 10)
    .attr("stroke-width", 2);
  const graph = svg.append("g").attr("transform", `translate(-50, -10)`);
  chart.querySelector("#burgsTreeType")!.addEventListener("change", updateChart);

  const node = graph
    .selectAll<SVGCircleElement, Bubble>("circle")
    .data(treeLayout(root).leaves())
    .join("circle")
    .attr("data-id", d => d.data.i ?? null)
    .attr("r", d => d.r)
    .attr("fill", d => d.parent!.data.color!)
    .attr("cx", d => d.x)
    .attr("cy", d => d.y)
    .on("mouseenter", (event: MouseEvent, d) => showInfo(event, d))
    .on("mouseleave", (event: MouseEvent) => hideInfo(event))
    .on("click", (_event, d) => Camera.zoomTo(d.data.x!, d.data.y!, 8, 2000));

  function showInfo(ev: MouseEvent, d: Bubble): void {
    select(ev.target as SVGCircleElement)
      .transition()
      .duration(1500)
      .attr("stroke", "#c13119");
    const name = d.data.name;
    const parent = d.parent!.data.name;
    const population = si(
      d.value! * options.map.units.population.scale * options.map.units.population.urbanization.rate
    );

    ensureEl("burgsInfo").innerHTML = /* html */ `${name}. ${parent}. ${`${t("Population")}: ${population}`}`;
    burgHighlightOn(ev);
    Tooltip.show(t("Click to zoom"), ev.target as Element);
  }

  function hideInfo(ev: MouseEvent): void {
    burgHighlightOff();
    if (!ensureEl("burgsInfo")) return;
    ensureEl("burgsInfo").innerHTML = "&#8205;";
    select(ev.target as SVGCircleElement)
      .transition()
      .attr("stroke", null);
    Tooltip.hide(ev.target as Element);
  }

  function updateChart(this: HTMLSelectElement): void {
    const getStatesData = () =>
      pack.states.map(s => {
        const color = s.color ? s.color : "#ccc";
        const name = s.fullName ? s.fullName : s.name;
        return { id: s.i, state: s.i ? 0 : null, color, name };
      });

    const getCulturesData = () =>
      pack.cultures.map(c => {
        const color = c.color ? c.color : "#ccc";
        return { id: c.i, culture: c.i ? 0 : null, color, name: c.name };
      });

    const getParentData = () => {
      const states = pack.states.map(s => {
        const color = s.color ? s.color : "#ccc";
        const name = s.fullName ? s.fullName : s.name;
        return { id: s.i, parent: s.i ? 0 : null, color, name };
      });
      const provinces = pack.provinces
        .filter(p => p.i && !p.removed)
        .map(p => {
          return { id: p.i + states.length - 1, parent: p.state, color: p.color, name: p.fullName };
        });
      return [...states, ...provinces];
    };

    const getProvincesData = () =>
      pack.provinces.map(p => {
        const color = p.color ? p.color : "#ccc";
        const name = p.fullName ? p.fullName : p.name;
        return { id: p.i ? p.i : 0, province: p.i ? 0 : null, color, name };
      });

    const value = (d: BubbleDatum) => {
      if (this.value === "states") return d.state;
      if (this.value === "cultures") return d.culture;
      if (this.value === "parent") return d.parent;
      if (this.value === "provinces") return d.province;
    };

    const mapping: Record<string, () => BubbleDatum[]> = {
      states: getStatesData,
      cultures: getCulturesData,
      parent: getParentData,
      provinces: getProvincesData
    };

    const base = mapping[this.value]();
    burgs.forEach(b => {
      b.id = b.i + base.length - 1;
    });

    const root = stratifyBubbles([...base, ...burgs], value);

    node
      .data(treeLayout(root).leaves())
      .transition()
      .duration(2000)
      .attr("data-id", d => d.data.i ?? null)
      .attr("fill", d => d.parent!.data.color!)
      .attr("cx", d => d.x)
      .attr("cy", d => d.y)
      .attr("r", d => d.r);
  }

  Dialog.message({
    message: chart,
    title: t("Burgs bubble chart"),
    width: "fit-content",
    position: { my: "left bottom", at: "left+10 bottom-10", of: "svg" },
    buttons: []
  });
}

/** The links that draw the burgs, by burg id */
async function getPreviewLinks(): Promise<Map<number, string | undefined>> {
  const links = new Map<number, string | undefined>();
  for (const burg of pack.burgs.filter(b => b?.i && !b.removed)) links.set(burg.i, (await BurgPreview.get(burg))?.link);
  return links;
}

async function downloadBurgsData(): Promise<void> {
  const links = await getPreviewLinks();
  const { coordinates } = options.map.geography;
  const { scale, urbanization } = options.map.units.population;
  const flows = getFlows();
  const headers = [...CSV_COLUMNS, ...BURG_FIGURES].map(column =>
    column === "Elevation" ? `Elevation (${options.map.units.height.unit})` : column
  );
  const rows = pack.burgs
    .filter(b => b.i && !b.removed)
    .map(b => {
      const province = b.underground ? undefined : pack.provinces[pack.cells.province[b.cell]];
      const temperature = grid.cells.temp[pack.cells.g[b.cell]];
      const market = Markets.ofBurg(b);
      return [
        b.i,
        b.name,
        b.meaning ? Meanings.write(b.meaning) : "",
        province?.i ? province.name : "",
        province?.i ? province.fullName : "",
        pack.states[b.state!].name,
        pack.states[b.state!].fullName,
        pack.cultures[b.culture!].name,
        pack.religions[pack.cells.religion[b.cell]].name,
        b.group,
        b.type,
        rn(b.population! * scale * urbanization.rate),
        market ? Markets.getName(market) : "",
        rn(b.product || 0, 2),
        rn(b.population! > 0 ? (b.product || 0) / b.population! : 0, 2),
        Prosperity.getBurg(b.i!) ? rn(Prosperity.getBurg(b.i!)!.prosperity * 100) : "",
        rn(b.treasury || 0, 2),
        adjustmentsToText(b.adjustments),
        b.x,
        b.y,
        getLatitude(b.y, coordinates, options.map.graph.height, 2),
        getLongitude(b.x, coordinates, options.map.graph.width, 2),
        parseInt(getHeight(pack.cells.h[b.cell]), 10),
        b.flying ? (b.altitude ?? "") : "",
        burgEnvironment(b),
        b.underground ? b.depth : "",
        b.underground ? b.undergroundLayer : "",
        convertTemperature(temperature),
        getTemperatureLikeness(temperature),
        b.capital ? "capital" : "",
        b.port ? "port" : "",
        b.citadel ? "citadel" : "",
        b.walls ? "walls" : "",
        b.plaza ? "plaza" : "",
        b.temple ? "temple" : "",
        b.shanty ? "shanty town" : "",
        b.coa ? JSON.stringify(b.coa).replace(/"/g, "").replace(/,/g, ";") : "",
        links.get(b.i),
        Tags.format(b.tags),
        ...getBurgFigures(b, flows)
      ];
    });
  Csv.download("Burgs", headers, rows);
}

function triggerAllBurgsRemove(): void {
  const removable = () =>
    pack.burgs.filter(
      b => b.i && !b.removed && !(b.capital || b.lock) && !pack.markets?.some(m => m.centerBurgId === b.i)
    );
  Dialog.confirm({
    title: t("Remove burgs ({{burgs}})", { burgs: removable().length }),
    message: `${t("Are you sure you want to remove all unlocked burgs except for capitals and market centers?")}<br><i>${t("To remove a capital you have to remove its state first")}</i>`,
    confirm: t("Remove"),
    onConfirm: () => {
      for (const burg of removable()) {
        Burgs.remove(burg.i);
        removeEmblem("burg", burg.i);
      }
      closeEntityDialogs();
      burgsTable.refresh();
      Layers.draw("burgIcons", "labels", "goods", "trade");
    }
  });
}

function toggleLockAll(): void {
  const activeBurgs = pack.burgs.filter(b => b.i && !b.removed);
  const allLocked = activeBurgs.every(burg => burg.lock);

  for (const burg of activeBurgs) Burgs.setLocked(burg.i, !allLocked);

  burgsTable.refresh();
  ensureEl("burgsLockAll").className = allLocked ? "icon-lock" : "icon-lock-open";
}

function updateLockAllIcon(): void {
  const allLocked = pack.burgs.every(({ lock, i, removed }) => lock || !i || removed);
  ensureEl("burgsLockAll").className = allLocked ? "icon-lock-open" : "icon-lock";
}

const BUILDING_COLUMNS = [
  ["Citadel", "citadel"],
  ["Walls", "walls"],
  ["Plaza", "plaza"],
  ["Temple", "temple"],
  ["Shanty Town", "shanty"]
] as const;

/** Update existing burgs from a CSV in the export format; a blank building or port cell removes it */
async function uploadBurgsCsv(text: string): Promise<void> {
  const { scale, urbanization } = options.map.units.population;
  const find = (id: number) => (id && pack.burgs[id] && !pack.burgs[id].removed ? pack.burgs[id] : undefined);
  // other rows and this row's own edits change these, so compare with the values as downloaded
  const burgs = pack.burgs.filter(burg => burg?.i && !burg.removed);
  const capitals = new Set(burgs.filter(burg => burg.capital).map(burg => burg.i));
  const links = await getPreviewLinks();
  const updated = await Controllers.CsvUpload.update(
    text,
    [...CSV_COLUMNS, ...BURG_FIGURES],
    { find, units: ["Elevation"], text: ["Burg", "Meaning", "Tags"] },
    (id, row) => {
      const burg = find(id)!;
      row.apply(
        "Culture",
        name => Burgs.setCulture(id, Csv.byName(pack.cultures, name).i),
        pack.cultures[burg.culture!]?.name
      );
      row.named("Burg", "burg", burg); // in the culture set above
      row.apply("Group", group => Burgs.setGroup(id, group), burg.group);
      row.apply("Type", type => Burgs.setType(id, type), burg.type);
      row.apply(
        "Population",
        people => Burgs.setPopulation(id, +people),
        rn(burg.population! * scale * urbanization.rate)
      );
      row.assign(
        "Adjustments",
        text => Burgs.setAdjustments(id, adjustmentsFromText(text)),
        adjustmentsToText(burg.adjustments)
      );
      row.apply("Capital", () => Burgs.setCapital(id), capitals.has(id) ? "capital" : "");
      row.assign("Port", port => Burgs.setPort(id, Boolean(port)), burg.port ? "port" : "");
      for (const [column, building] of BUILDING_COLUMNS)
        row.assign(
          column,
          present => Burgs.setBuilding(id, building, Boolean(present)),
          burg[building] ? column.toLowerCase() : ""
        );
      row.apply("Preview link", url => Burgs.setLink(id, url), links.get(id));
      row.assign("Tags", tags => Tags.set(burg, tags), Tags.format(burg.tags));
    }
  );
  if (!updated) return;

  Layers.draw("burgIcons", "labels", "emblems", "population");
  refreshBurgsEditor();
}

export const BurgsOverview = { open, showChart: showBurgsChart, exportCsv: downloadBurgsData };
