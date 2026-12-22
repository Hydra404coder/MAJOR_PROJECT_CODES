import test from "node:test";
import assert from "node:assert/strict";
import { simulatorAdapter, useWorkspace } from "../src/lib/store";
import { scenes } from "../src/lib/engine";
const values = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  },
});
test("rehydration pauses a running mission and retains a safety fault", () => {
  useWorkspace.getState().reset();
  useWorkspace.getState().start("inspection", ["receiving"]);
  useWorkspace.getState().advance();
  const cursor = useWorkspace.getState().missions[0].cursor;
  useWorkspace.getState().hydrate();
  assert.equal(useWorkspace.getState().missions[0].status, "paused");
  assert.equal(useWorkspace.getState().missions[0].cursor, cursor);
  useWorkspace.getState().inject("stop");
  useWorkspace.getState().hydrate();
  assert.equal(useWorkspace.getState().fault, "stop");
  assert.throws(() => useWorkspace.getState().control("resume"));
});
test("single active mission and disabled template restrictions are enforced", () => {
  useWorkspace.getState().reset();
  useWorkspace.getState().toggleTemplate("patrol");
  assert.throws(() => useWorkspace.getState().start("patrol", ["receiving"]));
  useWorkspace.getState().start("inspection", ["receiving"]);
  assert.throws(() => useWorkspace.getState().start("delivery", ["dispatch"]));
  assert.throws(() => useWorkspace.getState().setScene("hospital"));
});
test("clear only removes the application storage key", () => {
  values.set("another-app", "keep");
  useWorkspace.getState().reset();
  assert.equal(values.get("another-app"), "keep");
  assert.equal(values.has("leena:workspace:v1"), false);
  assert.equal(useWorkspace.getState().missions.length, 0);
});
test("malformed saved data leaves a usable workspace", () => {
  useWorkspace.getState().reset();
  values.set("leena:workspace:v1", "{broken");
  useWorkspace.getState().hydrate();
  assert.equal(useWorkspace.getState().hydrated, true);
  assert.equal(useWorkspace.getState().storageError, true);
  assert.equal(useWorkspace.getState().missions.length, 0);
});

test("admin rejects robot commands and adapter dispatch without changing robot or mission state", () => {
  useWorkspace.getState().reset();
  useWorkspace.getState().configure({ role: "admin" });
  try {
    const s = useWorkspace.getState();
    const before = {
      robot: s.robot,
      missions: s.missions,
      scene: s.scene,
      fault: s.fault,
    };
    const commands = [
      () => s.start("inspection", ["receiving"]),
      ...(["pause", "resume", "cancel", "return"] as const).map(
        (action) => () => s.control(action),
      ),
      () => s.manual(true),
      () => s.charge(),
      () => s.undock(),
      () => s.inject("stop"),
      () => s.inject("obstacle"),
      () => s.clearFault(),
      () => s.autoCharge(false),
      () => s.setBattery(1),
      () => s.reset(),
      () =>
        simulatorAdapter.dispatch("inspection", scenes.hospital, ["pharmacy"]),
    ];
    for (const command of commands) assert.throws(command, /User mode only/);
    s.drive(1, 1);
    s.manual(false);
    const after = useWorkspace.getState();
    assert.deepEqual(
      {
        robot: after.robot,
        missions: after.missions,
        scene: after.scene,
        fault: after.fault,
      },
      before,
    );
    s.rename("receiving", "Admin receiving bay");
    s.toggleTemplate("patrol");
    s.configure({ robotName: "Updated robot" });
    assert.equal(
      useWorkspace.getState().stationNames["warehouse:receiving"],
      "Admin receiving bay",
    );
    assert.ok(useWorkspace.getState().disabledTemplates.includes("patrol"));
    assert.equal(useWorkspace.getState().settings.robotName, "Updated robot");
  } finally {
    useWorkspace.getState().configure({ role: "user" });
    useWorkspace.getState().reset();
  }
});

test("admin observes a running mission without pausing, resuming, or cancelling it", () => {
  useWorkspace.getState().reset();
  useWorkspace.getState().start("inspection", ["receiving"]);
  useWorkspace.getState().configure({ role: "admin" });
  try {
    const s = useWorkspace.getState();
    const mission = s.missions[0];
    for (const action of ["pause", "resume", "cancel", "return"] as const)
      assert.throws(() => s.control(action), /User mode only/);
    assert.deepEqual(useWorkspace.getState().missions[0], mission);
    s.advance();
    assert.equal(useWorkspace.getState().missions[0].status, "running");
    assert.ok(useWorkspace.getState().missions[0].cursor > mission.cursor);
    s.configure({ role: "user" });
    useWorkspace.getState().control("pause");
    assert.equal(useWorkspace.getState().missions[0].status, "paused");
  } finally {
    useWorkspace.getState().configure({ role: "user" });
    useWorkspace.getState().reset();
  }
});

test("switching to admin clears manual input and stale commands cannot restart motion", () => {
  useWorkspace.getState().reset();
  useWorkspace.getState().manual(true);
  useWorkspace.getState().drive(1, 0.5);
  useWorkspace.getState().configure({ role: "admin" });
  try {
    const stopped = useWorkspace.getState().robot;
    assert.equal(stopped.mode, "idle");
    assert.equal(stopped.speed, 0);
    assert.deepEqual(stopped.command, { forward: 0, turn: 0, until: 0 });
    useWorkspace.getState().drive(1, 1);
    useWorkspace.getState().robotStep(Date.now() + 100);
    assert.deepEqual(useWorkspace.getState().robot.position, stopped.position);
    assert.equal(useWorkspace.getState().robot.command.forward, 0);
    useWorkspace.getState().configure({ role: "user" });
    assert.equal(useWorkspace.getState().robot.mode, "idle");
    useWorkspace.getState().manual(true);
    useWorkspace.getState().drive(0.5, 0);
    assert.equal(useWorkspace.getState().robot.command.forward, 0.5);
  } finally {
    useWorkspace.getState().configure({ role: "user" });
    useWorkspace.getState().reset();
  }
});
