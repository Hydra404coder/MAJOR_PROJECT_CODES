export function parseRoute(raw) {
  // The site-control export quotes its numeric columns for spreadsheet readers.
  const [header, ...lines] = raw
    .trim()
    .split(/\r?\n/)
    .map((line) =>
      line
        .split(",")
        .map((cell) => cell.trim().replace(/^"([^"]*)"$/, "$1"))
        .join(","),
    );
  if (header.toLowerCase().replace(/\s/g, "") !== "t,x,y")
    throw Error("Expected a header of t,x,y.");
  if (lines.length < 2 || lines.length > 50000)
    throw Error("Use between 2 and 50,000 samples.");
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    length = 0;
  const points = [];
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const line of lines) {
    const cells = line.split(",").map((s) => s.trim());
    const [t, x, y] = cells.map(Number);
    if (
      cells.length !== 3 ||
      cells.some(
        (s) =>
          !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s) ||
          !Number.isFinite(+s),
      ) ||
      t < 0
    )
      throw Error(
        "Invalid time or coordinate at row " + (points.length + 2) + ".",
      );
    const prev = points.at(-1),
      point = { t, x, y };
    if (prev && prev.t >= t)
      throw Error("Time must increase at row " + (points.length + 2) + ".");
    if (prev) length += distance(point, prev);
    points.push(point);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  if (!Number.isFinite(length)) throw Error("Coordinate range is too large.");
  const width = maxX - minX,
    height = maxY - minY;
  const scale = Math.min(530 / width, 290 / height, Number.MAX_VALUE);
  for (const p of points) {
    p.u = 290 + (p.x - minX - width / 2) * scale;
    p.v = 170 - (p.y - minY - height / 2) * scale;
  }
  return { points, length, gap: distance(points[0], points.at(-1)) };
}
export function routeViewer() {
  const $ = (id) => document.getElementById(id);
  const cursor = $("cursor"),
    scrub = document.querySelector(".scrub");
  const mark = (el, p) => {
    el.setAttribute("cx", p.u);
    el.setAttribute("cy", p.v);
  };
  function visible(show) {
    $("empty").hidden = show;
    $("trace").toggleAttribute("hidden", !show);
    $("measurements").hidden = scrub.hidden = !show;
  }
  $("upload").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    visible(false);
    cursor.oninput = null;
    try {
      if (file.size > 4000000) throw Error("Choose a CSV under 4 MB.");
      const { points, length, gap } = parseRoute(await file.text());
      const coords = points.map((p) => p.u.toFixed(2) + "," + p.v.toFixed(2));
      $("trail").setAttribute("points", coords.join(" "));
      mark($("origin"), points[0]);
      $("length").textContent = length.toFixed(3) + " m";
      $("gap").textContent = gap.toFixed(3) + " m";
      cursor.max = points.length - 1;
      cursor.value = cursor.max;
      cursor.oninput = () => {
        const n = Number(cursor.value),
          p = points[n];
        mark($("location"), p);
        $("travelled").setAttribute("points", coords.slice(0, n + 1).join(" "));
        $("sample").textContent =
          p.t + " s   ·   X " + p.x + " m   ·   Y " + p.y + " m";
      };
      cursor.oninput();
      $("feedback").textContent =
        points.length + " samples loaded. Drag the slider to inspect the path.";
      visible(true);
    } catch (error) {
      $("feedback").textContent = error.message;
    }
  };
}
