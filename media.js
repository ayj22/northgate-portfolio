// Ad Results Checker: tests with shoppers held back from ads, and store tests, that fill up while the clock runs. Counts are drawn at full size.
// It keeps its own random numbers, so the other modules behave exactly as before. All brands and figures are invented.
"use strict";
const MEDIA = (() => {
  const NAME = "Ad Results Checker", SCREENS = "Screens in stores", Z = 1.6449, LIMIT = 0.25, CAMPAIGNS = 6, RUN = 260, CURVE = 0.7, PER_STEP = 1500;
  const BRANDS = { "Running brand": 118, "Outdoor brand": 142, "Kids brand": 64, "Comfort brand": 96 };
  // [share that buys anyway, extra share the ads add, extra sales per $1 to aim for, share of buyers the ad report credits]
  const ADS = { "Search ads on our site": [0.06, 0.0030, 1.5, 0.2], "Banners on our site": [0.06, 0.0040, 2.5, 0.075], "Social media ads": [0.05, 0.0050, 3.2, 0.13], "Streaming TV ads": [0.045, 0.0042, 1.9, 0.05] };
  const NO_TEST = "Comfort brand|Social media ads", BAD = "Running brand|Streaming TV ads", SAYS = {
    Proven: "A test shows the ads caused these sales.", "Not proven": "The test cannot yet rule out no effect.", Estimated: "Worked out from tests of the same channel elsewhere. Not proven for this brand." };
  const lc = (c) => c.toLowerCase().replace(" tv", " TV"), id = (c) => c.toLowerCase().replace(/[^a-z]/g, "_"), sum = (a) => a.reduce((x, y) => x + y, 0);
  const keys = () => Object.keys(BRANDS).flatMap((b) => Object.keys(ADS).map((c) => `${b}|${c}`));
  const roll = () => ((S.media.seed = (S.media.seed * 48271) % 2147483647) / 2147483647);
  const group = () => ({ n: 0, buyers: 0, sales: 0, squares: 0 });
  const empty = () => ({ ads: group(), held: group(), planned: 0, noise: 0, spend: 0, rules: { "Last ad seen": 0, "Equal split": 0, "Any ad seen": 0 } });

  /* ---------- live data ---------- */
  function start(seed = 90210) {
    S.media = { seed, share: 0.25, weeks: 8, test: "", client: false, released: {}, plan: {}, size: {}, cells: {}, truth: {}, stores: {}, bad: false };
    for (const k of keys()) {
      const [, add, aim] = ADS[k.split("|")[1]], effect = add * (0.75 + 0.5 * roll());
      S.media.truth[k] = { effect, cost: (effect * BRANDS[k.split("|")[0]]) / (aim * (0.75 + 0.5 * roll())) };
      S.media.cells[k] = empty(); S.media.size[k] = 1;
    }
    for (const b of Object.keys(BRANDS).filter((x) => x !== "Kids brand")) {       // 40 store pairs, one of each pair with screens
      const lift = 0.04 + 0.05 * roll(), bell = () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());
      const pairs = Array.from({ length: 40 }, () => Math.log(1 + lift) + 0.05 * bell()), base = 40 * BRANDS[b] * 190;
      S.media.stores[b] = { lift, pairs, base, spend: Math.round((base * lift) / (1.2 + 0.9 * roll())) };
    }
  }
  function shoppers(k, steps) {
    const [brand, channel] = k.split("|"), [usual, , , last] = ADS[channel], cell = S.media.cells[k], { effect, cost } = S.media.truth[k], price = BRANDS[brand], share = k === NO_TEST ? 0 : S.media.share;
    const n = Math.round(PER_STEP * steps * S.media.size[k]), heldPlan = outOf(n, share), adsN = n - heldPlan;
    const take = (g, people, p) => { if (!people) return 0; const buyers = outOf(people, p), sales = buyers * price * (1 + 0.17 * bell() / Math.sqrt(Math.max(1, buyers))); g.n += people; g.buyers += buyers; g.sales += sales; g.squares += buyers * price * price * 1.03; return sales; };
    // a faulty log loses shoppers who were held back and bought nothing
    const quiet = S.media.bad && k === BAD ? Math.round(heldPlan * (1 - usual) * 0.05) : 0;
    take(cell.held, heldPlan, usual); cell.held.n -= quiet;
    const sales = take(cell.ads, adsN, usual + effect);
    cell.planned += n * share; cell.noise += n * share * (1 - share); cell.spend += adsN * cost;
    cell.rules["Any ad seen"] += sales * last * 1.7; cell.rules["Equal split"] += sales * last * 0.62; cell.rules["Last ad seen"] += sales * last;
  }
  function step(quiet) { keys().forEach((k) => shoppers(k, 1)); if (!quiet) watch(); }
  function watch() {
    const r = results().find((x) => x.failed);
    if (r) alertOnce("media-log", `The ${lc(r.channel)} test for ${r.brand} failed a check. Its result is not used.`, "media");
  }

  /* ---------- measurement ---------- */
  function read(k) {
    const { ads, held, planned, noise } = S.media.cells[k], mean = (g) => g.sales / g.n, spread = (g) => (g.squares - g.sales ** 2 / g.n) / (g.n - 1);
    if (held.n < 50 || ads.n < 50) return null;                  // totals for fewer than 50 shoppers are never shown
    const off = Math.abs(held.n - planned) / Math.sqrt(noise);
    return { gap: mean(ads) - mean(held), se: Math.sqrt(spread(ads) / ads.n + spread(held) / held.n), spread: (spread(ads) + spread(held)) / 2,
      checks: [["Group sizes match the plan", off < 3.29, `${num(held.n)} shoppers held back, ${num(planned)} planned`], ["Enough buyers", Math.min(ads.buyers, held.buyers) >= 100, `${num(Math.min(ads.buyers, held.buyers))} buyers in the smaller group`]] };
  }
  const chance = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); return 2 * 0.3989423 * Math.exp((-z * z) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); };
  function results() {
    const list = keys().map((k) => {
      const [brand, channel] = k.split("|"), cell = S.media.cells[k], t = read(k), good = t && t.checks.every((c) => c[1]);
      const r = { k, brand, channel, spend: cell.spend, claimed: cell.rules["Last ad seen"], checks: t ? t.checks : [], failed: !!t && !t.checks[0][1], extra: 0, se: 0, status: "Estimated", source: "" };
      return good ? { ...r, extra: t.gap * cell.ads.n, se: t.se * cell.ads.n, status: "Proven", source: "Test with shoppers held back", p: chance(t.gap / t.se) } : r;
    });
    const tested = list.filter((r) => r.status === "Proven");
    for (const r of list.filter((x) => x.status !== "Proven")) { // borrow from other brands' tests of the same channel
      const near = tested.filter((x) => x.channel === r.channel), rate = near.map((x) => x.extra / x.claimed), w = near.map((x) => (x.claimed / x.se) ** 2);
      const all = sum(w), fixed = sum(rate.map((v, i) => v * w[i])) / all, between = Math.max(0, (sum(rate.map((v, i) => w[i] * (v - fixed) ** 2)) - (near.length - 1)) / (all - sum(w.map((v) => v * v)) / all));
      const w2 = w.map((v) => 1 / (1 / v + between)), few = near.length > 2 ? 1.78 : 3.84;      // Student t against the normal, for so few brands
      r.extra = (r.claimed * sum(rate.map((v, i) => v * w2[i]))) / sum(w2); r.se = r.claimed * few * Math.sqrt(between + 1 / sum(w2));
      r.source = `${near.length} other brands' tests` + (r.failed ? " (own test failed a check)" : "");
    }
    for (const [brand, s] of Object.entries(S.media.stores)) {
      const m = average(s.pairs), sd = Math.sqrt(sum(s.pairs.map((v) => (v - m) ** 2)) / 39), se = sd / Math.sqrt(40);
      list.push({ k: `${brand}|${SCREENS}`, brand, channel: SCREENS, spend: s.spend, claimed: null, checks: [["Enough store pairs", true, "40 matched pairs"]], failed: false, extra: s.base * (1 - Math.exp(-m)), se: s.base * Math.exp(-m) * se, status: "Proven", source: "Test in similar stores", p: chance(m / se) });
    }
    // many tests are read at once, so "Proven" keeps false claims near 1 in 10 (Benjamini-Hochberg)
    const order = list.filter((r) => r.status === "Proven").sort((a, b) => a.p - b.p);
    let passed = 0;
    order.forEach((r, i) => { if (r.p <= (0.1 * (i + 1)) / order.length) passed = i + 1; });
    order.forEach((r, i) => { if (i >= passed || r.extra <= 0) r.status = "Not proven"; });
    return list.map((r) => ({ ...r, low: r.extra - Z * r.se, high: r.extra + Z * r.se, rate: r.extra / r.spend }));
  }
  const brandNow = () => (BRANDS[S.subject.media] ? S.subject.media : "Running brand");
  const mine = (brand) => results().filter((r) => r.brand === brand).sort((a, b) => b.extra - a.extra);
  const together = (list) => { const e = sum(list.map((r) => r.extra)), se = Math.sqrt(sum(list.map((r) => r.se ** 2))); return [e, e - Z * se, e + Z * se]; };

  /* ---------- budget decision ---------- */
  function move(now, rate) {                                     // small steps from the channel where the next dollar earns least to the one where it earns most
    const out = { ...now }, names = Object.keys(rate), total = sum(Object.values(now)), next = (c) => rate[c] * (out[c] / now[c]) ** (CURVE - 1);
    const start0 = (c) => now[c] / (S.media.plan.sizes?.[c] || 1), floor = (c) => start0(c) * (1 - LIMIT), roof = (c) => start0(c) * (1 + LIMIT);
    for (let i = 0; i < 1500; i++) {
      const gives = names.filter((c) => out[c] - floor(c) > 1), takes = names.filter((c) => roof(c) - out[c] > 1);
      if (!gives.length || !takes.length) break;
      const from = gives.reduce((a, c) => (next(c) < next(a) ? c : a)), to = takes.reduce((a, c) => (next(c) > next(a) ? c : a));
      if (next(to) <= next(from) * 1.02) break;
      const amount = Math.min(total * 0.002, out[from] - floor(from), roof(to) - out[to]);
      out[from] -= amount; out[to] += amount;
    }
    return out;
  }
  function decision(pick) {
    const brand = BRANDS[pick] ? pick : "Running brand", list = mine(brand), size = (r) => S.media.size[r.k] ?? S.media.size[r.k + "+"] ?? 1;
    const now = Object.fromEntries(list.map((r) => [r.channel, r.channel === SCREENS ? r.spend * size(r) : S.media.truth[r.k].cost * PER_STEP * RUN * 0.75 * size(r)]));
    const rate = Object.fromEntries(list.map((r) => [r.channel, Math.max(0.05, r.rate)])), claimed = Object.fromEntries(list.filter((r) => r.claimed !== null).map((r) => [r.channel, r.claimed / r.spend]));
    S.media.plan.sizes = Object.fromEntries(list.map((r) => [r.channel, size(r)]));
    const tests = move(now, rate), report = { ...now, ...move(Object.fromEntries(Object.keys(claimed).map((c) => [c, now[c]])), claimed) }, half = Object.fromEntries(Object.keys(now).map((c) => [c, (now[c] + tests[c]) / 2]));
    const words = (s) => Object.keys(now).filter((c) => Math.abs(s[c] / now[c] - 1) >= 0.01).sort((a, b) => s[b] / now[b] - s[a] / now[a]).map((c) => `${lc(c)} ${s[c] > now[c] ? "+" : ""}${Math.round(100 * (s[c] / now[c] - 1))}%`).join(", ");
    const value = (s) => (d) => CAMPAIGNS * (sum(Object.keys(now).map((c) => d[id(c)] * now[c] * ((s[c] / now[c]) ** d.curve - 1))) * d.margin * d.repeat - (sum(Object.values(s)) - sum(Object.values(now)))) - 15000;
    const apply = (s) => () => list.forEach((r) => { const k = r.channel === SCREENS ? r.k + "+" : r.k; S.media.size[k] = size(r) * (s[r.channel] / now[r.channel]); });
    const choice = (key, name, s) => ({ key, name, cost: 15000, days: 56, undo: "At the next booking", value: value(s), run: apply(s) });
    const weak = list.filter((r) => size(r) > 1 - LIMIT + 0.01).sort((a, b) => a.rate - b.rate)[0], cut = weak && { ...now, [weak.channel]: (now[weak.channel] / size(weak)) * (1 - LIMIT) };
    const strength = { Proven: 3, "Not proven": 2, Estimated: 2 }, open = list.filter((r) => r.status !== "Proven"), top = [...list].sort((a, b) => b.rate - a.rate)[0];
    return {
      module: NAME, question: `Where should the ${brand.toLowerCase()}'s ad money go next year?`, subjects: Object.keys(BRANDS).map((b) => [b, b]), subject: brand, owner: "The brand's media lead, with the ads team", due: "Before the next booking, in 12 days", weeks: 52, period: "over the next year",
      goal: "More profit after ad cost, without a bigger budget",
      inputs: [...list.map((r) => { const wide = (EDGE * r.se) / r.spend, mid = Math.max(0, r.rate); return input(id(r.channel), `Extra sales per $1, ${lc(r.channel)}`, Math.max(0, mid - wide), mid, mid + wide, cents, r.source, strength[r.status]); }),
        input("curve", "Extra sales from each 1% more spend", 0.5, CURVE, 0.9, (x) => x.toFixed(2) + "%", "Assumption, to be tested", 1, { min: 0.1, max: 1 }), input("margin", "Profit in each $1 of sales", 0.3, 0.35, 0.4, share, "Assumption, ask the brand", 1), input("repeat", "Value of later orders", 1, 1.3, 1.6, times, "Assumption, ask the brand", 1, { min: 1 })],
      choices: [{ key: "keep", name: "Keep today's split", cost: 0, value: () => 0, days: 0, undo: "Nothing to undo" }, ...(words(half) ? [choice("full", `Move by the tests: ${words(tests)}`, tests), choice("half", `Half that move: ${words(half)}`, half)] : []),
        ...(words(report) && words(report) !== words(tests) ? [choice("report", `Follow the ad report: ${words(report)}`, report)] : []), ...(cut ? [choice("cut", `Cut ${lc(weak.channel)} by ${words(cut).match(/-(\d+%)/)?.[1] || "25%"} and keep the money`, cut)] : [])],
      tests: Object.fromEntries([...open.map((r) => [id(r.channel), [`Hold ${lc(r.channel)} back from a quarter of shoppers`, 12000, 28]]), ["curve", ["Try three spending levels", 40000, 42]], ["repeat", ["Follow new buyers for 60 days", 5000, 60]]]),
      scenarios: [[`${top.channel} works less well than measured`, { [id(top.channel)]: -1.8 }], ["Returns fade quickly as spend grows", { curve: -1.8 }], ["New buyers rarely come back", { repeat: -1.8 }], ["A strong season for every channel", Object.fromEntries(list.map((r) => [id(r.channel), 1.3]))]],
      map: [["Budget for each channel"], ["Shoppers who see an ad", "Orders that would not have happened"], "Profit after ad cost", ["Rival offers", "Season", "Stock"]],
      rules: ["No channel goes more than 25% above or below its first budget", "The total budget does not grow", "A test that failed a check is never used"],
      side: ["Cutting a channel loses some sales, even when it raises profit.", "Moving money changes reach, so agree new reach goals first."], watch: ["Extra sales per $1 in the next test", "Share of buyers new to the brand"],
    };
  }

  /* ---------- client report ---------- */
  const waiting = (brand) => S.approvals.find((a) => a.media === brand);
  function facts(brand) {
    const list = mine(brand), use = list.filter((r) => r.status !== "Not proven"), [extra, low, high] = together(use), best = [...use].filter((r) => r.status === "Proven").sort((a, b) => b.rate - a.rate)[0], later = list.filter((r) => r.status !== "Proven");
    return { brand, at: clock(), opening: `${brand}'s ads brought about ${money(extra)} in extra sales so far, likely between ${money(low)} and ${money(high)}.${best ? ` ${best.channel} worked hardest of the proven channels, at ${cents(best.rate)} for each $1.` : ""}`,
      rows: list.map((r) => ({ channel: r.channel, status: r.status, spend: r.spend, extra: r.extra, low: r.low, high: r.high, rate: r.rate })),
      next: later.length ? later.map((r) => (r.failed ? `Run the ${lc(r.channel)} test again. The last one failed a check, so its result was not used.` : r.status === "Estimated" ? `Hold ${lc(r.channel)} back from a quarter of shoppers next time, to prove what it does for this brand.` : `Test ${lc(r.channel)} for longer before spending more on it.`)) : ["Move budget slowly towards the channels that bring most per $1, then test again."] };
  }
  const reportHtml = (f) => `<p>${esc(f.opening)}</p>` + table(["Channel", "Evidence", "Spend", "Extra sales, 90% range", "Per $1"], f.rows.map((r) => [`<b>${r.channel}</b><br><small class="muted">${SAYS[r.status]}</small>`, badge(r.status), money(r.spend), `<b>${money(r.extra)}</b><br><small class="muted">${money(r.low)} to ${money(r.high)}</small>`, cents(r.rate)])) + `<h3>What to do next</h3><ul>${f.next.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`;
  const badge = (s) => `<span class="tag ${{ Proven: "ok", Estimated: "v" }[s] || ""}">${s}</span>`;
  function reportCard(brand) {
    const out = S.media.released[brand], held = waiting(brand);
    if (S.media.client) return card(`${brand}: what your ads caused`, out ? `<p class="muted">Released by ${esc(out.by)} at ${out.at}.</p>${reportHtml(out.facts)}<button class="small" data-act="mediaDownload">Download the report</button>` : `<p>This report has not been released yet. The ads team will share it once a second person has checked it.</p>`, "Client report");
    const state = held ? `<span class="tag v">Waiting for review</span> Sent by ${esc(held.by)}. A different person must release it in <a href="#approvals">Approvals</a>.` : out ? `<span class="tag ok">Released</span> by ${esc(out.by)} at ${out.at}. New figures need a new release.` : `<span class="tag">Draft</span> The client cannot see it.`;
    return card("Client report", `<p>${state}</p>${reportHtml(held ? held.facts : facts(brand))}<p><input data-field="media:by" maxlength="80" placeholder="Your name" aria-label="Your name for the client report" value="${esc(form("media").by || "")}"> <button class="pri" data-act="mediaSubmit"${held ? " disabled" : ""}>Send for review</button> ${out ? `<button data-act="mediaDownload">Download the released report</button>` : ""}</p>`);
  }
  function file(f, by) {
    return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(f.brand)}: what your ads caused</title><style>body{font:16px/1.5 system-ui;max-width:860px;margin:32px auto;padding:0 20px;color:#140e0c}h1{background:#ff4a1c;border-radius:14px;padding:20px}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:8px;border-bottom:1px solid #ddd;vertical-align:top}small{color:#5b5552}</style><h1>${esc(f.brand)}: what your ads caused</h1>${reportHtml(f)}<p><small>Released by ${esc(by)}. Invented brand and simulated data. Extra sales are sales that would not have happened without the ads.</small></p></html>`;
  }

  /* ---------- page ---------- */
  function gapChart(list) {                                      // grey diamond: the last-ad report. Orange: what the ads caused, with its range
    const top = Math.max(...list.flatMap((r) => [r.high / r.spend, r.claimed === null ? 0 : r.claimed / r.spend])) * 1.02, at = (v) => Math.max(0, Math.min(100, (100 * v) / top));
    return `<p class="keys"><span><i class="claim"></i>The ad report claims</span><span><i class="cause"></i>Caused by the ads, 90% range</span></p>` + [...list].sort((a, b) => (b.claimed || 0) / b.spend - (a.claimed || 0) / a.spend).map((r) => {
      const c = r.claimed === null ? null : r.claimed / r.spend;
      return `<div class="gap"><span>${r.channel}</span><div class="track" role="img" aria-label="${r.channel}: caused ${cents(r.rate)} per $1${c === null ? "" : `, the ad report claims ${cents(c)}`}">${c === null ? "" : `<u style="left:${at(Math.min(r.rate, c))}%;width:${Math.abs(at(c) - at(r.rate))}%"></u>`}<b style="left:${at(r.low / r.spend)}%;width:${at(r.high / r.spend) - at(r.low / r.spend)}%"></b><i class="cause" style="left:${at(r.rate)}%"></i>${c === null ? "" : `<i class="claim" style="left:${at(c)}%"></i>`}</div><small>${cents(r.rate)} caused${c === null ? "" : `, ${cents(c)} claimed`}</small></div>`;
    }).join("") + `<p class="muted">Sales per $1 of ad spend. Screens in stores have no claim, because ad reports cannot see store sales.</p>`;
  }
  function planner(brand, list) {
    const own = list.filter((r) => r.channel !== SCREENS), r = own.find((x) => x.channel === S.media.test) || own.find((x) => x.status !== "Proven") || own[0], t = read(r.k), cell = S.media.cells[r.k];
    const spread = t ? t.spread : (cell.ads.squares - cell.ads.sales ** 2 / cell.ads.n) / (cell.ads.n - 1), share = S.media.share, n = (PER_STEP * RUN * S.media.weeks) / 8, cost = S.media.truth[r.k].cost;
    const small = (2.4865 * Math.sqrt(spread * (1 / (n * share) + 1 / (n * (1 - share))))) / cost, lost = n * share * cost * Math.max(0, r.rate), enough = small <= r.rate;
    return card("Plan a test", `<label>Channel <select data-media="test">${own.map((x) => `<option${x === r ? " selected" : ""}>${x.channel}</option>`).join("")}</select></label>
      <p><label>Shoppers held back: <b>${pct(share)}</b><input type="range" min="5" max="50" step="5" value="${share * 100}" data-media="share"></label></p><p><label>Weeks: <b>${S.media.weeks}</b><input type="range" min="2" max="16" value="${S.media.weeks}" data-media="weeks"></label></p>
      <p>Smallest effect it can find: <b>${cents(small)}</b> per $1. We expect about <b>${cents(r.rate)}</b>. <span class="tag ${enough ? "ok" : "bad"}">${enough ? "Big enough" : "Too small"}</span></p><p>About ${num(n)} shoppers. Extra sales given up: <b>${money(lost)}</b>.</p><p class="muted">The setting also applies to shoppers who arrive from now on.</p>`);
  }
  const METHODS = [["Did this channel cause extra sales?", "Hold some shoppers back", "Proven, if it passes every check"], ["Did screens in stores work?", "Compare similar stores", "Proven, if it passes every check"], ["Which version of an ad works better?", "A/B test", "Proven, if it passes every check"],
    ["How should the yearly budget be split?", '<a href="#spend">Marketing mix model (MMM)</a>', "Estimated, until a test confirms it"], ["What about a channel nobody tested?", "Tests from other brands", "Estimated"], ["Which ads did a buyer see?", "Attribution (MTA)", "Never proof of effect"]];
  const gapCard = () => card("What the report claims, and what is true", gapChart(mine(brandNow())));
  function page() {
    const brand = brandNow();
    if (S.media.client) return head(NAME, `What ${brand} sees: only its own report, and only after release.`, `<button data-act="mediaClient">Back to the ads team</button>`) + `<div class="grid">${reportCard(brand)}</div>`;
    const list = mine(brand), online = list.filter((r) => r.claimed !== null), claimed = sum(online.map((r) => r.claimed)), caused = sum(online.map((r) => r.extra)), store = list.find((r) => r.channel === SCREENS);
    const figures = [["Sales the ad report claims", claimed], ["Claimed but not caused", claimed - caused], ["Extra sales the ads caused", caused], ["Ad spend", sum(list.map((r) => r.spend))], ...(store ? [["Extra sales from store screens", store.extra]] : [])].sort((a, b) => b[1] - a[1]);
    const rules = ["Any ad seen", "Last ad seen", "Equal split"], failed = list.find((r) => r.failed), all = results();
    return head(NAME, "Brands pay to advertise in our shop. This shows which of their ads really bring extra sales.", `<button data-act="mediaClient">See what the brand sees</button><button data-act="mediaCsv">Export CSV</button><button class="inject" data-act="mediaBreak">Break the TV test</button>`)
      + (failed ? `<div class="alert"><span><b>${failed.channel} test stopped.</b> Some shoppers are missing from the test records, so its result cannot be trusted. The tool uses other brands' tests until this is fixed.</span><button class="small" data-act="mediaFix">Fix it and run the test again</button></div>` : "")
      + board("media", kpis(figures.slice(0, 4).map(([l, v]) => [l, money(v), brand])),
        `<div class="grid two">${gapCard()}${card("All brands", table(["Brand", "Ad spend", "Extra sales", "Per $1", "Proven by its own test"], Object.keys(BRANDS).map((b) => { const own = all.filter((r) => r.brand === b), spend = sum(own.map((r) => r.spend)), extra = sum(own.map((r) => r.extra)); return [b, spend, extra, extra / spend, sum(own.filter((r) => r.status !== "Estimated").map((r) => r.spend)) / spend]; }).sort((a, b) => b[1] - a[1]).map(([b, s, x, r, o]) => [`<button class="small" data-act="mediaBrand" data-arg="${b}">${b}</button>`, money(s), money(x), cents(r), pct(o)])))}</div>
        <div class="grid wide">${reportCard(brand)}</div>` + fold("media", "For the ads team: every test, planning a test and the methods", `<div class="grid wide">${card("Evidence", table(["Channel", "Status", "Extra sales, 90% range", "Per $1", "Where it comes from", "Test checks"], list.map((r) => [`<b>${r.channel}</b>`, badge(r.status), `<b>${money(r.extra)}</b><br><small class="muted">${money(r.low)} to ${money(r.high)}</small>`, cents(r.rate), r.source, r.checks.map(([n, ok, d]) => `<span class="tag ${ok ? "ok" : "bad"}">${ok ? "Passed" : "Failed"}</span> ${n}<br><small class="muted">${d}</small>`).join("<br>") || "No test ran"])))}</div>
        <div class="grid two">${planner(brand, list)}${card("Credit rules", table(["Channel", ...rules, "Caused by the ads"], online.map((r) => [r.channel, ...rules.map((x) => money(S.media.cells[r.k].rules[x])), `<b>${money(r.extra)}</b>`])) + `<p class="muted">Three common ways to share out credit for the same orders. None of them shows what the ads caused.</p>`)}</div>
        <div class="grid wide">${card("Which method when", table(["Question", "Method", "What you may claim"], METHODS))}</div>`));
  }

  const actions = {
    mediaClient() { S.media.client = !S.media.client; window.scrollTo(0, 0); },
    mediaBrand(b) { S.subject.media = b; window.scrollTo(0, 0); },
    mediaBreak() { S.media.bad = true; S.subject.media = "Running brand"; S.media.client = false; shoppers(BAD, 60); watch(); toast("The TV test is now recorded badly."); },
    mediaFix() { S.media.bad = false; S.media.cells[BAD] = empty(); shoppers(BAD, RUN); S.alerts = S.alerts.filter((a) => a.key !== "media-log"); toast("Log fixed. The test ran again with new shoppers."); },
    mediaCsv() { exportCsv(results().map((r) => ({ brand: r.brand, channel: r.channel, status: r.status, spend: Math.round(r.spend), extra_sales: Math.round(r.extra), low: Math.round(r.low), high: Math.round(r.high), source: r.source })), "ad_results.csv"); },
    mediaSubmit() {
      const brand = brandNow(), by = (form("media").by || "").trim(), f = facts(brand);
      if (!by) return toast("Enter your name first.");
      if (waiting(brand)) return toast("This report is already waiting for review.");
      propose(NAME, `Release ${brand}'s client report (sent by ${by})`, (who) => (S.media.released[brand] = { facts: f, by: who, at: clock() }));
      const row = S.approvals.find((a) => a.item === `Release ${brand}'s client report (sent by ${by})`);
      Object.assign(row, { by, media: brand, facts: f });
    },
    mediaDownload() {
      const out = S.media.released[brandNow()], link = document.createElement("a");
      if (!out) return;
      link.href = URL.createObjectURL(new Blob([file(out.facts, out.by)], { type: "text/html" })); link.download = `${brandNow().toLowerCase().replace(/ /g, "-")}-ad-report.html`; link.click(); URL.revokeObjectURL(link.href);
    },
  };
  function set(field, value) { S.media[field] = field === "share" ? value / 100 : field === "weeks" ? Number(value) : value; }
  return { NAME, start, step, page, decision, actions, set, results, gapCard };
})();
