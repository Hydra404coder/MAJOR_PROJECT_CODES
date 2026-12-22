import { z } from "zod";
import { initialRobot } from "./robot";
const robotSchema = z.object({
  position: z.object({
    x: z.number().min(1).max(23),
    y: z.number().min(1).max(15),
  }),
  heading: z.number(),
  battery: z.number().min(0).max(100),
  mode: z.enum(["idle", "manual", "mission", "returning", "charging"]),
  speed: z.number(),
  distance: z.number().nonnegative(),
  autoCharge: z.boolean(),
  route: z
    .array(
      z.object({ x: z.number().min(1).max(23), y: z.number().min(1).max(15) }),
    )
    .max(5000),
  routeIndex: z.number().int().nonnegative(),
  dockProgress: z.number().min(0).max(1),
  command: z.object({
    forward: z.number(),
    turn: z.number(),
    until: z.number(),
  }),
  notice: z.string().max(200),
});
const point = z.object({
  x: z.number().int().min(1).max(23),
  y: z.number().int().min(1).max(15),
});
const station = point.extend({
  id: z.string().max(60),
  name: z.string().max(48),
});
export const savedWorkspace = z.object({
  version: z.literal(1),
  robot: robotSchema.default(initialRobot),
  scene: z.enum(["warehouse", "hospital", "lab"]),
  fault: z
    .enum([
      "obstacle",
      "stale-sensor",
      "low-battery",
      "connection-loss",
      "stop",
    ])
    .nullable(),
  settings: z.object({
    language: z.enum(["en-IN", "hi-IN", "kn-IN"]),
    audio: z.boolean(),
    robotName: z.string().max(32),
    role: z.enum(["user", "admin"]).default("user"),
  }),
  stationNames: z.record(z.string().max(80), z.string().max(48)),
  disabledTemplates: z
    .array(
      z.enum([
        "inspection",
        "delivery",
        "inventory",
        "patrol",
        "mapping",
        "research",
      ]),
    )
    .max(6),
  missions: z
    .array(
      z
        .object({
          id: z.string().max(100),
          name: z.string().max(100),
          template: z.enum([
            "inspection",
            "delivery",
            "inventory",
            "patrol",
            "mapping",
            "research",
          ]),
          scene: z.enum(["warehouse", "hospital", "lab"]),
          status: z.enum([
            "queued",
            "running",
            "paused",
            "blocked",
            "completed",
            "cancelled",
          ]),
          route: z.array(point).min(1).max(5000),
          cursor: z.number().int().nonnegative(),
          stations: z.array(station).max(10),
          visited: z.array(z.string().max(60)).max(10),
          elapsed: z.number().int().nonnegative(),
          distance: z.number().nonnegative(),
          battery: z.number().min(0).max(100),
          createdAt: z.iso.datetime(),
          events: z
            .array(
              z.object({
                at: z.iso.datetime(),
                message: z.string().max(500),
                kind: z.enum(["info", "warning", "success"]),
              }),
            )
            .max(10000),
          findings: z.array(z.string().max(1000)).max(20),
        })
        .refine((m) => m.cursor < m.route.length, "Invalid route cursor"),
    )
    .max(100),
});
