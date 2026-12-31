// Google Analytics, loaded only after the visitor allows it. Off while ID is empty.
(() => {
  const ID = "G-KC3T972NBP";
  const HOME = "/northgate-portfolio/";
  if (!ID || location.hostname !== "ayj22.github.io") return; // previews and copies are not counted
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* asked again next time */ } } };
  if (store.get("mine") || navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
  let loaded = false;

  function start() {
    window["ga-disable-" + ID] = false;
    if (loaded) return;
    loaded = true;
    // A resume link's code must never reach Google: take it out of the address first (visits.js has already read it).
    if (location.search) history.replaceState(history.state, "", location.pathname + location.hash);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    // "set" comes first: Google's own start-up ignores settings given only to "config"
    gtag("set", { page_referrer: document.referrer.split("?")[0], cookie_path: HOME, cookie_expires: 180 * 86400 });
    gtag("js", new Date());
    gtag("config", ID);
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
    document.head.append(s);
  }
  function stop() {
    window["ga-disable-" + ID] = true;
    for (const c of document.cookie.split(";")) {
      const name = c.split("=")[0].trim();
      if (name.startsWith("_ga")) for (const path of [HOME, "/"]) for (const domain of ["", `; domain=${location.hostname}`]) document.cookie = `${name}=; path=${path}${domain}; max-age=0`;
    }
  }
  function ask() {
    if (document.getElementById("consent")) return;
    const box = document.createElement("section");
    box.id = "consent";
    box.setAttribute("aria-label", "Cookie choice");
    box.innerHTML = `<p><b>May this site use Google Analytics?</b> Its cookies show me visitors' city and device. If you are signed in to Google with ad personalization on, Google also adds your age group, gender and interests to my totals. I never see who you are. <a href="privacy.html">Details and opting out</a></p>
      <div><button type="button" data-say="no">No thanks</button><button type="button" data-say="yes">Allow</button></div>`;
    box.addEventListener("click", e => {
      const say = e.target.dataset.say;
      if (!say) return;
      store.set("analytics-2", say);
      say === "yes" ? start() : stop();
      box.remove();
    });
    document.body.append(box);
  }
  const css = document.createElement("style");
  css.textContent = `#consent{position:fixed;z-index:40;left:16px;bottom:16px;width:min(400px,calc(100vw - 32px));background:#140e0c;color:#fff;border:1px solid #5b5552;border-radius:14px;padding:14px 16px;font-size:14px;line-height:1.45;box-shadow:0 10px 30px #0005}
#consent p{margin:0 0 12px}#consent a{color:#ff8a66}#consent div{display:flex;gap:10px}
#consent button{flex:1;min-height:42px;border:0;border-radius:9px;background:#fff;color:#140e0c;font:600 14px "Instrument Sans",system-ui,sans-serif;cursor:pointer}
#cookies{background:none;border:0;padding:6px 0;font:inherit;font-size:14px;color:inherit;text-decoration:underline;cursor:pointer;text-align:left}.shell>#cookies{margin:0 24px 16px}`;
  document.head.append(css);
  const change = document.createElement("button");
  change.type = "button"; change.id = "cookies"; change.textContent = "Cookie choice";
  change.addEventListener("click", ask);
  (document.querySelector("footer .wrap") || document.querySelector(".shell") || document.body).append(" ", change);
  // "-2": people who answered the earlier, shorter question are asked again
  const said = store.get("analytics-2");
  said === "yes" ? start() : said === "no" ? stop() : ask();
})();
