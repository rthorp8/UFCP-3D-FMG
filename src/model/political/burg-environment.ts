import type { Burg } from "@/types/burg";

/** Vertical identity is independent of demographic group or ancestry. */
export type BurgEnvironment = "surface" | "underground" | "flying";
export function burgEnvironment(burg: Pick<Burg, "underground" | "flying">): BurgEnvironment {
  return burg.underground ? "underground" : burg.flying ? "flying" : "surface";
}
export function isSurfaceBurg(burg: Pick<Burg, "underground" | "flying">): boolean {
  return burgEnvironment(burg) === "surface";
}
export function validateUndergroundPosition(depth: number, layer: number): void {
  if (!Number.isFinite(depth) || depth <= 0) throw new Error("Depth must be a finite positive number of feet");
  if (!Number.isSafeInteger(layer) || layer < 1) throw new Error("Underground layer must be a positive integer");
}
export function validUndergroundBurg(burg: Burg): boolean {
  if (!burg.underground) return true;
  return !burg.flying && !burg.skyPort && !burg.port && !burg.capital && !burg.state &&
    Number.isFinite(burg.depth) && (burg.depth ?? 0) > 0 &&
    Number.isSafeInteger(burg.undergroundLayer) && (burg.undergroundLayer ?? 0) > 0;
}
export function verticalPositionLabel(burg: Burg): string {
  if (burg.underground) return `Underground L${burg.undergroundLayer} / ${burg.depth} ft below`;
  if (burg.flying) return `Flying / ${burg.altitude ?? 0} ft above`;
  return "Surface";
}

/** UI-only vertical view. Native map data is never changed by selecting a view. */
let verticalView = "above";
export function setBurgVerticalView(view: string): void { verticalView = view; }
export function getBurgVerticalView(): string { return verticalView; }
export function burgVisibleInVerticalView(burg: Burg): boolean {
  if (verticalView === "above") return !burg.underground;
  if (verticalView === "all") return true;
  if (verticalView === "below") return Boolean(burg.underground);
  return Boolean(burg.underground) && String(burg.undergroundLayer) === verticalView;
}
