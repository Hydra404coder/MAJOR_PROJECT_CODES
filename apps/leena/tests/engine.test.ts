import test from "node:test";
import assert from "node:assert/strict";
import {
  block,
  createMission,
  findPath,
  returnToBase,
  scenes,
  templates,
  tick,
  transition,
  walkable,
} from "../src/lib/engine";
import { validateProposal } from "../src/lib/assistant";
for (const scene of Object.values(scenes)) {
  test(`${scene.id}: every template completes an obstacle-free route and returns to base`, () => {
    for (const template of templates) {
      let m = createMission(
        template.id,
        scene,
        scene.stations.slice(1).map((s) => s.id),
      );
      assert.ok(m.route.every((p) => walkable(scene, p)));
      for (let i = 0; i < m.route.length; i++) m = tick(m);
      assert.equal(m.status, "completed");
      assert.equal(m.visited.length, 4);
      assert.equal(m.findings.length, 4);
      assert.deepEqual(m.route[m.cursor], { x: 2, y: 14 });
      assert.ok(m.distance > 0);
    }
  });
}
test("blocked missions do not advance and cannot resume until the fault is cleared", () => {
  let m = tick(createMission("inspection", scenes.warehouse, ["receiving"]));
  m = block(m, "stale-sensor");
  const held = tick(m);
  assert.equal(held.cursor, m.cursor);
  assert.equal(held.elapsed, m.elapsed);
  assert.throws(() => transition(m, "resume", "stale-sensor"));
  m = transition(m, "resume", null);
  assert.equal(tick(m).cursor, m.cursor + 1);
});
test("pause, cancel and return preserve consistent state", () => {
  let m = tick(createMission("delivery", scenes.lab, ["terrain"]));
  m = transition(m, "pause", null);
  assert.equal(tick(m).cursor, m.cursor);
  m = returnToBase(m, scenes.lab, null);
  assert.equal(m.status, "running");
  while (m.status === "running") m = tick(m);
  assert.equal(m.status, "completed");
  const cancelled = transition(
    createMission("patrol", scenes.hospital, ["ward"]),
    "cancel",
    null,
  );
  assert.equal(tick(cancelled).status, "cancelled");
  assert.equal(transition(cancelled, "resume", null).status, "cancelled");
});
test("invalid stations and blocked destinations are rejected", () => {
  assert.throws(() => createMission("inspection", scenes.lab, ["unknown"]));
  assert.throws(() => createMission("inspection", scenes.lab, []));
  assert.throws(() =>
    findPath(scenes.warehouse, { x: 2, y: 14 }, { x: 6, y: 5 }),
  );
});
test("assistant proposals reject unavailable actions and unknown destinations", () => {
  assert.throws(() =>
    validateProposal(
      { template: "drive-directly", destinations: ["receiving"] },
      scenes.warehouse,
      [],
    ),
  );
  assert.throws(() =>
    validateProposal(
      { template: "inspection", destinations: ["unknown"] },
      scenes.warehouse,
      [],
    ),
  );
  assert.throws(() =>
    validateProposal(
      { template: "inspection", destinations: ["receiving"] },
      scenes.warehouse,
      ["inspection"],
    ),
  );
  assert.deepEqual(
    validateProposal(
      { template: "inspection", destinations: ["receiving", "receiving"] },
      scenes.warehouse,
      [],
    ),
    { template: "inspection", destinations: ["receiving"] },
  );
});
