const $ = (id) => document.getElementById(id);
const intro = $("caption").textContent;
function switchRobot() {
  const second = $("overview").classList.toggle("second");
  $("subject").textContent = second ? "LEENA" : "Tracked base";
  $("caption").textContent = second
    ? "An inspection robot concept with a raised sensor head for observing work zones."
    : intro;
  $("current").textContent = second ? "02" : "01";
}
$("prev").onclick = $("next").onclick = switchRobot;
