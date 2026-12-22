import { test, expect } from "@playwright/test";

for (const viewport of [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`navigation, role changes, and mission launch reset page scroll at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "A quieter kind of intelligence." }),
    ).toBeVisible();
    const nav = page.getByRole("navigation", {
      name: viewport.width < 761 ? "Mobile navigation" : "Main navigation",
      exact: true,
    });
    const scrollDown = async () => {
      await page.evaluate(() =>
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: "instant",
        }),
      );
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    };
    const atTop = async () => {
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      const mode = await page
        .getByRole("region", { name: "Current workspace mode" })
        .boundingBox();
      expect(mode!.y).toBeGreaterThanOrEqual(viewport.width < 761 ? 66 : 0);
      if (viewport.width < 761) expect(mode!.height).toBeLessThan(130);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    };

    await scrollDown();
    await nav.getByRole("button", { name: "Missions", exact: true }).click();
    await atTop();
    await scrollDown();
    await nav.getByRole("button", { name: "Missions", exact: true }).click();
    await atTop();

    const roles = page.getByRole("group", { name: "Workspace role" });
    await scrollDown();
    await roles.getByRole("button", { name: "Admin", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Admin control center." }),
    ).toBeVisible();
    await atTop();
    await scrollDown();
    await nav
      .getByRole("button", {
        name: viewport.width < 761 ? "Monitor" : "Live monitor",
        exact: true,
      })
      .click();
    await atTop();
    await scrollDown();
    await roles.getByRole("button", { name: "User", exact: true }).click();
    await atTop();

    await nav.getByRole("button", { name: "Missions", exact: true }).click();
    const mission = page.getByRole("button", { name: /Facility patrol/ });
    await mission.scrollIntoViewIfNeeded();
    await mission.click();
    await page
      .getByRole("button", { name: "Start mission", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Take the controls." }),
    ).toBeVisible();
    await atTop();
  });
}
