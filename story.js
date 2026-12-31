// The walk-through: one week at the invented retailer. Each chapter is one real use case in four short steps, ending with the reader's own decision.
"use strict";
const STORY = (() => {
  const TITLES = ["What happened", "What the data shows", "What to do", "Your decision"];
  // key, day, title, who asks, event to start, what happened, the figure to look at first, what the picture means, what the chapter shows
  const CHAPTERS = [
    { key: "funnel", day: "Monday", title: "Phone orders are dropping", who: "Head of Digital", event: "broken",
      happened: () => ["The website was updated last night. This morning total sales look almost normal, so nobody is worried. But seven in ten visits come from phones, and something there is wrong.", "Head of Digital: “Is it just a slow Monday, or did we break something?”"],
      figures: () => { const f = findings()[0]; return f && [["Orders lost a day", num(f.orders)], ["Sales lost a day", money(f.lost)], ["Go on to payment", pct(f.now), `${pct(f.usual)} is usual`]]; },
      means: () => { const f = findings()[0]; return f ? `Every step looks normal except one. On phones, ${pct(f.now)} go on from ${f.step}, and ${pct(f.usual)} is usual. Computers are fine. That points to the phone checkout page, not to a slow day.` : "Every step is at its usual rate now."; },
      learn: "A small drop for one group of shoppers disappears in the total. Checking each step for each device finds it the same morning." },
    { key: "voice", day: "Monday", title: "“The sole came apart”", who: "Head of Suppliers", event: "defect",
      happened: () => ["A new delivery of sneakers reached the stores last week. Customers send about 4,000 messages a day by email, chat and reviews. Nobody can read them all.", "Head of Suppliers: “Are these a few angry customers, or do we have bad shoes?”"],
      figures: () => { const t = topicStats().sort((a, b) => b.now - b.usual - (a.now - a.usual))[0]; return [["Messages in the last hour", num(total(topicStats().map((x) => x.now)))], [`About ${t.topic}`, num(t.now), `${num(t.usual)} is usual`], ["Owner", t.owner]]; },
      means: () => { const t = topicStats().find((x) => x.rising); return t ? `Four topics are normal. Messages about ${t.topic} are ${(t.now / Math.max(1, t.usual)).toFixed(1)} times the usual number, and they use the same words: sole, stitching, leather. This is a real fault.` : "All topics are close to their usual number now."; },
      learn: "Sorting every message as it arrives turns a pile of complaints into one clear signal with one owner, days before the returns come in." },
    { key: "inventory", day: "Tuesday", title: "Rain is coming, boots are not", who: "Stock Planner", event: "surge",
      happened: () => ["The forecast promises a wet month. Demand for waterproof shoes jumps by about 60%. There are plenty of boots in the company, but not in the right places.", "Stock Planner: “Which stores will run out first, and is there time to do something?”"],
      figures: () => { const low = stock().filter((r) => r.risk === "Running out"); return [["Sales at risk", money(total(low.map((r) => Math.max(0, LOW * r.week - r.onHand) * r.price))), "next 5 weeks"], ["Running out", low.length, "shoe types in a region"], ["First to run out", low.length ? low[0].cover.toFixed(1) + " weeks" : "–", low.length ? `${low[0].product}, ${low[0].region}` : ""]]; },
      means: () => { const r = stock(), low = r[0], more = [...r].reverse().find((x) => x.product === low.product); return `${low.product}s in the ${low.region} last only ${low.cover.toFixed(1)} weeks, but a normal order takes about 5. The ${more.region} has enough for ${more.cover.toFixed(0)} weeks.`; },
      learn: "The total stock looked healthy. Looking at each shoe in each region shows both the shortage and where the spare pairs are." },
    { key: "shelf", day: "Tuesday", title: "The AI assistant quotes a wrong price", who: "Head of Ecommerce", event: "wrong",
      happened: () => ["A shopper comes to a store and asks for a $50 sneaker. It costs $70. An AI assistant told them the price. More and more shoppers ask an assistant before they buy.", "Head of Ecommerce: “What else are these assistants saying about us?”"],
      figures: () => { const bad = wrongAnswers(), m = ours().length || 1; return [["Answers checked", num(S.answers.length)], ["Mention us", num(m)], ["Wrong about us", num(bad.length), `${pct(bad.length / m)} of them`]]; },
      means: () => { const n = {}; wrongAnswers().forEach((x) => (n[x.item.name] = (n[x.item.name] || 0) + 1)); const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return top ? `Most mistakes are about one product: the ${top[0]}, in ${num(top[1])} answers. An old price is still on other websites, and the assistants copy it.` : "The answers are right now."; },
      learn: "You cannot change an AI assistant. You can check what it says every day and correct the pages it learns from." },
    { key: "spend", day: "Wednesday", title: "Where should $104 million go?", who: "Head of Marketing", event: "",
      happened: () => ["Northgate spends $2M a week on search, social media and video ads. The search platform reports $5.20 in sales for every $1. It wants a bigger budget next quarter.", "Head of Marketing: “Finance asks what we really get for this money.”"],
      figures: () => [["Ad spend a week", money(total(Object.values(SPEND).map((c) => c.base)))], ["Search claims, per $1", cents(SPEND.search.claim)], ["Search really brings", cents(SPEND.search.roi), "proven by a test"]],
      means: () => "Search was switched off in some regions for 8 weeks, and most of its sales came in anyway: those shoppers were already looking for Northgate. Social media is worth about twice as much per $1.",
      learn: "Ad platforms report the sales they were near. A simple test shows the sales they caused, and the same budget then earns more." },
    { key: "media", day: "Wednesday", title: "A brand asks: did our ads work?", who: "Ads Team Lead", event: "",
      happened: () => ["Shoe brands pay Northgate to advertise on its website and in its stores. One of them, a running brand, wants proof before it signs for another year.", "Ads Team Lead: “Their report says the ads were a huge success. Can we stand behind that?”"],
      figures: () => { const l = MEDIA.results().filter((r) => r.brand === "Running brand" && r.claimed !== null), a = total(l.map((r) => r.claimed)), b = total(l.map((r) => r.extra)); return [["Sales the ad report claims", money(a)], ["Extra sales the ads caused", money(b)], ["Ad spend", money(total(l.map((r) => r.spend)))]]; },
      means: () => "Some shoppers were left out of the ads on purpose. Many of them bought anyway. The difference between the two groups is what the ads really caused, and it is much smaller than the report says.",
      learn: "Only claims that a test supports go to the brand. A smaller true number keeps the client longer than a big one that fails later." },
    { key: "retention", day: "Thursday", title: "1.8 million customers have gone quiet", who: "Customer Marketing Manager", event: "",
      happened: () => ["1.8 million customers bought before, but not in the last 3 to 12 months. The usual plan is to send all of them a 15% discount.", "Customer Marketing Manager: “Do we give money away to people who would have come back anyway?”"],
      figures: () => { const p = plan(), n = p.filter((x) => x.a).length * each(); return [["Quiet customers", num(CO.quiet)], ["Worth writing to", num(n)], ["Better left alone", num(CO.quiet - n)]]; },
      means: () => "A discount changes the mind of some people and is wasted on others. For each customer the tool compares three futures: no message, a reminder and a discount. Only the difference counts.",
      learn: "The best list is not everyone, and not the customers most likely to leave. It is the people whose decision a message really changes." },
    { key: "analyst", day: "Thursday", title: "Why do so many loafers come back?", who: "Head of Product", event: "",
      happened: () => ["In the weekly meeting someone says that loafers are often returned. Nobody has the figure. The data team is busy until next Tuesday.", "Head of Product types: “Which shoes come back most often online?”"],
      figures: () => { const r = answerRows(QUESTIONS[3]); return [["Most returned", r[0][0]], ["Comes back", r[0][1].toFixed(0) + "%", "of pairs bought online"], ["Time to answer", "seconds", "instead of days"]]; },
      means: () => "The tool wrote a database query, checked that it only reads approved data, and ran it. The person sees the answer and the query. A request to delete data or to see customer emails is refused.",
      learn: "Everyday questions no longer wait for a specialist, and the data stays safe because the checks do not depend on the AI." },
    { key: "contracts", day: "Friday", title: "A $6.8 million contract is about to renew", who: "Head of Purchasing", event: "",
      happened: () => ["The cloud hosting contract renews by itself in 45 days. After the notice date, in 15 days, Northgate is locked in for another year.", "Head of Purchasing: “Are we even using what we pay for?”"],
      figures: () => { const c = CONTRACTS[0]; return [["Cost a year", money(c[3])], ["Really used", c[5] + "%"], ["Days to give notice", c[2] - 30]]; },
      means: () => `Only ${CONTRACTS[0][5]}% of the hosting is used. The rest costs about ${money(CONTRACTS[0][3] * (1 - CONTRACTS[0][5] / 100))} a year. The contract allows a smaller plan, but only before it renews.`,
      learn: "The saving was in the contract all along. Reading every contract for dates and terms gives the team time to negotiate." },
    { key: "portfolio", day: "Friday", title: "The project nobody says is late", who: "Chief Operating Officer", event: "",
      happened: () => ["Six big projects are running. Each one sends its own report, and each report says “good progress”. The loyalty app should be live before the holidays.", "Chief Operating Officer: “Which one will let us down?”"],
      figures: () => { const w = INITIATIVES.filter((i) => status(i) === "Late"), i = [...w].sort((a, b) => b[3] - b[2] - (a[3] - a[2]))[0]; return [["Late projects", w.length, `of ${INITIATIVES.length}`], ["Furthest behind", i[0]], ["Behind plan", `${i[3] - i[2]} points`, `${i[4]} open risks`]]; },
      means: () => "Done and planned stand side by side for every project. The gap and the open risks show who needs help now, whatever the report says.",
      learn: "One honest table replaces six reports, and the leadership meeting starts with the decision." },
    { key: "roi", day: "Friday", title: "Is the AI worth its cost?", who: "Finance Director", event: "",
      happened: () => ["350 colleagues use the data assistant from Thursday's chapter. It costs $9,000 a month to run and cost $180,000 to build.", "Finance Director: “It is popular. But does it pay for itself?”"],
      figures: () => { const n = roiNumbers(); return [["Time saved is worth", money(n.monthly), "a month"], ["Questions a day", num(n.asks)], ["Pays for itself in", n.payback ? n.payback.toFixed(1) + " months" : "never"]]; },
      means: () => "The value rests on two assumptions: how long an answer took by hand, and how much of the saved time is really used. Both are shown, and you can change them.",
      learn: "An AI tool deserves the same question as any other cost. If the assumptions are open, finance can trust the answer or challenge it." },
  ];
  const keys = CHAPTERS.map((c) => c.key), has = (page) => keys.includes(page);
  function at() {                                // where the reader is, from the address: #story/funnel/2
    const [, key, step] = place(), i = keys.indexOf(key);
    return i < 0 ? { i: -1 } : { i, key, c: CHAPTERS[i], step: Math.min(4, Math.max(1, Number(step) || 1)) };
  }
  const title = () => { const { c } = at(); return c ? c.title : "One week at Northgate"; };
  const bar = (name, body) => `<div class="card"><h2>${name}</h2>${body}</div>`;

  function start() {
    const done = Object.keys(S.story.done).length, results = Object.values(S.story.done), next = CHAPTERS.find((c) => !S.story.done[c.key]) || CHAPTERS[0];
    return `<div class="head"><div><h1>One week at ${CO.name}</h1><p>A shoe retailer with 1,100 stores and an online shop. Eleven everyday problems, each solved with one tool. You make the decisions.</p></div><div class="acts"><button data-go="story/${next.key}/1">${done ? "Continue the story" : "Start the story"}</button><button data-go="hub" class="inject">Skip to the tools</button></div></div>`
      + kpis([["Sales a year", "$2.4B", "a quarter of it online"], ["Customers", num(CO.customers), "bought in the last year"], ["Orders a day", num(CO.orders), "about 45 in each store"], ["Stores", num(CO.stores), "in four regions"]])
      + (done ? `<div class="grid">${bar("Your decisions so far", `<p><b>${done} of ${CHAPTERS.length}</b> chapters done. Together your decisions were expected to bring ${signed(total(results.map((r) => r.mean)))} and brought <b>${signed(total(results.map((r) => r.actual)))}</b>.</p>`)}</div>` : "")
      + `<div class="grid two">${[...new Set(CHAPTERS.map((c) => c.day))].map((day) => bar(day, CHAPTERS.map((c, i) => ({ c, i })).filter(({ c }) => c.day === day).map(({ c, i }) => `<div class="step"><i>${i + 1}</i><div><b>${c.title}</b><p class="muted">${NAMES[c.key]}</p></div><button class="${S.story.done[c.key] ? "" : "pri"}" data-go="story/${c.key}/1">${S.story.done[c.key] ? "Again" : "Open"}<span class="sr">: ${c.title}</span></button></div>`).join(""))).join("")}${bar("About this demo", `<p>${CO.name} is invented. Its size is close to a real shoe chain, and all data is simulated in your browser. Each chapter takes about a minute. Stop at any point and open the full tool.</p>`)}</div>`;
  }
  function choose({ key }) {
    const r = S.story.done[key], x = r ? r.x : solve(key);
    if (r) {
      const good = r.actual >= Math.min(r.low, r.high) - 1 && r.actual <= r.high + 1;
      return bar(`You chose: ${r.choice}`, `<div class="grid k flat"><div class="card kpi"><small>Expected ${r.period}</small><div class="num">${signed(r.mean)}</div><small>likely ${money(r.low)} to ${money(r.high)}</small></div><div class="card kpi"><small>What happened</small><div class="num">${signed(r.actual)}</div><small>${good ? "inside the likely range" : "outside the likely range, which happens about 2 times in 10"}</small></div></div><p>${r.followed ? "You followed the suggestion." : `You went against the suggestion, which was “${r.suggested}”.`} The result is simulated, with the same doubts a real one would have. <button class="small" data-act="storyAgain" data-arg="${key}">Choose again</button></p>`)
        + bar("What this chapter shows", `<p class="say">${CHAPTERS[keys.indexOf(key)].learn}</p>`);
    }
    return bar(x.question, `<p>You are the ${x.owner}. ${x.due}. What do you do?</p>` + (x.test ? `<div class="alert"><span><b>Not sure?</b> You can first ${lc(x.test.test.name)}. It costs ${money(x.test.test.cost)} and takes ${x.test.test.days} day${x.test.test.days === 1 ? "" : "s"}.</span><button class="small" data-act="runTest" data-arg="${key}:${x.test.d.key}">Do this test first</button></div>` : "")
      + x.choices.map((c) => `<div class="step pick"><div><b>${c.name}</b> ${c === x.best ? '<span class="tag ok">Suggested</span>' : ""}${c.breaks ? `<span class="tag bad">Not allowed: ${lc(c.breaks)}</span>` : ""}<p class="muted">${c === x.choices[0] ? "Changes nothing" : `Expected ${signed(c.mean)}, in a bad case ${money(c.low)}. Costs ${money(c.cost)} now.`}</p></div><button class="${c === x.best ? "pri" : ""}" data-act="storyDecide" data-arg="${key}:${c.key}"${c.breaks ? " disabled" : ""}>Choose<span class="sr">: ${c.name}</span></button></div>`).join(""));
  }
  const lc = (s) => s[0].toLowerCase() + s.slice(1);
  function suggestion({ key }) {
    const x = solve(key), b = x.best, others = x.choices.filter((c) => c !== b);
    return `<section class="verdict"><div class="ask"><h2>${x.question}</h2><p>The tool tried ${x.choices.length} choices in 2,000 possible futures.</p>${others.map((c) => `<p class="muted">${c.name}: ${c === x.choices[0] ? "$0, changes nothing" : signed(c.mean)}${c.breaks ? ` (not allowed: ${lc(c.breaks)})` : ""}</p>`).join("")}</div>
      <div class="answer"><p><span class="tag ${TONE[x.verdict]}">${x.verdict}</span>${why("The suggestion")}</p><h2>${b.name}</h2>${x.doNothing ? `<p>No allowed choice is expected to do better ${x.period}.</p>` : `<p><b class="num">${signed(b.mean)}</b> expected ${x.period}.</p><p>Likely between ${money(b.low)} and ${money(b.high)}. It pays off in <b>${odds(b.beats)}</b> of the futures.</p>`}<p class="con"><b>Strongest reason not to:</b> ${against(x)}</p></div></section>`;
  }
  function page() {
    const w = at();
    if (w.i < 0) return start();
    const { c, i, key, step } = w, prev = step > 1 ? `story/${key}/${step - 1}` : i ? `story/${keys[i - 1]}/1` : "story", next = step < 4 ? `story/${key}/${step + 1}` : i < CHAPTERS.length - 1 ? `story/${keys[i + 1]}/1` : "story";
    if (!S.story.begun[key]) { S.story.begun[key] = true; if (c.event) ACTIONS[c.event](); }
    const [text, quote] = c.happened(), fig = c.figures(), ready = step < 4 || S.story.done[key];
    const body = step === 1 ? `<div class="grid">${bar("What happened", `<p class="say">${text}</p><blockquote>${quote}</blockquote>`)}</div>`
      : step === 2 ? (fig ? kpis(fig) : "") + `<div class="grid two"><div>${key === "media" ? MEDIA.gapCard() : VISUAL[key]()}</div>${bar("What this means", `<p class="say">${c.means()}</p>`)}</div>`
      : step === 3 ? suggestion(w) : `<div class="grid">${choose(w)}</div>`;
    return `<div class="head"><div><p class="problem">${c.day} · Chapter ${i + 1} of ${CHAPTERS.length}</p><h1>${c.title}</h1><p>Tool: ${NAMES[key]}</p></div><div class="acts"><button data-go="story" class="inject">All chapters</button><button data-go="${key}">Open the full tool</button></div></div>
      <ol class="path">${TITLES.map((t, n) => `<li class="${n + 1 === step ? "on" : n + 1 < step ? "past" : ""}"${n + 1 === step ? ' aria-current="step"' : ""}><button data-go="story/${key}/${n + 1}"><i>${n + 1}</i><span>${t}</span></button></li>`).join("")}</ol>${body}
      <div class="turn"><button data-go="${prev}">← Back</button><button class="${ready ? "pri" : ""}" data-go="${next}">${step < 4 ? `Next: ${TITLES[step].toLowerCase()} →` : i < CHAPTERS.length - 1 ? `${ready ? "Next chapter" : "Skip"}: ${CHAPTERS[i + 1].title} →` : "Finish the week →"}</button></div>`;
  }
  const actions = {
    storyDecide(arg) {
      const [key, pickKey] = arg.split(":"), x = solve(key), c = x.choices.find((o) => o.key === pickKey);
      if (!c || c.breaks) return;
      record(x, c, `You, as ${x.owner}`, "Decided in the story", true);
      S.decisions[0].checked = true;
      S.story.done[key] = { ...S.decisions[0], x: { question: x.question } };
      window.scrollTo(0, 0);
    },
    storyAgain(key) { delete S.story.done[key]; S.flags[{ funnel: "broken", shelf: "wrong", inventory: "surge" }[key]] = true; if (key === "voice") ACTIONS.defect(); if (key === "funnel") traffic(); if (key === "shelf") burst(120); if (key === "inventory") S.moved = {}; },
  };
  return { at, has, title, page, actions, CHAPTERS };
})();
