import { Pack } from "@/model/graph/pack-generator";
import { Burgs } from "@/model/political/burgs-generator";
import { redrawEmblem } from "@/renderers/draw-emblems";
import { Layers } from "@/renderers/layers";
import { Dialog } from "@/ui/dialog/dialog";
import { refreshEditors } from "@/ui/dialog/dialog-helpers";
import { stopMapPlacement, toggleMapPlacement } from "@/ui/map/map-placement";
import { getMapPoint } from "@/ui/map/map-pointer";
import { toast } from "@/ui/toasts";
import { sentences, t } from "@/utils/i18n";
import { findEl } from "@/utils/node-utils";
import { errorText } from "@/utils/string-utils";

function toggle(): void {
  if (isActive()) {
    stop();
    return;
  }

  Dialog.closeAll(".stable");
  toggleMapPlacement(
    "addBurgTool",
    addOnClick,
    sentences(t("Click on map to place a burg"), t("Hold Shift to add multiple")),
    "warn",
    unpressProxyButton
  );
  findEl("addNewBurg")?.classList.add("pressed");

  Layers.show("burgIcons", "labels");
}

function addOnClick(event: MouseEvent): void {
  const point = getMapPoint(event);
  let burgId: number;
  try {
    burgId = Burgs.add(...point);
  } catch (error) {
    toast(errorText(error), "error");
    return;
  }
  redrawEmblem("burg", burgId);
  refreshEditors();
  Layers.draw("burgIcons", "labels", "routes");

  if (!event.shiftKey) stop();
}

function toggleSky(): void {
  if (isActive()) {
    stop();
    return;
  }

  Dialog.closeAll(".stable");
  toggleMapPlacement(
    "addBurgTool",
    addSkyOnClick,
    "Click anywhere on the map to create a flying sky-city. Hold Shift to add multiple",
    "warn",
    unpressSkyProxyButton
  );
  document.getElementById("addNewSkyBurg")?.classList.add("pressed");

  Layers.show("burgIcons", "labels");
}

function addSkyOnClick(event: MouseEvent): void {
  const point = getMapPoint(event);
  const burgId = Burgs.add(...point, { flying: true });
  redrawEmblem("burg", burgId);
  Layers.draw("burgIcons", "labels", "routes");
  refreshEditors();

  if (!event.shiftKey) stop();
}

function toggleUnderground(): void {
  if (isActive()) { stop(); return; }
  Dialog.closeAll(".stable");
  toggleMapPlacement("addBurgTool", addUndergroundOnClick,
    "Click on the map to create an underground burg at 150 ft, layer 1. Edit depth in the Burg Editor. Shift: repeat.",
    "warn", () => findEl("addNewUndergroundBurg")?.classList.remove("pressed"));
  findEl("addNewUndergroundBurg")?.classList.add("pressed");
  Layers.show("burgIcons", "labels");
}

function addUndergroundOnClick(event: MouseEvent): void {
  try {
    const burgId = Burgs.add(...getMapPoint(event), { underground: true });
    redrawEmblem("burg", burgId);
    Layers.draw("burgIcons", "labels");
    refreshEditors();
    toast("Underground burg created. Find it in Burgs Overview to edit its depth and layer.", "success");
    if (!event.shiftKey) stop();
  } catch (error) { toast(errorText(error), "error"); }
}

function toggleVerticalPilot(): void {
  if (isActive()) { stop(); return; }
  Dialog.closeAll(".stable");
  toggleMapPlacement("addBurgTool", addVerticalPilotOnClick,
    "Choose a land cell for the vertical pilot. Existing surface burgs are reused; three new burgs are added.",
    "warn", () => findEl("addVerticalPilot")?.classList.remove("pressed"));
  findEl("addVerticalPilot")?.classList.add("pressed");
  Layers.show("burgIcons", "labels");
}

function addVerticalPilotOnClick(event: MouseEvent): void {
  try {
    const cell = Pack.requireCell(...getMapPoint(event));
    const ids = Burgs.addVerticalPilot(cell);
    for (const id of ids) redrawEmblem("burg", id);
    Layers.draw("burgIcons", "labels", "routes");
    refreshEditors();
    toast(`Pilot created: burg IDs ${ids.join(", ")}. Open Burgs Overview and search UFCP Pilot.`, "success");
    stop();
  } catch (error) { toast(errorText(error), "error"); }
}

function unpressSkyProxyButton(): void {
  document.getElementById("addNewSkyBurg")?.classList.remove("pressed");
}

function stop(): void {
  if (isActive()) stopMapPlacement();
  else unpressProxyButton();
}

function isActive(): boolean {
  return findEl("addBurgTool")?.classList.contains("pressed") ?? false;
}

function unpressProxyButton(): void {
  findEl("addNewBurg")?.classList.remove("pressed");
}

export const BurgCreator = { toggle, toggleSky, toggleUnderground, toggleVerticalPilot, stop };
