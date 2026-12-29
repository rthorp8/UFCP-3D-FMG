import { expect, test } from "@playwright/test";
import { countMaps, waitForMap, waitForNextMap } from "./wait-for-map";

test("B.8 native browser generation, editor and save/load", async ({ page }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/?seed=ufcp-infra-b8&width=960&height=540");
  await waitForMap(page);
  const before = await page.evaluate(() => {
    const f = (window as any).FMG;
    const ground = f.pack.burgs.find((b: any) => b.i && !b.removed && !b.flying && !b.underground && f.pack.cells.burg[b.cell] === b.i);
    if (!ground) throw new Error("No surface settlement for pilot");
    const ids = f.Burgs.addVerticalPilot(ground.cell);
    const u = f.Underground;
    u.generate(); u.geology(); u.terrain(); u.caverns(); u.hydrology(); u.vertical(); u.environment(); u.ecology();
    return { ids, cell: ground.cell, registry: JSON.stringify(f.pack.underground) };
  });
  await page.evaluate(() => (window as any).FMG.Controllers.BurgsOverview.open());
  await expect(page.locator("#burgsOverview")).toBeVisible();
  await expect(page.locator("#generateUndergroundEcology")).toBeAttached();
  await page.evaluate(() => (window as any).FMG.Dialog.closeAll());
  const data = await page.evaluate(() => (window as any).FMG.Services.Save.prepareMapData());
  const count = await countMaps(page);
  await page.evaluate(data => (window as any).FMG.Services.Load.uploadMap(new Blob([data])), data);
  await waitForNextMap(page, count);
  const after = await page.evaluate(({ ids, cell }) => {
    const p = (window as any).FMG.pack;
    return { registry: JSON.stringify(p.underground), owner: p.cells.burg[cell], underground: [p.burgs[ids[1]].underground, p.burgs[ids[2]].underground], sky: p.burgs[ids[3]].flying };
  }, { ids: before.ids, cell: before.cell });
  expect(after.registry).toBe(before.registry);
  expect(after.owner).toBe(before.ids[0]);
  expect(after.underground).toEqual([1, 1]);
  expect(after.sky).toBe(1);
  expect(errors).toEqual([]);
});
