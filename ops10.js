// Round 11: drag to reorder in the Planner, samples on their own lane (never delay or get delayed by bulk),
// and your own tasks on the to-do list (with owner, due date and repeat).

// ---------- 1. samples get their own lane ----------
plan = function (list) {
  const t = nextWork(new Date()), rf = { cut: t, print: t, stitch: t }, rs = { cut: t, print: t, stitch: t }, out = {}, share = !!S.settings.smpShare;
  const smpPar = Math.max(1, +S.settings.smpPar || 3), slots = { cut: [], print: [], stitch: [] }; // samples: up to N in parallel per stage
  for (const o of list) {
    const st = stagesOf(o), rows = [], smp = o.kind === "sample"; let c = nextWork(new Date(Math.max(t, parse(o.start))));
    st.forEach((k, i) => {
      if (i < o.done) { rows.push({ k, done: true }); return; }
      const q = smp ? Math.min(+o.qty, 5) : +o.qty;
      const dur = (o.ov && o.ov[k] !== undefined && o.ov[k] !== "") ? +o.ov[k] : (ST[k].k === "r" ? calc(o, k, q) : (k === "source" || k === "arrive") ? srcDays(o, k) : S.settings.d[k]);
      if (dur === 0) { const z = nextWork(c); rows.push({ k, s: z, e: z, dur: 0 }); return; }
      let s = c;
      if (ST[k].k === "r") {
        if (smp && !share) { const sl = slots[k]; sl.sort((a, b) => a - b); if (sl.length >= smpPar && sl[0] > s) s = sl[0]; }
        else if (rf[k] > s) s = rf[k];
      }
      s = nextWork(s); const e = addWork(s, dur - 1); c = addWork(e, 1);
      if (ST[k].k === "r") { if (smp && !share) { const sl = slots[k]; if (sl.length >= smpPar) sl.shift(); sl.push(c); } else if (!smp) rf[k] = c; }
      rows.push({ k, s, e, dur });
    });
    const last = [...rows].reverse().find(r => r.e), eta = last ? last.e : t;
    out[o.id] = { rows, eta, quote: addWork(eta, S.settings.d.buffer) };
  }
  return out;
};
const _vs10 = viewSet;
viewSet = function () {
  return `<div class="card"><b>🧵 Samples vs bulk orders</b><div class="mu">Samples run on their own sampling lane, so they never push bulk orders back and bulk never delays a sample.</div>
  <label>Samples the sampling team can handle at the same time (per stage)<input type="number" min="1" value="${+S.settings.smpPar || 3}" onchange="S.settings.smpPar=+this.value||3;save();render()"></label>
  <label class="ck"><input type="checkbox" ${S.settings.smpShare ? "checked" : ""} onchange="S.settings.smpShare=this.checked;save();render()"> Samples share the bulk machines (old way – queue behind bulk orders)</label></div>` + _vs10();
};

// ---------- 2. drag to reorder in the Planner ----------
function pqMove(id, to) {
  const ids = PQ.filter(x => x !== id); ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id);
  const slots = PQ.map(x => S.orders.findIndex(o => o.id === x)).sort((a, b) => a - b), objs = ids.map(x => ordr(x));
  slots.forEach((pos, i) => S.orders[pos] = objs[i]); save(); render();
}
let drag = null;
function dragStart(ev, id) {
  ev.preventDefault(); const card = ev.target.closest(".pq"), list = [...document.querySelectorAll("#v .pq")];
  const rects = list.map(c => c.getBoundingClientRect()); drag = { id, card, list, rects, y0: ev.clientY, from: list.indexOf(card), to: list.indexOf(card) };
  card.style.zIndex = 5; card.style.boxShadow = "0 12px 30px rgba(60,40,140,.35)"; card.style.transition = "none"; card.style.opacity = ".95";
  try { ev.target.setPointerCapture(ev.pointerId); } catch (e) { }
  if (navigator.vibrate) navigator.vibrate(15);
}
function dragMove(ev) {
  if (!drag) return; ev.preventDefault(); const dy = ev.clientY - drag.y0, R = drag.rects, f = drag.from, mid = R[f].top + R[f].height / 2 + dy;
  drag.card.style.transform = `translateY(${dy}px) scale(1.02)`;
  let to = f; R.forEach((r, i) => { const m = r.top + r.height / 2; if (i < f && mid < m) to = Math.min(to, i); if (i > f && mid > m) to = Math.max(to, i); });
  drag.to = to; const h = R[f].height + 10;
  drag.list.forEach((c, i) => { if (i === f) return; c.style.transition = "transform .15s"; c.style.transform = (f < to && i > f && i <= to) ? `translateY(${-h}px)` : (f > to && i >= to && i < f) ? `translateY(${h}px)` : ""; });
  if (ev.clientY < 70) window.scrollBy(0, -12); else if (ev.clientY > innerHeight - 70) window.scrollBy(0, 12);
}
function dragEnd() { if (!drag) return; const d = drag; drag = null; if (d.to !== d.from) pqMove(d.id, d.to); else render(); }
document.addEventListener("pointermove", dragMove, { passive: false }); document.addEventListener("pointerup", dragEnd); document.addEventListener("pointercancel", dragEnd);
const _vp10 = viewPlan;
viewPlan = function () {
  let h = _vp10(), i = 0;
  h = h.replace(/<div class="card"><div class="top" style="cursor:default">/g, m => { const id = PQ[i++]; return id ? `<div class="card pq" data-id="${id}" style="position:relative"><div class="top" style="cursor:default"><span class="dh" title="Hold and drag" onpointerdown="dragStart(event,'${id}')" style="touch-action:none;cursor:grab;font-size:22px;color:var(--mu);padding:4px 8px 4px 0;user-select:none">⠿</span>` : m; });
  return (PQ.length > 1 ? `<div class="mu" style="margin:-4px 0 8px">Hold <b>⠿</b> and drag an order up or down to change its priority. Dates update instantly.</div>` : "") + h;
};

// ---------- 3. your own tasks ----------
const myT = () => (S.myt = S.myt || []);
function mtAddT() {
  const g = i => document.getElementById(i).value.trim(), t = g("mt_t"); if (!t) return;
  myT().push({ id: "t" + Date.now(), t, who: g("mt_who") || "owner", due: g("mt_due") || today(), rep: g("mt_rep"), hi: document.getElementById("mt_hi").checked, by: tn("owner"), d: today() });
  save(); render();
}
function mtDoneT(id) {
  const x = myT().find(z => z.id === id); if (!x) return;
  if (x.rep) { const d = parse(x.due < today() ? today() : x.due); if (x.rep === "daily") d.setDate(d.getDate() + 1); if (x.rep === "weekly") d.setDate(d.getDate() + 7); if (x.rep === "monthly") d.setMonth(d.getMonth() + 1); x.due = iso(d); x.last = today(); }
  else x.done = today();
  save(); render();
}
function mtDelT(id) { S.myt = myT().filter(z => z.id !== id); save(); render(); }
const _ex10 = extraTasks;
extraTasks = function () {
  const t = _ex10(), td = today();
  myT().filter(x => !x.done && x.due <= iso(new Date(Date.now() + DAY))).forEach(x => t.push([x.due < td ? 98 : x.hi ? 96 : x.due === td ? 75 : 40, `✍️ ${x.t}${x.due < td ? " – overdue since " + fmt(parse(x.due)) : x.due > td ? " – tomorrow" : ""}${x.rep ? " (" + x.rep + ")" : ""}`, `if(confirm('Mark done: ${esc(x.t).replace(/'/g, "")}?'))mtDoneT('${x.id}')`, x.who]));
  return t;
};
const _vt0 = viewToday0;
viewToday0 = function () {
  const L = myT().filter(x => !x.done).sort((a, b) => a.due.localeCompare(b.due)), roles = Object.keys(ROLES);
  return `<details class="card" ${L.length ? "" : ""}><summary><b>✍️ Add a task</b> <span class="mu">${L.length ? L.length + " of yours open" : "for you or anyone in the team"}</span></summary>
  <label>Task<input id="mt_t" placeholder="Call Botnia about the waffle fabric" onkeydown="if(event.key==='Enter')mtAddT()"></label>
  <div class="g2"><label>For<select id="mt_who">${roles.map(r => `<option value="${r}" ${r === "owner" ? "selected" : ""}>${esc(tn(r))}${r === "owner" ? " (me)" : " – " + esc(ROLES[r].t)}</option>`).join("")}</select></label><label>Due<input id="mt_due" type="date" value="${today()}"></label>
  <label>Repeat<select id="mt_rep"><option value="">Once</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option></select></label><label class="ck" style="margin-top:22px"><input type="checkbox" id="mt_hi"> Urgent</label></div>
  <button class="pri" style="margin-top:8px" onclick="mtAddT()">Add task</button>
  ${L.length ? `<div style="margin-top:10px">${L.map(x => `<div class="st"><input type="checkbox" onchange="mtDoneT('${x.id}')"><div style="flex:1">${x.hi ? "🔴 " : ""}${esc(x.t)}<small>${esc(tn(x.who))} · due ${fmt(parse(x.due))}${x.rep ? " · repeats " + x.rep : ""}</small></div><button style="padding:3px 9px" onclick="mtDelT('${x.id}')">×</button></div>`).join("")}</div>` : ""}</details>` + _vt0();
};
render();
