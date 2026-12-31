// The "i" buttons: one small note that says what something is, why it matters and how it helps.
(() => {
  const box = document.createElement("div");
  box.id = "tip"; box.setAttribute("role", "status"); box.hidden = true;
  document.body.append(box);
  let owner = null;
  const close = () => { if (!owner) return; owner.setAttribute("aria-expanded", "false"); owner = null; box.hidden = true; };
  window.tipOpen = () => !!owner;
  function open(button) {
    close();
    owner = button; button.setAttribute("aria-expanded", "true");
    box.replaceChildren(...[["What it is", button.dataset.what], ["Why it matters", button.dataset.why], ["How it helps", button.dataset.how]].filter(([, text]) => text).map(([title, text]) => {
      const p = document.createElement("p"), b = document.createElement("b");
      b.textContent = title; p.append(b, " " + text); return p;
    }));
    box.hidden = false;
    const at = button.getBoundingClientRect(), wide = document.documentElement.clientWidth, w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = Math.max(10, Math.min(wide - w - 10, at.left + at.width / 2 - w / 2)) + "px";
    box.style.top = (at.bottom + 8 + h > innerHeight && at.top - 8 - h > 0 ? at.top - 8 - h : at.bottom + 8) + "px";
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button.i");
    if (b) { if (b === owner) close(); else open(b); } else if (!box.contains(e.target)) close();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  addEventListener("scroll", (e) => { if (!box.contains(e.target)) close(); }, true);
  addEventListener("resize", close); addEventListener("hashchange", close);
})();
