import { test, expect } from "@playwright/test";
test("role switching opens the appropriate workspace and exposes admin tools only in admin mode", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("group", { name: "Workspace role" })
    .getByRole("button", { name: "Admin", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Admin control center." }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Current workspace mode" }),
  ).toContainText("ADMIN MODE");
  await expect(
    page.getByRole("region", { name: "Workspace configuration summary" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation", exact: true })
    .getByRole("button", { name: "Admin console" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Set the scene" }),
  ).toBeVisible();
  await page
    .getByRole("group", { name: "Workspace role" })
    .getByRole("button", { name: "User", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Current workspace mode" }),
  ).toContainText("USER MODE");
  await expect(page.getByLabel("Name for receiving")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Admin console", exact: true }),
  ).toHaveCount(0);
  await page.locator("summary.workspace-label").click();
  await page
    .getByRole("button", { name: "The care wing", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "The care wing", exact: true }),
  ).toBeVisible();
  await page.locator("summary.workspace-label").click();
  await page
    .getByRole("button", { name: "Admin workspace", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Set the scene" }),
  ).toBeVisible();
});
test("phone joystick changes position and camera, releases immediately, and docking charges", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Mobile navigation", exact: true })
    .getByRole("button", { name: "Workspace", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Enable manual", exact: true })
    .click();
  const stick = page.getByRole("group", { name: "Driving joystick" });
  await stick.scrollIntoViewIfNeeded();
  const bounds = (await stick.boundingBox())!;
  const frame = await page
    .locator("canvas")
    .evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2 - 45,
  );
  await page.waitForTimeout(1300);
  await page.mouse.up();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("leena:workspace:v1")!).robot.position
            .y,
      ),
    )
    .toBeLessThan(14);
  const stopped = await page.locator(".location-readout>span").textContent();
  await page.waitForTimeout(450);
  expect(await page.locator(".location-readout>span").textContent()).toBe(
    stopped,
  );
  expect(
    await page
      .locator("canvas")
      .evaluate((el: HTMLCanvasElement) => el.toDataURL()),
  ).not.toBe(frame);
  await page
    .getByRole("button", { name: "Return to charge", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Stop charging / undock", exact: true }),
  ).toBeVisible({ timeout: 15000 });
  await page.screenshot({
    path: "test-results/robot-phone.png",
    fullPage: true,
  });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBeTruthy();
});
test("control console fits narrow phones and desktops and clears commands on blur", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main navigation", exact: true })
    .getByRole("button", { name: "Live workspace" })
    .click();
  await page
    .getByRole("button", { name: "Enable manual", exact: true })
    .click();
  const stick = page.getByRole("group", { name: "Driving joystick" });
  await stick.focus();
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(300);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.keyboard.up("ArrowUp");
  await expect(page.locator(".pilot-motion")).toContainText("0.00");
  for (const width of [360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBeTruthy();
  }
  await page.screenshot({
    path: "test-results/robot-desktop.png",
    fullPage: true,
  });
});
