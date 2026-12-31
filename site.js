// Screenshot zoom and the area filter on the home page.
const zoom = document.getElementById("zoom");
document.querySelectorAll("[data-zoom]").forEach(b => b.addEventListener("click", () => {
  const img = zoom.querySelector("img");
  img.src = b.dataset.zoom;
  img.alt = b.querySelector("img").alt;
  zoom.showModal();
}));
zoom.addEventListener("click", e => { if (e.target === zoom) zoom.close(); });
const buttons = document.querySelectorAll("[data-filter]");
buttons.forEach(b => b.addEventListener("click", () => {
  buttons.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  document.querySelectorAll(".card").forEach(c => { c.hidden = !!b.dataset.filter && c.dataset.kind !== b.dataset.filter; });
}));
// a link such as experience.html#Data-platforms opens with that area selected
const area = decodeURIComponent(location.hash.slice(1)).replaceAll("-", " ");
buttons.forEach(b => { if (area && b.dataset.filter === area) b.click(); });
// the current project's tab is always in view, also on a phone
const tab = document.querySelector(".switch .on"), tabs = tab?.parentElement;
if (tab) tabs.scrollLeft = tab.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2;
// a link to a folded part opens it
const unfold = () => { const d = document.getElementById(location.hash.slice(1)); if (d && d.tagName === "DETAILS") { d.open = true; d.scrollIntoView(); } };
addEventListener("hashchange", unfold); unfold();
