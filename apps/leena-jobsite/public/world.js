// Geometry is in virtual metres. The swept track envelope allows in-place turns.
export const stations = { store: [0, 6], A: [-6, -5], B: [6, -5] };
export const cargo = ["Tool cases", "Brick pallet", "Pipe bundle"];
export const radius = 1.11;
export const limit = [10, 8];
export const obstacles = [
  [0, -0.4, 3.28, 2.42, "blocks"],
  [-6, 2.9, 3.19, 1.7, "pipes"],
  [6, 2.6, 2.1, 1.96, "bricks"],
  [-9, -2, 1, 1, "column"],
  [9, -1, 1, 1, "column"],
  [0, -6.5, 1.3, 1.3, "column"],
  [-9, 6, 1.2, 1.2, "column"],
  [9, 6, 1.2, 1.2, "column"],
  [-3.9, -5, 1.4, 1.6, "dock"],
  [8.1, -5, 1.4, 1.6, "dock"],
  [2.1, 6, 1.4, 1.6, "dock"],
];
export const cones = [
  [-1.25, 1.08],
  [1.25, 1.08],
  [-1.25, -1.9],
  [1.25, -1.9],
  [4.62, 3.42],
  [-4.1, 3.55],
];
export const solids = [
  ...obstacles,
  ...cones.map(([x, z]) => [x, z, 0.37, 0.37, "cone"]),
];
const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const rects = solids.map(([x, z, w, h, name]) => ({
  l: x - w / 2,
  r: x + w / 2,
  t: z - h / 2,
  b: z + h / 2,
  name,
}));
export function nearest(x, z) {
  const side = limit[0] - Math.abs(x) < limit[1] - Math.abs(z);
  let contact = {
    x: side ? Math.sign(x) * (limit[0] + radius) : x,
    z: side ? z : Math.sign(z) * (limit[1] + radius),
    gap: Math.min(limit[0] - Math.abs(x), limit[1] - Math.abs(z)),
    name: "site boundary",
  };
  for (const r of rects) {
    const u = clamp(x, r.l, r.r),
      v = clamp(z, r.t, r.b);
    const gap = Math.hypot(x - u, z - v) - radius;
    if (gap < contact.gap) contact = { x: u, z: v, gap, name: r.name };
  }
  return contact;
}
export function safe(x, z) {
  return nearest(x, z).gap >= 0;
}
// The forbidden region is an expanded rectangle with circular corners.
// Test the two central strips and the distance from the segment to each corner.
function clear([x, z], [u, v]) {
  const dx = u - x,
    dz = v - z,
    len2 = dx * dx + dz * dz;
  if (!len2) return safe(x, z);
  function crosses(l, r, t, b) {
    let lo = 0,
      hi = 1;
    if (dx === 0) {
      if (x < l || x > r) return false;
    } else {
      lo = Math.max(lo, ((dx > 0 ? l : r) - x) / dx);
      hi = Math.min(hi, ((dx > 0 ? r : l) - x) / dx);
    }
    if (dz === 0) {
      if (z < t || z > b) return false;
    } else {
      lo = Math.max(lo, ((dz > 0 ? t : b) - z) / dz);
      hi = Math.min(hi, ((dz > 0 ? b : t) - z) / dz);
    }
    return lo <= hi;
  }
  for (const { l, r, t, b } of rects) {
    if (
      Math.max(x, u) < l - radius ||
      Math.min(x, u) > r + radius ||
      Math.max(z, v) < t - radius ||
      Math.min(z, v) > b + radius
    )
      continue;
    if (
      crosses(l - radius, r + radius, t, b) ||
      crosses(l, r, t - radius, b + radius)
    )
      return false;
    for (const a of [l, r])
      for (const c of [t, b]) {
        const k = clamp(((a - x) * dx + (c - z) * dz) / len2, 0, 1);
        if ((x + k * dx - a) ** 2 + (z + k * dz - c) ** 2 < radius ** 2)
          return false;
      }
  }
  return true;
}
const corners = rects
  .flatMap(({ l, r, t, b }) =>
    [l, r].flatMap((x) =>
      [t, b].flatMap((z) =>
        [
          [1.23, 1.23],
          [0.89, 0.89],
          [1.22, 0.22],
          [0.22, 1.22],
        ].map(([a, c]) => [x + (x === l ? -a : a), z + (z === t ? -c : c)]),
      ),
    ),
  )
  .filter((p) => safe(...p));
// Cache static visibility edges. Only start/end connections change on takeover.
let graph;
function edges() {
  if (graph) return graph;
  graph = corners.map(() => []);
  corners.forEach((p, i) => {
    for (let j = 0; j < i; j++) {
      const q = corners[j];
      if (clear(p, q)) {
        const w = dist(p, q);
        graph[i].push([j, w]);
        graph[j].push([i, w]);
      }
    }
  });
  return graph;
}
export function plan(start, end) {
  if (!safe(...start) || !safe(...end)) return [];
  if (clear(start, end)) return [end];
  const list = edges(),
    cost = corners.map((p) => (clear(start, p) ? dist(start, p) : Infinity));
  const prev = [],
    visited = new Set();
  let best = Infinity,
    last = -1;
  while (true) {
    let k = -1;
    for (let i = 0; i < cost.length; i++)
      if (!visited.has(i) && cost[i] < (k === -1 ? best : cost[k])) k = i;
    if (k < 0) break;
    visited.add(k);
    const finish = cost[k] + dist(corners[k], end);
    if (finish < best && clear(corners[k], end)) {
      last = k;
      best = finish;
    }
    for (const [i, w] of list[k])
      if (cost[k] + w < cost[i]) {
        prev[i] = k;
        cost[i] = cost[k] + w;
      }
  }
  if (last === -1) return [];
  const path = [end];
  for (let i = last; i !== undefined; i = prev[i]) path.unshift(corners[i]);
  return path;
}
