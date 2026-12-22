import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { localAnswer } from "../knowledge.js";
import { parseRoute } from "../public/routes.js";
const url = "http://127.0.0.1:43187";
let server, browser;
before(async () => {
  server = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: "43187",
      GEMINI_API_KEY: "",
      ELEVENLABS_API_KEY: "",
    },
  });
  await once(server.stdout, "data");
  browser = await chromium.launch({ channel: "chrome" });
});
after(async () => {
  await browser?.close();
  server?.kill();
});
test("limits assistant access and uses local notes without keys", async () => {
  for (const path of [".env.local", "server.js", "report.json", "tmp/hero.png"])
    assert.equal((await fetch(url + "/" + path)).status, 404);
  const ask = (origin) =>
    fetch(url + "/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin },
      body: JSON.stringify({ question: "How much can it carry?" }),
    });
  assert.equal((await ask("https://example.org")).status, 403);
  const result = await (await ask(url)).json();
  assert.equal(result.source, "Local notes");
  assert.match(result.answer, /targets a 100 kg/);
  assert.match(
    localAnswer("How does the safety stop work?"),
    /physical braking/,
  );
});
for (const width of [390, 1366])
  test(
    "navigation, gallery, two delivery routes and Q&A at " + width,
    async () => {
      const page = await browser.newPage({
        viewport: { width, height: 820 },
        reducedMotion: "reduce",
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.setDefaultTimeout(5000);
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      await page.click("#next");
      assert.equal(await page.innerText("#subject"), "LEENA");
      await page.click("#prev");
      if (width < 992) await page.click(".navbar-toggler");
      await page.click('a[href="/prototypes/"].nav-link');
      for (const id of [0, 1]) {
        await page.click('.portfolio-link[data-model="' + id + '"]');
        await page.click("#forward");
        await page.waitForFunction(
          () => document.querySelector("#cad").naturalWidth > 0,
        );
        assert.match(await page.innerText("#view"), /2 \//);
        await page.keyboard.press("Escape");
        await page.waitForSelector("#drawing", { state: "hidden" });
      }
      await page.click(".onward");
      await page.click('a[href="#delivery"]');
      await page.waitForSelector("#delivery");
      const space = await page.evaluate(
        () =>
          document.querySelector(".desk").getBoundingClientRect().top -
          document.querySelector(".switcher").getBoundingClientRect().bottom,
      );
      assert.ok(space <= 30);
      for (const index of [0, 1]) {
        await page.selectOption("#zone", { index });
        await page.click("#run");
        assert.match(
          await page.innerText("#status"),
          index ? /Zone B/ : /Zone A/,
        );
        await page.click("#block");
        assert.equal(await page.isDisabled("#run"), true);
        const pos = await page.getAttribute("#carrier", "transform");
        await page.waitForTimeout(200);
        assert.equal(await page.getAttribute("#carrier", "transform"), pos);
        await page.click("#block");
        assert.match(await page.innerText("#status"), /clear/);
        await page.click("#run");
        await page.click("#run");
        assert.match(await page.innerText("#status"), /Paused/);
        await page.click("#reset");
        assert.equal(await page.innerText("#progress"), "0%");
      }
      await page.click("#run");
      await page.waitForFunction(
        () => document.querySelector("#progress").textContent === "100%",
        null,
        { timeout: 25000 },
      );
      assert.match(await page.innerText("#status"), /Back at store/);
      await page.click(".ask");
      await page.click("#suggestions button:nth-child(2)");
      await page.waitForSelector(".bubble:not(.mine)");
      assert.match(await page.innerText("#messages"), /targets a 100 kg/);
      await page.keyboard.press("Escape");
      await page.waitForSelector("#assistant", { state: "hidden" });
      await page.click(".onward");
      for (const el of await page.locator(".guard button").all()) {
        if ((await el.getAttribute("aria-expanded")) === "true")
          await el.click();
        await el.click();
        assert.equal(
          await page.locator(".guard [aria-expanded=true]").count(),
          1,
        );
      }
      await page.click('a[href="#model"]');
      assert.match(await page.innerText("#model"), /0.28 × 0.30/);
      await page.click(".onward");
      await page.click('a[href="#structure"]');
      assert.match(await page.innerText("#structure"), /4.450/);
      const csv = page.waitForEvent("download");
      await page.click("#structure .export");
      assert.equal((await csv).suggestedFilename(), "leena-structure.csv");
      await page.click(".onward");
      assert.equal(await page.locator(".members li").count(), 4);
      assert.deepEqual(errors, []);
      await page.close();
    },
  );
test("route file reader checks headers, finite coordinates and time order", () => {
  for (const bad of [
    "a,b,c\n0,0,0\n1,0,0",
    "t,x,y\n0,0,0\n1,,0",
    "t,x,y\n0,0,0\n1,NaN,0",
    "t,x,y\n0,0,0\n0,1,2",
  ])
    assert.throws(() => parseRoute(bad));
  assert.equal(parseRoute("t,x,y\n0,0,0\n1,0,0").length, 0);
});
test("fault recovery, session restore, export and route scrubbing", async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  await page.goto(url + "/workspace/#delivery");
  await page.click("#run");
  for (let i = 1; i <= 4; i++) {
    await page.selectOption("#fault", { index: i });
    await page.click("#block");
    await page.reload();
    await page.waitForSelector(".stopped");
    assert.equal(await page.isDisabled("#run"), true);
    await page.click("#block");
    await page.click("#run");
  }
  await page.click('a[href="#logs"]');
  await page.setInputFiles("#upload", {
    name: "test.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("t,x,y\n0,0,0\n1,3,4\n2,0,0"),
  });
  await page.waitForSelector("#cursor");
  assert.equal(await page.innerText("#length"), "10.000 m");
  assert.equal(await page.innerText("#gap"), "0.000 m");
  await page.locator("#cursor").press("ArrowLeft");
  assert.match(await page.innerText("#sample"), /X 3 m/);
  await page.goBack();
  assert.match(await page.innerText("#status"), /Paused/);
  const csv = page.waitForEvent("download");
  await page.click("#export");
  assert.equal((await csv).suggestedFilename(), "leena-browser-simulation.csv");
  await page.close();
});
test("planner requires operator confirmation and emergency release does not restart motion", async () => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto(url + "/workspace/");
    await page.waitForSelector("#connection.online");
    await page.click("#openPlan");
    await page.fill("#task", "Bring bricks to the rebar crew");
    await page.click("#propose");
    await page.waitForSelector("#approve");
    assert.match(
      await page.innerText("#preview"),
      /Brick pallet.*Zone B.*Planned distance/s,
    );
    assert.equal(await page.textContent("#driveMode"), "manual");
    await page.click("#approve");
    await page.waitForFunction(
      () => document.querySelector("#driveMode").textContent === "auto",
    );
    await page.click("#estop");
    await page.waitForFunction(
      () => document.querySelector("#driveMode").textContent === "stopped",
    );
    await page.click("#dispatch");
    await page.waitForFunction(
      () => document.querySelector("#driveMode").textContent === "paused",
    );
    assert.equal(await page.textContent("#velocity"), "0.00 m/s");
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test("Manual takeover, input release, map fallback and offline planning", async () => {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("websocket", () => errors.push("Unexpected WebSocket"));
  page.setDefaultTimeout(7000);
  try {
    await page.route("**/scene.js", (r) => r.abort());
    await page.route("**/api/*", (r) => r.abort());
    await page.goto(url + "/workspace/");
    await page.waitForSelector(".feed.flat");
    await page.click("#openPlan");
    await page.fill("#task", "Take pipes to zone B");
    await page.click("#propose");
    await page.waitForSelector("#approve");
    assert.match(
      await page.innerText("#preview"),
      /Local match.*Pipe bundle.*Zone B/s,
    );
    await page.click("#approve");
    await page.waitForFunction(
      () => document.querySelector("#distance").textContent !== "0.0 m",
    );
    await page.click("#take");
    assert.equal(await page.textContent("#driveMode"), "manual");
    assert.equal(await page.textContent("#deck"), "Pipe bundle");
    await page.keyboard.down("w");
    await page.keyboard.down("ArrowUp");
    await page.keyboard.up("w");
    await page.waitForFunction(
      () => parseFloat(document.querySelector("#velocity").textContent) > 1,
    );
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    assert.equal(await page.textContent("#velocity"), "0.00 m/s");
    await page.keyboard.up("ArrowUp");
    await page.click("#simReset");
    await page.keyboard.down("ArrowUp");
    await page.waitForFunction(() =>
      document
        .querySelector("#stateLine")
        .textContent.includes("Clearance stop"),
    );
    await page.keyboard.up("ArrowUp");
    assert.equal(await page.isVisible("#overlay"), false);
    await page.click("#precision");
    const button = page.locator('[data-key="s"]');
    await button.hover();
    await page.mouse.down();
    await page.waitForFunction(
      () => parseFloat(document.querySelector("#velocity").textContent) < -0.4,
    );
    await page.mouse.move(2, 2);
    await page.mouse.up();
    assert.equal(await page.textContent("#velocity"), "0.00 m/s");
    assert.equal(
      await button.evaluate((b) => b.classList.contains("held")),
      false,
    );
    await page.keyboard.down("w");
    await page.keyboard.press("Space");
    await page.keyboard.up("w");
    assert.equal(await page.textContent("#driveMode"), "stopped");
    await page.click("#dispatch");
    await page.click("#take");
    await page.click("#simReset");
    assert.equal(await page.textContent("#distance"), "0.0 m");
    assert.ok(await page.isDisabled("#savePath"));
    assert.ok(await page.isDisabled("#saveLog"));
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});
