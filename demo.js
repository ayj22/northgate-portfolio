// The live demo: one invented shoe retailer, simulated at its real size. decide.js holds the decision engine, story.js the walk-through.
// Everything runs in the browser; nothing is sent anywhere.
"use strict";
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
const total = (a) => a.reduce((x, y) => x + y, 0);
const NAMES = { spend: "Marketing Budget Planner", media: "Ad Results Checker", retention: "Customer Win-Back", voice: "Customer Feedback Sorter", funnel: "Checkout Problem Finder", shelf: "AI Answer Checker",
  inventory: "Stock Planner", portfolio: "Project Tracker", contracts: "Contract Renewal Helper", analyst: "Ask Your Sales Data", roi: "AI Savings Calculator" };

/* ---------- sorting messages by topic (naive Bayes on words) ---------- */
let nb;
const words = (t) => t.toLowerCase().match(/[a-z']+/g) || [];
function learn(text, topic) {
  nb.docs[topic]++;
  for (const w of words(text)) { nb.counts[topic][w] = (nb.counts[topic][w] || 0) + 1; nb.total[topic]++; nb.vocab.add(w); }
}
function classify(text) {
  const known = words(text).filter((w) => nb.vocab.has(w)), names = Object.keys(TOPICS);
  if (!known.length) return [names[0], 0];
  const scores = names.map((t) => known.reduce((a, w) => a + Math.log(((nb.counts[t][w] || 0) + 0.3) / (nb.total[t] + 0.3 * nb.vocab.size)), Math.log(nb.docs[t] + 1)));
  const top = Math.max(...scores), p = scores.map((s) => Math.exp((s - top) / Math.sqrt(known.length))), i = p.indexOf(Math.max(...p));
  return [names[i], p[i] / total(p)];
}

/* ---------- state ---------- */
let S;
const cells = () => CHANNELS.flatMap((channel) => REGIONS.flatMap((region) => CATALOG.map((c) => ({ channel, region, type: c.name, orders: 0, pairs: 0, sales: 0, back: 0 }))));
const usualOrders = (r, day) => day * (r.channel === "online" ? CO.online : 1 - CO.online) * (STORES[r.region] / CO.stores) * CATALOG.find((c) => c.name === r.type).part;
function fill(r, orders) {
  const c = CATALOG.find((x) => x.name === r.type), pairs = Math.round(orders * 1.25);
  r.orders += orders; r.pairs += pairs; r.sales += pairs * c.price * 0.94; r.back += outOf(pairs, r.channel === "online" ? c.back : c.back * 0.45);
}
function reset() {
  seed = 7;
  nb = { counts: {}, total: {}, docs: {}, vocab: new Set() };
  for (const [t, [, phrases]] of Object.entries(TOPICS)) { nb.counts[t] = {}; nb.total[t] = 0; nb.docs[t] = 0; phrases.forEach((p) => learn(p, t)); }
  S = {
    minute: 0, running: true, feed: [], alerts: [], approvals: [], log: [], today: cells(), quarter: cells(), trend: [], messages: [], review: [], unsure: 0,
    people: [], visits: [], answers: [], chat: [], answered: 0, flags: {}, threshold: 0.6, cap: 0.4, moved: {}, brief: false, folds: {},
    subject: {}, goal: "average", assume: {}, learned: {}, form: {}, decisions: [], testCost: 0, world: Math.floor(Math.random() * 2000), story: { begun: {}, done: {} },
    spend: { search: 0, social: 0, video: 0 }, roi: { minutes: 12, wage: 58, reuse: 50, run: 9000, build: 180000 },
  };
  S.quarter.forEach((r) => fill(r, about(usualOrders(r, CO.orders * 91))));
  for (let i = 0; i < 400; i++) S.people.push(person(i));
  MEDIA.start();
  for (let i = 0; i < 260; i++) step(true);
  S.feed = []; S.alerts = [];
}

/* ---------- live simulation: one step is one minute ---------- */
const clock = (at = S.minute) => { const m = OPEN + (at % DAY); return `${DAYS[Math.floor(at / DAY) % 7]} ${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
function note(text) { S.feed.unshift({ at: clock(), text }); S.feed.length = Math.min(S.feed.length, 30); }
function alertOnce(key, text, page) {
  if (S.alerts.some((a) => a.key === key)) return;
  S.alerts.unshift({ key, text, page, at: clock() });
  note("Alert: " + text); if (current() !== "story") toast(text);
}
/** A customer who has not bought for 3 to 12 months. 400 of them stand for all 1.8 million. */
function person(i) {
  const c = { id: "C" + (104200 + i * 37), weeks: 13 + Math.floor(rnd() * 39), orders: 1 + Math.floor(rnd() * 4), value: 60 + Math.floor(rnd() * 120), engage: rnd() * 0.9 };
  const base = -2.5 - 0.03 * (c.weeks - 13) + 0.18 * c.orders + 0.5 * c.engage;
  c.p = [sigmoid(base), sigmoid(base + 0.75 * c.engage - 0.1), sigmoid(base + (c.weeks <= 32 ? 0.68 : 0.12))];
  c.worth = [c.p[0] * c.value * CO.margin, c.p[1] * c.value * CO.margin - 0.12, c.p[2] * c.value * (CO.margin - 0.15) - 0.12];
  return c;
}
const each = () => CO.quiet / S.people.length;
function plan() {
  const best = S.people.map((c) => ({ c, a: c.worth.indexOf(Math.max(...c.worth)), gain: Math.max(...c.worth) - c.worth[0] }));
  const chosen = new Set([...best].sort((x, y) => y.gain - x.gain).slice(0, Math.floor(S.cap * best.length)).map((x) => x.c));
  return best.map((x) => ({ ...x, a: chosen.has(x.c) ? x.a : 0, gain: chosen.has(x.c) ? x.gain : 0 }));
}
function addMessage() {
  const faulty = S.flags.defect !== undefined && rnd() < 0.3, topic = faulty ? "quality" : pick(Object.keys(TOPICS));
  const body = rnd() < 0.09 ? pick(VAGUE) : pick(TOPICS[topic][1]), text = `${pick(["Hi,", "Honestly", "Very disappointed:", ""])} ${body} ${pick(["please help", "not happy", "", ""])}`.trim();
  const [guess, confidence] = classify(text), m = { at: S.minute, text, topic: guess, confidence };
  if (confidence < S.threshold) { S.review.unshift(m); S.review.length = Math.min(S.review.length, 30); S.unsure++; } else S.messages.push(m);
  if (S.messages.length > 6000) S.messages.splice(0, 1000);
  return m;
}
const passes = (device) => USUAL[device].map((p, i) => (S.flags.broken && device === "phone" && i === 2 ? p * 0.85 : p));
function addVisits() {
  const row = {};
  for (const d of Object.keys(DEVICE)) { row[d] = [about((CO.visits / DAY) * DEVICE[d])]; passes(d).forEach((p, i) => row[d].push(outOf(row[d][i], p))); }
  S.visits.push(row);
  if (S.visits.length > 240) S.visits.shift();
}
function addAnswer() {                           // one shopper question to an AI assistant, asked by the tool itself
  const ours = rnd() < 0.42, item = S.flags.wrong && rnd() < 0.55 ? CATALOG[0] : pick(CATALOG);
  if (!ours) { const brand = rnd() < 0.57 ? "Rival A" : "Rival B"; return S.answers.unshift({ brand, text: `Many shoppers like ${brand} for this.` }); }
  const badPrice = (S.flags.wrong && item === CATALOG[0] && rnd() < 0.85) || rnd() < 0.05, water = item.water !== rnd() < 0.03;
  S.answers.unshift({ brand: "Northgate", text: `The Northgate ${item.name} costs $${item.price - (badPrice ? 20 : 0)} and ${water ? "is waterproof" : "is not waterproof"}.` });
}
function check(answer) {
  const item = CATALOG.find((c) => answer.text.includes(c.name)), price = Number((answer.text.match(/\$(\d+)/) || [])[1]), water = !/not waterproof/.test(answer.text), wrong = [];
  if (price !== item.price) wrong.push(`it says $${price}, the real price is $${item.price}`);
  if (water !== item.water) wrong.push(item.water ? "it is waterproof" : "it is not waterproof");
  return { item, wrong };
}
const ours = () => S.answers.filter((a) => a.brand === "Northgate");
const wrongAnswers = () => ours().map((a) => ({ a, ...check(a) })).filter((x) => x.wrong.length);
const sold = (rows = S.today) => total(rows.map((r) => r.sales));
function step(quiet) {
  S.minute += 1;
  if (S.minute % DAY === 0) { S.today = cells(); S.trend = []; }
  const lost = S.flags.broken ? 0.91 : 1;        // online orders missing while phone checkout is faulty
  for (const r of S.today) fill(r, about((usualOrders(r, CO.orders) / DAY) * (r.channel === "online" ? lost : 1)));
  addVisits();
  for (let i = about(S.flags.defect !== undefined ? 7.8 : 5.5); i > 0; i--) { const m = addMessage(); if (!quiet && i === 1 && rnd() < 0.4) note(`Customer message: “${m.text}”`); }
  for (let i = 0; i < 5; i++) addAnswer();
  S.answers.length = Math.min(S.answers.length, 1000);
  if (S.minute % 10 === 0) { S.trend.push(sold()); if (!quiet) note(`Sales so far today: ${money(sold())}`); }
  MEDIA.step(quiet);
  if (!quiet) watch();
}

/* ---------- spotting problems ---------- */
function topicStats() {                          // the last hour against the usual hour
  const since = S.flags.defect ?? S.minute - 60, recent = S.messages.filter((m) => m.at > S.minute - 60), before = S.messages.filter((m) => m.at <= Math.min(since, S.minute - 60) && m.at > since - 180), hours = Math.max(1, (Math.min(180, since)) / 60);
  return Object.entries(TOPICS).map(([t, [owner]]) => {
    const now = recent.filter((m) => m.topic === t).length, usual = before.filter((m) => m.topic === t).length / hours;
    return { topic: t, owner, total: S.messages.filter((m) => m.topic === t && Math.floor(m.at / DAY) === Math.floor(S.minute / DAY)).length, now, usual, rising: now > 20 && (now - usual) / Math.sqrt(Math.max(usual, 1)) > 5 };
  });
}
const reached = (d) => STEPS.map((_, i) => total(S.visits.map((v) => v[d][i])));
function findings() {                            // each device against its own usual rate, so a normal gap between phones and computers is not a fault
  const out = [], days = DAY / Math.max(1, S.visits.length);
  for (const device of Object.keys(DEVICE)) {
    const at = reached(device);
    USUAL[device].forEach((usual, i) => {
      const n = at[i], now = at[i + 1] / n, z = (usual - now) / Math.sqrt((usual * (1 - usual)) / n);
      if (n < 400 || z < 5 || (usual - now) / usual < 0.05) return;
      const goal = now + (usual - now) / 2, mid = (now + goal) / 2, later = USUAL[device].slice(i + 1).reduce((a, b) => a * b, 1);
      const size = Math.ceil(((1.96 * Math.sqrt(2 * mid * (1 - mid)) + 0.8416 * Math.sqrt(now * (1 - now) + goal * (1 - goal))) / (goal - now)) ** 2);
      out.push({ device, step: `${STEPS[i]} to ${STEPS[i + 1]}`, now, usual, size, orders: n * days * (usual - now) * later, lost: n * days * (usual - now) * later * CO.basket });
    });
  }
  return out;
}
function watch() {
  const rising = topicStats().find((t) => t.rising), f = findings()[0], bad = wrongAnswers().filter((x) => x.item === CATALOG[0]).length, shortage = stock().filter((r) => r.risk === "Running out").length;
  if (rising) alertOnce("topic-" + rising.topic, `Complaints about ${rising.topic} are rising. Owner: ${rising.owner}.`, "voice");
  if (f) alertOnce("funnel-" + f.device, `Shoppers on a ${f.device} are giving up on the way from ${f.step}.`, "funnel");
  if (bad > 40) alertOnce("shelf-price", `AI assistants are quoting a wrong price for the ${CATALOG[0].name}.`, "shelf");
  if (S.flags.surge && shortage > 1) alertOnce("stock", `${shortage} shoe types are about to run out in a region.`, "inventory");
}

/* ---------- approvals ---------- */
function propose(module, item, effect, by = "") {
  if (S.approvals.some((a) => a.item === item)) return toast("Already waiting for approval.");
  S.approvals.unshift({ module, item, effect, by, at: clock() });
  note(`Sent for approval: ${item}`); toast("Sent to Approvals.");
}
function decide(i, decision) {
  const who = $("#who").value.trim(), reason = $("#why").value.trim();
  if (!who) return toast("Enter your name first.");
  if (decision === "rejected" && !reason) return toast("Say why you are rejecting it.");
  if (S.approvals[i].by && S.approvals[i].by.toLowerCase() === who.toLowerCase()) return toast("Someone else must review this. You sent it.");
  const [a] = S.approvals.splice(i, 1);
  if (decision === "approved") a.effect?.(who);
  S.log.unshift({ at: clock(), who, decision, module: a.module, item: a.item, why: reason });
  note(`${who} ${decision}: ${a.item}`);
}
function exportCsv(rows, name) {
  const cell = (v) => { let s = String(v); if (/^[\s]*[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const text = [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))].map((r) => r.map(cell).join(",")).join("\n"), link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); link.download = name; link.click(); URL.revokeObjectURL(link.href);
}

/* ---------- ask your sales data: a fixed set of questions over 13 weeks of orders ---------- */
const QUESTIONS = [
  { q: "What are sales by region?", match: /region/, key: "region", label: "Sales" },
  { q: "Do stores or online sell more?", match: /channel|online|stores?\b/, key: "channel", label: "Sales" },
  { q: "Which shoes sell the most?", match: /product|shoes?\b|style|type|top|best/, key: "type", label: "Sales" },
  { q: "Which shoes come back most often online?", match: /return|come back|sent back/, key: "type", label: "Return rate, online", rate: true },
];
function answerRows(found) {
  const groups = {};
  for (const r of [...S.quarter, ...S.today]) { if (found.rate && r.channel !== "online") continue; const g = (groups[r[found.key]] ||= { sales: 0, pairs: 0, back: 0 }); g.sales += r.sales; g.pairs += r.pairs; g.back += r.back; }
  return Object.entries(groups).map(([k, g]) => [k, found.rate ? (100 * g.back) / g.pairs : g.sales]).sort((a, b) => b[1] - a[1]);
}
const sqlOf = (f) => (f.rate ? `SELECT shoe_type, 100.0 * SUM(pairs_returned) / SUM(pairs_sold) AS return_rate\nFROM approved.sales\nWHERE channel = 'online' AND week >= current_week - 13\nGROUP BY shoe_type\nORDER BY return_rate DESC\nLIMIT 500` : `SELECT ${f.key === "type" ? "shoe_type" : f.key}, SUM(sales) AS sales\nFROM approved.sales\nWHERE week >= current_week - 13\nGROUP BY ${f.key === "type" ? "shoe_type" : f.key}\nORDER BY sales DESC\nLIMIT 500`);
function askAnalyst(question) {
  const text = question.toLowerCase(), reply = { question, at: clock() };
  if (/\b(delet(e|es|ed|ing)|drop(s|ped|ping)?|updat(e|es|ed|ing)|insert(s|ed|ing)?|alter(s|ed|ing)?|truncat(e|es|ed|ing)|remov(e|es|ed|ing)|grant(s|ed|ing)?|chang(e|es|ing))\b/.test(text)) reply.blocked = "This would change data. The tool may only read.";
  else if (/\b(e-?mails?|phones?|address(es)?|passwords?|cards?|names?\b.*\bcustomers?|customers?\b.*\bnames?)\b/.test(text)) reply.blocked = "This asks for personal data, which the tool cannot see.";
  else {
    const found = [...QUESTIONS].reverse().find((x) => x.match.test(text));
    if (!found) reply.blocked = "This demo answers questions about regions, stores and online, shoe types and returns. The full app uses a language model and answers many more.";
    else { Object.assign(reply, { rows: answerRows(found), label: found.label, rate: found.rate, sql: sqlOf(found) }); S.answered++; }
  }
  S.chat.unshift(reply); S.chat.length = Math.min(S.chat.length, 6);
}

/* ---------- drawing helpers ---------- */
const topic = () => (current() === "story" ? STORY.at().key || "story" : current());      // the tool a page is about, also inside a story
/** The "i" button for a figure or section, when there is something to explain. */
function why(name) {
  const t = INFO[topic()]?.[name] || INFO.shared[name];
  return t ? ` <button type="button" class="i" aria-expanded="false" aria-label="About: ${esc(name)}" data-what="${esc(t[0])}" data-why="${esc(t[1])}" data-how="${esc(t[2])}">i</button>` : "";
}
const head = (title, sub, actions = "") => `<div class="head"><div><h1>${title}</h1><p>${sub}</p>${PROBLEM[current()] ? `<p class="problem"><b>Business problem:</b> ${PROBLEM[current()]}</p>` : ""}</div><div class="acts">${STORY.has(current()) ? `<button data-go="story/${current()}/1">See the story</button>` : ""}${actions}</div></div>`;
let SEEN = [];                                   // the figures last drawn, so the chat can quote them
const kpis = (list) => (SEEN = list, `<div class="grid k">${list.map(([l, v, n, about]) => `<div class="card kpi"><small>${l}${why(about || l)}</small><div class="num">${v}</div><small>${n || "&nbsp;"}</small></div>`).join("")}</div>`);
const card = (title, body, about = title) => `<div class="card"><h2>${title}${why(about)}</h2>${body}</div>`;
const table = (cols, rows) => `<div class="scroll" tabindex="0"><table><thead><tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${cols.length}" class="muted">Nothing yet.</td></tr>`}</tbody></table></div>`;
const fold = (key, title, body) => `<details class="fold" data-fold="${key}"${S.folds[key] ? " open" : ""}><summary>${title}</summary>${body}</details>`;
function bars(rows, fmt) {
  const max = Math.max(...rows.map((r) => r[1]), 1e-9);
  return rows.map(([k, v, color]) => `<div class="hbar"><span>${esc(k)}</span><div><i style="width:${(100 * v) / max}%;${color ? "background:" + color : ""}"></i></div><span>${fmt(v)}</span></div>`).join("");
}
/** Two bars for each row: usual in grey, now in orange. */
const compare = (rows, fmt, a = "Usual", b = "Now") => { const max = Math.max(...rows.flatMap((r) => [r[1], r[2]]), 1e-9), one = (v, c) => `<div><i style="width:${(100 * v) / max}%;background:${c}"></i></div><span>${fmt(v)}</span>`;
  return `<p class="keys"><span><i class="was"></i>${a}</span><span><i class="cause"></i>${b}</span></p>` + rows.map(([k, x, y]) => `<div class="hbar duo"><span>${esc(k)}</span>${one(x, "#a59a94")}${one(y, "#ff4a1c")}</div>`).join(""); };
function trend() {                               // sales so far today against a usual day
  const usual = (i) => ((i + 1) * 10 * CO.orders * CO.basket) / DAY, top = Math.max(usual(S.trend.length - 1), ...S.trend, 1), x = (i) => (i / Math.max(1, S.trend.length - 1)) * 600, y = (v) => 124 - (v / top) * 112;
  if (S.trend.length < 2) return `<p class="muted">The day has just begun.</p>`;
  return `<p class="keys"><span><i class="was"></i>A usual day</span><span><i class="cause"></i>Today: ${money(S.trend[S.trend.length - 1])}</span></p><svg viewBox="0 0 600 130" role="img" aria-label="Sales so far today, ${money(S.trend[S.trend.length - 1])}"><polyline points="${S.trend.map((_, i) => `${x(i)},${y(usual(i))}`).join(" ")}" fill="none" stroke="#a59a94" stroke-width="2" stroke-dasharray="5 5"/><polyline points="${S.trend.map((v, i) => `${x(i)},${y(v)}`).join(" ")}" fill="none" stroke="#ff4a1c" stroke-width="3" stroke-linejoin="round"/></svg><div class="ends muted"><span>09:10</span><span>${clock(S.minute - (S.minute % 10)).split(" ")[1]}</span></div>`;
}
const weekly = (channel, change) => { const c = SPEND[channel]; return ((c.roi * c.base) / (1 - Math.exp(-1))) * (1 - Math.exp(-(1 + change))); };
const spendGain = () => total(Object.keys(SPEND).map((c) => weekly(c, S.spend[c] / 100) - weekly(c, 0)));
function bestSpend() {
  const s = { search: 0, social: 0, video: 0 }, names = Object.keys(SPEND);
  for (let i = 0; i < 400; i++) {
    let best = null;
    for (const to of names) for (const from of names) {
      if (to === from) continue;
      const amount = 5000, a = s[to] + (100 * amount) / SPEND[to].base, b = s[from] - (100 * amount) / SPEND[from].base;
      if (a > 30.001 || b < -30.001) continue;
      const net = weekly(to, a / 100) - weekly(to, s[to] / 100) + weekly(from, b / 100) - weekly(from, s[from] / 100);
      if (net > 50 && (!best || net > best.net)) best = { net, to, from, a, b };
    }
    if (!best) break;
    s[best.to] = best.a; s[best.from] = best.b;
  }
  return s;
}
function roiNumbers() {
  const r = S.roi, asks = BASE_ASKS + S.answered, hours = Math.max(0, (asks * (r.minutes * (r.reuse / 100) - 2)) / 60), monthly = ((asks * 22 * (r.minutes * (r.reuse / 100) - 2)) / 60) * r.wage, net = monthly - r.run;
  return { asks, hours, monthly, net, payback: net > 0 ? r.build / net : null };
}
function stock() {
  return CATALOG.flatMap((p, i) => REGIONS.map((region, j) => {
    const usual = CO.pairs * p.part * (STORES[region] / CO.stores), week = Math.round(usual * (S.flags.surge && p.water ? 1.6 : 1)), onHand = Math.round(usual * COVER[i][j]) + (S.moved[p.name + region] || 0), cover = onHand / week;
    return { key: p.name + region, product: p.name, region, week, onHand, cover, price: p.price, risk: cover < LOW ? "Running out" : cover > HIGH ? "Too much" : "Fine" };
  })).sort((a, b) => a.cover - b.cover);
}
const status = ([, , done, planned, risks]) => (planned - done > 15 || risks > 2 ? "Late" : planned - done > 4 || risks > 0 ? "Watch" : "On track");
const tone = (s) => ({ "On track": "ok", Fine: "ok", Late: "bad", "Running out": "bad" })[s] || "v";

/* ---------- the main picture of each tool, used on its page and in its story ---------- */
const ACTIONS3 = ["No message", "Reminder", "15% discount"];
const VISUAL = {
  spend: () => card("What $1 of ads really brings", compare(Object.keys(SPEND).map((c) => [c, SPEND[c].claim, SPEND[c].roi]), cents, "The ad platform claims", "Proven or modelled") + `<p class="muted">Sales for each $1 spent. Search gets credit for shoppers who were already looking for us.</p>`),
  retention: () => { const p = plan(), n = (a) => p.filter((x) => x.a === a).length * each(); return card("Who should get what", bars(ACTIONS3.map((t, i) => [t, n(i), ["#c9c2be", "#2b4c7e", "#ff4a1c"][i]]), num) + `<p class="muted">Most quiet customers are left alone: a message would change nothing for them, or they would have bought anyway.</p>`); },
  voice: () => card("Messages in the last hour", compare(topicStats().map((t) => [t.topic, t.usual, t.now]), num, "A usual hour")),
  funnel: () => card("Phone shoppers who go on to the next step", compare(USUAL.phone.map((u, i) => { const at = reached("phone"); return [`${STEPS[i]} to ${STEPS[i + 1]}`, u, at[i + 1] / at[i]]; }), pct) + `<p class="muted">The last ${num(S.visits.length / 60)} hours against the usual rate.</p>`),
  shelf: () => card("What AI assistants got wrong", table(["What the assistant said", "What is true"], wrongAnswers().slice(0, 5).map((x) => [`<mark>${esc(x.a.text)}</mark>`, x.wrong.join("; ")]))),
  inventory: () => { const rows = stock(), list = [...rows.filter((r) => r.risk === "Running out"), ...rows.filter((r) => r.risk === "Too much").reverse(), ...rows.filter((r) => r.risk === "Fine")].slice(0, 7);
    return card("Where stock is wrong", table(["Shoe", "Region", "Sold a week", "In stock", "Lasts", "Status"], list.map((r) => [r.product, r.region, num(r.week) + " pairs", num(r.onHand) + " pairs", `<b>${r.cover.toFixed(1)} weeks</b>`, `<span class="tag ${tone(r.risk)}">${r.risk}</span>`]))); },
  portfolio: () => card("Big projects", table(["Project", "Owner", "Done", "Planned by now", "Open risks", "Status"], INITIATIVES.map((i) => [i[0], i[1], i[2] + "%", i[3] + "%", i[4], `<span class="tag ${tone(status(i))}">${status(i)}</span>`]))),
  contracts: () => card("Contracts, next to renew first", table(["Service", "Days left", "Cost a year", "Used", "What the contract says"], [...CONTRACTS].sort((a, b) => a[2] - b[2]).map((c) => [`${c[0]}<br><small class="muted">${c[1]}</small>`, c[2], money(c[3]), `<b>${c[5]}%</b>`, c[4]])) + `<p class="muted">Vendors and terms are invented.</p>`),
  analyst: () => card("Online pairs that come back, by shoe", bars(answerRows(QUESTIONS[3]), (v) => v.toFixed(1) + "%") + `<p class="muted">Last 13 weeks, ${num(total(S.quarter.filter((r) => r.channel === "online").map((r) => r.pairs)))} online pairs.</p>`),
  roi: () => { const n = roiNumbers(); return card("Each month", bars([["Time saved", Math.max(n.monthly, 0)], ["Running cost", S.roi.run, "#2b4c7e"], ["What is left", Math.max(n.net, 0), "#137a3a"]], money) + `<p class="muted">An estimate from stated assumptions, for 22 working days. It is not measured savings.</p>`); },
};

/* ---------- pages ---------- */
const PAGES = {
  story: ["The story: one week", () => STORY.page()],
  hub: ["Today's decisions", () => {
    const today = sold(), usual = (CO.sales / 364) * ((S.minute % DAY) / DAY), visits = total(S.visits.map((v) => v.phone[0] + v.computer[0]));
    return head("Today's decisions", `What is happening at ${CO.name}, and which decision is worth the most.`,
      `<button class="inject" data-act="broken">Break phone checkout</button><button class="inject" data-act="defect">Faulty shoes arrive</button><button class="inject" data-act="wrong">Wrong price in AI answers</button>`) +
      kpis([["Sales today", money(today), `${today >= usual ? "+" : ""}${(100 * (today / usual - 1)).toFixed(1)}% against a usual day`], ["Orders today", num(total(S.today.map((r) => r.orders))), "in 1,100 stores and online"], ["Website visits", num(visits), "last 4 hours"], ["Customer messages today", num(total(topicStats().map((t) => t.total)) + S.unsure), `${num(S.unsure)} need a person`]]) +
      `<div class="grid two">${card("Sales so far today", trend())}${card("Alerts", S.alerts.map((a) => `<div class="alert"><span><b>${a.at}</b> ${esc(a.text)}</span><a href="#${a.page}">Open<span class="sr"> ${NAMES[a.page]}</span></a></div>`).join("") || `<p class="muted">No alerts. Press a button above to cause a problem.</p>`)}</div>` + queue() +
      fold("feed", "Live activity", `<div class="grid">${card("Latest events", `<div class="feed scroll">${S.feed.map((f) => `<div><time>${f.at}</time><span>${esc(f.text)}</span></div>`).join("")}</div>`)}</div>`);
  }],
  spend: [NAMES.spend, () => head(NAMES.spend, "Moves the $104M yearly ad budget to where the next dollar earns most.", `<button data-act="recommend">Set the sliders to the best plan</button>`) + board("spend",
    kpis([["Ad spend a week", money(total(Object.keys(SPEND).map((c) => SPEND[c].base * (1 + S.spend[c] / 100))))], ["Sales from ads a week", money(total(Object.keys(SPEND).map((c) => weekly(c, S.spend[c] / 100))))], ["Change against today", money(spendGain()), "sales a week, with your sliders"], ["Search: sales per $1", "$1.20", "proven by a test in 8 weeks"]]),
    `<div class="grid two">${VISUAL.spend()}${card("Try a budget", Object.keys(SPEND).map((c) => `<p><label>${c}: <b>${S.spend[c] > 0 ? "+" : ""}${S.spend[c].toFixed(0)}%</b> (${money(SPEND[c].base * (1 + S.spend[c] / 100))} a week)<input type="range" min="-30" max="30" value="${S.spend[c]}" data-spend="${c}"></label></p>`).join("") + `<p class="muted">No channel moves more than 30%. Each extra dollar earns a little less than the last.</p>`)}</div>`)],
  media: [NAMES.media, () => MEDIA.page()],
  retention: [NAMES.retention, () => {
    const p = plan(), n = (a) => p.filter((x) => x.a === a).length * each();
    return head(NAMES.retention, "Picks the best action for each customer who has not bought for 3 to 12 months.", `<button data-act="csvRetention">Download a sample</button>`) + board("retention",
      kpis([["Quiet customers", num(CO.quiet), "no order for 3 to 12 months"], ["Get a reminder", num(n(1))], ["Get a discount", num(n(2))], ["Extra profit expected", money(total(p.map((x) => x.gain)) * each()), "against writing to nobody"]]),
      `<div class="grid two"><div class="stack">${VISUAL.retention()}${card("Contact limit", `<label>Write to at most <b>${pct(S.cap)}</b> of them<input type="range" min="0" max="100" step="5" value="${S.cap * 100}" data-cap></label>`)}</div>${card("Some of the customers", table(["Customer", "Last order", "Usual order", "Action", "Extra profit"], p.slice(0, 9).map((x) => [x.c.id, x.c.weeks + " weeks ago", money(x.c.value), `<span class="tag ${x.a ? "v" : ""}">${ACTIONS3[x.a]}</span>`, "$" + x.gain.toFixed(2)])))}</div>`);
  }],
  voice: [NAMES.voice, () => {
    const t = topicStats();
    return head(NAMES.voice, "Reads about 4,000 customer messages a day, sorts them and spots what is getting worse.", `<button class="inject" data-act="defect">Faulty shoes arrive</button>`) + board("voice",
      kpis([...t].sort((a, b) => b.total - a.total).map((x) => [x.topic[0].toUpperCase() + x.topic.slice(1), num(x.total), x.rising ? `<span class="tag bad">rising</span> ${x.owner}` : `today · ${x.owner}`, "Topic"])),
      `<div class="grid two"><div class="stack">${VISUAL.voice()}${card("Tell the owner", t.filter((x) => x.rising).map((x) => `<div class="alert"><span><b>${x.topic}</b>: ${num(x.now)} messages in the last hour, ${num(x.usual)} is usual.</span><button class="small" data-act="escalate" data-arg="${x.topic}">Send to ${x.owner}</button></div>`).join("") || `<p class="muted">Nothing is rising.</p>`)}</div>${card("Waiting for a person", `<label class="muted">Ask a person when the tool is less than <b>${pct(S.threshold)}</b> sure<input type="range" min="0.3" max="0.95" step="0.05" value="${S.threshold}" data-threshold></label>` + table(["Message", "Choose a topic"], S.review.slice(0, 5).map((m, i) => [esc(m.text), Object.keys(TOPICS).map((k) => `<button class="small" data-label="${i}:${k}">${k}</button>`).join(" ")])) + `<p class="muted">Your choice teaches the tool at once.</p>`)}</div>`);
  }],
  funnel: [NAMES.funnel, () => {
    const a = reached("phone"), b = reached("computer"), found = findings();
    return head(NAMES.funnel, "Finds where online shoppers give up, and what it costs.", `<button class="inject" data-act="broken">Break phone checkout</button>`) + board("funnel",
      kpis([["Sales lost a day", money(total(found.map((f) => f.lost)))], ["Visits checked", num(a[0] + b[0]), "last 4 hours"], ["Visits that end in an order", ((100 * (a[4] + b[4])) / (a[0] + b[0])).toFixed(2) + "%", `phone ${((100 * a[4]) / a[0]).toFixed(1)}%, computer ${((100 * b[4]) / b[0]).toFixed(1)}%`], ["Problem steps", found.length]]),
      `<div class="grid two">${VISUAL.funnel()}${card("What was found", found.map((f, i) => `<div class="alert"><span><b>On a ${f.device}</b>, ${pct(f.now)} go on from ${f.step}. ${pct(f.usual)} is usual. That is about ${num(f.orders)} orders a day. A test of a fix needs ${num(f.size)} shoppers in each group.</span><button class="small" data-act="sendTest" data-arg="${i}">Ask for a test</button></div>`).join("") || `<p class="muted">No step is worse than usual right now.</p>`)}</div>`);
  }],
  shelf: [NAMES.shelf, () => {
    const bad = wrongAnswers(), n = S.answers.length || 1, m = ours().length || 1;
    return head(NAMES.shelf, "Asks AI assistants what shoppers ask, and checks the answers against the real product facts.", `<button class="inject" data-act="wrong">Wrong price in AI answers</button>`) + board("shelf",
      kpis([["Answers checked", num(n), "the latest ones"], ["Mention Northgate", pct(ours().length / n), `${num(m)} answers`], ["Wrong about Northgate", num(bad.length)], ["Right about Northgate", pct(1 - bad.length / m)]]),
      `<div class="grid two">${VISUAL.shelf()}<div class="stack">${card("Who gets mentioned", bars(["Northgate", "Rival A", "Rival B"].map((b) => [b, S.answers.filter((a) => a.brand === b).length / n, b === "Northgate" ? "" : "#a59a94"]), pct))}${card("The true facts", table(["Shoe", "Price", "Waterproof"], CATALOG.map((c) => [c.name, money(c.price), c.water ? "Yes" : "No"])))}</div></div>`);
  }],
  inventory: [NAMES.inventory, () => {
    const rows = stock(), low = rows.filter((r) => r.risk === "Running out"), high = rows.filter((r) => r.risk === "Too much");
    return head(NAMES.inventory, "Watches stock in every region and warns before shoes run out or pile up.", `<button class="inject" data-act="surge">A rainy month is forecast</button>`) + board("inventory",
      kpis([["Sales at risk", money(total(low.map((r) => Math.max(0, LOW * r.week - r.onHand) * r.price))), "next 5 weeks"], ["Pairs in stock", num(total(rows.map((r) => r.onHand)))], ["Running out", low.length, "less than 5 weeks left"], ["Too much", high.length, "over 26 weeks"]]),
      `<div class="grid">${VISUAL.inventory()}</div>`);
  }],
  portfolio: [NAMES.portfolio, () => {
    const count = (s) => INITIATIVES.filter((i) => status(i) === s).length, worst = INITIATIVES.filter((i) => status(i) === "Late");
    return head(NAMES.portfolio, "Shows which big projects are slipping, and what to do about each.", `<button data-act="brief">Write a status summary</button>`) + board("portfolio",
      kpis([["Benefit once all are live", money(total(INITIATIVES.map((i) => i[5])) * 12), "a year"], ["On track", count("On track")], ["Watch", count("Watch")], ["Late", count("Late")]]),
      `<div class="grid">${VISUAL.portfolio()}</div>` + (S.brief ? `<div class="grid">${card("Status summary", `<p>${count("On track")} of ${INITIATIVES.length} projects ${count("On track") === 1 ? "is" : "are"} on track. ${worst.map((i) => `<b>${i[0]}</b> is ${i[3] - i[2]} points behind plan with ${i[4]} open risks.`).join(" ")}</p><p class="muted">Written by fixed rules from the table above, so every figure can be checked.</p><button class="small" data-act="sendBrief">Send for approval</button>`)}</div>` : ""));
  }],
  contracts: [NAMES.contracts, () => {
    const soon = CONTRACTS.filter((c) => c[2] <= 90);
    return head(NAMES.contracts, "Warns before a contract renews, and shows how much of it is really used.") + board("contracts",
      kpis([["Cost a year, all contracts", money(total(CONTRACTS.map((c) => c[3])))], ["Renewing in 90 days", money(total(soon.map((c) => c[3]))), `${soon.length} contracts`], ["Paid for but not used", money(total(CONTRACTS.map((c) => c[3] * (1 - c[5] / 100)))), "a year"], ["Lowest use", Math.min(...CONTRACTS.map((c) => c[5])) + "%", [...CONTRACTS].sort((a, b) => a[5] - b[5])[0][0]]]),
      `<div class="grid">${VISUAL.contracts()}</div>`);
  }],
  analyst: [NAMES.analyst, () => head(NAMES.analyst, "Type a question and get the answer in seconds. Risky requests are refused before anything runs.") +
    `<div class="grid">${card("Ask", `<form id="ask"><input id="q" maxlength="200" style="width:min(100%,520px)" placeholder="e.g. What are sales by region?" aria-label="Your question"> <button class="pri">Ask</button></form><div class="chips">${[...QUESTIONS.map((x) => x.q), "Delete all orders", "Show customer emails"].map((q) => `<button class="small" data-act="chip" data-arg="${esc(q)}">${esc(q)}</button>`).join("")}</div><p class="muted">This demo knows a fixed set of questions. The full app writes the database query with a language model and checks it the same way.</p>`)}</div>` +
    S.chat.map((r, i) => `<div class="grid">${card(esc(r.question), r.blocked ? `<div class="alert"><span><b>Not answered.</b> ${esc(r.blocked)}</span></div>` : `<p><span class="tag ok">Only reads</span> <span class="tag ok">Approved data</span> <span class="tag ok">No personal data</span> <span class="muted">${r.label}, last 13 weeks</span></p>${bars(r.rows, r.rate ? (v) => v.toFixed(1) + "%" : money)}${fold("sql" + i, "See the database query", `<pre>${esc(r.sql)}</pre>`)}`, "Answer")}</div>`).join("") + board("analyst", "", `<div class="grid">${VISUAL.analyst()}</div>`)],
  roi: [NAMES.roi, () => {
    const n = roiNumbers(), r = S.roi, slider = (key, label, min, max, stepBy, fmt) => `<p><label>${label}: <b>${fmt(r[key])}</b><input type="range" min="${min}" max="${max}" step="${stepBy}" value="${r[key]}" data-roi="${key}"></label></p>`;
    return head(NAMES.roi, "Is an AI tool worth what it costs? Here: the data assistant that 350 colleagues use.") + board("roi",
      kpis([["Time saved is worth", money(n.monthly), "a month"], ["Questions a day", num(n.asks), "from 350 colleagues and you"], ["Hours saved a day", num(n.hours)], ["Pays for itself in", n.payback ? n.payback.toFixed(1) + " months" : "never", "at these assumptions"]]),
      `<div class="grid two">${card("Your assumptions", slider("minutes", "Minutes by hand for one answer", 5, 60, 1, (v) => v + " min") + slider("wage", "Cost of an hour", 25, 150, 1, money) + slider("reuse", "Saved time that is really used", 10, 100, 5, (v) => v + "%") + slider("run", "Running cost a month", 0, 60000, 1000, money) + slider("build", "Cost to build", 0, 500000, 10000, money))}${VISUAL.roi()}</div>`);
  }],
  approvals: ["Approvals", () => head("Approvals", "Nothing that moves money or writes to customers happens without a named person.", `<button data-act="csvLog">Download the log</button>`) +
    `<div class="grid">${card("Waiting", `<p><input id="who" placeholder="Your name" aria-label="Your name" maxlength="80" value="${esc(S.who || "")}"> <input id="why" placeholder="Reason (needed to reject)" aria-label="Reason" maxlength="200" style="width:min(100%,320px)" value="${esc(S.why || "")}"></p>` + table(["Time", "Tool", "Request", "Decision"], S.approvals.map((a, i) => [a.at, a.module, esc(a.item), `<button class="small pri" data-decide="${i}:approved">Approve</button> <button class="small" data-decide="${i}:rejected">Reject</button>`])))}</div>` +
    `<div class="grid">${card("Log", table(["Time", "Person", "Decision", "Tool", "Request", "Reason"], S.log.map((l) => [l.at, esc(l.who), `<span class="tag ${l.decision === "approved" ? "ok" : "bad"}">${l.decision}</span>`, l.module, esc(l.item), esc(l.why)])))}</div>`],
};

/* ---------- sidebar ---------- */
const GROUPS = [["Start here", ["story", "hub"]], ["Customers and marketing", ["funnel", "voice", "retention", "spend", "media", "shelf"]],
  ["Running the business", ["inventory", "portfolio", "contracts"]], ["Data and AI", ["analyst", "roi"]], ["Sign-off", ["approvals"]]];
const ICONS = {
  hub: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", spend: "M4 20V10M10 20V4M16 20v-7M2 20h20",
  media: "M3 10v4l11 5V5zM18 9a4 4 0 0 1 0 6M6 15l1 5h3l-1-4", retention: "M20 12a8 8 0 1 1-3-6.2M17 2v4h-4", voice: "M4 5h16v11H9l-5 4z", funnel: "M3 4h18l-7 8v7l-4 2v-9z",
  shelf: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", inventory: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8",
  portfolio: "M3 8h18v12H3zM9 8V4h6v4M3 13h18", contracts: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7", analyst: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5",
  roi: "M3 17l6-6 4 4 8-9M15 6h6v6", approvals: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5", story: "M7 4l13 8-13 8z",
};
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
function nav(page) {
  return GROUPS.map(([group, keys]) => `<p>${group}</p>` + keys.map((k) => {
    const badge = k === "approvals" && S.approvals.length ? `<b>${S.approvals.length}</b>` : S.alerts.some((a) => a.page === k) ? `<em title="Has an alert"></em>` : "";
    return `<a href="#${k}"${k === page ? ' class="on" aria-current="page"' : ""}>${icon(k)}<span>${PAGES[k][0]}</span>${badge}</a>`;
  }).join("")).join("");
}

/* ---------- actions ---------- */
function burst(n) { for (let i = 0; i < n; i++) step(true); watch(); }
function traffic() { for (let i = 0; i < 240; i++) addVisits(); watch(); }       // four hours of new visits, without moving the clock
const ACTIONS = {
  ...DECISION_ACTIONS, ...MEDIA.actions, ...STORY.actions,
  defect() { if (S.flags.defect !== undefined) return; S.subject.voice = undefined; S.flags.defect = S.minute; burst(60); },
  broken() { S.flags.broken = true; traffic(); },
  fix() { S.flags.broken = false; traffic(); S.alerts = S.alerts.filter((a) => a.page !== "funnel"); toast("Phone checkout works again."); },
  wrong() { S.flags.wrong = true; burst(120); },
  surge() { S.subject.inventory = undefined; S.flags.surge = true; watch(); },
  recommend() { S.spend = bestSpend(); },
  csvRetention() { exportCsv(plan().map((x) => ({ customer: x.c.id, action: ACTIONS3[x.a] })), "contact_list_sample.csv"); },
  escalate(t) { propose(NAMES.voice, `Send ${t} complaints to ${TOPICS[t][0]}`); },
  sendTest(i) { const f = findings()[Number(i)]; if (f) propose(NAMES.funnel, `Test a fix for ${f.device} shoppers, ${f.step}`); },
  chip: askAnalyst,
  brief() { S.brief = true; },
  sendBrief() { propose(NAMES.portfolio, "Send the status summary to the leadership team"); },
  csvLog() { if (S.log.length) exportCsv(S.log, "approval_log.csv"); else toast("The log is empty."); },
};

/* ---------- rendering ---------- */
let timer;
function toast(text) {
  const t = $("#toast");
  t.textContent = text; t.classList.add("show");
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove("show"), 2600);
}
const place = () => location.hash.slice(1).split("/");
const current = () => (PAGES[place()[0]] ? place()[0] : "story");
let shown;
/** A way to find the same control again after a redraw, so a keyboard user does not lose their place. */
const handle = (e) => { if (!e || !e.closest("#view,#nav")) return null; if (e.id) return "#" + e.id; const d = Object.entries(e.dataset).filter(([k]) => !["what", "why", "how"].includes(k)); return d.length ? e.tagName + d.map(([k, v]) => `[data-${k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}="${CSS.escape(v)}"]`).join("") : e.getAttribute("aria-label") ? `${e.tagName}[aria-label="${CSS.escape(e.getAttribute("aria-label"))}"]` : e.getAttribute("href") ? `#nav a[href="${e.getAttribute("href")}"]` : null; };
function render() {
  const page = current(), at = $("#nav").scrollLeft, focus = handle(document.activeElement);
  $("#nav").innerHTML = nav(page); $("#nav").scrollLeft = at;
  const slid = [...document.querySelectorAll("#view .scroll")].map((e) => [e.scrollLeft, e.scrollTop]), same = location.hash === shown;
  try { $("#view").innerHTML = PAGES[page][1](); } catch (error) { console.error(error); $("#view").innerHTML = `<div class="card"><h2>This page could not be drawn</h2><p>Press Reset at the top to start the demo again.</p></div>`; }
  if (same) { document.querySelectorAll("#view .scroll").forEach((e, i) => { if (slid[i]) [e.scrollLeft, e.scrollTop] = slid[i]; }); if (focus) $(focus)?.focus({ preventScroll: true }); }
  shown = location.hash;
  document.body.classList.toggle("reading", page === "story");
  document.title = `${page === "story" ? STORY.title() : PAGES[page][0]} · ${CO.name} demo`;
  $("#clock").textContent = page === "story" && STORY.at().c ? STORY.at().c.day : clock();
  $("#play").textContent = S.running ? "Pause" : "Resume";
}
// a live refresh must not pull a control out from under the person using it
let holding = false;
const busy = () => holding || window.tipOpen() || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || "") || window.getSelection().toString() !== "";
const go = (to) => { if (location.hash === "#" + to) render(); else location.hash = to; };

document.addEventListener("pointerdown", () => (holding = true));
document.addEventListener("pointerup", () => setTimeout(() => (holding = false), 0));
document.addEventListener("toggle", (e) => { if (e.target.dataset?.fold) S.folds[e.target.dataset.fold] = e.target.open; }, true);
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.classList.contains("i") || b.closest("#scout") || b.id === "scout-open") return;
  const { act, arg, label, decide: verdict, go: to } = b.dataset;
  if (b.id === "play") S.running = !S.running;
  else if (b.id === "reset") { reset(); toast("The demo starts again."); }
  else if (to) return go(to);
  else if (act) ACTIONS[act](arg);
  else if (label) {
    const [i, t] = label.split(":"), [m] = S.review.splice(Number(i), 1);
    if (m) { learn(m.text, t); S.messages.push({ ...m, topic: t, confidence: 1 }); S.unsure--; toast(`Learned: ${t}`); }
  } else if (verdict) { const [i, d] = verdict.split(":"); decide(Number(i), d); }
  else return;
  render();
});
document.addEventListener("input", (e) => {
  const t = e.target, d = t.dataset;
  if (t.id === "who") S.who = t.value;
  if (t.id === "why") S.why = t.value;
  if (d.spend) S.spend[d.spend] = Number(t.value);
  if ("cap" in d) S.cap = t.value / 100;
  if ("threshold" in d) S.threshold = Number(t.value);
  if (d.media) MEDIA.set(d.media, t.value);
  if (d.roi) S.roi[d.roi] = Number(t.value);
  if (d.assume) S.assume[d.assume] = Number(t.value);
  if (d.field) { const [page, key] = d.field.split(":"); form(page)[key] = t.value; }
});
document.addEventListener("change", (e) => {
  const { subject } = e.target.dataset;
  if (subject) S.subject[subject] = e.target.value;
  if ("goal" in e.target.dataset) S.goal = e.target.value;
  if (e.target.type === "range" || e.target.matches("[data-subject],[data-goal],[data-media]")) { e.target.blur(); render(); }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id !== "ask") return;
  const q = $("#q").value.trim();
  if (!q) return toast("Type a question first.");
  askAnalyst(q); document.activeElement.blur(); render();
});
const showCurrent = () => { const n = $("#nav"), a = n.querySelector(".on"); n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; };
window.addEventListener("hashchange", () => { window.scrollTo(0, 0); render(); showCurrent(); });

reset();
render();
showCurrent();
let beat = 0;
setInterval(() => {
  if (!S.running || document.hidden || current() === "story") return;            // the story waits for its reader
  const speed = Number($("#speed").value);
  for (let i = 0; i < speed; i++) step(false);
  if (++beat % 2 === 0 && !busy()) render();
}, 1000);
