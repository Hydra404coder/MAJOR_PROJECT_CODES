import { downloadCsv } from "./csv.js";
import "./assistant.js";

document.querySelector(".ask").onclick = () =>
  bootstrap.Collapse.getInstance(
    document.getElementById("navbarResponsive"),
  )?.hide();
if (document.getElementById("overview")) {
  await import("./overview.js");
  const legacy = {
    "#prototypes": "/prototypes/",
    "#simulation": "/workspace/",
    "#research": "/research/",
  };
  if (legacy[location.hash]) location.replace(legacy[location.hash]);
}
if (document.getElementById("drawing")) await import("./gallery.js");
if (document.getElementById("delivery")) {
  await import("./workspace.js");
  await import("./operator.js");
}

const links = [...document.querySelectorAll(".switcher a")];
function selectTab() {
  const selected =
    links.find((link) => link.hash === location.hash) || links[0];
  links.forEach((link) => {
    const active = link === selected;
    if (active) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
    document.querySelector(link.hash).hidden = !active;
  });
  document.dispatchEvent(
    new CustomEvent("viewchange", { detail: selected.hash }),
  );
  window.scrollTo({ top: 0, behavior: "instant" });
}
if (links.length) {
  links.forEach(
    (link) =>
      (link.onclick = (e) => {
        e.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, "", link.hash);
        selectTab();
      }),
  );
  window.addEventListener("popstate", selectTab);
  selectTab();
}
for (const button of document.querySelectorAll(".guard button")) {
  button.onclick = () => {
    const expand = button.getAttribute("aria-expanded") !== "true";
    for (const el of document.querySelectorAll(".guard button")) {
      el.setAttribute("aria-expanded", expand && el === button);
      document.getElementById(el.getAttribute("aria-controls")).hidden =
        !expand || el !== button;
    }
  };
}
for (const button of document.querySelectorAll(".export")) {
  button.onclick = () => {
    const article = button.closest("article");
    const rows = [...article.querySelectorAll("tr")].map((row) =>
      [...row.cells].map((cell) => cell.textContent),
    );
    downloadCsv("leena-" + article.id, rows);
  };
}
