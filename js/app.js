/* EC600C dashboard — app logic */
(function () {
  "use strict";
  const REPO = "nitheeshk-hash/itc-dashboard";
  const MC = { 1: "var(--m1)", 2: "var(--m2)", 3: "var(--m3)", 4: "var(--m4)", 5: "var(--m5)", 6: "var(--m6)" };

  /* ---------------- utilities ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const userText = (s) => esc(s).replace(/\n/g, "<br>");
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const log2 = (x) => Math.log(x) / Math.LN2;
  const f = (x, d = 4) => (Number.isFinite(x) ? (+x.toFixed(d)).toString() : "—");

  function renderMath(el) {
    if (!window.renderMathInElement) return;
    renderMathInElement(el, {
      delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }],
      throwOnError: false, ignoredClasses: ["math", "no-math"],
    });
    $$(".math[data-tex]", el).forEach((m) => {
      if (m.dataset.done) return;
      try { katex.render(m.dataset.tex, m, { displayMode: true, throwOnError: false }); } catch { m.textContent = m.dataset.tex; }
      m.dataset.done = 1;
    });
  }
  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2400);
  }
  function modal(html) { $("#modalBody").innerHTML = html; $("#modal").hidden = false; renderMath($("#modalBody")); }
  $("#modalX").onclick = () => ($("#modal").hidden = true);
  $("#modal").onclick = (e) => { if (e.target.id === "modal") $("#modal").hidden = true; };

  /* ---------------- content model ---------------- */
  let PUB = Object.assign({ questions: [], equations: [], derivations: [], updated: 0 }, window.USER_CONTENT || {});
  const LISTKEY = { question: "questions", equation: "equations", derivation: "derivations" };
  const kindOf = (it) => it.kind || (it.steps !== undefined ? "derivation" : it.q !== undefined ? "question" : "equation");
  // right after "Publish now", GitHub Pages needs ~1 min to rebuild: show this browser's freshly published copy meanwhile
  const PENDING = load("itc-pending-pub", null);
  if (PENDING && PENDING.updated > (PUB.updated || 0)) PUB = PENDING; else localStorage.removeItem("itc-pending-pub");
  PUB.derivations = PUB.derivations || [];
  let LOCAL = load("itc-local", { items: {}, deleted: [] });
  const strip = (o) => { const c = { ...o }; delete c.kind; delete c.draft; delete c.mine; delete c.status; return c; };

  // drop local edits that are now identical to what's published (i.e. already uploaded)
  (function syncLocal() {
    const pubAll = {};
    PUB.questions.forEach((q) => (pubAll[q.id] = q));
    PUB.equations.forEach((e) => (pubAll[e.id] = e));
    PUB.derivations.forEach((d) => (pubAll[d.id] = d));
    for (const id of Object.keys(LOCAL.items)) {
      if (pubAll[id] && JSON.stringify(pubAll[id]) === JSON.stringify(strip(LOCAL.items[id]))) delete LOCAL.items[id];
    }
    LOCAL.deleted = LOCAL.deleted.filter((id) => pubAll[id]);
    save("itc-local", LOCAL);
  })();

  function userItems(kind) {
    const pubList = PUB[LISTKEY[kind]];
    const out = [];
    for (const p of pubList) {
      if (LOCAL.deleted.includes(p.id)) continue;
      if (LOCAL.items[p.id]) out.push({ ...LOCAL.items[p.id], mine: true, draft: true, status: "edited" });
      else out.push({ ...p, mine: true, status: "published" });
    }
    for (const it of Object.values(LOCAL.items)) {
      if (it.kind !== kind || pubList.some((p) => p.id === it.id)) continue;
      out.push({ ...it, mine: true, draft: true, status: "new" });
    }
    return out;
  }
  let ALL_EQ = [], ALL_Q = [], ALL_D = [], EQ = {};
  const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
  const niceDate = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  function rebuild() {
    ALL_EQ = EQUATIONS.concat(userItems("equation"));
    ALL_Q = QUESTIONS.concat(userItems("question").filter((q) => window.ADMIN_MODE || !q.date || q.date <= today()));
    EQ = {}; ALL_EQ.forEach((e) => (EQ[e.id] = e));
    ALL_D = userItems("derivation");
  }
  rebuild();

  /* ---------- automatic hint equations (keyword matching, no AI needed) ---------- */
  function eqKeywords(e) {
    if (HINT_KEYWORDS[e.id]) return HINT_KEYWORDS[e.id];
    const own = (e.keywords || "").split(/[,;\n]/).map((k) => k.trim().toLowerCase()).filter(Boolean);
    return own.length ? own : [e.title.toLowerCase()];
  }
  function autoHints(text, m, max = 4) {
    const t = " " + String(text || "").toLowerCase().replace(/\s+/g, " ") + " ";
    if (t.trim().length < 8) return [];
    const all = ALL_EQ.map((e) => ({ e, hits: eqKeywords(e).filter((k) => t.includes(k)).length })).filter((x) => x.hits);
    // the module the question most likely belongs to (strongest single match), besides the chosen one
    const best = all.slice().sort((a, b) => b.hits - a.hits)[0];
    const likely = best && best.hits >= 2 ? best.e.m : m;
    return all.filter((x) => x.e.m === m || x.e.m === likely || x.hits >= 2) // other modules need stronger evidence
      .map((x) => ({ id: x.e.id, s: x.hits + (x.e.m === likely ? 0.6 : 0) + (x.e.m === m ? 0.3 : 0) }))
      .sort((a, b) => b.s - a.s).slice(0, max).map((x) => x.id);
  }

  let DONE = new Set(load("itc-done", []));
  const saveDone = () => save("itc-done", [...DONE]);

  /* ---------------- state & navigation ---------------- */
  const state = { view: "questions", qMod: 0, fMod: 0, dMod: 0, qEq: null };
  $("#courseName").innerHTML = `<span class="cc">${esc(COURSE.code)} · </span>${esc(COURSE.name)}`;
  $("#courseMeta").textContent = `${COURSE.sem} · ${COURSE.credits}`;

  const DEFAULT_VIEW = window.ADMIN_MODE ? "add" : "home";
  function show(view) {
    if (view === "add" && !window.ADMIN_MODE) view = "questions";
    if (view === "class" && !FB.teacher) { if (CLOUD && !FB.ready) FB.want = "class"; view = window.ADMIN_MODE ? "add" : "home"; }
    state.view = view; document.body.dataset.view = view;
    $$(".view").forEach((v) => v.classList.toggle("on", v.id === "view-" + view));
    $$("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.view === view));
    if (location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
    updateDppCount();
    ({ home: renderHome, overview: renderOverview, questions: renderQuestions, dpp: renderDpp, formulas: renderFormulas, derivations: renderDerivations, add: renderAdd, ranks: renderRanks, class: () => renderClass() }[view] || (() => {}))();
    window.scrollTo(0, 0);
  }
  $$("#tabs button").forEach((b) => (b.onclick = () => show(b.dataset.view)));

  /* ---------------- streaks & points (saved on this device) ---------------- */
  const NEWPROG = () => ({ streak: 0, last: "", xp: 0, day: "", dayCount: 0, review: [], week: "", weekXp: 0, days: {}, marks: {} });
  let PROG = Object.assign(NEWPROG(), load("itc-progress", {}));
  function weekKey(d = new Date()) { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toLocaleDateString("en-CA"); }
  const weekXpNow = () => (PROG.week === weekKey() ? PROG.weekXp : 0);
  const GOAL = 5;
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toLocaleDateString("en-CA"); };
  const streakNow = () => (PROG.last === today() || PROG.last === yesterday() ? PROG.streak : 0);
  const todayCount = () => (PROG.day === today() ? PROG.dayCount : 0);
  function record(id, got) {
    const t = today();
    if (PROG.last !== t) { PROG.streak = PROG.last === yesterday() ? PROG.streak + 1 : 1; PROG.last = t; }
    if (PROG.day !== t) { PROG.day = t; PROG.dayCount = 0; }
    PROG.dayCount++;
    PROG.xp += got ? 10 : 3;
    if (PROG.week !== weekKey()) { PROG.week = weekKey(); PROG.weekXp = 0; }
    PROG.weekXp += got ? 10 : 3;
    PROG.days[t] = (PROG.days[t] || 0) + 1;
    PROG.marks[id] = { r: got ? "got" : "again", t: new Date().toISOString() };
    PROG.review = PROG.review.filter((r) => r !== id);
    if (got) DONE.add(id); else { PROG.review.push(id); DONE.delete(id); }
    saveDone(); save("itc-progress", PROG); cloudSave();
  }

  /* ---------------- home (landing) ---------------- */
  const SHORT = { 1: "Entropy & Source Coding", 2: "Channel Capacity", 3: "Linear Block Codes", 4: "Cyclic & Hamming Codes", 5: "Convolutional Codes", 6: "Advanced Topics" };
  const notDoneFirst = (list) => list.filter((q) => !DONE.has(q.id)).concat(list.filter((q) => DONE.has(q.id)));
  function renderHome() {
    const h = new Date().getHours();
    renderInstall();
    renderHomeRank(); renderAccount();
    if (FB.profile) { $("#hello").textContent = (h < 12 ? "Good morning, " : h < 17 ? "Good afternoon, " : "Good evening, ") + FB.profile.name.split(" ")[0]; }
    else $("#hello").textContent = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    $("#hStreak").textContent = streakNow(); $("#hXp").textContent = PROG.xp;
    $("#hStreakBox").classList.toggle("lit", PROG.last === today());
    const c = Math.min(todayCount(), GOAL), circ = 2 * Math.PI * 29;
    $("#hGoalRing").style.strokeDasharray = circ; $("#hGoalRing").style.strokeDashoffset = circ * (1 - c / GOAL);
    $("#hGoalTxt").textContent = `${todayCount()}/${GOAL}`;

    const dpp = dppList(), tday = dpp.filter((q) => q.date === today());
    const last = dpp.map((q) => q.date || "").sort().pop();
    const set = tday.length ? tday : dpp.filter((q) => (q.date || "") === last);
    const pending = set.filter((q) => !DONE.has(q.id)), started = set.length - pending.length;
    $("#hDppDate").textContent = tday.length ? `Today · ${niceDate(today())}` : dpp.length ? (last ? `Latest · ${niceDate(last)}` : "From your faculty") : "Coming soon";
    $("#hDppText").textContent = tday.length ? `${tday.length} problem${tday.length > 1 ? "s" : ""} set for today` : dpp.length ? "No new set today. Catch up on the latest one." : "Your faculty will post problems here.";
    $("#hDppDots").innerHTML = set.map((q) => `<i class="${DONE.has(q.id) ? "d" : ""}"></i>`).join("");
    const go = $("#hDppGo");
    go.hidden = !set.length;
    go.textContent = pending.length ? `▶ ${started ? "Continue" : "Start"} · ${pending.length} left` : "✓ All done · practise again";
    go.onclick = () => startSession(pending.length ? pending : set, "Daily Practice");

    const rv = PROG.review.map((id) => ALL_Q.find((q) => q.id === id)).filter(Boolean);
    $("#hReview").hidden = !rv.length;
    $("#hReview").innerHTML = `<b>Review ${rv.length} tricky problem${rv.length > 1 ? "s" : ""}</b><span>the ones you marked “Practise again” ›</span>`;
    $("#hReview").onclick = () => startSession(rv, "Review");

    const bank = ALL_Q.filter((q) => !q.mine);
    $("#hMods").innerHTML = MODULES.map((m) => {
      const qs = bank.filter((q) => q.m === m.n), d = qs.filter((q) => DONE.has(q.id)).length;
      return `<button class="tile" data-mod="${m.n}" style="--mc:${MC[m.n]}"><small>MODULE ${m.n}</small><b>${esc(SHORT[m.n])}</b>
        <span class="tile-foot"><small>${d}/${qs.length}</small><span class="tile-bar"><i style="width:${qs.length ? (100 * d) / qs.length : 0}%"></i></span></span></button>`;
    }).join("");
    $$("#hMods [data-mod]").forEach((b) => (b.onclick = () => {
      const m = +b.dataset.mod; startSession(notDoneFirst(bank.filter((q) => q.m === m)), `Module ${m}`);
    }));
    const A = bank.filter((q) => q.part === "A").length, B = bank.length - A;
    $("#hBankCount").textContent = bank.length; $("#hPartA").textContent = `3 marks each · ${A} questions`; $("#hPartB").textContent = `up to 14 marks · ${B} questions`;
    $("#hEqCount").textContent = `${ALL_EQ.length} key equations with notes`;
    $("#hDerCount").textContent = ALL_D.length ? `${ALL_D.length} step-by-step proof${ALL_D.length > 1 ? "s" : ""}` : "Your faculty will add proofs here";
  }
  $$(".h-li[data-part]").forEach((b) => (b.onclick = () => { state.qMod = 0; state.qEq = null; $("#qPart").value = b.dataset.part; show("questions"); }));
  $$("[data-go]").forEach((b) => (b.onclick = () => show(b.dataset.go)));
  $(".brand").onclick = () => show(window.ADMIN_MODE ? "add" : "home");

  /* ---------------- flashcard practice ---------------- */
  const FC = { list: [], i: 0, got: 0, again: 0, xp0: 0, againIds: [], hint: false, ans: false, title: "" };
  function startSession(list, title) {
    if (!list.length) { toast("No questions here yet"); return; }
    Object.assign(FC, { list: list.slice(), i: 0, got: 0, again: 0, xp0: PROG.xp, againIds: [], hint: false, ans: false, title });
    $("#fc").hidden = false; document.body.classList.add("fc-open"); renderCard();
  }
  function closeSession() { $("#fc").hidden = true; document.body.classList.remove("fc-open"); show(state.view); }
  $("#fcClose").onclick = closeSession;
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#fc").hidden) closeSession(); });
  function renderCard(dir) {
    const n = FC.list.length;
    $("#fcBar").style.width = (100 * Math.min(FC.i, n)) / n + "%";
    $("#fcCount").textContent = `${Math.min(FC.i + 1, n)} / ${n}`;
    $("#fcSwipe").hidden = FC.i >= n;
    if (FC.i >= n) return renderSummary();
    const q = FC.list[FC.i], hasAns = !!(q.ans || q.ansImg);
    $("#fcStage").innerHTML = `<div class="fc-card ${dir ? "in-" + dir : ""}" style="--mc:${MC[q.m]}">
      <div class="fc-tags"><span class="fc-tag mod">Module ${q.m}</span><span class="fc-tag">Part ${q.part} · ${q.marks} marks</span>
        ${q.date === today() ? '<span class="fc-tag hot">Today</span>' : ""}${PROG.review.includes(q.id) ? '<span class="fc-tag">Review</span>' : ""}${DONE.has(q.id) ? '<span class="fc-tag ok">Done before</span>' : ""}</div>
      <div class="fc-q">${q.mine ? userText(q.q) : q.q}</div>
      ${q.img ? `<img class="qimg" src="${q.img}" alt="question figure">` : ""}
      ${FC.hint ? `<div class="fc-hint" id="fcHint">${hintInner(q)}</div>` : ""}
      ${FC.ans ? `<div class="fc-ans" id="fcAns"><h4>Answer</h4>${hasAns ? ansInner(q) : "<p>No worked answer for this one yet. Check your working with your faculty.</p>"}</div>` : ""}
    </div>`;
    renderMath($("#fcStage")); wireEqButtons($("#fcStage"));
    $("#fcActs").innerHTML = FC.ans
      ? `<button class="fc-btn ghost" data-fc="again">Practise again</button><button class="fc-btn main" data-fc="got">Got it ✓</button>`
      : `<button class="fc-btn ghost" data-fc="hint" ${FC.hint ? "disabled" : ""}>${FC.hint ? "Hint shown" : "Hint"}</button><button class="fc-btn main" data-fc="ans">${hasAns ? "Show answer" : "I've solved it"}</button>`;
    $$("#fcActs [data-fc]").forEach((b) => (b.onclick = () => fcAction(b.dataset.fc)));
  }
  function reveal(id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }
  function next(dir = "right") { FC.i++; FC.hint = FC.ans = false; renderCard(dir); $("#fcStage").scrollTop = 0; }
  function fcAction(a) {
    const q = FC.list[FC.i];
    if (a === "hint") { FC.hint = true; renderCard(); reveal("fcHint"); }
    else if (a === "ans") { FC.ans = true; renderCard(); reveal("fcAns"); }
    else if (a === "got" || a === "again") {
      record(q.id, a === "got");
      if (a === "got") FC.got++; else { FC.again++; FC.againIds.push(q.id); }
      next();
    }
  }
  function renderSummary() {
    const earned = PROG.xp - FC.xp0, rv = FC.againIds.map((id) => ALL_Q.find((q) => q.id === id)).filter(Boolean);
    $("#fcStage").innerHTML = `<div class="fc-done">
      <div class="fc-flame"><svg viewBox="0 0 20 22"><path d="M10 1c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z"/></svg></div>
      <h2>${FC.got + FC.again ? "Nice work!" : "Session finished"}</h2>
      <p>${streakNow()} day streak · +${earned} points</p>
      <div class="fc-sum"><div><b>${FC.got}</b><span>Got it</span></div><div><b>${FC.again}</b><span>Practise again</span></div><div><b>${Math.min(todayCount(), GOAL)}/${GOAL}</b><span>Today's goal</span></div></div>
      ${todayCount() >= GOAL ? `<p class="fc-goal">Daily goal reached. See you tomorrow!</p>` : ""}
    </div>`;
    $("#fcActs").innerHTML = (rv.length ? `<button class="fc-btn ghost" data-fc="review">Review ${rv.length} again</button>` : "") + `<button class="fc-btn main" data-fc="close">Done</button>`;
    $$("#fcActs [data-fc]").forEach((b) => (b.onclick = () => (b.dataset.fc === "close" ? closeSession() : startSession(rv, "Review"))));
  }
  (function swipe() {
    let x0 = null, y0 = 0;
    $("#fcStage").addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    $("#fcStage").addEventListener("touchend", (e) => {
      if (x0 === null || FC.i >= FC.list.length) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx)) return;
      if (dx < 0) next("right"); else if (FC.i > 0) { FC.i--; FC.hint = FC.ans = false; renderCard("left"); }
    });
  })();

  /* ---------------- overview ---------------- */
  function renderOverview() {
    const doneCount = ALL_Q.filter((q) => DONE.has(q.id)).length;
    $("#stats").innerHTML =
      `<div class="stat"><b>${ALL_Q.length}</b><span>questions</span></div>` +
      `<div class="stat"><b>${ALL_EQ.length}</b><span>equations</span></div>` +
      `<div class="stat"><b>${doneCount}</b><span>marked done by you</span></div>` +
      `<div class="stat"><b>6</b><span>modules</span></div>`;
    $("#moduleGrid").innerHTML = MODULES.map((m) => {
      const qs = ALL_Q.filter((q) => q.m === m.n), d = qs.filter((q) => DONE.has(q.id)).length;
      const eqs = ALL_EQ.filter((e) => e.m === m.n).length;
      const pct = qs.length ? Math.round((100 * d) / qs.length) : 0;
      return `<div class="mod" style="--mc:${MC[m.n]}">
        <div class="mnum">Module ${m.n} · ${m.co}</div><h3>${esc(m.title)}</h3>
        <ul>${m.topics.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        ${m.note ? `<div class="note">${esc(m.note)}</div>` : ""}
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="meta">${d}/${qs.length} questions done · ${eqs} equations</div>
        <div class="actions"><button class="btn small" data-goq="${m.n}">Practise questions</button><button class="btn small ghost" data-gof="${m.n}">Equations</button></div>
      </div>`;
    }).join("");
    $$("[data-goq]").forEach((b) => (b.onclick = () => { state.qMod = +b.dataset.goq; state.qEq = null; show("questions"); }));
    $$("[data-gof]").forEach((b) => (b.onclick = () => { state.fMod = +b.dataset.gof; show("formulas"); }));
  }

  /* ---------------- equations ---------------- */
  function eqHTML(e, opts = {}) {
    const uses = ALL_Q.filter((q) => (q.hints || []).includes(e.id)).length;
    return `<div class="eq" style="--mc:${MC[e.m]}">
      <div class="eq-tools">${e.tex ? `<button data-copy="${esc(e.id)}" title="Copy LaTeX">copy</button>` : ""}${!opts.noUses && uses ? `<button data-uses="${esc(e.id)}" title="Questions using this">${uses} Q</button>` : ""}</div>
      <div class="t">${esc(e.title)} ${e.draft ? '<span class="badge draft">not published</span>' : ""}</div>
      ${e.tex ? `<div class="math" data-tex="${esc(e.tex)}"></div>` : ""}
      ${e.img ? `<img src="${e.img}" alt="${esc(e.title)}">` : ""}
      ${e.note ? `<div class="n">${e.mine ? userText(e.note) : e.note}</div>` : ""}
    </div>`;
  }
  function wireEqButtons(root) {
    $$("[data-copy]", root).forEach((b) => (b.onclick = () => {
      navigator.clipboard?.writeText(EQ[b.dataset.copy].tex).then(() => toast("LaTeX copied"));
    }));
    $$("[data-uses]", root).forEach((b) => (b.onclick = () => {
      state.qEq = b.dataset.uses; state.qMod = 0; $("#modal").hidden = true; show("questions");
    }));
  }

  function chips(el, cur, onPick) {
    el.innerHTML = `<button class="chip ${cur === 0 ? "on" : ""}" data-m="0">All modules</button>` +
      MODULES.map((m) => `<button class="chip ${cur === m.n ? "on" : ""}" data-m="${m.n}" style="--cc:${MC[m.n]}">M${m.n} · ${esc(m.title.split(" and ")[0].split(":")[0])}</button>`).join("");
    $$(".chip", el).forEach((c) => (c.onclick = () => onPick(+c.dataset.m)));
  }

  function renderFormulas() {
    chips($("#fModuleChips"), state.fMod, (m) => { state.fMod = m; renderFormulas(); });
    const s = $("#fSearch").value.trim().toLowerCase();
    const mods = state.fMod ? MODULES.filter((m) => m.n === state.fMod) : MODULES;
    let html = "";
    for (const m of mods) {
      const eqs = ALL_EQ.filter((e) => e.m === m.n && (!s || (e.title + " " + (e.note || "") + " " + (e.tex || "")).toLowerCase().includes(s)));
      if (!eqs.length) continue;
      html += `<div class="mod-head" style="--mc:${MC[m.n]}"><span class="dot"></span><h2>Module ${m.n} — ${esc(m.title)}</h2></div><div class="eq-grid">${eqs.map((e) => eqHTML(e)).join("")}</div>`;
    }
    $("#fList").innerHTML = html || `<div class="empty">No equations match “${esc(s)}”.</div>`;
    renderMath($("#fList")); wireEqButtons($("#fList"));
  }
  $("#fSearch").oninput = renderFormulas;
  $("#fPrint").onclick = () => window.print();

  /* ---------------- derivations ---------------- */
  // steps: one per line; $$…$$ on its own line becomes a centred equation
  function stepsHTML(text) {
    const lines = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
    let n = 0;
    return lines.map((l) => /^\$\$[\s\S]*\$\$$/.test(l)
      ? `<div class="dv-eq">${esc(l)}</div>`
      : `<div class="dv-step"><span class="dv-n">${++n}</span><div>${esc(l)}</div></div>`).join("");
  }
  function derHTML(d, open) {
    return `<div class="q dv ${open ? "open" : ""}" id="dv-${esc(d.id)}" style="--mc:${MC[d.m]}">
      <div class="q-head"><span class="badge mod">Module ${d.m}</span>${d.marks ? `<span class="badge">${esc(d.marks)} marks</span>` : ""}
        ${d.draft ? `<span class="badge draft">not published</span>` : ""}</div>
      <h3 class="dv-title">${esc(d.title)}</h3>
      ${d.goal ? `<div class="dv-goal">${userText(d.goal)}</div>` : ""}
      <div class="q-actions"><button class="btn small" data-dvtoggle="${esc(d.id)}">${open ? "Hide steps" : "Show derivation"}</button></div>
      <div class="dv-body">
        ${stepsHTML(d.steps)}
        ${d.result ? `<div class="dv-result"><span>Result</span><div class="math" data-tex="${esc(d.result)}"></div></div>` : ""}
        ${(d.imgs || []).map((src) => `<img class="qimg" src="${src}" alt="derivation page">`).join("")}
      </div>
    </div>`;
  }
  const dvOpen = new Set();
  function renderDerivations() {
    chips($("#dvModuleChips"), state.dvMod || 0, (m) => { state.dvMod = m; renderDerivations(); });
    const s = $("#dvSearch").value.trim().toLowerCase();
    const list = ALL_D.filter((d) => (!state.dvMod || d.m === state.dvMod) &&
      (!s || (d.title + " " + (d.goal || "") + " " + (d.steps || "") + " " + (d.result || "")).toLowerCase().includes(s)));
    const mods = MODULES.filter((m) => list.some((d) => d.m === m.n));
    $("#dvList").innerHTML = mods.map((m) => `<div class="mod-head" style="--mc:${MC[m.n]}"><span class="dot"></span><h2>Module ${m.n} — ${esc(m.title)}</h2></div>` +
      list.filter((d) => d.m === m.n).map((d) => derHTML(d, dvOpen.has(d.id))).join("")).join("") ||
      `<div class="empty">${ALL_D.length ? `No derivations match your search.` : `No derivations yet — your faculty will add them here.`}</div>`;
    $("#dvOpenAll").hidden = !list.length;
    $("#dvOpenAll").textContent = list.length && list.every((d) => dvOpen.has(d.id)) ? "Close all" : "Open all";
    $$("[data-dvtoggle]").forEach((b) => (b.onclick = () => {
      const id = b.dataset.dvtoggle, card = $("#dv-" + CSS.escape(id));
      dvOpen.has(id) ? dvOpen.delete(id) : dvOpen.add(id);
      card.classList.toggle("open", dvOpen.has(id)); b.textContent = dvOpen.has(id) ? "Hide steps" : "Show derivation";
    }));
    renderMath($("#dvList"));
  }
  $("#dvSearch").oninput = renderDerivations;
  $("#dvOpenAll").onclick = () => {
    const ids = $$("[data-dvtoggle]").map((b) => b.dataset.dvtoggle), all = ids.every((id) => dvOpen.has(id));
    ids.forEach((id) => (all ? dvOpen.delete(id) : dvOpen.add(id))); renderDerivations();
  };

  /* ---------------- questions ---------------- */
  function filteredQuestions() {
    const s = $("#qSearch").value.trim().toLowerCase(), part = $("#qPart").value, type = $("#qType").value, hide = $("#qHideDone").checked;
    return ALL_Q.filter((q) => !q.mine &&
      (!state.qMod || q.m === state.qMod) && (!part || q.part === part) && (!type || q.type === type) &&
      (!hide || !DONE.has(q.id)) && (!state.qEq || (q.hints || []).includes(state.qEq)) &&
      (!s || (q.q + " " + (q.tip || "") + " " + (q.hints || []).map((h) => EQ[h]?.title || "").join(" ")).toLowerCase().includes(s)));
  }
  function qHTML(q) {
    const txt = q.mine ? userText(q.q) : q.q;
    return `<div class="q ${DONE.has(q.id) ? "done" : ""}" id="q-${esc(q.id)}" style="--mc:${MC[q.m]}">
      <div class="q-head"><span class="badge mod">Module ${q.m}</span><span class="badge">Part ${q.part}</span><span class="badge">${q.marks} marks</span><span class="badge">${esc(q.type)}</span>
        ${q.mine && q.draft ? `<span class="badge draft">not published</span>` : ""}
        ${q.mine && q.date > today() ? `<span class="badge draft">scheduled for ${esc(niceDate(q.date))}</span>` : ""}</div>
      <div class="q-text">${txt}</div>
      ${q.img ? `<img class="qimg" src="${q.img}" alt="question figure">` : ""}
      <div class="q-actions">
        <button class="btn small" data-hint="${esc(q.id)}">Hints</button>
        ${q.ans || q.ansImg ? `<button class="btn small ghost" data-ans="${esc(q.id)}">Show answer</button>` : ""}
        <span class="spacer"></span>
        <label class="check"><input type="checkbox" data-done="${esc(q.id)}" ${DONE.has(q.id) ? "checked" : ""}> Done</label>
      </div>
      <div class="slot-hint"></div><div class="slot-ans"></div>
    </div>`;
  }
  function renderQuestions() {
    chips($("#qModuleChips"), state.qMod, (m) => { state.qMod = m; renderQuestions(); });
    const list = filteredQuestions();
    const pool = ALL_Q.filter((q) => !q.mine && (!state.qMod || q.m === state.qMod));
    const done = pool.filter((q) => DONE.has(q.id)).length;
    $("#qProgress").innerHTML = `Showing <b>${list.length}</b> question(s) · you have marked <b>${done}/${pool.length}</b> as done` +
      (state.qEq ? ` · using equation <b>${esc(EQ[state.qEq]?.title || state.qEq)}</b> <button class="btn small ghost" id="qEqClear">✕ clear</button>` : "");
    if ($("#qEqClear")) $("#qEqClear").onclick = () => { state.qEq = null; renderQuestions(); };
    $("#qList").innerHTML = list.length ? list.map(qHTML).join("") : `<div class="empty">No questions match these filters.</div>`;
    renderMath($("#qList")); wireQ($("#qList"));
  }
  function wireQ(root) {
    $$("[data-hint]", root).forEach((b) => (b.onclick = () => toggleHint(b.dataset.hint, b)));
    $$("[data-ans]", root).forEach((b) => (b.onclick = () => toggleAns(b.dataset.ans, b)));
    $$("[data-done]", root).forEach((c) => (c.onchange = () => {
      c.checked ? DONE.add(c.dataset.done) : DONE.delete(c.dataset.done); saveDone(); cloudSave();
      c.closest(".q").classList.toggle("done", c.checked);
    }));
  }

  /* ---------------- daily practice problems (faculty-added) ---------------- */
  const dppList = () => ALL_Q.filter((q) => q.mine);
  function updateDppCount() {
    const n = dppList().filter((q) => q.date === today()).length;
    $("#dppCount").textContent = n ? n : ""; $("#dppCount").hidden = !n;
  }
  function renderDpp() {
    chips($("#dModuleChips"), state.dMod, (m) => { state.dMod = m; renderDpp(); });
    const s = $("#dSearch").value.trim().toLowerCase(), hide = $("#dHideDone").checked;
    const list = dppList().filter((q) => (!state.dMod || q.m === state.dMod) && (!hide || !DONE.has(q.id)) && (!s || (q.q + " " + (q.tip || "")).toLowerCase().includes(s)));
    const groups = {};
    list.forEach((q) => (groups[q.date || ""] ||= []).push(q));
    const dates = Object.keys(groups).sort().reverse();
    const all = dppList(), done = all.filter((q) => DONE.has(q.id)).length;
    $("#dProgress").innerHTML = `<b>${all.length}</b> practice problem(s) so far · you have done <b>${done}</b>`;
    $("#dList").innerHTML = dates.length ? dates.map((d) => {
      const tag = !d ? "Earlier" : d === today() ? "Today" : d > today() ? "Scheduled" : "";
      return `<div class="day-head ${d === today() ? "today" : ""}"><h2>${d ? esc(niceDate(d)) : "Practice problems"}</h2>${tag ? `<span class="badge">${tag}</span>` : ""}<span class="help">${groups[d].length} problem(s)</span></div>` +
        groups[d].map(qHTML).join("");
    }).join("") : `<div class="empty">${all.length ? "No problems match these filters." : "No daily practice problems yet — check back soon!"}</div>`;
    renderMath($("#dList")); wireQ($("#dList")); updateDppCount();
  }
  $("#dSearch").oninput = renderDpp; $("#dHideDone").onchange = renderDpp;
  $("#qPractice").onclick = () => startSession(filteredQuestions(), "Question Bank");
  $("#dPractice").onclick = () => {
    const s2 = $("#dSearch").value.trim().toLowerCase(), hide = $("#dHideDone").checked;
    startSession(dppList().filter((q) => (!state.dMod || q.m === state.dMod) && (!hide || !DONE.has(q.id)) && (!s2 || (q.q + " " + (q.tip || "")).toLowerCase().includes(s2)))
      .sort((a, b) => (b.date || "").localeCompare(a.date || "")), "Daily Practice");
  };
  const findQ = (id) => ALL_Q.find((q) => q.id === id);
  function hintInner(q) {
    let ids = (q.hints || []).filter((h) => EQ[h]), auto = false;
    if (!ids.length && !(q.hintTex || []).length) { ids = autoHints(q.q + " " + (q.tip || ""), q.m); auto = ids.length > 0; }
    const eqs = ids.map((h) => EQ[h]);
    const extra = (q.hintTex || []).filter(Boolean).map((t, i) => ({ id: `x${i}`, m: q.m, title: "Hint equation", tex: t }));
    return `<h4>Hint</h4>${q.tip ? `<div class="tip">→ ${q.mine ? userText(q.tip) : q.tip}</div>` : ""}
      ${auto ? `<div class="help" style="margin-bottom:6px">Suggested automatically from the question.</div>` : ""}${eqs.length + extra.length ? `<div class="eq-grid">${eqs.concat(extra).map((e) => eqHTML(e, { noUses: true })).join("")}</div>` : "<div>No equations linked.</div>"}`;
  }
  const ansInner = (q) => `${q.ans ? (q.mine ? userText(q.ans) : q.ans) : ""}${q.ansImg ? `<img src="${q.ansImg}" alt="answer">` : ""}`;
  function toggleHint(id, btn) {
    const slot = $(".slot-hint", btn.closest(".q"));
    if (slot.innerHTML) { slot.innerHTML = ""; btn.textContent = "Hints"; return; }
    slot.innerHTML = `<div class="hintbox">${hintInner(findQ(id))}</div>`;
    renderMath(slot); wireEqButtons(slot);
    btn.textContent = "Hide hints";
  }
  function toggleAns(id, btn) {
    const slot = $(".slot-ans", btn.closest(".q"));
    if (slot.innerHTML) { slot.innerHTML = ""; btn.textContent = "Show answer"; return; }
    const q = findQ(id);
    slot.innerHTML = `<div class="ans"><h4>Answer</h4>${ansInner(q)}</div>`;
    renderMath(slot); btn.textContent = "Hide answer";
  }
  ["#qSearch", "#qPart", "#qType", "#qHideDone"].forEach((s) => ($(s).oninput = renderQuestions));
  $("#qRandom").onclick = () => {
    const list = filteredQuestions(); if (!list.length) return;
    const q = list[Math.floor(Math.random() * list.length)];
    const el = document.getElementById("q-" + q.id);
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1600);
  };

  /* ---------------- calculators ---------------- */
  const parseNums = (s) => s.split(/[\s,;]+/).filter(Boolean).map(Number);
  const H = (ps) => -ps.reduce((a, p) => a + (p > 0 ? p * log2(p) : 0), 0);

  function huffman(ps, D) {
    let nodes = ps.map((p, i) => ({ p, sym: i, kids: null }));
    while ((nodes.length - D) % (D - 1) !== 0 && nodes.length > 1) nodes.push({ p: 0, sym: -1, kids: null });
    let order = 0; nodes.forEach((n) => (n.o = order++));
    while (nodes.length > 1) {
      nodes.sort((a, b) => a.p - b.p || a.o - b.o);
      const grp = nodes.splice(0, Math.min(D, nodes.length));
      nodes.push({ p: grp.reduce((a, n) => a + n.p, 0), kids: grp.reverse(), o: order++ });
    }
    const codes = [];
    (function walk(n, c) { if (!n.kids) { if (n.sym >= 0) codes[n.sym] = c || "0"; return; } n.kids.forEach((k, i) => walk(k, c + i)); })(nodes[0], "");
    return codes;
  }
  $("#tHuffGo").onclick = () => {
    const out = $("#tHuffOut"), ps = parseNums($("#tProbs").value), D = +$("#tD").value;
    const sum = ps.reduce((a, b) => a + b, 0);
    if (!ps.length || ps.some((p) => !(p >= 0)) || Math.abs(sum - 1) > 1e-6) { out.innerHTML = `<div class="err">Probabilities must be ≥ 0 and add up to 1 (yours add to ${f(sum)}).</div>`; return; }
    const codes = huffman(ps, D), Hx = H(ps);
    const L = ps.reduce((a, p, i) => a + p * codes[i].length, 0), eta = Hx / (L * log2(D));
    const kraft = codes.reduce((a, c) => a + Math.pow(D, -c.length), 0);
    out.innerHTML = `<div class="res">H(X) = <b>${f(Hx)}</b> bits/symbol · H<sub>max</sub> = log₂${ps.length} = ${f(log2(ps.length))}<br>
      L̄ = <b>${f(L)}</b> ${D === 2 ? "bits" : D === 3 ? "trits" : "digits"}/symbol · η = <b>${f(eta * 100, 2)}%</b> · redundancy = ${f((1 - eta) * 100, 2)}%<br>
      Kraft sum Σ D<sup>−l</sup> = ${f(kraft)}</div>
      <table><tr><th>Symbol</th><th>p</th><th>I = log₂(1/p)</th><th>Code</th><th>Length</th></tr>
      ${ps.map((p, i) => `<tr><td>s${i + 1}</td><td>${p}</td><td>${p > 0 ? f(-log2(p), 3) : "∞"}</td><td class="mono">${codes[i]}</td><td>${codes[i].length}</td></tr>`).join("")}</table>
      ${(ps.length - D) % (D - 1) !== 0 ? `<div class="n">Dummy symbols (p = 0) were added so that M = D + k(D−1).</div>` : ""}`;
  };

  $("#tJointCond").onchange = () => ($("#tPxRow").hidden = !$("#tJointCond").checked);
  function blahut(W, iters = 3000) {
    const m = W.length, n = W[0].length; let p = Array(m).fill(1 / m), C = 0;
    for (let t = 0; t < iters; t++) {
      const q = Array(n).fill(0); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) q[j] += p[i] * W[i][j];
      const c = W.map((row) => Math.exp(row.reduce((a, w, j) => a + (w > 0 ? w * Math.log(w / q[j]) : 0), 0)));
      const z = p.reduce((a, pi, i) => a + pi * c[i], 0); p = p.map((pi, i) => (pi * c[i]) / z); C = log2(z);
    }
    return { C, p };
  }
  $("#tJointGo").onclick = () => {
    const out = $("#tJointOut");
    const M = $("#tJoint").value.trim().split("\n").map((r) => parseNums(r)).filter((r) => r.length);
    if (!M.length || M.some((r) => r.length !== M[0].length || r.some((x) => !(x >= 0)))) { out.innerHTML = `<div class="err">Every row needs the same number of non-negative values.</div>`; return; }
    let J = M, cap = "";
    if ($("#tJointCond").checked) {
      const px = parseNums($("#tPx").value);
      if (px.length !== M.length) { out.innerHTML = `<div class="err">Give one input probability per row (${M.length}).</div>`; return; }
      if (M.some((r) => Math.abs(r.reduce((a, b) => a + b, 0) - 1) > 1e-6)) { out.innerHTML = `<div class="err">Each row of P(Y|X) must add up to 1.</div>`; return; }
      J = M.map((r, i) => r.map((w) => w * px[i]));
      const b = blahut(M);
      cap = `<br>Channel capacity C ≈ <b>${f(b.C)}</b> bits/symbol (at P(X) = [${b.p.map((x) => f(x, 3)).join(", ")}])`;
    }
    const tot = J.flat().reduce((a, b) => a + b, 0);
    if (Math.abs(tot - 1) > 1e-6) { out.innerHTML = `<div class="err">Joint probabilities must add up to 1 (they add to ${f(tot)}).</div>`; return; }
    const px = J.map((r) => r.reduce((a, b) => a + b, 0)), py = J[0].map((_, j) => J.reduce((a, r) => a + r[j], 0));
    const Hx = H(px), Hy = H(py), Hxy = H(J.flat());
    const I = Hx + Hy - Hxy;
    out.innerHTML = `<div class="res">P(X) = [${px.map((x) => f(x)).join(", ")}] · P(Y) = [${py.map((x) => f(x)).join(", ")}]<br>
      H(X) = <b>${f(Hx)}</b> · H(Y) = <b>${f(Hy)}</b> · H(X,Y) = <b>${f(Hxy)}</b><br>
      H(X|Y) = <b>${f(Hxy - Hy)}</b> · H(Y|X) = <b>${f(Hxy - Hx)}</b><br>
      I(X;Y) = <b>${f(I)}</b> bits${cap}${cap ? `<br>Channel efficiency η = ${f((100 * I) / blahut(M).C, 2)}%` : ""}</div>`;
  };

  $("#tBscGo").onclick = () => {
    const p = +$("#tBscP").value;
    $("#tBscOut").innerHTML = p >= 0 && p <= 1 ? `<div class="res">H(p) = ${f(H([p, 1 - p]))} · C = 1 − H(p) = <b>${f(1 - H([p, 1 - p]))}</b> bits/symbol</div>` : `<div class="err">p must be between 0 and 1.</div>`;
  };
  $("#tShGo").onclick = () => {
    const B = +$("#tB").value, v = +$("#tSnr").value, snr = $("#tSnrUnit").value === "db" ? Math.pow(10, v / 10) : v, sn0 = +$("#tSN0").value;
    if (!(B > 0) || !(snr >= 0)) { $("#tShOut").innerHTML = `<div class="err">Enter a positive bandwidth and SNR.</div>`; return; }
    const C = B * log2(1 + snr);
    $("#tShOut").innerHTML = `<div class="res">S/N = ${f(snr, 3)} (${f(10 * Math.log10(snr), 2)} dB)<br>C = B log₂(1 + S/N) = <b>${f(C / 1000, 3)} kbps</b> (${f(C, 1)} bits/s)
      ${sn0 > 0 ? `<br>C<sub>∞</sub> = 1.44 S/N₀ = <b>${f((sn0 * Math.LOG2E) / 1000, 3)} kbps</b>` : ""}
      <br>Same C with half the bandwidth needs S/N = ${f(Math.pow(2, (2 * C) / B) - 1, 1)}</div>`;
  };

  // GF(2) polynomials: arrays of bits, index = power
  const bits = (s) => s.replace(/[^01]/g, "").split("").map(Number);
  const trim = (a) => { a = a.slice(); while (a.length > 1 && !a[a.length - 1]) a.pop(); return a; };
  function pmod(a, g) {
    a = a.slice(); g = trim(g); const dg = g.length - 1;
    for (let i = a.length - 1; i >= dg; i--) if (a[i]) for (let j = 0; j <= dg; j++) a[i - dg + j] ^= g[j];
    const r = a.slice(0, dg); while (r.length < dg) r.push(0); return r;
  }
  function pmul(a, b) { const r = Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => (r[i + j] ^= x & y))); return r; }
  const polyStr = (a) => a.map((c, i) => (c ? (i === 0 ? "1" : i === 1 ? "x" : `x^{${i}}`) : null)).filter(Boolean).join("+") || "0";
  $("#tCycGo").onclick = () => {
    const out = $("#tCycOut"), g = trim(bits($("#tG").value)), n = +$("#tN").value, m = bits($("#tM").value), r = bits($("#tR").value);
    const nk = g.length - 1, k = n - nk;
    if (nk < 1 || k < 1) { out.innerHTML = `<div class="err">Check g(x) and n.</div>`; return; }
    const xn1 = Array(n + 1).fill(0); xn1[0] = 1; xn1[n] = 1;
    const divides = pmod(xn1, g).every((b) => !b);
    if (m.length !== k) { out.innerHTML = `<div class="err">This is an (${n}, ${k}) code — the message needs ${k} bits.</div>`; return; }
    const shifted = Array(nk).fill(0).concat(m), par = pmod(shifted, g), sys = par.concat(m), ns = pmul(m, g);
    while (ns.length < n) ns.push(0);
    let html = `<div class="res">(${n}, ${k}) code · g(x) = $${polyStr(g)}$ ${divides ? "✓ divides" : "<span class='err'>✗ does NOT divide</span>"} $x^{${n}}+1$<br>
      m(x) = $${polyStr(m)}$<br>Parity b(x) = rem[$x^{${nk}}$m(x)/g(x)] = $${polyStr(par)}$<br>
      Systematic codeword: <b class="mono">${par.join("")} ${m.join("")}</b><br>Non-systematic m(x)g(x): <b class="mono">${ns.join("")}</b></div>`;
    if (r.length) {
      if (r.length !== n) html += `<div class="err">Received vector needs ${n} bits.</div>`;
      else {
        const s = pmod(r, g), zero = s.every((b) => !b);
        let pos = -1; if (!zero) for (let i = 0; i < n; i++) { const e = Array(n).fill(0); e[i] = 1; if (pmod(e, g).join("") === s.join("")) { pos = i; break; } }
        const c = r.slice(); if (pos >= 0) c[pos] ^= 1;
        html += `<div class="res">Syndrome s(x) = rem[r(x)/g(x)] → <b class="mono">${s.join("")}</b> — ${zero ? "no error detected ✓" : pos >= 0 ? `single error at r<sub>${pos}</sub> ⇒ corrected <b class="mono">${c.join("")}</b>, message <b class="mono">${c.slice(nk).join("")}</b>` : "not a single-bit error pattern"}</div>`;
      }
    }
    out.innerHTML = html; renderMath(out);
  };

  $("#tConvGo").onclick = () => {
    const out = $("#tConvOut"), gs = $("#tConvG").value.split(/[,;]+/).map((s) => bits(s)).filter((g) => g.length);
    let m = bits($("#tConvM").value);
    if (!gs.length || gs.some((g) => g.length !== gs[0].length) || !m.length) { out.innerHTML = `<div class="err">All generators must have the same length.</div>`; return; }
    const K = gs[0].length, M = K - 1;
    if ($("#tConvFlush").checked) m = m.concat(Array(M).fill(0));
    const streams = gs.map((g) => m.map((_, l) => g.reduce((a, gi, i) => a ^ (gi & (l - i >= 0 ? m[l - i] : 0)), 0)));
    const inter = m.map((_, l) => streams.map((s) => s[l]).join(""));
    out.innerHTML = `<div class="res">Rate 1/${gs.length} · K = ${K} · memory M = ${M} · ${Math.pow(2, M)} states<br>
      ${streams.map((s, j) => `c<sup>(${j + 1})</sup> = <span class="mono">${s.join("")}</span>`).join("<br>")}<br>
      Code sequence: <b class="mono">${inter.join(" ")}</b></div>`;
  };

  /* ---------------- add content ---------------- */
  const imgs = { aqImg: "", aqAnsImg: "", aeImg: "" };
  function readImage(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const url = fr.result;
        const im = new Image();
        im.onload = () => {
          const maxW = 1400;
          if (file.size < 350000 && im.width <= maxW) return res(url);
          const sc = Math.min(1, maxW / im.width), cv = document.createElement("canvas");
          cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
          const cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
          res(cv.toDataURL("image/jpeg", 0.85));
        };
        im.onerror = rej; im.src = url;
      };
      fr.readAsDataURL(file);
    });
  }
  function showImg(key) {
    const box = $("#" + key + "Prev");
    box.innerHTML = imgs[key] ? `<img src="${imgs[key]}"><br><button type="button" class="btn small danger" data-rmimg="${key}">Remove picture</button>` : "";
    const b = $("[data-rmimg]", box); if (b) b.onclick = () => { imgs[key] = ""; $("#" + key).value = ""; showImg(key); };
  }
  Object.keys(imgs).forEach((key) => ($("#" + key).onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { imgs[key] = await readImage(file); showImg(key); } catch { toast("Could not read that picture"); }
  }));

  const modOpts = MODULES.map((m) => `<option value="${m.n}">Module ${m.n} — ${esc(m.title)}</option>`).join("");
  $("#aqModule").innerHTML = modOpts; $("#aeModule").innerHTML = modOpts; $("#adModule").innerHTML = modOpts; $("#aqDate").value = today();
  $("#aqPart").onchange = () => { if ($("#aqPart").value === "A") $("#aqMarks").value = 3; else if (+$("#aqMarks").value <= 3) $("#aqMarks").value = 7; };

  function livePreview(src, dst, display) {
    const run = () => {
      const v = $(src).value.trim();
      if (!v) { $(dst).innerHTML = ""; return; }
      if (display) { const lines = v.split("\n").filter((l) => l.trim()); $(dst).innerHTML = lines.map((l) => `<div class="math" data-tex="${esc(l)}"></div>`).join(""); }
      else $(dst).innerHTML = userText(v);
      renderMath($(dst));
    };
    $(src).addEventListener("input", run); return run;
  }
  const prevs = [livePreview("#aqText", "#aqTextPrev"), livePreview("#aqAns", "#aqAnsPrev"), livePreview("#aqHintTex", "#aqHintTexPrev", true), livePreview("#aeTex", "#aeTexPrev", true),
    livePreview("#adGoal", "#adGoalPrev"), livePreview("#adResult", "#adResultPrev", true)];
  const runStepsPrev = () => { const v = $("#adSteps").value.trim(); $("#adStepsPrev").innerHTML = v ? stepsHTML(v) : ""; renderMath($("#adStepsPrev")); };
  $("#adSteps").addEventListener("input", runStepsPrev); prevs.push(runStepsPrev);

  // several photos for a derivation
  let derImgs = [];
  function showDerImgs() {
    $("#adImgsPrev").innerHTML = derImgs.map((src, i) => `<div class="dv-thumb"><img src="${src}"><button type="button" class="btn small danger" data-rmder="${i}">Remove</button></div>`).join("");
    $$("[data-rmder]").forEach((b) => (b.onclick = () => { derImgs.splice(+b.dataset.rmder, 1); showDerImgs(); }));
  }
  $("#adImgs").onchange = async (e) => {
    for (const file of e.target.files) { try { derImgs.push(await readImage(file)); } catch { toast("Could not read " + file.name); } }
    e.target.value = ""; showDerImgs();
  };

  let picked = new Set(), manualHints = false;
  function autoPick() {
    if (manualHints) return;
    picked = new Set(autoHints($("#aqText").value + " " + $("#aqTip").value, +$("#aqModule").value));
    renderHintPick();
    $("#aqAutoNote").textContent = picked.size ? `Picked automatically from your question (${picked.size}). Tick or untick to change.` : "Start typing the question — matching equations get ticked automatically.";
  }
  let autoTimer;
  ["#aqText", "#aqTip"].forEach((sel) => $(sel).addEventListener("input", () => { clearTimeout(autoTimer); autoTimer = setTimeout(autoPick, 350); }));
  $("#aqModule").addEventListener("change", autoPick);
  function renderHintPick() {
    const s = $("#aqHintSearch").value.toLowerCase(), m = +$("#aqModule").value;
    const list = ALL_EQ.slice().sort((a, b) => (a.m === m ? 0 : 1) - (b.m === m ? 0 : 1) || a.m - b.m)
      .filter((e) => !s || (e.title + (e.note || "")).toLowerCase().includes(s));
    $("#aqHintPick").innerHTML = list.map((e) => `<label style="--mc:${MC[e.m]}"><input type="checkbox" value="${esc(e.id)}" ${picked.has(e.id) ? "checked" : ""}><span class="hm">M${e.m}</span><span>${esc(e.title)}</span></label>`).join("");
    $$("#aqHintPick input").forEach((c) => (c.onchange = () => {
      c.checked ? picked.add(c.value) : picked.delete(c.value);
      manualHints = true; $("#aqAutoNote").textContent = "You've chosen the hint equations yourself.";
    }));
  }
  $("#aqHintSearch").oninput = renderHintPick;
  $("#aqModule").addEventListener("change", renderHintPick);

  const SYM = [["fraction", "\\frac{a}{b}"], ["log₂", "\\log_2 "], ["Σ", "\\sum_{i=1}^{n} "], ["∫", "\\int_{-\\infty}^{\\infty} "], ["xⁿ", "x^{n}"], ["xᵢ", "x_{i}"],
    ["≤", "\\le "], ["≥", "\\ge "], ["⊕", "\\oplus "], ["α", "\\alpha"], ["∞", "\\infty"], ["nCk", "\\binom{n}{k}"], ["√", "\\sqrt{x}"],
    ["matrix", "\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}"], ["text", "\\text{bits/s}"]];
  function symbolBar(bar, target, wrap) {
    $(bar).innerHTML = SYM.map(([l], i) => `<button type="button" data-sym="${i}">${l}</button>`).join("");
    $$(bar + " button").forEach((b) => (b.onclick = () => {
      const ta = $(target), ins = wrap ? "$" + SYM[+b.dataset.sym][1].trim() + "$" : SYM[+b.dataset.sym][1], p = ta.selectionStart ?? ta.value.length;
      ta.value = ta.value.slice(0, p) + ins + ta.value.slice(ta.selectionEnd ?? p); ta.focus(); ta.selectionStart = ta.selectionEnd = p + ins.length;
      ta.dispatchEvent(new Event("input"));
    }));
  }
  symbolBar("#aeSymbols", "#aeTex"); symbolBar("#adSymbols", "#adSteps", true);

  $$("#addKind button").forEach((b) => (b.onclick = () => {
    $$("#addKind button").forEach((x) => x.classList.toggle("on", x === b));
    $("#formQuestion").hidden = b.dataset.kind !== "question"; $("#formEquation").hidden = b.dataset.kind !== "equation";
    $("#formDerivation").hidden = b.dataset.kind !== "derivation";
  }));
  const newId = (p) => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  function resetQ() {
    $("#formQuestion").reset(); $("#aqId").value = ""; $("#aqDate").value = today(); picked = new Set(); manualHints = false; $("#aqAutoNote").textContent = "Start typing the question — matching equations get ticked automatically.";
    imgs.aqImg = imgs.aqAnsImg = ""; showImg("aqImg"); showImg("aqAnsImg"); prevs.forEach((p) => p()); renderHintPick();
  }
  function resetE() { $("#formEquation").reset(); $("#aeId").value = ""; imgs.aeImg = ""; showImg("aeImg"); prevs.forEach((p) => p()); }
  function resetD() { $("#formDerivation").reset(); $("#adId").value = ""; derImgs = []; showDerImgs(); prevs.forEach((p) => p()); }
  $("#aqReset").onclick = resetQ; $("#aeReset").onclick = resetE; $("#adReset").onclick = resetD;

  function commit(item) {
    LOCAL.items[item.id] = item; LOCAL.deleted = LOCAL.deleted.filter((d) => d !== item.id);
    save("itc-local", LOCAL); rebuild(); renderMyList();
  }
  $("#formQuestion").onsubmit = (e) => {
    e.preventDefault();
    const item = {
      kind: "question", id: $("#aqId").value || newId("u"), m: +$("#aqModule").value, part: $("#aqPart").value,
      marks: +$("#aqMarks").value || 3, type: $("#aqType").value, q: $("#aqText").value.trim(),
      hints: [...picked], hintTex: $("#aqHintTex").value.split("\n").map((s) => s.trim()).filter(Boolean),
      tip: $("#aqTip").value.trim(), ans: $("#aqAns").value.trim(), img: imgs.aqImg, ansImg: imgs.aqAnsImg, date: $("#aqDate").value || today(),
    };
    if (!item.q && !item.img) { toast("Type the question or add a picture"); return; }
    try { commit(item); } catch { toast("Browser storage is full — download the file and remove some pictures"); return; }
    toast("Question saved (not yet published)"); resetQ();
  };
  $("#formEquation").onsubmit = (e) => {
    e.preventDefault();
    const item = { kind: "equation", id: $("#aeId").value || newId("ue"), m: +$("#aeModule").value, title: $("#aeTitle").value.trim(), tex: $("#aeTex").value.trim(), img: imgs.aeImg, note: $("#aeNote").value.trim(), keywords: $("#aeKeys").value.trim() };
    if (!item.tex && !item.img) { toast("Type the equation or add a picture"); return; }
    try { commit(item); } catch { toast("Browser storage is full"); return; }
    toast("Equation saved (not yet published)"); resetE(); renderHintPick();
  };
  $("#formDerivation").onsubmit = (e) => {
    e.preventDefault();
    const item = { kind: "derivation", id: $("#adId").value || newId("ud"), m: +$("#adModule").value, marks: +$("#adMarks").value || 0,
      title: $("#adTitle").value.trim(), goal: $("#adGoal").value.trim(), steps: $("#adSteps").value.trim(), result: $("#adResult").value.trim(), imgs: derImgs.slice() };
    if (!item.steps && !item.imgs.length) { toast("Type the steps or add photos of the derivation"); return; }
    try { commit(item); } catch { toast("Browser storage is full — publish first, or use fewer/smaller photos"); return; }
    toast("Derivation saved (not yet published)"); resetD();
  };

  function editItem(id) {
    const it = userItems("question").concat(userItems("equation"), userItems("derivation")).find((x) => x.id === id); if (!it) return;
    if (kindOf(it) === "derivation") {
      $("#addKind button[data-kind=derivation]").click();
      $("#adId").value = it.id; $("#adModule").value = it.m; $("#adMarks").value = it.marks || ""; $("#adTitle").value = it.title || "";
      $("#adGoal").value = it.goal || ""; $("#adSteps").value = it.steps || ""; $("#adResult").value = it.result || "";
      derImgs = (it.imgs || []).slice(); showDerImgs();
    } else if (it.q !== undefined) {
      $("#addKind button[data-kind=question]").click();
      $("#aqId").value = it.id; $("#aqModule").value = it.m; $("#aqPart").value = it.part; $("#aqMarks").value = it.marks; $("#aqType").value = it.type;
      $("#aqDate").value = it.date || ""; $("#aqText").value = it.q || ""; $("#aqHintTex").value = (it.hintTex || []).join("\n"); $("#aqTip").value = it.tip || ""; $("#aqAns").value = it.ans || "";
      picked = new Set(it.hints || []); manualHints = picked.size > 0; imgs.aqImg = it.img || ""; imgs.aqAnsImg = it.ansImg || ""; showImg("aqImg"); showImg("aqAnsImg"); renderHintPick();
    } else {
      $("#addKind button[data-kind=equation]").click();
      $("#aeId").value = it.id; $("#aeModule").value = it.m; $("#aeTitle").value = it.title; $("#aeTex").value = it.tex || ""; $("#aeNote").value = it.note || ""; $("#aeKeys").value = it.keywords || "";
      imgs.aeImg = it.img || ""; showImg("aeImg");
    }
    prevs.forEach((p) => p()); window.scrollTo({ top: $(".add-grid").offsetTop - 80, behavior: "smooth" });
  }
  function deleteItem(id) {
    if (!confirm("Remove this item? (Students stop seeing it after you download and upload the file again.)")) return;
    delete LOCAL.items[id];
    if (PUB.questions.concat(PUB.equations, PUB.derivations).some((p) => p.id === id)) LOCAL.deleted.push(id);
    save("itc-local", LOCAL); rebuild(); renderMyList(); renderHintPick();
  }
  function exportList() {
    return { questions: userItems("question").map(strip), equations: userItems("equation").map(strip), derivations: userItems("derivation").map(strip) };
  }
  function renderMyList() {
    renderWa();
    const qs = userItems("question"), es = userItems("equation"), ds = userItems("derivation"), pending = Object.keys(LOCAL.items).length + LOCAL.deleted.length;
    $("#addStatus").innerHTML = `${qs.length} question(s), ${es.length} equation(s), ${ds.length} derivation(s) added by you. ` +
      (pending ? `<b style="color:var(--warn)">${pending} change(s) not yet published</b> — press <b>Publish now</b>.` : `<b style="color:var(--ok)">Everything is published.</b>`) +
      (token() ? ` <span class="help">· Publishing key saved on this computer (<a href="#" id="forgetKey">remove</a>)</span>` : "");
    if ($("#forgetKey")) $("#forgetKey").onclick = (e) => { e.preventDefault(); localStorage.removeItem("itc-gh-key"); toast("Publishing key removed from this computer"); renderMyList(); };
    const row = (it, label) => `<div class="my-item"><div class="txt"><span class="badge mod" style="--mc:${MC[it.m]}">M${it.m}</span> <span class="badge">${label}</span>${it.date ? ` <span class="badge">${esc(niceDate(it.date))}</span>` : ""}
        <span class="badge ${it.draft ? "draft" : "mine"}">${it.status === "published" ? "published" : it.status === "edited" ? "edited — not published" : "new — not published"}</span>
        <div style="margin-top:4px">${it.q !== undefined ? userText((it.q || "(picture)").slice(0, 160)) : esc(it.title)}</div></div>
        <div class="btns"><button class="btn small ghost" data-edit="${esc(it.id)}">Edit</button><button class="btn small danger" data-del="${esc(it.id)}">Delete</button></div></div>`;
    $("#myList").innerHTML = qs.map((q) => row(q, "Question")).join("") + es.map((e) => row(e, "Equation")).join("") + ds.map((d) => row(d, "Derivation")).join("") ||
      `<div class="empty">Nothing added yet.</div>`;
    renderMath($("#myList"));
    $$("[data-edit]").forEach((b) => (b.onclick = () => editItem(b.dataset.edit)));
    $$("[data-del]").forEach((b) => (b.onclick = () => deleteItem(b.dataset.del)));
  }
  function renderAdd() {
    renderClassState(); renderHintPick(); renderMyList(); renderAiKey(); }

  $("#exportBtn").onclick = () => {
    const data = exportList();
    const js = "/* Faculty-added content for the EC600C dashboard.\n   Generated by the 'Add Content' page on " + new Date().toLocaleString() +
      ".\n   To update: replace this file in the GitHub repo (folder js/). */\nwindow.USER_CONTENT = " + JSON.stringify(data, null, 1) + ";\n";
    const blob = new Blob([js], { type: "text/javascript" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "user-content.js"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    const mb = blob.size / 1048576;
    modal(`<h2>File downloaded ✓</h2><p><b>user-content.js</b> (${mb.toFixed(2)} MB) is in your Downloads folder.</p>
      <ol class="steps"><li>Open <a href="https://github.com/${REPO}/upload/main/js" target="_blank" rel="noopener">github.com/${REPO}/upload/main/js</a> (sign in if asked).</li>
      <li>Drag <b>user-content.js</b> from Downloads onto that page.</li><li>Scroll down and press the green <b>Commit changes</b> button.</li>
      <li>Wait about a minute, then reload this dashboard. Your items will change from “not published” to “added by faculty”.</li></ol>
      ${mb > 20 ? `<p class="err">The file is large (GitHub's limit is 25 MB). Use smaller pictures or crop them.</p>` : ""}`);
  };
  /* ---------- publish directly to GitHub from the portal ---------- */
  const token = () => localStorage.getItem("itc-gh-key") || "";
  const API = `https://api.github.com/repos/${REPO}`;
  const b64 = (s) => { const by = new TextEncoder().encode(s); let bin = ""; for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode.apply(null, by.subarray(i, i + 0x8000)); return btoa(bin); };
  const blobB64 = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(",")[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
  async function gh(path, opts = {}, raw = false) {
    const r = await fetch(API + path, {
      method: opts.method || "GET", cache: "no-store", body: opts.body ? JSON.stringify(opts.body) : undefined,
      headers: { Authorization: "Bearer " + (opts.key || token()), Accept: raw ? "application/vnd.github.raw" : "application/vnd.github+json" },
    });
    if (r.status === 404 && !opts.body) return null;
    if (!r.ok) { const e = new Error((await r.json().catch(() => ({}))).message || "HTTP " + r.status); e.status = r.status; throw e; }
    return raw ? r.text() : r.json();
  }
  function askKey(then) {
    modal(`<h2>Connect this computer to the website (one time)</h2>
      <p>To publish straight from here, the dashboard needs a <b>publishing key</b> from GitHub. You make it once; it stays saved in this browser only.</p>
      <ol class="steps">
        <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → new access token</a> (sign in if asked).</li>
        <li><b>Token name:</b> ITC dashboard · <b>Expiration:</b> pick a date after the semester ends.</li>
        <li><b>Repository access:</b> choose <i>Only select repositories</i> → <b>itc-dashboard</b>.</li>
        <li><b>Permissions:</b> click <i>Add permissions</i> → <b>Contents</b> → set it to <b>Read and write</b>.</li>
        <li>Press <b>Generate token</b>, copy the long code (starts with <code>github_pat_</code>) and paste it here:</li>
      </ol>
      <input id="keyIn" type="password" placeholder="github_pat_…" autocomplete="off">
      <div class="row" style="display:flex;gap:8px;margin-top:12px"><button class="btn" id="keySave">Save key & publish</button></div>
      <p class="help">Only use this on your own computer. Anyone using this browser could publish with it — you can remove it any time from the Add Content tab.</p>
      <div id="keyMsg"></div>`);
    $("#keySave").onclick = async () => {
      const k = $("#keyIn").value.trim(); if (!k) return;
      $("#keyMsg").innerHTML = "Checking…";
      try {
        const repo = await gh("", { key: k });
        if (!repo || !repo.permissions || !repo.permissions.push) throw new Error("This key cannot change the itc-dashboard repository. Check step 3 and 4.");
        localStorage.setItem("itc-gh-key", k); $("#modal").hidden = true; then();
      } catch (e) { $("#keyMsg").innerHTML = `<p class="err">${esc(e.status === 401 ? "GitHub did not accept that key — copy it again." : e.message)}</p>`; }
    };
  }
  let publishing = false;
  async function publishNow() {
    if (publishing) return;
    const changes = Object.keys(LOCAL.items).length + LOCAL.deleted.length;
    if (!changes) { toast("Nothing new to publish"); return; }
    if (!token()) { askKey(publishNow); return; }
    publishing = true; const btn = $("#publishBtn"); btn.disabled = true; btn.textContent = "Publishing…";
    try {
      // 1. read the current file on GitHub (another faculty member may have published since)
      const meta = await gh("/contents/js/user-content.js");
      const text = meta ? await gh("/contents/js/user-content.js", {}, true) : "";
      const m = text.match(/=\s*(\{[\s\S]*\})\s*;?\s*$/);
      const remote = Object.assign({ questions: [], equations: [], derivations: [] }, m ? JSON.parse(m[1]) : {});
      // 2. upload new pictures as image files
      const shown = {};
      for (const it of Object.values(LOCAL.items)) {
        for (const fld of ["img", "ansImg"]) {
          const v = it[fld];
          if (!v || !v.startsWith("data:")) continue;
          const ext = (v.match(/^data:image\/(\w+)/) || [, "jpg"])[1].replace("jpeg", "jpg");
          const path = `images/${it.id}-${fld}-${Date.now().toString(36)}.${ext}`;
          btn.textContent = "Uploading picture…";
          await gh("/contents/" + path, { method: "PUT", body: { message: "Add picture for " + it.id, content: v.split(",")[1] } });
          shown[path] = v; it[fld] = path;
        }
        if (Array.isArray(it.imgs)) for (let i = 0; i < it.imgs.length; i++) {
          const v = it.imgs[i];
          if (!v || !v.startsWith("data:")) continue;
          const ext = (v.match(/^data:image\/(\w+)/) || [, "jpg"])[1].replace("jpeg", "jpg");
          const path = `images/${it.id}-p${i + 1}-${Date.now().toString(36)}.${ext}`;
          btn.textContent = "Uploading picture…";
          await gh("/contents/" + path, { method: "PUT", body: { message: "Add picture for " + it.id, content: v.split(",")[1] } });
          shown[path] = v; it.imgs[i] = path;
        }
      }
      // 3. apply this computer's changes on top of what's on GitHub
      const del = new Set(LOCAL.deleted);
      remote.questions = remote.questions.filter((q) => !del.has(q.id));
      remote.equations = remote.equations.filter((e) => !del.has(e.id));
      remote.derivations = remote.derivations.filter((d) => !del.has(d.id));
      for (const it of Object.values(LOCAL.items)) {
        const list = remote[LISTKEY[it.kind]], clean = strip(it), i = list.findIndex((x) => x.id === it.id);
        i >= 0 ? (list[i] = clean) : list.push(clean);
      }
      remote.updated = Date.now();
      const js = "/* Faculty-added content for the EC600C dashboard — written by the 'Add Content' page. */\nwindow.USER_CONTENT = " + JSON.stringify(remote, null, 1) + ";\n";
      btn.textContent = "Saving…";
      await gh("/contents/js/user-content.js", { method: "PUT", body: { message: `Faculty update: ${changes} change(s) from the dashboard`, content: b64(js), sha: meta ? meta.sha : undefined } });
      // 4. show it here immediately (pictures from memory until the site rebuilds)
      const display = JSON.parse(JSON.stringify(remote));
      display.questions.concat(display.equations, display.derivations).forEach((x) => {
        ["img", "ansImg"].forEach((f) => { if (shown[x[f]]) x[f] = shown[x[f]]; });
        if (x.imgs) x.imgs = x.imgs.map((p) => shown[p] || p);
      });
      try { save("itc-pending-pub", display); } catch { /* storage full: fine, site catches up in a minute */ }
      PUB = display; LOCAL = { items: {}, deleted: [] }; save("itc-local", LOCAL); rebuild(); renderAdd();
      modal(`<h2>Published ✓</h2><p>${changes} change(s) saved to the website. Students will see them in about a minute (they may need to refresh the page).</p>`);
    } catch (e) {
      save("itc-local", LOCAL);
      if (e.status === 401) { localStorage.removeItem("itc-gh-key"); askKey(publishNow); toast("Publishing key expired or invalid — please add a new one"); }
      else if (e.status === 409 || e.status === 422) modal(`<h2>Please try again</h2><p>Someone else published at the same moment. Press <b>Publish now</b> again.</p>`);
      else if (e.status === 403 || e.status === 404) modal(`<h2>Not allowed</h2><p>The publishing key doesn't have permission to change the website. Make a new key with <b>Contents: Read and write</b> on <b>itc-dashboard</b>.</p><p class="help">${esc(e.message)}</p>`);
      else modal(`<h2>Could not publish</h2><p>Check your internet connection and try again. Your work is still saved on this computer.</p><p class="help">${esc(e.message)}</p>`);
    } finally { publishing = false; btn.disabled = false; btn.textContent = "Publish now"; }
  }
  $("#publishBtn").onclick = publishNow;

  /* ---------- ✨ AI assistant (admin only): solve a question with Claude ---------- */
  const aiKey = () => localStorage.getItem("itc-ai-key") || "";
  function renderAiKey() {
    const box = $("#aiKeyState"); if (!box) return;
    if (aiKey()) {
      box.innerHTML = `<div class="status">✓ AI key saved on this computer.</div><button class="btn small danger" id="aiForget">Remove AI key</button>`;
      $("#aiForget").onclick = () => { localStorage.removeItem("itc-ai-key"); renderAiKey(); };
    } else {
      box.innerHTML = `<ol class="steps"><li>Sign in at <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">platform.claude.com → API keys</a> (add a little credit under Billing first).</li>
        <li>Press <b>Create key</b>, name it “ITC dashboard”, copy it (starts with <code>sk-ant-</code>).</li><li>Paste it here:</li></ol>
        <input id="aiKeyIn" type="password" placeholder="sk-ant-…" autocomplete="off"><div class="row" style="display:flex;margin-top:8px"><button class="btn small" id="aiKeySave">Save AI key</button></div>`;
      $("#aiKeySave").onclick = () => { const k = $("#aiKeyIn").value.trim(); if (!k) return; localStorage.setItem("itc-ai-key", k); renderAiKey(); toast("AI key saved"); };
    }
  }
  let sdkPromise = null;
  const loadSdk = () => (sdkPromise ||= import("https://esm.sh/@anthropic-ai/sdk").then((m) => m.default));

  async function aiSolve() {
    if (!aiKey()) { toast("Add your AI key first (box on the right)"); $("#aiKeyState").scrollIntoView({ behavior: "smooth" }); return; }
    const text = $("#aqText").value.trim(), img = imgs.aqImg;
    if (!text && !img) { toast("Type the question or add its picture first"); return; }
    const btn = $("#aiSolve"), msg = $("#aiMsg");
    btn.disabled = true; btn.textContent = "Thinking…"; msg.textContent = "This can take up to a minute for long questions.";
    try {
      const Anthropic = await loadSdk();
      const client = new Anthropic({ apiKey: aiKey(), dangerouslyAllowBrowser: true });
      const ids = ALL_EQ.map((e) => e.id);
      const catalog = ALL_EQ.map((e) => `${e.id} (Module ${e.m}) — ${e.title}: ${e.tex || "(picture)"}`).join("\n");
      const mod = MODULES.find((m) => m.n === +$("#aqModule").value);
      const content = [];
      if (img) {
        const [, mt, data] = img.match(/^data:(image\/[\w+]+);base64,(.*)$/) || [];
        if (data) content.push({ type: "image", source: { type: "base64", media_type: mt, data } });
      }
      content.push({ type: "text", text:
        `Course: EC600C Information Theory and Coding (B.Tech ECE, Semester VI).\n` +
        `Module ${mod.n}: ${mod.title}. Topics: ${mod.topics.join("; ")}.\n` +
        `Exam slot: Part ${$("#aqPart").value}, ${$("#aqMarks").value} marks.\n\n` +
        (text ? `Question:\n${text}\n` : `The question is in the attached picture.\n`) +
        (img && text ? `A picture belonging to the question is attached.\n` : "") +
        `\nEquation catalog (choose hint_ids only from these ids):\n${catalog}` });

      const response = await client.beta.messages.create({
        model: "claude-opus-5-5",
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: {
          effort: "high",
          format: { type: "json_schema", schema: {
            type: "object", additionalProperties: false,
            required: ["question", "type", "tip", "answer", "hint_ids", "extra_hint_tex"],
            properties: {
              question: { type: "string" },
              type: { type: "string", enum: ["numerical", "theory", "derivation"] },
              tip: { type: "string" },
              answer: { type: "string" },
              hint_ids: { type: "array", items: { type: "string", enum: ids } },
              extra_hint_tex: { type: "array", items: { type: "string" } },
            },
          } },
        },
        system:
          "You are an experienced professor of Information Theory and Coding preparing a question bank for engineering students. " +
          "Solve the question correctly and show the working an examiner expects for the given marks (3 marks: short; 14 marks: full steps). " +
          "Write all maths as LaTeX between single $ signs; use plain text and line breaks for structure, no HTML or Markdown. " +
          "question: the question text, cleaned up, with maths in $...$ (transcribe it exactly if it is in a picture). " +
          "tip: one short sentence telling the student how to start, without giving the answer. " +
          "hint_ids: the 1-5 catalog equations a student needs. extra_hint_tex: needed formulas missing from the catalog, as bare LaTeX without $ signs (empty if none). " +
          "If the question is unclear or data is missing, say so at the start of the answer and state the assumption you made.",
        messages: [{ role: "user", content }],
      });
      if (response.stop_reason === "refusal") throw new Error("The AI declined to answer this question.");
      if (response.stop_reason === "max_tokens") throw new Error("The answer was too long — try splitting the question.");
      const block = response.content.find((b) => b.type === "text");
      const out = JSON.parse(block.text);

      if (!text) $("#aqText").value = out.question;
      $("#aqType").value = out.type;
      if (out.tip) $("#aqTip").value = out.tip;
      $("#aqAns").value = out.answer;
      if (out.extra_hint_tex.length) $("#aqHintTex").value = out.extra_hint_tex.join("\n");
      picked = new Set(out.hint_ids.filter((id) => EQ[id])); manualHints = true;
      renderHintPick(); prevs.forEach((p) => p());
      msg.innerHTML = "<b>Done.</b> Check the answer below and correct anything before you Save.";
    } catch (e) {
      const st = e && e.status;
      msg.innerHTML = `<span class="err">${esc(st === 401 ? "The AI key was not accepted — remove it and paste it again." :
        st === 429 ? "Too many requests just now — wait a minute and try again." :
        st === 400 && /credit|balance/i.test(e.message) ? "Your Anthropic account has no credit — add some under Billing." :
        "AI failed: " + (e.message || e))}</span>`;
    } finally { btn.disabled = false; btn.textContent = "Draft answer with AI"; }
  }
  $("#aiSolve").onclick = aiSolve;
  $("#goAddEq").onclick = (e) => { e.preventDefault(); $("#addKind button[data-kind=equation]").click(); $("#aeTitle").focus(); };

  async function aiEquation() {
    if (!aiKey()) { toast("Add your AI key first (box on the right)"); $("#aiKeyState").scrollIntoView({ behavior: "smooth" }); return; }
    const title = $("#aeTitle").value.trim(), rough = $("#aeTex").value.trim(), img = imgs.aeImg;
    if (!title && !rough && !img) { toast("Type a name or rough equation, or add a photo first"); return; }
    const btn = $("#aiEq"), msg = $("#aiEqMsg");
    btn.disabled = true; btn.textContent = "Thinking…";
    try {
      const Anthropic = await loadSdk();
      const client = new Anthropic({ apiKey: aiKey(), dangerouslyAllowBrowser: true });
      const mod = MODULES.find((m) => m.n === +$("#aeModule").value);
      const content = [];
      if (img) { const [, mt, data] = img.match(/^data:(image\/[\w+]+);base64,(.*)$/) || []; if (data) content.push({ type: "image", source: { type: "base64", media_type: mt, data } }); }
      content.push({ type: "text", text: `Course: EC600C Information Theory and Coding. Module ${mod.n}: ${mod.title}.\n` +
        (title ? `Name given: ${title}\n` : "") + (rough ? `Rough equation / description: ${rough}\n` : "") + (img ? "The equation is in the attached photo.\n" : "") });
      const response = await client.beta.messages.create({
        model: "claude-opus-5-5", max_tokens: 4000,
        betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
        output_config: { effort: "medium", format: { type: "json_schema", schema: {
          type: "object", additionalProperties: false, required: ["title", "tex", "note", "keywords"],
          properties: { title: { type: "string" }, tex: { type: "string" }, note: { type: "string" }, keywords: { type: "array", items: { type: "string" } } },
        } } },
        system: "You write formula-sheet entries for an Information Theory and Coding course. " +
          "title: short name of the equation. tex: the standard textbook equation in KaTeX-compatible LaTeX, without $ signs (use \\begin{gathered} for two lines if needed). " +
          "note: one short line on what the symbols mean or when to use it. keywords: 3-6 lower-case words or phrases that would appear in exam questions needing this equation.",
        messages: [{ role: "user", content }],
      });
      if (response.stop_reason === "refusal") throw new Error("The AI declined this request.");
      const out = JSON.parse(response.content.find((b) => b.type === "text").text);
      if (!title) $("#aeTitle").value = out.title;
      $("#aeTex").value = out.tex; $("#aeNote").value = out.note; $("#aeKeys").value = out.keywords.join(", ");
      prevs.forEach((p) => p());
      msg.innerHTML = "<b>Done.</b> Check the preview, then Save equation.";
    } catch (e) {
      msg.innerHTML = `<span class="err">${esc(e && e.status === 401 ? "The AI key was not accepted." : "AI failed: " + ((e && e.message) || e))}</span>`;
    } finally { btn.disabled = false; btn.textContent = "Write it with AI"; }
  }
  $("#aiEq").onclick = aiEquation;

  async function aiDerivation() {
    if (!aiKey()) { toast("Add your AI key first (box on the right)"); $("#aiKeyState").scrollIntoView({ behavior: "smooth" }); return; }
    const title = $("#adTitle").value.trim(), goal = $("#adGoal").value.trim(), rough = $("#adSteps").value.trim();
    if (!title && !goal && !derImgs.length) { toast("Type a title or add photos first"); return; }
    const btn = $("#aiDer"), msg = $("#aiDerMsg");
    btn.disabled = true; btn.textContent = "Thinking…"; msg.textContent = "This can take up to a minute.";
    try {
      const Anthropic = await loadSdk();
      const client = new Anthropic({ apiKey: aiKey(), dangerouslyAllowBrowser: true });
      const mod = MODULES.find((m) => m.n === +$("#adModule").value), marks = +$("#adMarks").value || 0;
      const content = [];
      for (const img of derImgs.filter((x) => x.startsWith("data:"))) {
        const [, mt, data] = img.match(/^data:(image\/[\w+]+);base64,(.*)$/) || [];
        if (data) content.push({ type: "image", source: { type: "base64", media_type: mt, data } });
      }
      content.push({ type: "text", text: `Course: EC600C Information Theory and Coding (B.Tech ECE, Semester VI).\nModule ${mod.n}: ${mod.title}. Topics: ${mod.topics.join("; ")}.\n` +
        (marks ? `Exam weight: ${marks} marks.\n` : "") + (title ? `Title: ${title}\n` : "") + (goal ? `What to derive: ${goal}\n` : "") +
        (rough ? `The faculty's rough notes (keep their approach):\n${rough}\n` : "") + (derImgs.length ? "Photos of a handwritten derivation are attached — transcribe and tidy it, keeping its method.\n" : "") });
      const response = await client.beta.messages.create({
        model: "claude-opus-5-5", max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
        output_config: { effort: "high", format: { type: "json_schema", schema: {
          type: "object", additionalProperties: false, required: ["title", "goal", "steps", "result"],
          properties: { title: { type: "string" }, goal: { type: "string" }, steps: { type: "array", items: { type: "string" } }, result: { type: "string" } },
        } } },
        system: "You are a professor of Information Theory and Coding writing exam-ready derivations for engineering students. " +
          "title: short name of the derivation. goal: one sentence stating what is derived or proved, maths in $...$. " +
          "steps: the derivation as an ordered list; each item is ONE step: either a short sentence of reasoning with inline maths in $...$, " +
          "or a single displayed equation written as $$...$$ and nothing else. Alternate explanation and equations the way a good textbook does; " +
          "include every step an examiner expects for the marks. Use KaTeX-compatible LaTeX, no HTML or Markdown, no step numbers. " +
          "result: the final result as bare LaTeX without $ signs.",
        messages: [{ role: "user", content }],
      });
      if (response.stop_reason === "refusal") throw new Error("The AI declined this request.");
      if (response.stop_reason === "max_tokens") throw new Error("The derivation was too long — try a narrower title.");
      const out = JSON.parse(response.content.find((b) => b.type === "text").text);
      if (!title) $("#adTitle").value = out.title;
      if (!goal) $("#adGoal").value = out.goal;
      $("#adSteps").value = out.steps.map((x) => x.replace(/\s*\n\s*/g, " ").trim()).join("\n");
      $("#adResult").value = out.result;
      prevs.forEach((p) => p());
      msg.innerHTML = "<b>Done.</b> Check every step in the preview and correct anything before you Save.";
    } catch (e) {
      const st = e && e.status;
      msg.innerHTML = `<span class="err">${esc(st === 401 ? "The AI key was not accepted — remove it and paste it again." :
        st === 429 ? "Too many requests just now — wait a minute and try again." : "AI failed: " + ((e && e.message) || e))}</span>`;
    } finally { btn.disabled = false; btn.textContent = "Write it with AI"; }
  }
  $("#aiDer").onclick = aiDerivation;

  /* ---- convert a PDF / Word document into typed derivation(s). The file is only read here, never published. ---- */
  const fileB64 = (file) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(",")[1]); fr.onerror = rej; fr.readAsDataURL(file); });
  function fillDerForm(d) {
    $("#adId").value = d.id || ""; $("#adModule").value = d.m; $("#adMarks").value = d.marks || "";
    $("#adTitle").value = d.title || ""; $("#adGoal").value = d.goal || ""; $("#adSteps").value = d.steps || ""; $("#adResult").value = d.result || "";
    prevs.forEach((p) => p());
  }
  async function convertDoc(file) {
    const msg = $("#adDocMsg"), input = $("#adDoc");
    if (!aiKey()) { msg.innerHTML = `<span class="err">Converting with AI needs the AI key — add it in the “AI assistant settings” box. Or press <b>Read text — free, no AI key</b> instead.</span>`; $("#aiKeyState").scrollIntoView({ behavior: "smooth" }); return; }
    const pdf = /\.pdf$/i.test(file.name), docx = /\.docx$/i.test(file.name), img = /^image\//.test(file.type);
    if (!pdf && !docx && !img) { msg.innerHTML = `<span class="err">Please choose a PDF, a .docx Word file or a photo. (For an old .doc file, open it in Word and “Save As” .docx or PDF.)</span>`; return; }
    if (file.size > 30 * 1048576) { msg.innerHTML = `<span class="err">That file is over 30 MB — too large for the AI. Split it or save a smaller copy.</span>`; return; }
    input.disabled = true; $("#adDocAi").disabled = true; msg.innerHTML = `<b>Reading “${esc(file.name)}”…</b> This can take 1–3 minutes for a long document. Keep this page open.`;
    try {
      const Anthropic = await loadSdk();
      const client = new Anthropic({ apiKey: aiKey(), dangerouslyAllowBrowser: true });
      const content = [];
      if (pdf) content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: await fileB64(file) } });
      else if (img) { const [, mt, data] = (await readImage(file)).match(/^data:(image\/[\w+]+);base64,(.*)$/); content.push({ type: "image", source: { type: "base64", media_type: mt, data } }); }
      else {
        if (!window.mammoth) throw new Error("The Word reader did not load — check the internet connection and reload the page.");
        const r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        if (!r.value.trim()) throw new Error("No text found in that Word file. Save it as PDF and try again.");
        content.push({ type: "text", text: `Text of the Word document (equations typed with Word's equation editor may be garbled or missing — rebuild them from context):\n\n${r.value.slice(0, 120000)}` });
      }
      content.push({ type: "text", text: `Course: EC600C Information Theory and Coding (B.Tech ECE, Semester VI). Modules:\n` +
        MODULES.map((m) => `${m.n}. ${m.title}: ${m.topics.join("; ")}`).join("\n") +
        `\n\nThe faculty uploaded this document of derivations. Convert it for the course website.` });
      const stream = client.beta.messages.stream({
        model: "claude-opus-5-5", max_tokens: 48000,
        betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
        output_config: { effort: "high", format: { type: "json_schema", schema: {
          type: "object", additionalProperties: false, required: ["derivations"],
          properties: { derivations: { type: "array", items: {
            type: "object", additionalProperties: false, required: ["module", "marks", "title", "goal", "steps", "result"],
            properties: { module: { type: "integer", enum: [1, 2, 3, 4, 5, 6] }, marks: { type: "integer" }, title: { type: "string" }, goal: { type: "string" },
              steps: { type: "array", items: { type: "string" } }, result: { type: "string" } } } } },
        } } },
        system: "You convert a lecturer's document (PDF or Word) of Information Theory and Coding derivations into structured web entries. " +
          "Faithfully transcribe the document's own derivations — keep its method, order, notation and wording; do not invent a different proof, " +
          "only fix obvious typos and fill in a step if it is clearly missing. Make one entry per separate derivation or proof in the document. " +
          "module: the course module it belongs to. marks: the marks if the document states them, else 0. title: short name. " +
          "goal: one sentence stating what is derived or proved, maths in $...$. " +
          "steps: ordered list; each item is ONE step: either a short sentence of reasoning with inline maths in $...$, or a single displayed equation written as $$...$$ and nothing else. " +
          "If the document has a figure, describe in one step what it shows. Use KaTeX-compatible LaTeX, no HTML or Markdown, no step numbers. " +
          "result: the final result as bare LaTeX without $ signs (empty if none). If the document contains no derivations, return an empty list.",
        messages: [{ role: "user", content }],
      });
      stream.on("text", () => { msg.innerHTML = `<b>Writing the steps…</b> Keep this page open.`; });
      const response = await stream.finalMessage();
      if (response.stop_reason === "refusal") throw new Error("The AI declined this document.");
      if (response.stop_reason === "max_tokens") throw new Error("The document is too long to convert in one go — split it into smaller PDFs (a few derivations each).");
      const out = JSON.parse(response.content.find((b) => b.type === "text").text).derivations;
      if (!out.length) throw new Error("No derivations were found in that document.");
      const items = out.map((d) => ({ kind: "derivation", id: newId("ud"), m: d.module, marks: d.marks || 0, title: d.title, goal: d.goal,
        steps: d.steps.map((x) => x.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean).join("\n"), result: d.result, imgs: [] }));
      if (items.length === 1) {
        resetD(); fillDerForm({ ...items[0], id: "" });
        msg.innerHTML = `<b>Done.</b> The derivation is typed into the form below — check every step in the preview, then press <b>Save derivation</b>.`;
      } else {
        items.forEach((it) => (LOCAL.items[it.id] = it)); save("itc-local", LOCAL); rebuild(); renderMyList();
        resetD(); fillDerForm(items[0]);
        msg.innerHTML = `<b>Done — found ${items.length} derivations.</b> Each is saved as its own entry (not yet published) in <b>Your content</b>. The first one is open below; open the others with <b>Edit</b>, check them, then press <b>Publish now</b>.`;
      }
      window.scrollTo({ top: $("#adTitle").getBoundingClientRect().top + scrollY - 120, behavior: "smooth" });
    } catch (e) {
      const st = e && e.status;
      msg.innerHTML = `<span class="err">${esc(st === 401 ? "The AI key was not accepted — remove it and paste it again." :
        st === 429 ? "Too many requests just now — wait a minute and try again." :
        st === 400 && /credit|balance/i.test(e.message) ? "Your Anthropic account has no credit — add some under Billing." :
        st === 413 || /too large|exceed/i.test((e && e.message) || "") ? "The document is too large for the AI — split it into smaller files." :
        "Could not convert: " + ((e && e.message) || e))}</span>`;
    } finally { input.disabled = false; $("#adDocAi").disabled = false; }
  }
  /* ---- free text reading (no AI): PDF text layer via pdf.js, Word via mammoth, photos / scanned pages via Tesseract OCR ---- */
  let pdfjsP = null, tessP = null;
  const loadPdfjs = () => (pdfjsP ||= import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs").then((m) => {
    m.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs"; return m; }));
  const loadTess = () => (tessP ||= new Promise((res, rej) => {
    if (window.Tesseract) return res(window.Tesseract);
    const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
    sc.onload = () => res(window.Tesseract); sc.onerror = () => { tessP = null; rej(new Error("Could not load the OCR reader — check the internet connection.")); };
    document.head.appendChild(sc);
  }));
  const texSafe = (t) => t.replace(/[\\{}$]/g, (c) => "\\" + c);
  // rebuild readable lines from a PDF page's text pieces; small raised / lowered pieces become super- / subscripts
  function pdfPageLines(items, pageW) {
    const it = items.filter((i) => i.str && i.str.trim() !== "" || i.str === " ").map((i) => ({ s: i.str, x: i.transform[4], y: i.transform[5], h: Math.abs(i.transform[3]) || Math.abs(i.height) || 10, w: i.width }));
    if (!it.length) return [];
    const mainH = it.map((i) => i.h).sort((a, b) => a - b)[Math.floor(it.length * 0.75)] || 10;
    const big = it.filter((i) => i.h >= mainH * 0.85).sort((a, b) => b.y - a.y);
    const lines = [];
    for (const i of big) { const L = lines.find((l) => Math.abs(l.y - i.y) < mainH * 0.45); L ? L.items.push(i) : lines.push({ y: i.y, items: [i] }); }
    for (const i of it.filter((i) => i.h < mainH * 0.85)) {  // attach small pieces to the nearest line
      let best = null, bd = Infinity; for (const l of lines) { const d = Math.abs(l.y - i.y); if (d < bd) { bd = d; best = l; } }
      if (best && bd < mainH * 1.1) best.items.push({ ...i, sub: i.y < best.y - mainH * 0.1, sup: i.y > best.y + mainH * 0.1 });
      else lines.push({ y: i.y, items: [i] });
    }
    lines.sort((a, b) => b.y - a.y);
    return lines.map((l) => {
      l.items.sort((a, b) => a.x - b.x);
      let out = "", end = null;
      for (const i of l.items) {
        if (end !== null && i.x - end > mainH * 0.2 && !/\s$/.test(out)) out += " ";
        const t = i.s;
        out += i.sub && t.trim() ? `$_{${texSafe(t.trim())}}$` : i.sup && t.trim() ? `$^{${texSafe(t.trim())}}$` : t.replace(/\$/g, "\\$");
        end = i.x + i.w;
      }
      const left = l.items[0].x, right = end;
      const lh = Math.max(...l.items.filter((i) => !i.sub && !i.sup).map((i) => i.h), 0);
      return { t: out.replace(/\s+/g, " ").trim(), left, right, h: lh, centred: left > pageW * 0.2 && pageW - right > pageW * 0.2 };
    }).filter((l) => l.t);
  }
  // join lines that simply wrap onto the next line; keep short / centred lines (usually equations) on their own
  function joinLines(lines) {
    const out = []; const maxR = Math.max(...lines.map((l) => l.right || 0));
    for (let k = 0; k < lines.length; k++) {
      const l = lines[k], prev = out[out.length - 1];
      const sameSize = prev && Math.abs((prev.h || 0) - (l.h || 0)) <= 0.12 * Math.max(prev.h || 1, l.h || 1);
      if (prev && prev.wraps && !l.centred && sameSize) prev.t += " " + l.t, prev.wraps = l.right > maxR * 0.85;
      else out.push({ t: l.t, h: l.h, wraps: !l.centred && l.right > maxR * 0.85 });
    }
    return out.map((l) => l.t);
  }
  async function ocrImage(src, label) {
    const T = await loadTess(), msg = $("#adDocMsg");
    const r = await T.recognize(src, "eng", { logger: (m) => { if (m.status === "recognizing text") msg.innerHTML = `<b>Reading ${esc(label)}…</b> ${Math.round(m.progress * 100)}%`; else if (/load/.test(m.status)) msg.innerHTML = `<b>Getting the free OCR reader ready…</b> (first time only, about 10 MB)`; } });
    return r.data.text.split("\n").map((x) => x.replace(/\$/g, "\\$").trim()).filter(Boolean);
  }
  async function readDocFree() {
    const file = $("#adDoc").files[0], msg = $("#adDocMsg");
    if (!file) { toast("Choose a file first"); return; }
    const name = file.name, pdf = /\.pdf$/i.test(name), docx = /\.docx$/i.test(name), img = /^image\//.test(file.type);
    if (!pdf && !docx && !img) { msg.innerHTML = `<span class="err">Please choose a PDF, a .docx Word file or a photo.</span>`; return; }
    const btns = [$("#adDocAi"), $("#adDocOcr")]; btns.forEach((b) => (b.disabled = true));
    let lines = [], ocrUsed = false;
    try {
      if (docx) {
        if (!window.mammoth) throw new Error("The Word reader did not load — reload the page.");
        lines = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value.split("\n").map((x) => x.replace(/\$/g, "\\$").trim()).filter(Boolean);
      } else if (img) {
        ocrUsed = true; lines = await ocrImage(await readImage(file), "the photo");
      } else {
        msg.innerHTML = `<b>Opening the PDF…</b>`;
        const pdfjs = await loadPdfjs(), doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n), vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent();
          let pl = pdfPageLines(tc.items, vp.width)
            .filter((l) => !/^(page \d+|.{0,60}page \d+)$/i.test(l.t.replace(/\$[^$]*\$/g, "")) || l.t.length > 80); // drop running headers / footers
          if (pl.map((l) => l.t).join("").length < 25) {  // no text layer: a scanned page — OCR it
            ocrUsed = true;
            const sc = 2, cv = document.createElement("canvas"), v2 = page.getViewport({ scale: sc });
            cv.width = v2.width; cv.height = v2.height;
            await page.render({ canvasContext: cv.getContext("2d"), viewport: v2 }).promise;
            lines.push(...(await ocrImage(cv, `page ${n} of ${doc.numPages}`)));
          } else { msg.innerHTML = `<b>Reading page ${n} of ${doc.numPages}…</b>`; lines.push(...joinLines(pl)); }
        }
      }
      if (!lines.length) throw new Error("No text could be found in that file.");
      const ta = $("#adSteps");
      if (ta.value.trim() && !confirm("Replace what is already in the Steps box with the text from the file?")) return;
      ta.value = lines.join("\n");
      if (!$("#adTitle").value.trim()) $("#adTitle").value = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
      prevs.forEach((p) => p());
      msg.innerHTML = `<b>Done — ${lines.length} lines copied into the Steps box.</b> Now tidy it: delete lines you don't need, and fix the equations ` +
        `(type them between $ signs, or use the symbol buttons — the preview shows how it will look). ` + (ocrUsed ? `Text read from pictures can have mistakes — check it carefully. ` : "") + `Then press <b>Save derivation</b>.`;
      $("#adSteps").scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (e) {
      msg.innerHTML = `<span class="err">Could not read the file: ${esc((e && e.message) || e)}</span>`;
    } finally { btns.forEach((b) => (b.disabled = false)); }
  }
  $("#adDocOcr").onclick = readDocFree;
  $("#adDocAi").onclick = () => { const f = $("#adDoc").files[0]; if (!f) { toast("Choose a file first"); return; } convertDoc(f); };
  $("#adDoc").onchange = () => { $("#adDocMsg").innerHTML = ""; };

  $("#discardBtn").onclick = () => {
    if (!confirm("Throw away everything that is not yet published?")) return;
    LOCAL = { items: {}, deleted: [] }; save("itc-local", LOCAL); rebuild(); renderAdd();
  };

  /* ---------------- share on WhatsApp (admin) ---------------- */
  const SITE = "https://nitheeshk-hash.github.io/itc-dashboard/";
  const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", n: "ⁿ", "+": "⁺", "-": "⁻" };
  const SUB = { 0: "₀", 1: "₁", 2: "₂", 3: "₃", 4: "₄", 5: "₅", 6: "₆", 7: "₇", 8: "₈", 9: "₉" };
  function plainMath(t) {
    let x = t;
    for (let i = 0; i < 3; i++) x = x.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)").replace(/\\(mathbf|mathrm|text|operatorname|boldsymbol)\{([^{}]*)\}/g, "$2");
    x = x.replace(/\\tfrac(\d)(\d)/g, "$1/$2").replace(/\^\{?([0-9n+-]+)\}?/g, (m, g) => [...g].map((c) => SUP[c] || c).join(""))
      .replace(/_\{?([0-9]+)\}?/g, (m, g) => [...g].map((c) => SUB[c] || c).join("")).replace(/_\{?([a-z])\}?/gi, "$1")
      .replace(/\\(log|ln|min|max|sum)/g, "$1").replace(/\\(times|cdot)/g, "×").replace(/\\le\b/g, "≤").replace(/\\ge\b/g, "≥").replace(/\\(alpha|epsilon|varepsilon)/g, "ε")
      .replace(/\\[,;! ]/g, " ").replace(/[{}]/g, "");
    return /\\/.test(x) ? "…" : x;
  }
  const plainQ = (q) => q.replace(/\$\$?([^$]+)\$\$?/g, (m, t) => plainMath(t)).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  function waMessage(date) {
    const list = userItems("question").filter((q) => (q.date || "") === date);
    const mods = [...new Set(list.map((q) => q.m))].sort();
    const lines = list.map((q, i) => { const t = plainQ(q.q); return `${i + 1}. ${t.length > 160 ? t.slice(0, 157) + "…" : t}`; });
    return { list, text: `📘 *EC600C Information Theory & Coding*\n*Daily Practice · ${date ? niceDate(date) : "Practice set"}*\n${list.length} problem${list.length > 1 ? "s" : ""} · Module ${mods.join(", ")}\n\n${lines.join("\n\n")}\n\nHints, answers & flashcards here 👇\n${SITE}#dpp` };
  }
  function renderWa() {
    const sel = $("#waDate"); if (!sel) return;
    const dates = [...new Set(userItems("question").map((q) => q.date || ""))].sort().reverse();
    const prev = sel.dataset.picked ? sel.value : null;
    sel.innerHTML = dates.length ? dates.map((d) => `<option value="${d}">${d ? niceDate(d) + (d === today() ? " (today)" : d > today() ? " (scheduled)" : "") : "No date"}</option>`).join("") : `<option value="">No Daily Practice problems yet</option>`;
    sel.value = prev !== null && dates.includes(prev) ? prev : dates.includes(today()) ? today() : dates.find((d) => d > today()) || dates[0] || "";
    const { list, text } = waMessage(sel.value);
    $("#waPrev").textContent = list.length ? text : "";
    $("#waBtn").disabled = !list.length;
  }
  $("#waDate").onchange = () => { $("#waDate").dataset.picked = 1; renderWa(); };
  $("#waBtn").onclick = () => {
    const { list, text } = waMessage($("#waDate").value);
    if (list.some((q) => q.draft)) { toast("Some of these problems are not published yet — press Publish now first"); return; }
    if ($("#waDate").value > today() && !confirm("These problems are scheduled for a later day, so students can't see them yet. Share anyway?")) return;
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
  };

  /* ---------------- install as an app ---------------- */
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => {});
  let installEvt = null;
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function renderInstall() {
    const show = !standalone() && !load("itc-install-hide", false) && (installEvt || isIOS);
    $("#hInstall").hidden = !show;
  }
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; renderInstall(); });
  window.addEventListener("appinstalled", () => { installEvt = null; renderInstall(); toast("Installed — find ITC Practice on your home screen"); });
  $("#installBtn").onclick = async () => {
    if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; renderInstall(); return; }
    modal(`<h2>Install on iPhone / iPad</h2><ol class="ios-steps">
      <li>Open this page in <b>Safari</b>.</li>
      <li>Tap the <b>Share</b> button <svg class="share-ico" viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg> at the bottom.</li>
      <li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>
      <p class="help">The ITC Practice icon then appears on your home screen.</p>`);
  };
  $("#installX").onclick = () => { save("itc-install-hide", true); renderInstall(); };
  /* ---------------- sign-in, online progress, leaderboard, class report (Firebase) ---------------- */
  const CLOUD = !!window.FIREBASE_CONFIG;
  const FB = { ready: false, user: null, profile: null, teacher: false, fs: null, db: null, auth: null, authMod: null, board: null, boardAt: 0, rkKind: "week", cl: null, clSort: "xp", clDir: -1 };
  const SDK = window.FIREBASE_SDK_BASE || "https://www.gstatic.com/firebasejs/10.12.2/";
  if (CLOUD) document.documentElement.classList.add("cloud");
  const streakOf = (r) => (r.last === today() || r.last === yesterday() ? r.streak || 0 : 0);
  const weekOf = (r) => (r.week === weekKey() ? r.weekXp || 0 : 0);
  const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  async function cloudInit() {
    if (!CLOUD) return;
    try {
      const [app, auth, fs] = await Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore.js")]);
      const a = app.initializeApp(window.FIREBASE_CONFIG);
      FB.auth = auth.getAuth(a); FB.authMod = auth; FB.fs = fs; FB.db = fs.getFirestore(a);
      auth.onAuthStateChanged(FB.auth, onUser);
    } catch (e) {
      console.error(e);
      // offline or blocked: carry on with the progress saved on this phone
      FB.ready = true; if (window.ADMIN_MODE) renderClassState();
    }
  }
  function gate(html) { $("#gate").hidden = !html; if (html) $("#gateBody").innerHTML = html; }
  function gateSignIn(msg = "") {
    if (window.ADMIN_MODE) { gate(""); return; }
    gate(`<p>Sign in once with your Google account. Your streak, points and progress are then saved and follow you to any phone.</p>
      <button class="gbtn" id="gSign"><svg viewBox="0 0 48 48" width="20" height="20"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Sign in with Google</button>
      ${msg ? `<p class="err">${esc(msg)}</p>` : ""}<p class="help">Use your college Google account if you have one.</p>`);
    $("#gSign").onclick = signIn;
  }
  async function signIn() {
    const A = FB.authMod, prov = new A.GoogleAuthProvider();
    prov.setCustomParameters({ prompt: "select_account" });
    try { await A.signInWithPopup(FB.auth, prov); }
    catch (e) {
      if (e && /popup-blocked|operation-not-supported/.test(e.code)) return A.signInWithRedirect(FB.auth, prov);
      if (e && /popup-closed|cancelled-popup/.test(e.code)) return;
      if (e && /unauthorized-domain/.test(e.code)) return gateSignIn("This website is not yet allowed in Firebase (Authorized domains). Ask your faculty.");
      gateSignIn("Sign-in failed: " + ((e && e.message) || e));
    }
  }
  async function signOutNow() {
    await FB.authMod.signOut(FB.auth);
    PROG = NEWPROG(); DONE = new Set(); save("itc-progress", PROG); saveDone(); localStorage.removeItem("itc-uid"); localStorage.removeItem("itc-profile");
    $("#modal").hidden = true; location.reload();
  }

  async function onUser(u) {
    FB.user = u; FB.ready = true; FB.profile = null; FB.teacher = false;
    document.documentElement.classList.remove("teacher");
    if (!u) { renderAccount(); if (window.ADMIN_MODE) renderClassState(); return gateSignIn(); }
    // is this the teacher? (only teachers may list every student's record)
    try { await FB.fs.getDocs(FB.fs.query(FB.fs.collection(FB.db, "students"), FB.fs.limit(1))); FB.teacher = true; } catch {}
    document.documentElement.classList.toggle("teacher", FB.teacher);
    // a different person on this phone: start from a clean slate
    // first sign-in on this phone: keep what was practised before and carry it into the account.
    // a different person signing in on a shared phone: start from a clean slate.
    const prevUid = load("itc-uid", null);
    if (prevUid && prevUid !== u.uid) { PROG = NEWPROG(); DONE = new Set(); save("itc-progress", PROG); saveDone(); }
    save("itc-uid", u.uid);
    let snap = null, offline = false;
    try { snap = await FB.fs.getDoc(FB.fs.doc(FB.db, "students", u.uid)); } catch (e) { console.error(e); offline = true; }
    const r = snap && snap.exists() ? snap.data() : null;
    if (r) { FB.profile = { name: r.name, roll: r.roll }; mergeRemote(r); }
    else if (offline) { const lp = load("itc-profile", null); if (lp && lp.uid === u.uid) FB.profile = { name: lp.name, roll: lp.roll }; }
    if (FB.profile) save("itc-profile", { uid: u.uid, ...FB.profile });
    gate("");
    if (!FB.profile && !FB.teacher && !offline) askProfile();
    else { cloudSave(true); }
    renderAccount(); if (window.ADMIN_MODE) renderClassState();
    show(FB.want && FB.teacher ? FB.want : state.view); FB.want = null;
  }
  function askProfile() {
    const nm = (FB.user.displayName || "").trim();
    gate(`<p>Welcome! Tell us who you are, so your faculty can see your progress.</p>
      <form id="pForm" class="pform">
        <label>Your name<input id="pName" required maxlength="40" value="${esc(nm)}"></label>
        <label>Roll number<input id="pRoll" required maxlength="20" placeholder="e.g. U2104056" autocapitalize="characters"></label>
        <button class="btn" type="submit">Start practising</button>
      </form><p class="help">Signed in as ${esc(FB.user.email)} · <a href="#" id="pOut">not you?</a></p>`);
    $("#pOut").onclick = (e) => { e.preventDefault(); signOutNow(); };
    $("#pForm").onsubmit = async (e) => {
      e.preventDefault();
      FB.profile = { name: $("#pName").value.trim(), roll: $("#pRoll").value.trim().toUpperCase() };
      save("itc-profile", { uid: FB.user.uid, ...FB.profile });
      gate(""); await cloudSave(true); renderAccount(); show(state.view);
    };
  }
  function mergeRemote(r) {
    const L = PROG;
    PROG.xp = Math.max(L.xp || 0, r.xp || 0);
    if ((r.last || "") > (L.last || "")) { PROG.streak = r.streak || 0; PROG.last = r.last; }
    else if (r.last === L.last) PROG.streak = Math.max(L.streak || 0, r.streak || 0);
    const wk = weekKey();
    PROG.weekXp = Math.max(L.week === wk ? L.weekXp : 0, r.week === wk ? r.weekXp || 0 : 0); PROG.week = wk;
    const days = Object.assign({}, r.days || {});
    for (const [d, n] of Object.entries(L.days || {})) days[d] = Math.max(days[d] || 0, n);
    PROG.days = days; PROG.day = today(); PROG.dayCount = days[today()] || 0;
    const marks = Object.assign({}, r.marks || {});
    for (const [id, m] of Object.entries(L.marks || {})) if (!marks[id] || marks[id].t < m.t) marks[id] = m;
    PROG.marks = marks;
    (r.done || []).forEach((id) => DONE.add(id));
    PROG.review = [...new Set([...(r.review || []), ...(L.review || [])])].filter((id) => !(marks[id] && marks[id].r === "got"));
    save("itc-progress", PROG); saveDone();
  }
  let saveTimer;
  function cloudSave(now) {
    if (!FB.user || !FB.profile) return Promise.resolve();
    clearTimeout(saveTimer);
    return new Promise((res) => (saveTimer = setTimeout(async () => {
      const u = FB.user, F = FB.fs, base = { name: FB.profile.name, roll: FB.profile.roll, xp: PROG.xp, streak: PROG.streak, last: PROG.last, week: weekKey(), weekXp: weekXpNow() };
      try {
        await F.setDoc(F.doc(FB.db, "students", u.uid), { ...base, email: u.email || "", days: PROG.days, marks: PROG.marks, done: [...DONE], review: PROG.review, updated: F.serverTimestamp() });
        await F.setDoc(F.doc(FB.db, "board", u.uid), base);
        FB.boardAt = 0;
      } catch (e) { console.error("save failed", e); }
      res();
    }, now ? 0 : 1200)));
  }

  function renderAccount() {
    const b = $("#meBtn"); if (!b) return;
    b.hidden = !FB.user;
    if (!FB.user) return;
    const nm = FB.profile ? FB.profile.name : FB.user.displayName || FB.user.email;
    b.textContent = initials(nm);
    b.onclick = () => {
      modal(`<h2>${esc(nm)}</h2><p>${FB.profile ? `Roll number <b>${esc(FB.profile.roll)}</b><br>` : ""}${esc(FB.user.email || "")}${FB.teacher ? "<br><b>Faculty account</b>" : ""}</p>
        <p>🔥 ${streakNow()} day streak · 💎 ${PROG.xp} points · ${DONE.size} problems done</p>
        <div class="row-btns">${FB.profile ? '<button class="btn ghost" id="mEdit">Change name / roll</button>' : ""}<button class="btn ghost" id="mOut">Sign out</button></div>`);
      $("#mOut").onclick = signOutNow;
      if ($("#mEdit")) $("#mEdit").onclick = () => { $("#modal").hidden = true; askProfile(); $("#pRoll").value = FB.profile.roll; $("#pName").value = FB.profile.name; };
    };
  }

  /* leaderboard */
  async function loadBoard(force) {
    if (!FB.user) return null;
    if (!force && FB.board && Date.now() - FB.boardAt < 5 * 60e3) return FB.board;
    const snap = await FB.fs.getDocs(FB.fs.collection(FB.db, "board"));
    FB.board = snap.docs.map((d) => ({ uid: d.id, ...d.data() })); FB.boardAt = Date.now();
    return FB.board;
  }
  function ranked(list, kind) {
    const v = (r) => (kind === "week" ? weekOf(r) : r.xp || 0);
    return list.filter((r) => r.name && (kind === "all" || v(r) > 0)).sort((a, b) => v(b) - v(a) || streakOf(b) - streakOf(a)).map((r) => ({ ...r, v: v(r) }));
  }
  async function renderRanks() {
    if (!CLOUD) { $("#rkList").innerHTML = `<div class="empty">The leaderboard is not switched on yet.</div>`; return; }
    if (!FB.user) { $("#rkList").innerHTML = `<div class="empty">Sign in to see the leaderboard.</div>`; return; }
    $$("#rkSeg button").forEach((b) => b.classList.toggle("on", b.dataset.k === FB.rkKind));
    $("#rkList").innerHTML = `<div class="empty">Loading…</div>`;
    let list; try { list = await loadBoard(); } catch (e) { $("#rkList").innerHTML = `<div class="empty err">Could not load the leaderboard.</div>`; return; }
    const R = ranked(list, FB.rkKind), me = FB.user.uid;
    const top = R.slice(0, 3), order = [1, 0, 2].filter((i) => top[i]);
    $("#rkPodium").innerHTML = top.length ? order.map((i) => `<div class="pd p${i + 1} ${top[i].uid === me ? "is-me" : ""}">
        <div class="av">${esc(initials(top[i].name))}</div><b>${esc(top[i].name.split(" ")[0])}</b><span>${top[i].v} pts</span><div class="stand">${i + 1}</div></div>`).join("") : "";
    $("#rkList").innerHTML = R.length ? R.map((r, i) => `<div class="rk ${r.uid === me ? "is-me" : ""}"><span class="pos">${i + 1}</span><div class="av">${esc(initials(r.name))}</div>
        <div class="nm"><b>${esc(r.name)}${r.uid === me ? " (you)" : ""}</b><span>🔥 ${streakOf(r)} day streak</span></div><span class="pts">${r.v}<small> pts</small></span></div>`).join("")
      : `<div class="empty">${FB.rkKind === "week" ? "No points yet this week. Be the first!" : "No one has practised yet."}</div>`;
  }
  $$("#rkSeg button").forEach((b) => (b.onclick = () => { FB.rkKind = b.dataset.k; renderRanks(); }));
  async function renderHomeRank() {
    const el = $("#hRank"); el.hidden = true;
    if (!FB.user || !FB.profile) return;
    try {
      const R = ranked(await loadBoard(), "week"), i = R.findIndex((r) => r.uid === FB.user.uid);
      el.innerHTML = i >= 0 ? `<b>You're #${i + 1} of ${R.length} this week</b><span>${weekXpNow()} points · see the leaderboard ›</span>` : `<b>Leaderboard</b><span>Answer a card to join this week's board ›</span>`;
      el.hidden = false; el.onclick = () => show("ranks");
    } catch {}
  }

  /* class report (faculty) */
  async function loadClass(force) {
    if (!force && FB.cl) return FB.cl;
    const snap = await FB.fs.getDocs(FB.fs.collection(FB.db, "students"));
    FB.cl = snap.docs.map((d) => ({ uid: d.id, ...d.data() })).filter((r) => r.roll); return FB.cl;
  }
  const last7 = () => [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d.toLocaleDateString("en-CA"); });
  const daysSince = (d) => (d ? Math.round((new Date(today()) - new Date(d)) / 864e5) : Infinity);
  async function renderClass(force) {
    if (!FB.teacher) { $("#clTable").innerHTML = ""; $("#clTiles").innerHTML = `<div class="empty">Only faculty can see this page.</div>`; return; }
    $("#clTiles").innerHTML = `<div class="empty">Loading…</div>`;
    let L; try { L = await loadClass(force); } catch (e) { $("#clTiles").innerHTML = `<div class="empty err">Could not load: ${esc(e.message)}</div>`; return; }
    const t = today(), d7 = last7();
    const rows = L.map((r) => ({ ...r, st: streakOf(r), wk: weekOf(r), tod: (r.days || {})[t] || 0, n7: d7.map((d) => (r.days || {})[d] || 0), nd: (r.done || []).length, ds: daysSince(r.last) }));
    const act = rows.filter((r) => r.tod > 0).length;
    $("#clTiles").innerHTML = [
      [rows.length, "students signed in"], [act, "practised today"], [rows.filter((r) => r.n7.some(Boolean)).length, "practised this week"],
      [rows.length ? Math.round(rows.reduce((a, r) => a + r.st, 0) / rows.length * 10) / 10 : 0, "average streak (days)"],
    ].map(([n, l]) => `<div class="cl-tile"><b>${n}</b><span>${l}</span></div>`).join("");
    FB.clRows = rows; drawClassTable(); drawClassQs(rows);
  }
  const COLS = [["roll", "Roll no."], ["name", "Name"], ["st", "Streak"], ["xp", "Points"], ["wk", "This week"], ["nd", "Done"], ["tod", "Today"], ["n7", "Last 7 days"], ["last", "Last practised"]];
  function drawClassTable() {
    const q = $("#clSearch").value.trim().toLowerCase(), f = $("#clShow").value;
    let rows = (FB.clRows || []).filter((r) => (!q || (r.name + " " + r.roll).toLowerCase().includes(q)) &&
      (f === "all" || (f === "notToday" && !r.tod) || (f === "inactive" && r.ds >= 3)));
    const k = FB.clSort, dir = FB.clDir;
    const val = (r) => (k === "n7" ? r.n7.reduce((a, b) => a + b, 0) : k === "last" ? r.last || "" : r[k]);
    rows.sort((a, b) => { const x = val(a), y = val(b); return (typeof x === "string" ? x.localeCompare(y, undefined, { numeric: true }) : (x || 0) - (y || 0)) * dir; });
    const mx = Math.max(1, ...rows.flatMap((r) => r.n7));
    $("#clTable").innerHTML = `<thead><tr>${COLS.map(([c, l]) => `<th data-c="${c}" class="${c === k ? "on" : ""}">${l}${c === k ? (dir < 0 ? " ↓" : " ↑") : ""}</th>`).join("")}</tr></thead><tbody>` +
      (rows.length ? rows.map((r) => `<tr class="${r.ds >= 3 ? "cold" : ""}" title="${esc(r.email || "")}"><td>${esc(r.roll)}</td><td>${esc(r.name)}</td><td>${r.st ? "🔥 " + r.st : "0"}</td><td>${r.xp || 0}</td><td>${r.wk}</td><td>${r.nd}</td><td>${r.tod ? "✓ " + r.tod : "—"}</td>
        <td><span class="spark">${r.n7.map((n) => `<i style="height:${n ? 4 + (14 * n) / mx : 2}px" class="${n ? "on" : ""}"></i>`).join("")}</span></td><td>${r.last ? niceDate(r.last) : "never"}</td></tr>`).join("")
        : `<tr><td colspan="9" class="empty">No students match.</td></tr>`) + "</tbody>";
    $$("#clTable th").forEach((th) => (th.onclick = () => { const c = th.dataset.c; FB.clDir = FB.clSort === c ? -FB.clDir : (c === "roll" || c === "name" ? 1 : -1); FB.clSort = c; drawClassTable(); }));
  }
  function drawClassQs(rows) {
    const dpp = dppList().filter((q) => q.date && q.date <= today()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
    if (!dpp.length) { $("#clQs").innerHTML = `<div class="help">No dated Daily Practice problems yet.</div>`; return; }
    const N = rows.length || 1;
    $("#clQs").innerHTML = dpp.map((q) => {
      let g = 0, a = 0; rows.forEach((r) => { const m = (r.marks || {})[q.id]; if (m) m.r === "got" ? g++ : a++; });
      const plain = q.q.replace(/\$[^$]*\$/g, "…").slice(0, 110);
      return `<div class="clq"><div class="clq-t"><span class="badge">${niceDate(q.date)}</span> ${esc(plain)}${q.q.length > 110 ? "…" : ""}</div>
        <div class="clq-bar"><i class="g" style="width:${(100 * g) / N}%"></i><i class="a" style="width:${(100 * a) / N}%"></i></div>
        <div class="clq-n"><span class="g">${g} got it</span> · <span class="a">${a} practise again</span> · ${rows.length - g - a} not tried</div></div>`;
    }).join("");
  }
  $("#clSearch").oninput = drawClassTable; $("#clShow").onchange = drawClassTable;
  $("#clRefresh").onclick = () => renderClass(true);
  $("#clCsv").onclick = () => {
    const d7 = last7(), head = ["Roll no", "Name", "Email", "Streak", "Points", "Points this week", "Problems done", "Cards today", ...d7, "Last practised"];
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [head, ...(FB.clRows || []).slice().sort((a, b) => String(a.roll).localeCompare(b.roll, undefined, { numeric: true }))
      .map((r) => [r.roll, r.name, r.email, r.st, r.xp || 0, r.wk, r.nd, r.tod, ...r.n7, r.last || ""])].map((l) => l.map(q).join(","));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv" }));
    a.download = `EC600C-class-report-${today()}.csv`; a.click();
  };

  /* admin page card */
  function renderClassState() {
    const el = $("#classState"); if (!el) return;
    if (!CLOUD) { el.innerHTML = `<p class="help">Student sign-in is <b>not switched on yet</b>. Until then, each student's progress stays on their own phone. Ask Claude to finish the Firebase setup.</p>`; return; }
    if (!FB.ready) { el.innerHTML = `<p class="help">Connecting…</p>`; return; }
    if (!FB.user) { el.innerHTML = `<p class="help">Sign in with your faculty Google account to see the class report.</p><button class="btn" id="tSign">Sign in with Google</button>`; $("#tSign").onclick = signIn; return; }
    el.innerHTML = FB.teacher
      ? `<p>Signed in as <b>${esc(FB.user.email)}</b> (faculty).</p><div class="row-btns"><button class="btn" id="tOpen">Open class report</button><button class="btn ghost" id="tLb">Leaderboard</button><button class="btn ghost" id="tOut">Sign out</button></div>`
      : `<p class="err">${esc(FB.user.email)} is not on the faculty list, so the class report is hidden.</p><button class="btn ghost" id="tOut">Sign out</button>`;
    if ($("#tOpen")) $("#tOpen").onclick = () => show("class");
    if ($("#tLb")) $("#tLb").onclick = () => show("ranks");
    $("#tOut").onclick = signOutNow;
  }

  /* ---------------- start ---------------- */
  const start = () => show(["home", "overview", "questions", "dpp", "formulas", "derivations", "tools", "add", "ranks", "class"].includes(location.hash.slice(1)) ? location.hash.slice(1) : DEFAULT_VIEW);
  window.addEventListener("hashchange", () => { const v = location.hash.slice(1); if (v && v !== state.view) show(v); });
  if (window.katex) start(); else window.addEventListener("load", start);
  cloudInit();
})();
