"use client";
import { create } from "zustand";
import { savedWorkspace } from "./persistence";
import {
  clearCommand,
  dockRobot,
  gridPosition,
  initialRobot,
  stepRobot,
  type RobotState,
} from "./robot";
import {
  block,
  createMission,
  returnToBase,
  scenes,
  tick,
  transition,
  type Fault,
  type Mission,
  type RobotAdapter,
  type Scene,
  type SceneId,
  type TemplateId,
} from "./engine";
const KEY = "leena:workspace:v1";
type Settings = {
  language: "en-IN" | "hi-IN" | "kn-IN";
  audio: boolean;
  robotName: string;
  role: "user" | "admin";
};
type State = {
  hydrated: boolean;
  storageError: boolean;
  scene: SceneId;
  missions: Mission[];
  fault: Fault | null;
  settings: Settings;
  stationNames: Record<string, string>;
  disabledTemplates: TemplateId[];
  robot: RobotState;
  drive(forward: number, turn: number): void;
  manual(enabled: boolean): void;
  robotStep(now: number): void;
  charge(): void;
  undock(): void;
  autoCharge(enabled: boolean): void;
  setBattery(level: number): void;
  hydrate(): void;
  setScene(scene: SceneId): void;
  start(template: TemplateId, destinations: string[]): void;
  advance(): void;
  control(action: "pause" | "resume" | "cancel" | "return"): void;
  inject(fault: Fault): void;
  clearFault(): void;
  configure(settings: Partial<Settings>): void;
  rename(id: string, name: string): void;
  toggleTemplate(id: TemplateId): void;
  reset(): void;
};
const defaults = {
  scene: "warehouse" as SceneId,
  missions: [] as Mission[],
  fault: null as Fault | null,
  settings: {
    language: "en-IN",
    audio: false,
    robotName: "LEENA 01",
    role: "user",
  } as Settings,
  stationNames: {} as Record<string, string>,
  disabledTemplates: [] as TemplateId[],
  robot: structuredClone(initialRobot),
};
export function activeMission(missions: Mission[]) {
  return missions.find((m) => !["completed", "cancelled"].includes(m.status));
}
export function resolvedScene(
  state: Pick<State, "scene" | "stationNames">,
): Scene {
  const scene = scenes[state.scene];
  return {
    ...scene,
    stations: scene.stations.map((s) => ({
      ...s,
      name: state.stationNames[`${scene.id}:${s.id}`] || s.name,
    })),
  };
}
export const useWorkspace = create<State>((set, get) => {
  const requireOperator = () => {
    if (get().settings.role === "admin")
      throw Error(
        "Robot controls are available in User mode only. Admin can view and update configuration.",
      );
  };
  const save = (patch: Partial<State>) => {
    set(patch);
    const s = get();
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          version: 1,
          scene: s.scene,
          missions: s.missions,
          fault: s.fault,
          settings: s.settings,
          stationNames: s.stationNames,
          disabledTemplates: s.disabledTemplates,
          robot: s.robot,
        }),
      );
    } catch {
      set({ storageError: true });
    }
  };
  return {
    ...structuredClone(defaults),
    hydrated: false,
    storageError: false,
    hydrate() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const data = savedWorkspace.parse(JSON.parse(raw));
          const missions: Mission[] = data.missions;
          set({
            scene: data.scene,
            missions: missions.map((m) =>
              m.status === "running" ? { ...m, status: "paused" } : m,
            ),
            fault: data.fault ?? null,
            settings: { ...defaults.settings, ...data.settings },
            stationNames: data.stationNames ?? {},
            disabledTemplates: data.disabledTemplates ?? [],
            robot: {
              ...data.robot,
              mode: data.robot.mode === "charging" ? "charging" : "idle",
              speed: 0,
              command: { forward: 0, turn: 0, until: 0 },
              notice: "Workspace restored. Controls are stopped.",
            },
          });
        }
      } catch {
        set({ storageError: true });
      }
      set({ hydrated: true });
    },
    setScene(scene) {
      if (activeMission(get().missions))
        throw Error(
          "Finish or cancel the current mission before changing scenes.",
        );
      if (get().robot.mode === "returning")
        throw Error("Stop the dock return before changing environments.");
      save({
        scene,
        fault: null,
        robot: {
          ...structuredClone(initialRobot),
          battery: get().robot.battery,
          autoCharge: get().robot.autoCharge,
        },
      });
    },
    start(template, destinations) {
      requireOperator();
      const s = get();
      if (activeMission(s.missions))
        throw Error("A mission is already active.");
      if (s.fault) throw Error("Reset the safety fault before starting.");
      if (s.robot.mode === "returning" || s.robot.mode === "charging")
        throw Error("Undock the robot before starting a mission.");
      if (s.robot.battery < 15)
        throw Error("Charge the robot before starting a mission.");
      if (s.disabledTemplates.includes(template))
        throw Error("This template is disabled in the admin workspace.");
      save({
        missions: [
          {
            ...createMission(
              template,
              resolvedScene(s),
              destinations,
              gridPosition(resolvedScene(s), s.robot.position),
            ),
            battery: s.robot.battery,
          },
          ...s.missions,
        ].slice(0, 100),
        robot: { ...clearCommand(s.robot), mode: "mission" },
      });
    },
    advance() {
      const m = activeMission(get().missions);
      const robot = get().robot;
      if (m?.status === "running" && !get().fault && robot.mode === "mission") {
        const updated = {
          ...tick(m),
          battery: Math.max(0, robot.battery - 0.12),
        };
        const position = updated.route[updated.cursor];
        const previous = robot.position;
        save({
          missions: get().missions.map((item) =>
            item.id === m.id ? updated : item,
          ),
          robot: {
            ...robot,
            position,
            battery: updated.battery,
            heading: Math.atan2(
              position.x - previous.x,
              -(position.y - previous.y),
            ),
            mode: updated.status === "completed" ? "idle" : "mission",
            speed: updated.status === "completed" ? 0 : 0.5,
            distance: robot.distance + 0.5,
          },
        });
      }
    },
    control(action) {
      requireOperator();
      const s = get();
      const m = activeMission(s.missions);
      if (!m) return;
      if (
        (action === "resume" || action === "return") &&
        ["returning", "charging", "manual"].includes(s.robot.mode)
      )
        throw Error(
          "Release manual control or undock before resuming the mission.",
        );
      let current = m;
      if (action === "resume" && m.status !== "running") {
        const pending = m.stations
          .filter((station) => !m.visited.includes(station.id))
          .map((station) => station.id);
        const route = pending.length
          ? createMission(
              m.template,
              resolvedScene(s),
              pending,
              gridPosition(resolvedScene(s), s.robot.position),
            ).route
          : [gridPosition(resolvedScene(s), s.robot.position)];
        current = pending.length
          ? { ...m, route, cursor: 0 }
          : returnToBase(
              {
                ...m,
                route: [gridPosition(resolvedScene(s), s.robot.position)],
                cursor: 0,
              },
              resolvedScene(s),
              s.fault,
            );
      }
      const updated =
        action === "return"
          ? returnToBase(
              {
                ...m,
                route: [gridPosition(resolvedScene(s), s.robot.position)],
                cursor: 0,
              },
              resolvedScene(s),
              s.fault,
            )
          : transition(current, action, s.fault);
      save({
        missions: s.missions.map((item) => (item.id === m.id ? updated : item)),
        robot: {
          ...clearCommand(s.robot),
          mode:
            updated.status === "running"
              ? "mission"
              : ["returning", "charging"].includes(s.robot.mode)
                ? s.robot.mode
                : "idle",
        },
      });
    },
    inject(fault) {
      requireOperator();
      save({
        fault,
        robot: clearCommand(get().robot),
        missions: get().missions.map((m) => block(m, fault)),
      });
    },
    clearFault() {
      requireOperator();
      save({
        fault: null,
        robot: {
          ...clearCommand(get().robot),
          mode: get().robot.mode === "charging" ? "charging" : "idle",
          notice: "Fault cleared. Ready for a fresh command.",
        },
      });
    },
    drive(forward, turn) {
      const s = get();
      if (s.settings.role === "admin") return;
      if (s.robot.mode !== "manual" || s.fault) return;
      if (![forward, turn].every(Number.isFinite)) return;
      set({
        robot: {
          ...s.robot,
          command: {
            forward: Math.max(-1, Math.min(1, forward)),
            turn: Math.max(-1, Math.min(1, turn)),
            until: Date.now() + 250,
          },
          ...(forward === 0 && turn === 0 ? { speed: 0 } : {}),
        },
      });
    },
    manual(enabled) {
      const s = get();
      if (enabled) requireOperator();
      if (s.settings.role === "admin" && s.robot.mode !== "manual") return;
      if (enabled && s.fault) throw Error("Reset the safety fault first.");
      if (enabled && activeMission(s.missions))
        throw Error(
          "Finish or cancel the current mission before driving manually.",
        );
      if (enabled && ["returning", "charging"].includes(s.robot.mode))
        throw Error("Undock or stop the dock return first.");
      save({
        robot: {
          ...clearCommand(s.robot),
          mode: enabled ? "manual" : "idle",
          notice: enabled
            ? "Manual control active. Hold the joystick to move."
            : "Manual control released.",
        },
      });
    },
    robotStep(now) {
      const s = get();
      let robot = stepRobot(s.robot, resolvedScene(s), !!s.fault, now);
      if (
        robot.autoCharge &&
        robot.battery <= 20 &&
        !s.fault &&
        !["returning", "charging"].includes(robot.mode)
      ) {
        robot = dockRobot(robot, resolvedScene(s));
        save({
          robot,
          missions: s.missions.map((m) =>
            m.status === "running"
              ? {
                  ...m,
                  status: "paused",
                  events: [
                    ...m.events,
                    {
                      at: new Date(now).toISOString(),
                      kind: "warning",
                      message:
                        "Auto-charge: mission paused; returning to dock.",
                    },
                  ],
                }
              : m,
          ),
        });
        return;
      }
      if (robot !== s.robot) {
        set({ robot });
        if (Math.floor(now / 1000) !== Math.floor((now - 100) / 1000)) save({});
      }
    },
    charge() {
      requireOperator();
      const s = get();
      if (s.fault) throw Error("Reset the safety fault before docking.");
      save({
        robot: dockRobot(s.robot, resolvedScene(s)),
        missions: s.missions.map((m) =>
          m.status === "running"
            ? {
                ...m,
                status: "paused",
                events: [
                  ...m.events,
                  {
                    at: new Date().toISOString(),
                    kind: "info",
                    message: "Mission paused for charging.",
                  },
                ],
              }
            : m,
        ),
      });
    },
    undock() {
      requireOperator();
      const s = get();
      if (s.fault) throw Error("Reset the safety fault first.");
      save({
        robot: {
          ...clearCommand(s.robot),
          mode: "idle",
          route: [],
          routeIndex: 0,
          notice: "Charging stopped. Ready for your next command.",
        },
      });
    },
    autoCharge(enabled) {
      requireOperator();
      save({ robot: { ...get().robot, autoCharge: enabled } });
    },
    setBattery(level) {
      requireOperator();
      if (!Number.isFinite(level)) return;
      save({
        robot: { ...get().robot, battery: Math.max(0, Math.min(100, level)) },
      });
    },
    configure(settings) {
      const s = get();
      save({
        settings: { ...s.settings, ...settings },
        ...(settings.role === "admin" && s.robot.mode === "manual"
          ? {
              robot: {
                ...clearCommand(s.robot),
                mode: "idle" as const,
                notice:
                  "Manual control released. Admin monitoring is view only.",
              },
            }
          : {}),
      });
    },
    rename(id, name) {
      if (!name.trim()) throw Error("Station name cannot be empty.");
      save({
        stationNames: {
          ...get().stationNames,
          [`${get().scene}:${id}`]: name.trim().slice(0, 48),
        },
      });
    },
    toggleTemplate(id) {
      const values = get().disabledTemplates;
      save({
        disabledTemplates: values.includes(id)
          ? values.filter((x) => x !== id)
          : [...values, id],
      });
    },
    reset() {
      requireOperator();
      try {
        localStorage.removeItem(KEY);
        set({ ...structuredClone(defaults), storageError: false });
      } catch {
        set({ ...structuredClone(defaults), storageError: true });
      }
    },
  };
});
export const simulatorAdapter: RobotAdapter = {
  getTelemetry() {
    const robot = useWorkspace.getState().robot;
    return {
      position: robot.position,
      battery: robot.battery,
      speed: robot.speed,
    };
  },
  dispatch: (template, scene, ids) => {
    const s = useWorkspace.getState();
    if (s.settings.role === "admin")
      throw Error("Robot controls are available in User mode only.");
    if (scene.id !== s.scene) s.setScene(scene.id);
    s.start(template, ids);
  },
  pause: () => useWorkspace.getState().control("pause"),
  resume: () => useWorkspace.getState().control("resume"),
  cancel: () => useWorkspace.getState().control("cancel"),
  returnToBase: () => useWorkspace.getState().control("return"),
  stop: () => useWorkspace.getState().inject("stop"),
};
