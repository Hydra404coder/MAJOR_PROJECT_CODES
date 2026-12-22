import { test, expect } from "@playwright/test";
for (const width of [360, 390, 768, 1440]) {
  test(`responsive navigation and no page overflow at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "A quieter kind of intelligence." }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBeTruthy();
    await page.screenshot({
      path: `test-results/overview-${width}.png`,
      fullPage: true,
    });
    for (const view of ["Missions", "Activity"]) {
      await page
        .getByRole("navigation", {
          name: width <= 760 ? "Mobile navigation" : "Main navigation",
          exact: true,
        })
        .getByRole("button", { name: view })
        .click();
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        )
        .toBeTruthy();
    }
  });
}
test("mission persists paused after reload, resumes, and responds to latched stop", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Inspection round/ }).click();
  await page
    .getByRole("button", { name: "Start mission", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(1200);
  await page.reload();
  await page
    .getByRole("navigation", { name: "Main navigation", exact: true })
    .getByRole("button", { name: "Live workspace" })
    .click();
  await expect(
    page.getByRole("button", { name: "Resume", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.getByRole("button", { name: "Stop robot", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Stop latched", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Clear the active fault",
  );
  await page.getByRole("button", { name: "Reset fault", exact: true }).click();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
});
test("admin controls, clear-data confirmation and unrelated storage preservation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Switch to admin view/ }).click();
  await page.getByLabel("Name for receiving").fill("Loading room");
  await page.getByLabel("Name for receiving").blur();
  await page.getByRole("button", { name: "Settings & preferences" }).click();
  await expect(
    page.getByRole("button", { name: "Clear demo data", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("group", { name: "Workspace role" })
    .getByRole("button", { name: "User", exact: true })
    .click();
  await page.getByRole("button", { name: "Settings & preferences" }).click();
  await page.evaluate(() => localStorage.setItem("unrelated:test", "keep"));
  await page
    .getByRole("button", { name: "Clear demo data", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Clear demo data", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "A quieter kind of intelligence." }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("unrelated:test")),
  ).toBe("keep");
  expect(
    await page.evaluate(() => localStorage.getItem("leena:workspace:v1")),
  ).toBeNull();
});
test("assistant failure leaves manual missions available", async ({ page }) => {
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: { openai: true, sarvam: false } }),
  );
  await page.route("**/api/assistant", (route) =>
    route.fulfill({
      status: 502,
      json: { error: "The AI service could not complete this request." },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Open LEENA copilot" }).click();
  await page.getByLabel("Message LEENA").fill("Inspect the warehouse");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(
    page.getByText("The AI service could not complete this request."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close copilot" }).click();
  await expect(
    page.getByRole("button", { name: /Inspection round/ }),
  ).toBeEnabled();
});
test("mobile admin, settings, workspace and dialogs never overflow the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: /Switch to admin view/ }).click();
  await expect(
    page.getByRole("heading", { name: "Set the scene" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBeTruthy();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Settings & preferences" }).click();
  await expect(
    page.getByRole("heading", { name: "The details that matter" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBeTruthy();
  await page
    .getByRole("navigation", { name: "Mobile navigation", exact: true })
    .getByRole("button", { name: "Monitor" })
    .click();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBeTruthy();
});
test("invalid API inputs are rejected without calling paid services", async ({
  request,
}) => {
  for (const endpoint of ["/api/assistant", "/api/speech/synthesize"]) {
    const response = await request.post(endpoint, { data: { text: "" } });
    expect(response.status()).toBe(400);
  }
  const crossOrigin = await request.post("/api/assistant", {
    headers: { origin: "https://other.example" },
    data: {},
  });
  expect(crossOrigin.status()).toBe(403);
});
test("microphone denial offers text and corrupt storage recovers", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("leena:workspace:v1", "{broken");
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          throw new Error("Denied");
        },
      },
    });
  });
  await page.route("**/api/status", (route) =>
    route.fulfill({ json: { openai: true, sarvam: true } }),
  );
  await page.goto("/");
  await expect(
    page.getByText("Browser storage is unavailable or was reset.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open LEENA copilot" }).click();
  await page.getByRole("button", { name: "Record voice message" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Microphone access is unavailable",
  );
  await expect(page.getByLabel("Message LEENA")).toBeEditable();
});
