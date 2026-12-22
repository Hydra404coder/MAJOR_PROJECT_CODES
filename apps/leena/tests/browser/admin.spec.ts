import { test, expect } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`admin can monitor and update configuration but cannot operate the robot at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await page.getByRole("button", { name: /Inspection round/ }).click();
    await page
      .getByRole("button", { name: "Start mission", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Pause", exact: true }),
    ).toBeVisible();

    const roles = page.getByRole("group", { name: "Workspace role" });
    await roles.getByRole("button", { name: "Admin", exact: true }).click();
    await page.getByLabel("Name for receiving").fill("Updated receiving bay");
    await page.getByLabel("Name for receiving").blur();
    await page.getByRole("checkbox", { name: /Facility patrol/ }).uncheck();
    await expect(
      page.getByRole("heading", { name: "Safety status" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Obstacle detected" }),
    ).toHaveCount(0);

    const navigation = page.getByRole("navigation", {
      name: width < 761 ? "Mobile navigation" : "Main navigation",
      exact: true,
    });
    const operatorControls = page.getByRole("button", {
      name: /^(New mission|Start mission|Start proposed mission|Pause|Resume|Return|Cancel|Enable manual|Release control|Enter driving mode|Return to charge|Stop charging \/ undock|Cancel dock return|Stop movement|Stop robot|Reset fault|Reset stop)$/,
    });
    for (const view of width < 761
      ? ["Library", "Monitor", "Activity", "Settings"]
      : ["Overview", "Mission library", "Live monitor", "Activity"]) {
      await navigation.getByRole("button", { name: view, exact: true }).click();
      await expect(operatorControls).toHaveCount(0);
      await expect(
        page.getByRole("group", { name: "Driving joystick" }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Open LEENA copilot" }),
      ).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
    await navigation
      .getByRole("button", {
        name: width < 761 ? "Monitor" : "Live monitor",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", { name: "Observe the robot." }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Front camera preview" }),
    ).toBeVisible();
    await expect(
      page.getByText("Mission progress", { exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `test-results/admin-monitor-${width}.png`,
      fullPage: true,
    });
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("leena:workspace:v1")!),
    );
    expect(saved.missions[0].status).toBe("running");
    expect(saved.stationNames["warehouse:receiving"]).toBe(
      "Updated receiving bay",
    );
    expect(saved.disabledTemplates).toContain("patrol");

    await roles.getByRole("button", { name: "User", exact: true }).click();
    await navigation
      .getByRole("button", {
        name: width < 761 ? "Workspace" : "Live workspace",
        exact: true,
      })
      .click();
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Resume", exact: true }),
    ).toBeVisible();
  });
}
