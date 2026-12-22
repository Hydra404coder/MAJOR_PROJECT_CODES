import { expect, test } from "@playwright/test";

async function openDriving(
  page: import("@playwright/test").Page,
  mobile = false,
) {
  await page.goto("/");
  await page
    .getByRole("navigation", {
      name: mobile ? "Mobile navigation" : "Main navigation",
      exact: true,
    })
    .getByRole("button", {
      name: mobile ? "Workspace" : "Live workspace",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Enter driving mode", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Landscape driving mode" }),
  ).toBeVisible();
}
test("desktop WASD and arrows work together, Space brakes, blur and exit stop motion", async ({
  page,
}) => {
  await openDriving(page);
  await page.keyboard.down("w");
  await page.keyboard.down("d");
  await page.waitForTimeout(450);
  await expect(page.locator(".gamepad-telemetry")).not.toContainText(
    "0.00 m/s",
  );
  await page.keyboard.up("d");
  await page.keyboard.up("w");
  await expect(page.locator(".gamepad-telemetry")).toContainText("0.00 m/s");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(200);
  await page.keyboard.down("Space");
  await expect(page.locator(".gamepad-telemetry")).toContainText("0.00 m/s");
  await page.keyboard.up("Space");
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("w");
  await page.waitForTimeout(200);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator(".gamepad-telemetry")).toContainText("0.00 m/s");
  await page.keyboard.up("w");
  await page.screenshot({ path: "test-results/driving-desktop.png" });
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Landscape driving mode" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Enable manual", exact: true }),
  ).toBeVisible();
});
test("two simultaneous thumbs operate independently in sideways phone layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDriving(page, true);
  await expect(page.locator(".gamepad-stage")).toHaveClass(/is-rotated/);
  const left = (await page
    .getByRole("group", { name: "Left throttle joystick" })
    .boundingBox())!;
  const right = (await page
    .getByRole("group", { name: "Right steering joystick" })
    .boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 2,
  });
  const l = { x: left.x + left.width / 2, y: left.y + left.height / 2, id: 1 };
  const r = {
    x: right.x + right.width / 2,
    y: right.y + right.height / 2,
    id: 2,
  };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [l, r],
  });
  const throttle = { ...l, x: l.x + 32 };
  const steering = { ...r, y: r.y + 32 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [throttle, steering],
  });
  await page.waitForTimeout(450);
  await expect(page.locator(".gamepad-telemetry")).not.toContainText(
    "0.00 m/s",
  );
  expect(
    await page.locator(".gamepad-telemetry>span").nth(1).textContent(),
  ).not.toBe("0° HEADING");
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [steering],
  });
  await page.waitForTimeout(200);
  const heading = await page
    .locator(".gamepad-telemetry>span")
    .nth(1)
    .textContent();
  await page.waitForTimeout(300);
  expect(
    await page.locator(".gamepad-telemetry>span").nth(1).textContent(),
  ).toBe(heading);
  await expect(page.locator(".gamepad-telemetry")).not.toContainText(
    "0.00 m/s",
  );
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator(".gamepad-telemetry")).toContainText("0.00 m/s");
  await page.screenshot({ path: "test-results/driving-phone-portrait.png" });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator(".gamepad-stage")).not.toHaveClass(/is-rotated/);
  await page.screenshot({ path: "test-results/driving-phone-landscape.png" });
  await page.getByRole("button", { name: "Exit driving mode" }).click();
  await expect(
    page.getByRole("dialog", { name: "Landscape driving mode" }),
  ).toHaveCount(0);
});
test("stop latches, stale keys do not restart motion, and fullscreen rejection has a usable fallback", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLElement.prototype.requestFullscreen = () =>
      Promise.reject(new Error("Unavailable"));
  });
  await openDriving(page);
  await page.getByRole("button", { name: "Fullscreen landscape" }).click();
  await expect(page.locator(".gamepad-help")).toContainText(
    "Fullscreen is unavailable",
  );
  await page.keyboard.down("w");
  await page.waitForTimeout(150);
  await page.getByRole("button", { name: "STOP SPACE", exact: true }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Landscape driving mode" })
      .getByText("Motion held", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".gamepad-telemetry")).toContainText("0.00 m/s");
  await page.getByRole("button", { name: "Reset fault", exact: true }).click();
  await page
    .getByRole("button", { name: "Enable controls", exact: true })
    .click();
  await page.waitForTimeout(300);
  await expect(page.locator(".gamepad-telemetry")).toContainText("0.00 m/s");
  await page.keyboard.up("w");
  await page.getByRole("button", { name: "Exit driving mode" }).click();
});
