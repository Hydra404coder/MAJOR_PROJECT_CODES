import test from "node:test";
import assert from "node:assert/strict";
import { scenes } from "../src/lib/engine";
import {
  clearCommand,
  dockRobot,
  initialRobot,
  safePosition,
  stepRobot,
} from "../src/lib/robot";
import { useWorkspace } from "../src/lib/store";
Object.defineProperty(globalThis, "localStorage", {
  value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  configurable: true,
});
test("manual motion updates position, obeys heartbeat expiry, and stops on faults", () => {
  const robot = {
    ...structuredClone(initialRobot),
    mode: "manual" as const,
    command: { forward: 1, turn: 0, until: 1250 },
  };
  const moving = stepRobot(robot, scenes.warehouse, false, 1000);
  assert.ok(moving.position.y < 14);
  assert.ok(moving.speed > 0);
  const stopped = stepRobot(moving, scenes.warehouse, false, 1300);
  assert.equal(stopped.speed, 0);
  assert.deepEqual(stopped.position, moving.position);
  const held = stepRobot(moving, scenes.warehouse, true, 1050);
  assert.equal(held.speed, 0);
  assert.equal(held.command.forward, 0);
});
test("manual motion cannot cross the map boundary or an obstacle", () => {
  let robot = {
    ...structuredClone(initialRobot),
    mode: "manual" as const,
    position: { x: 6, y: 11.6 },
    command: { forward: 1, turn: 0, until: 10000 },
  };
  for (let i = 0; i < 100; i++)
    robot = {
      ...stepRobot(robot, scenes.warehouse, false, 1000 + i * 10),
      mode: "manual" as const,
    };
  assert.ok(safePosition(scenes.warehouse, robot.position));
  assert.ok(robot.position.y >= 10.5);
  assert.equal(robot.speed, 0);
});
test("return to charge follows a valid route, aligns, and increases battery only at the dock", () => {
  let robot = dockRobot(
    {
      ...structuredClone(initialRobot),
      position: { x: 21, y: 3 },
      battery: 19,
    },
    scenes.warehouse,
  );
  let count = 0;
  while (robot.mode !== "charging" && count++ < 2000) {
    robot = stepRobot(robot, scenes.warehouse, false, count * 100);
    assert.ok(safePosition(scenes.warehouse, robot.position));
  }
  assert.equal(robot.mode, "charging");
  assert.deepEqual(robot.position, { x: 2, y: 14 });
  const before = robot.battery;
  robot = stepRobot(robot, scenes.warehouse, false, 210000);
  assert.ok(robot.battery > before);
  assert.equal(robot.speed, 0);
});
test("auto-charge pauses active missions and exclusive manual control is enforced", () => {
  const s = useWorkspace.getState();
  s.reset();
  s.start("inspection", ["receiving"]);
  assert.throws(() => useWorkspace.getState().manual(true));
  useWorkspace.getState().setBattery(19);
  useWorkspace.getState().robotStep(Date.now());
  assert.equal(useWorkspace.getState().robot.mode, "returning");
  assert.equal(useWorkspace.getState().missions[0].status, "paused");
  assert.throws(() => useWorkspace.getState().control("resume"));
  useWorkspace.getState().undock();
  useWorkspace.getState().control("cancel");
  useWorkspace.getState().autoCharge(false);
  useWorkspace.getState().manual(true);
  useWorkspace.getState().drive(Number.NaN, 1);
  assert.equal(useWorkspace.getState().robot.command.forward, 0);
  assert.equal(clearCommand(useWorkspace.getState().robot).speed, 0);
});
