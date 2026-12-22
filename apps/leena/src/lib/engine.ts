export type Point = { x: number; y: number };
export type SceneId = "warehouse" | "hospital" | "lab";
export type Station = Point & { id: string; name: string };
export type Scene = {
  id: SceneId;
  name: string;
  subtitle: string;
  stations: Station[];
  obstacles: (Point & { w: number; h: number })[];
};
export const scenes: Record<SceneId, Scene> = {
  warehouse: {
    id: "warehouse",
    name: "The warehouse",
    subtitle: "Logistics & operations",
    stations: [
      { id: "base", name: "Charging dock", x: 2, y: 14 },
      { id: "receiving", name: "Receiving bay", x: 3, y: 3 },
      { id: "inventory", name: "Inventory aisle", x: 11, y: 3 },
      { id: "dispatch", name: "Dispatch bay", x: 21, y: 13 },
      { id: "inspection", name: "Inspection point", x: 21, y: 3 },
    ],
    obstacles: [
      { x: 6, y: 5, w: 3, h: 6 },
      { x: 11, y: 5, w: 3, h: 6 },
      { x: 16, y: 5, w: 3, h: 6 },
    ],
  },
  hospital: {
    id: "hospital",
    name: "The care wing",
    subtitle: "Healthcare & service",
    stations: [
      { id: "base", name: "Service dock", x: 2, y: 14 },
      { id: "pharmacy", name: "Pharmacy", x: 3, y: 3 },
      { id: "ward", name: "Ward reception", x: 12, y: 3 },
      { id: "supplies", name: "Supply room", x: 21, y: 13 },
      { id: "nursing", name: "Nursing station", x: 21, y: 3 },
    ],
    obstacles: [
      { x: 5, y: 5, w: 5, h: 6 },
      { x: 14, y: 5, w: 6, h: 6 },
    ],
  },
  lab: {
    id: "lab",
    name: "The research studio",
    subtitle: "Exploration & validation",
    stations: [
      { id: "base", name: "Robot dock", x: 2, y: 14 },
      { id: "bench", name: "Test bench", x: 3, y: 3 },
      { id: "calibration", name: "Calibration zone", x: 12, y: 3 },
      { id: "terrain", name: "Terrain course", x: 21, y: 13 },
      { id: "sensor", name: "Sensor station", x: 21, y: 3 },
    ],
    obstacles: [
      { x: 6, y: 6, w: 4, h: 5 },
      { x: 14, y: 6, w: 5, h: 5 },
    ],
  },
};
export const templates = [
  {
    id: "inspection",
    name: "Inspection round",
    description: "A closer look at every checkpoint.",
    icon: "scan",
    duration: "2–4 min",
    category: "Inspection",
  },
  {
    id: "delivery",
    name: "Point-to-point delivery",
    description: "From one station to the next.",
    icon: "package",
    duration: "1–3 min",
    category: "Logistics",
  },
  {
    id: "inventory",
    name: "Inventory observation",
    description: "Observe aisles. Capture findings.",
    icon: "boxes",
    duration: "3–5 min",
    category: "Inventory",
  },
  {
    id: "patrol",
    name: "Facility patrol",
    description: "A little more peace of mind.",
    icon: "shield",
    duration: "3–5 min",
    category: "Facilities",
  },
  {
    id: "mapping",
    name: "Map & explore",
    description: "Make unfamiliar spaces familiar.",
    icon: "map",
    duration: "4–6 min",
    category: "Exploration",
  },
  {
    id: "research",
    name: "Research trial",
    description: "Repeatable routes. Useful evidence.",
    icon: "flask",
    duration: "2–4 min",
    category: "Research",
  },
] as const;
export type TemplateId = (typeof templates)[number]["id"];
export type MissionStatus =
  | "queued"
  | "running"
  | "paused"
  | "blocked"
  | "completed"
  | "cancelled";
export type Fault =
  | "obstacle"
  | "stale-sensor"
  | "low-battery"
  | "connection-loss"
  | "stop";
export type MissionEvent = {
  at: string;
  message: string;
  kind: "info" | "warning" | "success";
};
export type Mission = {
  id: string;
  name: string;
  template: TemplateId;
  scene: SceneId;
  status: MissionStatus;
  route: Point[];
  cursor: number;
  stations: Station[];
  visited: string[];
  elapsed: number;
  distance: number;
  battery: number;
  createdAt: string;
  events: MissionEvent[];
  findings: string[];
};
export const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
export function walkable(scene: Scene, p: Point) {
  return (
    Number.isInteger(p.x) &&
    Number.isInteger(p.y) &&
    p.x >= 1 &&
    p.x <= 23 &&
    p.y >= 1 &&
    p.y <= 15 &&
    !scene.obstacles.some(
      (o) => p.x >= o.x && p.x < o.x + o.w && p.y >= o.y && p.y < o.y + o.h,
    )
  );
}
export function findPath(scene: Scene, start: Point, end: Point): Point[] {
  if (!walkable(scene, start) || !walkable(scene, end))
    throw new Error("Destination is not traversable.");
  const key = (p: Point) => `${p.x},${p.y}`;
  const queue = [start];
  const parents = new Map<string, Point | null>([[key(start), null]]);
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (samePoint(p, end)) {
      const route: Point[] = [];
      let current: Point | null = p;
      while (current) {
        route.unshift(current);
        current = parents.get(key(current)) ?? null;
      }
      return route;
    }
    for (const next of [
      { x: p.x + 1, y: p.y },
      { x: p.x - 1, y: p.y },
      { x: p.x, y: p.y + 1 },
      { x: p.x, y: p.y - 1 },
    ])
      if (walkable(scene, next) && !parents.has(key(next))) {
        parents.set(key(next), p);
        queue.push(next);
      }
  }
  throw new Error("No safe route is available.");
}
const event = (
  message: string,
  kind: MissionEvent["kind"] = "info",
): MissionEvent => ({ at: new Date().toISOString(), message, kind });
export function createMission(
  template: TemplateId,
  scene: Scene,
  destinations: string[],
  origin?: Point,
): Mission {
  if (!templates.some((t) => t.id === template))
    throw new Error("Unknown mission template.");
  const targets = destinations.map((id) => {
    const s = scene.stations.find((s) => s.id === id && s.id !== "base");
    if (!s) throw new Error("Choose a valid destination.");
    return { ...s };
  });
  if (!targets.length) throw new Error("Select at least one checkpoint.");
  const base = scene.stations.find((s) => s.id === "base")!;
  let route: Point[] = [origin ?? { x: base.x, y: base.y }];
  for (const target of [...targets, base])
    route = [
      ...route,
      ...findPath(scene, route[route.length - 1], target).slice(1),
    ];
  return {
    id: crypto.randomUUID(),
    name: templates.find((t) => t.id === template)!.name,
    template,
    scene: scene.id,
    status: "running",
    route,
    cursor: 0,
    stations: targets,
    visited: [],
    elapsed: 0,
    distance: 0,
    battery: 98,
    createdAt: new Date().toISOString(),
    events: [event("Route validated. Mission started.", "success")],
    findings: [],
  };
}
export function tick(m: Mission): Mission {
  if (m.status !== "running") return m;
  const cursor = Math.min(m.cursor + 1, m.route.length - 1);
  const next = {
    ...m,
    cursor,
    elapsed: m.elapsed + 1,
    distance: Number((m.distance + (cursor > m.cursor ? 0.5 : 0)).toFixed(1)),
    battery: Math.max(0, 98 - Math.floor(cursor / 8)),
    events: [...m.events],
    visited: [...m.visited],
    findings: [...m.findings],
  };
  for (const s of m.stations)
    if (samePoint(m.route[cursor], s) && !next.visited.includes(s.id)) {
      next.visited.push(s.id);
      next.events.push(event(`Checkpoint reached: ${s.name}`, "success"));
      const finding: Record<TemplateId, string> = {
        inspection: "Inspection recorded; no anomaly in the demo scene.",
        delivery: "Delivery handoff recorded.",
        inventory:
          "Aisle observation captured; stock count requires a connected vision system.",
        patrol: "Patrol checkpoint clear in the demo scene.",
        mapping: "Traversable area added to the exploration record.",
        research: "Position and route sample recorded.",
      };
      next.findings.push(`${s.name}: ${finding[m.template]}`);
    }
  if (cursor === m.route.length - 1) {
    next.status = "completed";
    next.events.push(event("Returned to base. Mission complete.", "success"));
  }
  return next;
}
export function transition(
  m: Mission,
  action: "pause" | "resume" | "cancel",
  fault: Fault | null,
): Mission {
  if (["completed", "cancelled"].includes(m.status)) return m;
  if (action === "resume" && fault)
    throw new Error("Clear the active fault before resuming.");
  if (action === "pause" && m.status !== "running") return m;
  if (
    action === "resume" &&
    !["paused", "blocked", "queued"].includes(m.status)
  )
    return m;
  return {
    ...m,
    status:
      action === "pause"
        ? "paused"
        : action === "resume"
          ? "running"
          : "cancelled",
    events: [
      ...m.events,
      event(
        `Mission ${action === "pause" ? "paused" : action === "resume" ? "resumed" : "cancelled"} by operator.`,
      ),
    ],
  };
}
export function block(m: Mission, fault: Fault): Mission {
  return ["completed", "cancelled"].includes(m.status)
    ? m
    : {
        ...m,
        status: "blocked",
        events: [
          ...m.events,
          event(`Motion held: ${fault.replaceAll("-", " ")}.`, "warning"),
        ],
      };
}
export function returnToBase(
  m: Mission,
  scene: Scene,
  fault: Fault | null,
): Mission {
  if (fault) throw new Error("Clear the active fault before returning.");
  if (["completed", "cancelled"].includes(m.status))
    throw new Error("This mission is already finished.");
  const route = [
    ...m.route.slice(0, m.cursor + 1),
    ...findPath(scene, m.route[m.cursor], scene.stations[0]).slice(1),
  ];
  return {
    ...m,
    route,
    status: "running",
    events: [...m.events, event("Return to base requested.")],
  };
}
export interface RobotAdapter {
  getTelemetry(): { position: Point; battery: number; speed: number };
  dispatch(template: TemplateId, scene: Scene, destinations: string[]): void;
  pause(): void;
  resume(): void;
  cancel(): void;
  returnToBase(): void;
  stop(): void;
}
