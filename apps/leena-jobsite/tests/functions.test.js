import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

test("Serverless bundle handles HTTPS requests without credentials and limits input", async () => {
  process.env.GEMINI_API_KEY = "";
  process.env.ELEVENLABS_API_KEY = "";
  const {
    outputFiles: [file],
  } = await build({
    entryPoints: ["netlify/functions/api.mjs"],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    write: false,
  });
  const { default: api, config } = await import(
    "data:text/javascript;base64," +
      Buffer.from(file.contents).toString("base64")
  );
  assert.equal(config.path, "/api/*");
  const base = "https://demo.netlify.app";
  const submit = (path, data, origin = base) =>
    api(
      new Request(base + "/api/" + path, {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(data),
      }),
    );
  const result = await submit("ask", { question: "payload" });
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.match((await result.json()).answer, /100 kg/);
  assert.deepEqual(
    await (await submit("plan", { task: "Bricks to rebar" })).json(),
    { dest: "B", payload: 1, local: true },
  );
  assert.equal(
    (await submit("plan", { task: "Cancel bricks to rebar" })).status,
    422,
  );
  assert.equal((await submit("ask", {}, "https://other.test")).status, 403);
  assert.equal(
    (await submit("ask", { question: "A".repeat(40000) })).status,
    413,
  );
  assert.equal((await submit("transcribe", { audio: "invalid" })).status, 400);
  assert.equal((await submit("speak", { text: "test" })).status, 503);
  assert.equal((await submit("missing", {})).status, 404);
});

test("Explicit crew deliveries survive an empty model response and cancellations stay blocked", async () => {
  const { handle } = await import("../api.js");
  const plan = (task) =>
    handle(
      new Request("https://jobsite.example/api/plan", {
        method: "POST",
        headers: {
          origin: "https://jobsite.example",
          "content-type": "application/json",
        },
        body: JSON.stringify({ task }),
      }),
      { generate: async () => "{}" },
    );
  const result = await plan("Please deliver the bricks to the rebar crew.");
  assert.deepEqual(await result.json(), { dest: "B", payload: 1, local: true });
  assert.equal((await plan("Do not bring bricks to rebar")).status, 422);
  assert.equal((await plan("Send pipes and bricks to Zone A")).status, 422);
});
