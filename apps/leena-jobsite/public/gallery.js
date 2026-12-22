const $ = (id) => document.getElementById(id);
const drawings = [
  [
    [118, "Perspective"],
    [119, "Front"],
    [120, "Rear"],
    [123, "Right side"],
    [124, "Left side"],
    [126, "Top"],
    [125, "Bottom"],
  ],
  [
    [112, "Tracked chassis"],
    [111, "Stress at 800 N"],
    [115, "Displacement at 800 N"],
  ],
];
$("drawing").addEventListener("show.bs.modal", (event) => {
  const model = Number(event.relatedTarget.dataset.model);
  const views = drawings[model];
  $("drawingTitle").textContent = model ? "Tracked base" : "LEENA";
  let index = 0;
  function show(delta) {
    index = (index + delta + views.length) % views.length;
    const [img, label] = views[index];
    $("cad").src = "/" + img + ".png";
    $("cad").alt = label;
    $("view").textContent = label + " · " + (index + 1) + " / " + views.length;
  }
  $("back").onclick = () => show(-1);
  $("forward").onclick = () => show(1);
  show(0);
});
