import test from "node:test";
import assert from "node:assert/strict";
import { useWorkspace } from "../src/lib/store";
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
