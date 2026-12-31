// Ask Scout AI: answers questions about the page you are on, from the figures on it. Runs in the browser; nothing is sent anywhere.
const BOT = "Scout AI";                          // change the name here
const ABOUT = {                                  // words that point at a project
  media: /ad results|\bads? work|\badvertisers?\b|holdout|increment|attribution|last.ad|client report|sponsored/,
  spend: /budget|media|advertis|marketing|\bmmm\b|mix model|search|social|video/, retention: /retention|remind|discount|loyal|churn|unsubscri/,
  voice: /complain|feedback|message|voice|quality/, funnel: /funnel|checkout|conversion|phones?\b|problem step/, shelf: /shelf|assistant|catalogue|wrong (price|claim|answer)/,
  inventory: /inventory|stock|reorder|weeks of cover/, portfolio: /projects?\b|on track|\blate\b/, contracts: /contract|vendor|renew|licen[cs]es?|unused/,
  analyst: /returns?\b(?! fade)|come back|loafer|\bsql\b/, roi: /\broi\b|pay(s|back)? (back|for)|worth its cost|hours saved/,
};
const plain = (html) => { const d = document.createElement("div"); d.innerHTML = html; return d.textContent.trim(); };
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const here0 = () => (current() === "story" ? STORY.at().key || "hub" : current());      // inside a story, the chat talks about its tool
const key = (s) => " " + s.toLowerCase().replace(/[^a-z0-9$%]+/g, " ").trim() + " ";
const figuresOf = (page) => { SEEN = []; PAGES[page][1](); return SEEN; };
const ALIAS = [[/last.ad|report claim/, "sales the ad report claims"], [/screens?\b/, "extra sales from store screens"], [/unused|not used/, "paid for but not used"], [/run(ning)? out|shortage/, "running out"], [/overstock|too much stock/, "too much"], [/behind plan|slipping|late projects?/, "late"], [/mentioned/, "mention northgate"], [/how much stock/, "pairs in stock"], [/payback/, "pays for itself in"], [/conversion/, "visits that end in an order"], [/revenue today|sales today/, "sales today"]];
function explained(page, text) {
  // section titles such as “How sure are we?” are questions themselves, so they are explained only when asked about by name
  const q = key(text + " " + ALIAS.filter(([m]) => m.test(text)).map(([, n]) => n).join(" ")), names = [...Object.keys(INFO[page] || {}), ...(/mean|explain|section/.test(text) ? Object.keys(INFO.shared) : [])].filter((n) => n.length > 3 && q.includes(key(n)));
  const name = names.sort((a, b) => b.length - a.length)[0];
  if (!name) return null;
  const figure = figuresOf(page).find(([l]) => l === name), [what, matters, helps] = INFO[page]?.[name] || INFO.shared[name];
  return [figure ? `${name} is ${plain(String(figure[1]))}${figure[2] ? ` (${plain(String(figure[2]))})` : ""} right now.` : "", what, matters, helps].filter(Boolean).join(" ");
}
function overall(text) {
  if (/problem.*solve|what (is|does) this/.test(text)) return `This page is for this problem: ${PROBLEM.hub} It brings the eleven tools together and puts the most valuable decision first.`;
  if (/alert|problem|happening|issue/.test(text)) return S.alerts.length ? "Current alerts: " + S.alerts.slice(0, 3).map((a) => a.text).join(" ") : "There are no alerts right now. Press a button at the top of “Today's decisions” to cause one.";
  if (!/first|should|\bdo\b|biggest|priorit|next|summar|today|decision|most|recommend|suggest/.test(text)) return null;
  const list = Object.keys(DECISIONS).map(solve).filter((x) => !x.doNothing).map((x) => ({ x, month: (x.best.mean / x.weeks) * 4.33 })).sort((a, b) => b.month - a.month).slice(0, 3);
  return "The biggest decisions waiting are: " + list.map(({ x, month }, i) => `${i + 1}) ${x.module}: ${lower(x.best.name)}, about ${money(month)} a month (${x.verdict.toLowerCase()})`).join("; ") + ". Ask about any of them by name.";
}
/** One question, answered from the figures: { text, page, link }. */
function scout(question, page) {
  const text = question.toLowerCase().trim(), named = Object.keys(ABOUT).find((p) => p !== page && ABOUT[p].test(text)), here = ABOUT[page]?.test(text);
  if (/^(please |can you |could you |now )*(delete|drop|truncate|erase|insert|update|change)\b/.test(text)) return { text: "I can only read and explain. I cannot change or delete anything.", page };
  if (/\b(e-?mails?|phone|address(es)?|passwords?|card numbers?)\b/.test(text)) return { text: "I cannot share personal data. None is stored in this demo.", page };
  if (/^(hi|hello|hey|help)\b|what can (you|i)|who are you/.test(text)) return { text: `I am ${BOT}. I explain the figures and the suggestion on this page. Ask what to do, how sure it is, what could change it, or what a figure means.`, page };
  if (/how (big|many) .*(company|stores?|shops?|customers?|northgate)|about the company|who is northgate/.test(text)) return { text: `${CO.name} is an invented shoe retailer: ${num(CO.stores)} stores and an online shop, about ${money(CO.sales)} in sales a year (${CO.online * 100}% online) and ${num(CO.customers)} customers. All data is simulated.`, page };
  const sales = /(revenue|sales|sells?|selling)\b.*\b(region|channel|product|shoe)|(region|channel|product|shoe)s?\b.*\b(revenue|sales|sells?|selling)|return rate/.test(text);
  if (sales && page !== "spend") {
    askAnalyst(question); const r = S.chat.shift();
    if (r.rows) return { text: `${r.label} by ${QUESTIONS.find((x) => x.label === r.label && x.match.test(text))?.key || "group"}, for the last 13 weeks: ` + r.rows.slice(0, 5).map(([k, v]) => `${k} ${r.rate ? v.toFixed(1) + "%" : money(v)}`).join(", ") + ".", page, link: "analyst" };
  }
  const own = !named || here ? explained(page, text) : null;
  if (own) return { text: own, page };
  const at = named && !here ? named : page, link = at !== page ? at : null;
  const other = link && explained(at, text);
  if (other) return { text: other, page: at, link };
  if (!DECISIONS[at]) return { text: overall(text) || "That depends on the project. Ask about one by name, for example “How sure are you about the contracts decision?”", page: at, unknown: true };
  const x = solve(at), b = x.best, name = PAGES[at][0], say = (t) => ({ text: t, page: at, link });
  const story = x.scenarios.find((s) => key(s.name).split(" ").filter((w) => w.length > 4 && key(text).includes(` ${w} `)).length > 1);
  if (story) return say(`If this happens (${lower(story.name)}), the suggestion gives ${signed(story.value)}. ${story.holds ? "It would still be the best choice." : `“${story.other.name}” would be better.`}`);
  if (/what if|scenario|go(es)? wrong|differently/.test(text)) return say(`I tried ${x.scenarios.length} events. ` + x.scenarios.map((s) => `${s.name}: ${signed(s.value)}${s.holds ? "" : `, and “${s.other.name}” becomes better`}`).join(". ") + ".");
  if (/\btests?\b|find out|experiment|before (we|i) (commit|decide)/.test(text)) return say(x.test ? `Yes, one is worth running first: ${lower(x.test.test.name)}. It costs ${money(x.test.test.cost)}, takes ${x.test.test.days} days and is worth up to ${money(x.test.worth)}.` : "No test is worth its cost right now. The answer would be unlikely to change the decision.");
  if (/chang|driv|sensitiv|matters? most|depend|flip/.test(text)) { const d = x.drivers.filter((v) => v.swing > 1)[0]; return say(d ? `The input that matters most is “${d.d.label}”. Across its likely range the result goes from ${money(Math.min(d.lowEnd, d.highEnd))} to ${money(Math.max(d.lowEnd, d.highEnd))}. ${against(x)}` : "Nothing moves the result, because the suggestion is to change nothing."); }
  if (/risk|worst|sure|confiden|certain|reason not|trust|downside|lose/.test(text)) return say((x.doNothing ? "The suggestion is to change nothing, so there is nothing to lose by acting. " : `It comes out ahead in ${odds(b.beats)} of the futures tried. A bad case is ${money(b.low)} and a good case is ${money(b.high)}. `) + against(x).replace(/ The bad case is .*$/, ""));
  if (/option|choices?\b|alternative|compare|instead/.test(text)) return say("The choices are: " + x.choices.map((c, i) => `${c.name} (${i ? signed(c.mean) : "$0"}${c.breaks ? ", not allowed: " + lower(c.breaks) : ""})`).join("; ") + ".");
  if (/evidence|source|based on|assum|data/.test(text)) return say("The result rests on: " + x.inputs.map((d) => `${lower(d.label)} ${d.fmt(d.mid)} (${GRADE[d.strength].toLowerCase()} evidence)`).join("; ") + ".");
  if (/how much|\bcosts?\b|price of/.test(text)) return say(`“${b.name}” costs ${money(b.cost)} up front and is expected to bring ${money(b.mean)} ${x.period}.`);
  if (/\bwho\b|\bwhen\b|deadline|owner/.test(text)) return say(`${x.owner} decides. By when: ${lower(x.due)}.`);
  if (/problem|purpose|what (is|does) (this|it)|what.*(page|app|tool)/.test(text)) return say(`${name} is for this problem: ${PROBLEM[at]}`);
  if (/should|recommend|suggest|\bdo\b|action|best|\bwhy\b|decid|next|answer|summar/.test(text) || (link && text.split(" ").length < 5)) return say(x.doNothing ? `${x.verdict}: ${lower(b.name)}. No allowed choice is expected to do better ${x.period}. ${against(x)}` : `${x.verdict}: ${lower(b.name)}. It is expected to bring ${money(b.mean)} ${x.period}, and it comes out ahead in ${odds(b.beats)} of the futures tried. ${against(x)}`);
  return { text: "I do not have an answer to that. I can explain this page's figures, its suggestion, the risks, the other choices and the evidence.", page, unknown: true };
}
const ASKS = (page) => (DECISIONS[page] ? ["What should we do?", "How sure are you?", "What could change the answer?", "What problem does this solve?"] : ["What needs a decision first?", "Are there any alerts?", "What are sales by region?"]);

(() => {
  const panel = document.createElement("aside"), opener = document.getElementById("scout-open");
  panel.id = "scout"; panel.hidden = true; panel.setAttribute("aria-label", "Ask " + BOT);
  panel.innerHTML = `<header><b>Ask ${BOT}</b><button type="button" class="small" id="scout-close" aria-label="Close">✕</button></header>
    <div id="scout-log" role="log" aria-live="polite"></div><div id="scout-asks"></div>
    <form id="scout-form"><input id="scout-q" maxlength="200" autocomplete="off" aria-label="Your question" placeholder="Ask about this page"><button class="pri">Ask</button></form>
    <small>Answers use the figures on this page and fixed rules, not a language model. Nothing leaves your browser.</small>`;
  document.body.append(panel);
  opener.append("Ask " + BOT);
  const log = panel.querySelector("#scout-log"), box = panel.querySelector("#scout-q"), asks = panel.querySelector("#scout-asks");
  let last = null;                               // the project of the last answer, so “why?” and “how sure?” follow on
  const bubble = (who, text) => { const p = document.createElement("p"); p.className = who; p.textContent = text; log.append(p); return p; };
  const chips = () => asks.replaceChildren(...ASKS(here0()).map((q) => { const b = document.createElement("button"); b.type = "button"; b.className = "small"; b.textContent = q; b.onclick = () => ask(q); return b; }));
  function ask(q) {
    bubble("me", q);
    const r = scout(q, here0() === "hub" && last && !/first|alert|overall|everything/i.test(q) ? last : here0()), p = bubble("bot", r.text);
    last = DECISIONS[r.page] ? r.page : null;
    const to = r.link || (r.page !== here0() ? r.page : null);
    if (to) { const a = document.createElement("a"); a.href = "#" + to; a.textContent = "Open " + PAGES[to][0]; p.append(document.createElement("br"), a); }
    log.scrollTop = log.scrollHeight;
  }
  const show = (on) => { panel.hidden = !on; opener.setAttribute("aria-expanded", String(on)); if (on) { chips(); if (!log.childElementCount) bubble("bot", `Hi, I am ${BOT}. Ask me about this page.`); box.focus(); } else opener.focus(); };
  opener.addEventListener("click", () => show(panel.hidden));
  panel.querySelector("#scout-close").addEventListener("click", () => show(false));
  panel.addEventListener("keydown", (e) => { if (e.key === "Escape") show(false); });
  panel.querySelector("#scout-form").addEventListener("submit", (e) => { e.preventDefault(); e.stopPropagation(); const q = box.value.trim(); if (q) { box.value = ""; ask(q); } });
  addEventListener("hashchange", () => { last = null; chips(); });
})();
