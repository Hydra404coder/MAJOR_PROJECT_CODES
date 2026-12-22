import { stations, cargo, dist, safe, plan, nearest } from "./world.js";
const clamp = (v, max) => Math.max(-max, Math.min(max, v));
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Simulation {
  constructor() {
    this.reset();
  }
  reset() {
    this.handleOnly = false;
    this.precision = false;
    this.s = {
      x: 0,
      z: 6,
      yaw: 0,
      v: 0,
      w: 0,
      payload: 0,
      dest: "A",
      loaded: false,
      mode: "manual",
      phase: "idle",
      route: [],
      message: "At store · Ready to load",
      transfer: 0,
      delivered: null,
      events: [],
      contact: null,
      distance: 0,
    };
    this.drive = [0, 0];
    this.ttl = 0;
  }
  note(text) {
    const s = this.s;
    if (s.message !== text) {
      s.message = text;
      s.events.unshift([Date.now(), text]);
      s.events.length = Math.min(50, s.events.length);
    }
  }
  halt(mode, msg) {
    Object.assign(this.s, { mode, v: 0, w: 0, contact: null });
    this.drive = [0, 0];
    this.ttl = 0;
    this.note(msg);
  }
  navigate(target) {
    const s = this.s;
    s.route = plan([s.x, s.z], stations[target]);
    if (!s.route.length)
      return this.halt("manual", "Path blocked · Reposition manually");
    s.phase =
      target === "store" ? (s.delivered ? "return" : "pickup") : "deliver";
    this.halt(
      "auto",
      target === "store"
        ? s.delivered
          ? "Returning to store"
          : "Approaching pickup"
        : "Delivering to Zone " + target,
    );
  }
  command(c) {
    const s = this.s;
    if (!c || typeof c !== "object") return;
    if (c.type === "stop")
      return this.halt("stopped", "Emergency stop latched");
    if (s.mode === "stopped") {
      if (c.type === "release")
        this.halt("paused", "Stop released · Resume or take control");
      return;
    }
    if (c.type === "reset") return this.reset();
    if (c.type === "pause" && s.mode !== "paused")
      return this.halt("paused", "Motion paused");
    if (c.type === "resume" && s.mode === "paused") {
      if (["loading", "unloading"].includes(s.phase))
        return this.halt("auto", "Resuming transfer");
      if (s.phase === "idle") return this.halt("manual", "Manual control");
      return this.navigate(s.phase === "deliver" ? s.dest : "store");
    }
    if (["loading", "unloading"].includes(s.phase)) return;
    if (c.type === "manual") {
      this.handleOnly = false;
      s.phase = "idle";
      s.route = [];
      return this.halt("manual", "Manual control");
    }
    if (c.type === "auto" || c.type === "select") {
      if (
        s.mode === "auto" ||
        !["A", "B"].includes(c.dest) ||
        !Number.isInteger(c.payload) ||
        !cargo[c.payload]
      )
        return;
      if (!s.loaded) {
        s.payload = c.payload;
        s.delivered = null;
      }
      s.dest = c.dest;
      if (c.type === "auto") {
        this.handleOnly = false;
        this.navigate(s.loaded ? s.dest : "store");
      }
      return;
    }
    if (s.mode !== "manual") return;
    if (
      c.type === "drive" &&
      [-1, 0, 1].includes(c.forward) &&
      [-1, 0, 1].includes(c.turn)
    ) {
      this.drive = [c.forward, c.turn];
      this.precision = c.precision === true;
      this.renewDrive();
      if (!c.forward) s.v = 0;
      if (!c.turn) s.w = 0;
      if (s.contact && (!c.forward || c.forward !== s.contact.direction)) {
        s.contact = null;
        this.note("Manual control");
      }
    }
    if (c.type === "handle") {
      const target = s.loaded ? s.dest : "store";
      if (dist([s.x, s.z], stations[target]) > 0.85)
        return this.note(
          "Move closer to " + (s.loaded ? "Zone " + target : "the store"),
        );
      if (!s.loaded) s.delivered = null;
      this.navigate(target);
      this.handleOnly = true;
    }
  }
  renewDrive() {
    this.ttl = 0.3;
  }
  manualStep(dt) {
    const s = this.s;
    this.ttl -= dt;
    if (this.ttl <= 0) {
      if (this.drive[0] || this.drive[1])
        this.command({ type: "drive", forward: 0, turn: 0 });
      return;
    }
    const [f, t] = this.drive;
    if (!f && !t) return;
    // Steering always works, even while a translation is blocked.
    s.w += clamp(t * (this.precision ? 0.78 : 1.8) - s.w, dt * 9);
    const yaw = angle(s.yaw + s.w * dt);
    s.yaw = yaw;
    if (!f) {
      this.note("Manual control");
      return;
    }
    const dx = -Math.sin(yaw) * f,
      dz = -Math.cos(yaw) * f;
    // Ease into a stop only if approaching a surface, leaving retreat unobstructed.
    const here = nearest(s.x, s.z);
    const approaching =
      here.gap < 0.65 && dx * (here.x - s.x) + dz * (here.z - s.z) > 0.02;
    const limit = this.precision ? 0.6 : 1.9;
    const target = approaching
      ? Math.min(limit, Math.sqrt(6 * Math.max(here.gap, 0.008)))
      : limit;
    const speed = Math.max(0, s.v * f);
    const step = (speed + clamp(target - speed, dt * 5)) * dt;
    const next = nearest(s.x + dx * step, s.z + dz * step);
    if (next.gap < 0) {
      // Finish the legal part of a step. Otherwise a held key repeatedly
      // starts and stops one acceleration increment short of the boundary.
      let lo = 0,
        hi = step;
      for (let i = 0; i < 10; i++) {
        const d = (lo + hi) / 2;
        if (safe(s.x + dx * d, s.z + dz * d)) lo = d;
        else hi = d;
      }
      s.x += dx * lo;
      s.z += dz * lo;
      s.distance += lo;
      s.v = 0;
      s.contact = { ...next, direction: f };
      this.note(
        "Clearance stop · " +
          next.name +
          " · " +
          (f > 0 ? "Reverse" : "Drive forward") +
          " or turn",
      );
      return;
    }
    s.contact = null;
    this.note("Manual control");
    s.x += dx * step;
    s.z += dz * step;
    s.v = (f * step) / dt;
    s.distance += step;
  }
  step(dt) {
    const s = this.s;
    if (s.mode === "stopped" || s.mode === "paused") return;
    if (s.mode === "manual") {
      this.manualStep(dt);
      return;
    }
    if (["loading", "unloading"].includes(s.phase)) {
      s.transfer = Math.min(1, s.transfer + dt / 1.45);
      if (s.transfer === 1) {
        s.loaded = s.phase === "loading";
        if (!s.loaded) s.delivered = s.dest;
        s.transfer = 0;
        this.note(s.loaded ? "Cargo secured" : "Offloaded at Zone " + s.dest);
        if (this.handleOnly) {
          this.handleOnly = false;
          s.phase = "idle";
          this.halt(
            "manual",
            s.loaded
              ? "Loaded · Drive to Zone " + s.dest
              : "Offloaded at Zone " + s.dest,
          );
        } else this.navigate(s.loaded ? s.dest : "store");
      }
      return;
    }
    const p = s.route[0],
      d = p ? dist([s.x, s.z], p) : 0;
    const target = p && d > 0.001 ? Math.atan2(s.x - p[0], s.z - p[1]) : 0;
    const delta = angle(target - s.yaw);
    s.w = clamp(delta / dt, 2.15);
    s.yaw = angle(s.yaw + s.w * dt);
    if (Math.abs(delta) > 0.001) {
      s.v = 0;
      return;
    }
    if (p && d > 0.001) {
      s.v = Math.min(s.v + dt * 4, 2.45, Math.sqrt(7 * d), d / dt);
      const step = s.v * dt;
      const x = s.x + ((p[0] - s.x) * step) / d,
        z = s.z + ((p[1] - s.z) * step) / d;
      if (!safe(x, z))
        return this.halt("paused", "Clearance stop · Take control");
      s.x = x;
      s.z = z;
      s.distance += step;
      if (d - step < 0.001) {
        s.route.shift();
        s.v = 0;
      }
      return;
    }
    s.route = [];
    s.v = s.w = 0;
    if (s.phase === "return") {
      s.phase = "idle";
      this.halt("manual", "Delivery complete · Back at store");
      return;
    }
    s.phase = s.loaded ? "unloading" : "loading";
    this.note(s.loaded ? "Offloading at Zone " + s.dest : "Loading at store");
  }
}
