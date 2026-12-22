import { downloadCsv } from "./csv.js";
import { routeViewer } from "./routes.js";
routeViewer();
const $ = (id) => document.getElementById(id);
const icon = (id) =>
  '<svg class="icon" aria-hidden="true"><use href="/icons.svg#' +
  id +
  '"/></svg>';
// One path drives both the map and the carrier position. Timing is illustrative.
const line = $("line"),
  zone = $("zone"),
  run = $("run"),
  block = $("block");
let elapsed = 0,
  frame,
  previous,
  state = "ready";
const leg = 7500,
  wait = 1600,
  total = 2 * leg + wait;
const fault = $("fault");
const checks = [
  "The navigation guard checks for obstacles in the projected path (§5.2).",
  "The multiplexer rejects a command older than 0.5 s (§5.1).",
  "Forward motion stops if sensor timestamps differ by more than 30 ms (§5.3).",
  "The final guard checks a roll or pitch limit of 25° (§5.4).",
  "Motion requires a valid external permit (§5.4).",
];
const storageKey = "leena-demo-v1";
let entries = [],
  restoring = true;
function save() {
  try {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({
        entries,
        zone: zone.selectedIndex,
        fault: fault.selectedIndex,
        state,
        elapsed,
      }),
    );
  } catch {}
}
function renderLog() {
  $("events").replaceChildren();
  for (const row of entries.slice(-60).reverse()) {
    const line = document.createElement("div");
    for (const value of row) {
      const cell = document.createElement("span");
      cell.textContent = value;
      line.append(cell);
    }
    $("events").append(line);
  }
  $("export").disabled = !entries.length;
}
function record(message) {
  if (restoring) return;
  entries.push([
    new Date().toLocaleTimeString("en-GB"),
    zone.selectedIndex ? "Zone B" : "Zone A",
    message,
    $("progress").textContent,
  ]);
  renderLog();
  save();
}
$("export").onclick = () =>
  downloadCsv("leena-browser-simulation", [
    ["Local time", "Destination", "Simulation event", "Demo progress"],
    ...entries,
  ]);
function updateFault() {
  $("rule").textContent = checks[fault.selectedIndex];
  block.innerHTML =
    icon(state === "blocked" ? "circle-check" : "construction") +
    (fault.selectedIndex
      ? state === "blocked"
        ? " Clear fault"
        : " Simulate fault"
      : state === "blocked"
        ? " Clear obstacle"
        : " Simulate obstacle");
}
fault.onchange = () => {
  updateFault();
  save();
};
function draw() {
  const returning = elapsed >= leg + wait;
  const ratio = returning
    ? (total - elapsed) / leg
    : Math.min(1, elapsed / leg);
  const distance = ratio * line.getTotalLength();
  const point = line.getPointAtLength(distance);
  const tangent = line.getPointAtLength(distance + (returning ? -1 : 1));
  const angle =
    (Math.atan2(tangent.y - point.y, tangent.x - point.x) * 180) / Math.PI;
  $("carrier").setAttribute(
    "transform",
    "translate(" + point.x + " " + point.y + ") rotate(" + angle + ")",
  );
  $("hazard").setAttribute("cx", point.x);
  $("hazard").setAttribute("cy", point.y);
  const percent = Math.floor((100 * elapsed) / total);
  $("progress").textContent = percent + "%";
  document.querySelector("progress").value = percent;
  const destination = zone.selectedIndex ? "Zone B" : "Zone A";
  const message = {
    ready: "Ready at store",
    paused: "Paused · Resume when ready",
    blocked: "Safety stop · " + fault.value,
    cleared: "Fault clear · Resume when ready",
    done: "Delivered · Back at store",
    moving: returning
      ? "Returning to store"
      : elapsed < leg
        ? "En route to " + destination
        : "Unloading at " + destination,
  }[state];
  if ($("status").textContent !== message) {
    $("status").textContent = message;
    record(message);
  }
}
function tick(time) {
  elapsed = Math.min(total, elapsed + Math.min(100, time - previous));
  previous = time;
  if (elapsed >= total) return transition("done");
  draw();
  frame = requestAnimationFrame(tick);
}
function transition(next) {
  cancelAnimationFrame(frame);
  state = next;
  if (state === "ready") elapsed = 0;
  zone.disabled = !["ready", "done"].includes(state);
  const moving = state === "moving",
    blocked = state === "blocked";
  run.disabled = blocked;
  run.innerHTML =
    icon(moving ? "pause" : "play") +
    ({ ready: " Start delivery", moving: " Pause", done: " Run again" }[
      state
    ] || " Resume");
  block.disabled = !moving && !blocked;
  fault.disabled = blocked;
  updateFault();
  $("delivery").classList.toggle("stopped", blocked);
  $("hazard").setAttribute("visibility", blocked ? "visible" : "hidden");
  draw();
  if (moving) {
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
function setPath() {
  line.setAttribute(
    "d",
    zone.selectedIndex ? "M65 180H220V280H507" : "M65 180H220V98H507",
  );
}
zone.onchange = () => {
  setPath();
  transition("ready");
  record("Delivery point selected");
};
$("reset").onclick = () => transition("ready");
run.onclick = () => {
  if (state === "done") elapsed = 0;
  transition(state === "moving" ? "paused" : "moving");
};
block.onclick = () => transition(state === "blocked" ? "cleared" : "blocked");
try {
  const saved = JSON.parse(sessionStorage.getItem(storageKey));
  if (saved) {
    entries = saved.entries;
    zone.selectedIndex = saved.zone;
    fault.selectedIndex = saved.fault;
    state = saved.state === "moving" ? "paused" : saved.state;
    elapsed = saved.elapsed;
  }
} catch {}
setPath();
transition(state);
restoring = false;
if (!entries.length) record("Ready at store");
else renderLog();
function suspend() {
  if (state === "moving") transition("paused");
  save();
}
document.addEventListener("viewchange", (event) => {
  if (event.detail !== "#delivery") suspend();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) suspend();
});
window.addEventListener("pagehide", suspend);
