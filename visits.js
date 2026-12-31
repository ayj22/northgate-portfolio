// Counts visits for the site owner: which resume link was used, pages seen and time spent.
// No names, no cookies, no IP address. Off when ENDPOINT is empty or the browser asks not to be tracked.
(() => {
  const ENDPOINT = "https://script.google.com/macros/s/AKfycbwzt7kMSNT3PTbRzLESOj40Ybe0MMImtYcrG0Wvrz9Ik0_ne_ZJwaVUYemZZfVleUwlEA/exec";
  const query = new URLSearchParams(location.search);
  if (query.get("mine") === "1") localStorage.setItem("mine", "1"); // the owner's own browser is not counted
  if (query.get("mine") === "0") localStorage.removeItem("mine");
  if (location.hostname !== "ayj22.github.io") return; // previews and copies are not counted
  if (!ENDPOINT || localStorage.getItem("mine") || navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
  const asked = query.get("r") || "";
  if (/^[a-z0-9]{4,12}$/.test(asked)) sessionStorage.setItem("code", asked);
  let visit = sessionStorage.getItem("visit"), from = "";
  if (!visit) {
    visit = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join("");
    sessionStorage.setItem("visit", visit);
    try { from = new URL(document.referrer).hostname; } catch { /* opened directly */ }
  }
  const send = (what, page, seconds = 0) => navigator.sendBeacon(ENDPOINT, JSON.stringify({
    visit, code: sessionStorage.getItem("code") || "", what, page: what === "click" ? page : "new site: " + page, seconds, from, // told apart from the first site
    device: matchMedia("(pointer: coarse)").matches ? "phone" : "computer",
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone }));
  const page = () => {
    const file = location.pathname.split("/").pop().replace(".html", "") || "index";
    return file === "demo" ? "demo " + (location.hash.slice(1) || "hub") : file === "index" ? "home" : file;
  };
  let since = document.hidden ? 0 : Date.now();
  const pause = () => { // time counts only while the page is in view
    if (since && Date.now() - since >= 1000) send("leave", page(), Math.round((Date.now() - since) / 1000));
    since = 0;
  };
  send("open", page());
  addEventListener("hashchange", () => { if (page().startsWith("demo")) send("open", page()); });
  document.addEventListener("visibilitychange", () => document.hidden ? pause() : (since = since || Date.now()));
  addEventListener("pagehide", pause);
  addEventListener("pageshow", e => { if (e.persisted) since = Date.now(); });
  document.addEventListener("click", e => {
    const link = e.target.closest && e.target.closest("a[href]");
    if (link && link.host && link.host !== location.host) send("click", link.host + link.pathname.replace(/\/$/, ""));
  });
})();
