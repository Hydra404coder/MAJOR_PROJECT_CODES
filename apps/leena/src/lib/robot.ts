import { findPath, type Point, type Scene } from "./engine";
export type RobotMode =
  | "idle"
  | "manual"
  | "mission"
  | "returning"
  | "charging";
export type RobotState = {
  position: Point;
  heading: number;
  battery: number;
  mode: RobotMode;
  speed: number;
  distance: number;
  autoCharge: boolean;
  route: Point[];
  routeIndex: number;
  dockProgress: number;
  command: { forward: number; turn: number; until: number };
  notice: string;
};
export const initialRobot: RobotState = {
  position: { x: 2, y: 14 },
  heading: 0,
  battery: 98,
  mode: "idle",
  speed: 0,
  distance: 0,
  autoCharge: true,
  route: [],
  routeIndex: 0,
  dockProgress: 0,
  command: { forward: 0, turn: 0, until: 0 },
  notice: "Ready for your next journey.",
};
export function clearCommand(robot: RobotState): RobotState {
  return { ...robot, speed: 0, command: { forward: 0, turn: 0, until: 0 } };
}
export function safePosition(scene: Scene, point: Point) {
  return (
    point.x >= 1 &&
    point.x <= 23 &&
    point.y >= 1 &&
    point.y <= 15 &&
    !scene.obstacles.some(
      (o) =>
        point.x >= o.x - 0.5 &&
        point.x <= o.x + o.w - 0.5 &&
        point.y >= o.y - 0.5 &&
        point.y <= o.y + o.h - 0.5,
    )
  );
}
export function gridPosition(scene: Scene, p: Point): Point {
  const candidates: Point[] = [];
  for (let y = 1; y <= 15; y++)
    for (let x = 1; x <= 23; x++)
      if (safePosition(scene, { x, y })) candidates.push({ x, y });
  return candidates.sort(
    (a, b) =>
      Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
  )[0];
}
export function dockRobot(robot: RobotState, scene: Scene): RobotState {
  const origin = gridPosition(scene, robot.position);
  return {
    ...clearCommand(robot),
    position: origin,
    mode: "returning",
    route: findPath(scene, origin, scene.stations[0]),
    routeIndex: 0,
    dockProgress: 0,
    notice: "Returning to the charging dock.",
  };
}
export function stepRobot(
  robot: RobotState,
  scene: Scene,
  fault: boolean,
  now: number,
  dt = 0.1,
): RobotState {
  if (fault)
    return robot.speed || robot.command.forward || robot.command.turn
      ? clearCommand(robot)
      : robot;
  if (robot.battery <= 0 && robot.mode !== "charging")
    return {
      ...clearCommand(robot),
      notice: "Battery depleted. Dock assistance required.",
    };
  if (robot.mode === "charging") {
    const battery = Math.min(100, robot.battery + dt * 0.75);
    return {
      ...clearCommand(robot),
      battery,
      mode: battery >= 100 ? "idle" : "charging",
      notice:
        battery >= 100
          ? "Fully charged. Ready to explore."
          : "Dock connected. Replenishing battery.",
    };
  }
  if (robot.mode === "returning") {
    const next = robot.route[robot.routeIndex + 1];
    if (!next) {
      const progress = Math.min(1, robot.dockProgress + dt / 2);
      return {
        ...robot,
        speed: 0,
        dockProgress: progress,
        heading: progress >= 1 ? 0 : robot.heading,
        mode: progress >= 1 ? "charging" : "returning",
        notice:
          progress >= 1
            ? "Dock connected. Charging started."
            : "Aligning with the charging contacts.",
      };
    }
    const dx = next.x - robot.position.x,
      dy = next.y - robot.position.y,
      length = Math.hypot(dx, dy),
      amount = Math.min(length, dt * 1.2);
    return {
      ...robot,
      position:
        length <= amount
          ? next
          : {
              x: robot.position.x + (dx / length) * amount,
              y: robot.position.y + (dy / length) * amount,
            },
      heading: Math.atan2(dx, -dy),
      routeIndex: length <= amount ? robot.routeIndex + 1 : robot.routeIndex,
      speed: 0.6,
      distance: robot.distance + amount * 0.5,
      battery: Math.max(0, robot.battery - dt * 0.025),
    };
  }
  if (robot.mode !== "manual") return robot;
  if (robot.command.until < now || robot.battery <= 0)
    return robot.speed ? clearCommand(robot) : robot;
  const heading = robot.heading + robot.command.turn * dt * 1.7,
    speed = robot.command.forward * 0.65;
  const next = {
    x: robot.position.x + Math.sin(heading) * speed * dt * 2,
    y: robot.position.y - Math.cos(heading) * speed * dt * 2,
  };
  const safe = safePosition(scene, next);
  return {
    ...robot,
    heading,
    position: safe ? next : robot.position,
    speed: safe ? speed : 0,
    distance: robot.distance + (safe ? Math.abs(speed) * dt : 0),
    battery: Math.max(
      0,
      robot.battery -
        (Math.abs(speed) + Math.abs(robot.command.turn) * 0.2) * dt * 0.06,
    ),
    notice: safe
      ? "Manual control active. Release to stop."
      : "Clearance guard: obstacle or boundary ahead.",
  };
}
