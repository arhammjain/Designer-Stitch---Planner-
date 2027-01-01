// Team desks ("agents"): each role gets its own task list and a monthly KRA scorecard,
// worked out from the data already in the app. Names and targets are editable in the Team tab.

const ROLES = {
  sales:      { t: "Sales",                 def: "Sales",           d: "Brings in new clients and orders. Owns leads, follow-ups, order booking and the 50% advance." },
  samples:    { t: "Sampling & job orders", def: "Natasha",           d: "Owns every sample job order from opening to dispatch inside 10 days, and the pre-production sample before any cutting." },
  crm:        { t: "Client care (CRM)",     def: "Client care",     d: "Keeps clients coming back: feedback after every dispatch, sample feedback, and calls to clients who have gone quiet." },
  marketing:  { t: "Marketing",             def: "Marketing",       d: "Fills the lead pipeline: posts and campaigns every week, logged with cost and leads." },
  accounts:   { t: "Accounts",              def: "Accounts",        d: "Collects 50 / 30 / 20 payments on time, keeps overdue at zero and raises POs for outsourced work." },
  production: { t: "Production head",       def: "Production head", d: "Runs cutting to packing on plan, keeps wastage under control, runs the store and stock counts." },
  dispatch:   { t: "Dispatch",              def: "Rogers",          d: "Aligns all dispatches: counts every dispatch against the cutting count, ships on the quoted date, records challan and tracking." },
  owner:      { t: "Owner",                 def: "Arham",           d: "" }
};
const TGD = {
  sales:      [["leads", "New leads per month", 20], ["follow", "Follow-ups done on time (%)", 90], ["won", "Leads won per month", 5], ["booked", "Order value booked per month (₹)", 500000], ["adv", "Running production orders with 50% advance (%)", 100]],
  samples:    [["ontime", "Samples dispatched within 10 days (%)", 100], ["late", "Open samples past day 8 (max)", 0], ["conv", "Samples turned into production orders (%)", 40], ["pps", "Production cut only after PPS approval (%)", 100]],
  crm:        [["checkin", "Feedback calls after dispatch (%)", 100], ["fb", "Sample feedback collected (%)", 100], ["dormant", "Quiet clients contacted in 30 days (%)", 80], ["repeat", "Repeat clients (%)", 50]],
  marketing:  [["posts", "Posts / activities per week", 5], ["leads", "Leads from marketing per month", 15], ["cpl", "Cost per lead, max (₹)", 500], ["conv", "Marketing leads won (%)", 20]],
  accounts:   [["coll", "Collected this month (₹)", 500000], ["overdue", "Overdue amount, max (₹)", 0], ["ontime", "Payments received on time (%)", 90], ["po", "Outsourced work with a PO (%)", 100]],
  production: [["ontrack", "Running orders on track (%)", 90], ["ontime", "Orders finished by the quoted date (%)", 90], ["waste", "Wastage, cut vs dispatched, max (%)", 2], ["pps", "Orders in production without PPS (max)", 0]],
  dispatch:   [["ontime", "Dispatched by the quoted date (%)", 95], ["match", "Dispatches matching the cutting count (%)", 100], ["docs", "Dispatches with challan and tracking (%)", 100], ["late", "Orders past the quoted date, not dispatched (max)", 0]]
};
const TOL = 0.02; // allowed gap between cutting and dispatch counts
var agent = null, todoBy = "", amsg = "";

function team() {
  S.team = S.team || {};
  for (const r in ROLES) {
    const x = S.team[r] = S.team[r] || {};
    if (!x.name) x.name = ROLES[r].def;
    x.tg = x.tg || {};
    (TGD[r] || []).forEach(([k, , v]) => { if (x.tg[k] === undefined) x.tg[k] = v; });
  }
  return S.team;
}
const tn = r => team()[r].name;
const tgt = (r, k) => +team()[r].tg[k];
const today = () => iso(new Date());
const MS = () => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth(), 1)); };
const WS = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
const daysAgo = n => iso(new Date(Date.now() - n * DAY));
const cdate = o => o.created || (/^\d{12,}/.test(String(o.id)) ? iso(new Date(parseInt(o.id))) : o.start);
const isDone = o => o.done >= stagesOf(o).length;
const sum = a => Object.values(a || {}).reduce((x, y) => x + (+y || 0), 0);
const cutT = o => sum(o.cut);
const dispT = o => (o.disp || []).reduce((a, d) => a + sum(d.sz), 0);
const ddate = o => (o.disp && o.disp.length ? o.disp[o.disp.length - 1].d : null) || (isDone(o) && o.sd && o.sd.finish) || null;
const rupee = n => "₹" + Math.round(n).toLocaleString("en-IN");
const go = r => `tab='team';agent='${r}';amsg='';render()`;

// ---------- record dates the KRAs need ----------
const _done = done;
done = function (id, i, on) {
  _done(id, i, on);
  const o = ordr(id); if (!o) return;
  o.sd = o.sd || {};
  const st = stagesOf(o);
  for (let k = 0; k < o.done; k++) if (!o.sd[st[k]]) o.sd[st[k]] = today();
  save();
};
const _rcv = rcv;
rcv = function (id, k, v) { const o = ordr(id); o.recD = o.recD || {}; if (+v > 0 && !(o.rec && +o.rec[k] === +v)) o.recD[k] = today(); _rcv(id, k, v); };
const _ldSet = ldSet;
ldSet = function (id, k, v) { const l = (S.leads || []).find(x => x.id === id); if (l && k === "st" && v === "Won" && !l.wd) l.wd = today(); _ldSet(id, k, v); };
const _ldWin = ldWin;
ldWin = function (id) { const l = (S.leads || []).find(x => x.id === id); if (l && !l.wd) l.wd = today(); _ldWin(id); };
const _addOrder = addOrder;
addOrder = function () { const n = S.orders.length; _addOrder(); if (S.orders.length > n) { const o = S.orders.find(x => !x.created && !S._seen?.[x.id] && /^\d{12,}$/.test(x.id) && Date.now() - +x.id < 6e4); if (o) { o.created = today(); save(); } } };

// ---------- who owns each to-do ----------
function ownerOf(t) {
  if (/^Sample .* on day/.test(t)) return "samples";
  if (/pre-production sample|Brief Sunil|is slipping|parcel labels|Raise the PO|requirement item|Roll R\d|stock count|Order for the store|Store is short|Low stock|count all stock|Buying day|6 PM|off by more than 2%/.test(t)) return "production";
  if (/is quoted for/.test(t)) return "dispatch";
  if (/Payment pending|final 20%/.test(t)) return "accounts";
  if (/Follow up with lead|No active orders/.test(t)) return "sales";
  return "owner";
}
function extraTasks() {
  const t = [], now = new Date(), a = active();
  // Dispatch (Rogers)
  a.forEach(o => {
    const st = stagesOf(o), cur = st[o.done];
    if (cur === "finish") t.push([83, `Dispatch ${o.no} (${o.buyer}): count the packed pieces against cutting and log the dispatch`, go("dispatch"), "dispatch"]);
    const ci = st.indexOf("cut");
    if (ci >= 0 && o.done > ci && !cutT(o)) t.push([74, `Enter the cutting count by size for ${o.no} – dispatch is checked against it`, go("production"), "production"]);
    if (o.kind === "sample") { const day = Math.floor((now - parse(o.start)) / DAY); if (day >= 6 && day < 8) t.push([76, `Sample ${o.no} (${o.buyer}) is on day ${day} – plan its dispatch now`, go("samples"), "samples"]); }
    if (!(+o.value) && o.kind === "production") t.push([52, `Enter the order value for ${o.no} so payments can be tracked`, `tab='orders';open='${o.id}';render()`, "accounts"]);
  });
  S.orders.forEach(o => {
    (o.disp || []).forEach(d => { if (!d.challan || !(d.trk || d.courier)) t.push([60, `Add challan and courier / tracking for the ${o.no} dispatch of ${d.d}`, go("dispatch"), "dispatch"]); });
    const c = cutT(o), x = dispT(o);
    if (isDone(o) && c && x && Math.abs(c - x) / c > TOL && !o.gapOk) t.push([86, `${o.no}: dispatched ${x} but cut ${c} – find the missing pieces`, go("dispatch"), "dispatch"]);
    const dd = ddate(o);
    if (isDone(o) && dd && dd <= daysAgo(3) && dd >= daysAgo(30) && !o.checkin) t.push([57, `Call ${o.buyer} for feedback on ${o.no} (dispatched ${fmt(parse(dd))})`, go("crm"), "crm"]);
    if (o.kind === "sample" && isDone(o) && dd && dd <= daysAgo(5) && dd >= daysAgo(60) && !o.fb) t.push([62, `Get ${o.buyer}'s feedback on sample ${o.no} – approved or revision?`, go("crm"), "crm"]);
  });
  dormant().filter(c => !c.called).slice(0, 5).forEach(c => t.push([50, `Call ${c.n} – no order for ${c.days} days`, go("crm"), "crm"]));
  (S.leads || []).filter(l => l.st === "New" && l.d < today()).forEach(l => t.push([64, `First contact with new lead ${l.n}`, "tab='leads';render()", "sales"]));
  const d = now.getDay(), pw = (S.mkt || []).filter(m => m.d >= WS()).length;
  if (d !== 0 && !(S.mkt || []).some(m => m.d === today())) t.push([48, "Post or run one marketing activity today and log it", go("marketing"), "marketing"]);
  if (d >= 4 && pw < tgt("marketing", "posts")) t.push([56, `Only ${pw} of ${tgt("marketing", "posts")} marketing activities done this week`, go("marketing"), "marketing"]);
  return t;
}
const _todos = todos;
todos = function () {
  const t = _todos().map(x => [x[0], x[1], x[2], ownerOf(x[1])]).concat(extraTasks());
  return t.sort((x, y) => y[0] - x[0]);
};
const tasksFor = r => todos().filter(x => x[3] === r);

// ---------- KRA calculations ----------
function dormant() {
  const last = {};
  S.orders.forEach(o => { const c = (o.buyer || "").trim(); if (c) last[c] = [cdate(o), ...(last[c] ? [last[c]] : [])].sort().pop(); });
  const crm = S.crm || {};
  return Object.entries(last).map(([n, d]) => ({ n, d, days: Math.round((Date.now() - parse(d)) / DAY), called: (crm[n] || []).some(x => x.d >= daysAgo(30)) }))
    .filter(c => c.days >= 60 && !active().some(o => o.buyer === c.n)).sort((a, b) => b.days - a.days);
}
// m(label, actual text, target text, pct 0..1 or null)
const M = (l, v, t, p) => ({ l, v, t, p });
const ratio = (l, n, d, T) => M(l, d ? Math.round(100 * n / d) + "%" + ` (${n}/${d})` : "no data yet", T + "%", d ? Math.min(1, (n / d) / Math.max(0.01, T / 100)) : null);
const atLeast = (l, v, T, f = x => x) => M(l, f(v), f(T), T ? Math.min(1, v / T) : 1);
const atMost = (l, v, T, f = x => x) => M(l, f(v), "max " + f(T), v <= T ? 1 : (T > 0 ? T / v : 0));

function kras(r) {
  const ms = MS(), td = today(), a = active(), T = k => tgt(r, k), L = S.leads || [];
  if (r === "sales") {
    const op = L.filter(l => l.st !== "Won" && l.st !== "Lost");
    const prodRun = a.filter(o => o.kind === "production" && +o.value && o.done > 0);
    return [
      atLeast("New leads this month", L.filter(l => l.d >= ms).length, T("leads")),
      ratio("Follow-ups on time", op.filter(l => l.nx >= td).length, op.length, T("follow")),
      atLeast("Leads won this month", L.filter(l => l.wd && l.wd >= ms).length, T("won")),
      atLeast("Order value booked this month", S.orders.filter(o => cdate(o) >= ms).reduce((s, o) => s + (+o.value || 0), 0), T("booked"), rupee),
      ratio("Running orders with 50% advance", prodRun.filter(o => (+(o.rec || {}).adv || 0) >= o.value * 0.5 - 1).length, prodRun.length, T("adv"))];
  }
  if (r === "samples") {
    const sd = S.orders.filter(o => o.kind === "sample" && isDone(o) && ddate(o) >= ms);
    const s90 = S.orders.filter(o => o.kind === "sample" && isDone(o) && o.start >= daysAgo(90));
    const cutM = S.orders.filter(o => o.kind === "production" && o.sd && o.sd.cut >= ms);
    return [
      ratio("Samples dispatched within 10 days", sd.filter(o => ddate(o) <= iso(addWork(parse(o.start), 10))).length, sd.length, T("ontime")),
      atMost("Open samples past day 8", a.filter(o => o.kind === "sample" && (Date.now() - parse(o.start)) / DAY >= 8).length, T("late")),
      ratio("Samples turned into production (90 days)", s90.filter(s => S.orders.some(o => o.kind === "production" && o.buyer === s.buyer && cdate(o) >= s.start)).length, s90.length, T("conv")),
      ratio("Cut only after PPS approval (this month)", cutM.filter(o => o.pps === "waived" || (o.ppsDate && o.ppsDate <= o.sd.cut)).length, cutM.length, T("pps"))];
  }
  if (r === "crm") {
    const dn = S.orders.filter(o => isDone(o) && ddate(o) && ddate(o) <= daysAgo(3) && ddate(o) >= daysAgo(30));
    const sm = S.orders.filter(o => o.kind === "sample" && isDone(o) && ddate(o) && ddate(o) <= daysAgo(5) && ddate(o) >= daysAgo(60));
    const dm = dormant(), cnt = {};
    S.orders.forEach(o => { if (o.buyer) cnt[o.buyer] = (cnt[o.buyer] || 0) + 1; });
    const cl = Object.values(cnt);
    return [
      ratio("Feedback calls after dispatch", dn.filter(o => o.checkin).length, dn.length, T("checkin")),
      ratio("Sample feedback collected", sm.filter(o => o.fb).length, sm.length, T("fb")),
      ratio("Quiet clients contacted (30 days)", dm.filter(c => c.called).length, dm.length, T("dormant")),
      ratio("Repeat clients", cl.filter(n => n > 1).length, cl.length, T("repeat"))];
  }
  if (r === "marketing") {
    const mk = S.mkt || [], mch = l => !/Referral|Cold call/.test(l.s);
    const lm = L.filter(l => l.d >= ms && mch(l)), cost = mk.filter(m => m.d >= ms).reduce((s, m) => s + (+m.cost || 0), 0);
    const l90 = L.filter(l => l.d >= daysAgo(90) && mch(l));
    return [
      atLeast("Activities this week", mk.filter(m => m.d >= WS()).length, T("posts")),
      atLeast("Leads from marketing this month", lm.length, T("leads")),
      lm.length ? atMost("Cost per lead this month", Math.round(cost / lm.length), T("cpl"), rupee) : M("Cost per lead this month", cost ? rupee(cost) + " spent, 0 leads" : "no data yet", "max " + rupee(T("cpl")), cost ? 0 : null),
      ratio("Marketing leads won (90 days)", l90.filter(l => l.st === "Won").length, l90.length, T("conv"))];
  }
  if (r === "accounts") {
    let coll = 0, over = 0, due = 0, ok = 0;
    S.orders.forEach(o => {
      const rd = o.recD || {};
      pays(o).forEach(m => {
        if (rd[m.k] && rd[m.k] >= ms) coll += m.got;
        if (m.due && m.due < td && m.amt - m.got > 1) over += m.amt - m.got;
        if (m.due && m.due >= ms && m.due <= td) { due++; if (m.got >= m.amt - 1) ok++; }
      });
    });
    const emb = S.orders.filter(o => o.emb && o.done > stagesOf(o).indexOf("emb") - 1);
    return [atLeast("Collected this month", coll, T("coll"), rupee), atMost("Overdue now", over, T("overdue"), rupee),
      ratio("Payments due this month received", ok, due, T("ontime")), ratio("Outsourced work with a PO", emb.filter(o => o.po && o.po.no).length, emb.length, T("po"))];
  }
  if (r === "production") {
    const p = plan(a), pr = a.filter(o => o.kind === "production");
    const dm = S.orders.filter(o => isDone(o) && ddate(o) >= ms);
    const wd = dm.filter(o => cutT(o) && dispT(o)), c = wd.reduce((s, o) => s + cutT(o), 0), x = wd.reduce((s, o) => s + dispT(o), 0);
    const ci = o => { const st = stagesOf(o), i = st.indexOf("cut"); return i < 0 ? st.indexOf("print") : i; };
    return [
      ratio("Running orders on track", pr.filter(o => Math.round((p[o.id].quote - parse(o.quoted)) / DAY) <= 0).length, pr.length, T("ontrack")),
      ratio("Finished by quoted date (this month)", dm.filter(o => ddate(o) <= o.quoted).length, dm.length, T("ontime")),
      c ? atMost("Wastage this month", Math.round(1000 * Math.max(0, c - x) / c) / 10, T("waste"), v => v + "%") : M("Wastage this month", "no data yet", "max " + T("waste") + "%", null),
      atMost("In production without PPS", pr.filter(o => !o.pps && o.done > ci(o)).length, T("pps"))];
  }
  if (r === "dispatch") {
    const dm = S.orders.filter(o => isDone(o) && (o.disp || []).length && ddate(o) >= ms);
    const ent = S.orders.flatMap(o => (o.disp || []).filter(d => d.d >= ms));
    return [
      ratio("Dispatched by quoted date", dm.filter(o => ddate(o) <= o.quoted).length, dm.length, T("ontime")),
      ratio("Matching the cutting count", dm.filter(o => cutT(o) && Math.abs(cutT(o) - dispT(o)) / cutT(o) <= TOL).length, dm.length, T("match")),
      ratio("With challan and tracking", ent.filter(d => d.challan && (d.trk || d.courier)).length, ent.length, T("docs")),
      atMost("Past quoted date, not dispatched", a.filter(o => o.quoted < td).length, T("late"))];
  }
  return [];
}
function score(r) { const k = kras(r).filter(m => m.p !== null); return k.length ? Math.round(100 * k.reduce((s, m) => s + m.p, 0) / k.length) : null; }
const chipOf = p => p === null ? `<span class="chip ac">No data</span>` : p >= 0.999 ? `<span class="chip gn">On target</span>` : p >= 0.7 ? `<span class="chip am">Close</span>` : `<span class="chip rd">Behind</span>`;
const scChip = s => s === null ? `<span class="chip ac">–</span>` : `<span class="chip ${s >= 90 ? "gn" : s >= 70 ? "am" : "rd"}">${s}%</span>`;

// ---------- screens ----------
function viewTeam() {
  team();
  if (agent && ROLES[agent]) return viewAgent(agent);
  let h = `<div class="card"><b>Team desks</b><div class="mu">Each desk has its own to-do list and a KRA scorecard for this month, worked out from the app. Tap a desk to open it.</div></div>`;
  h += Object.keys(ROLES).filter(r => r !== "owner").map(r => {
    const n = tasksFor(r).length, s = score(r);
    return `<div class="card"><div class="top" onclick="${go(r)}"><div><b>${esc(tn(r))}</b> <span class="mu">· ${ROLES[r].t}</span><br><span class="mu">${n} task${n === 1 ? "" : "s"} today</span></div><div style="text-align:right">${scChip(s)}<br><small class="mu">KRA score</small></div></div></div>`;
  }).join("");
  h += `<div class="card"><b>Names and targets</b><div class="mu">Rename a desk when you hire for it. Targets drive the KRA scores.</div>` +
    Object.keys(ROLES).filter(r => r !== "owner").map(r => `<div style="margin-top:12px"><b>${ROLES[r].t}</b><label>Name<input value="${esc(tn(r))}" onchange="S.team['${r}'].name=this.value.trim()||ROLES['${r}'].def;save();render()"></label><div class="g2">` +
      TGD[r].map(([k, l]) => `<label>${l}<input type="number" value="${tgt(r, k)}" onchange="S.team['${r}'].tg['${k}']=+this.value||0;save();render()"></label>`).join("") + `</div></div>`).join("") + `</div>`;
  return h;
}
function viewAgent(r) {
  const k = kras(r), s = score(r), t = tasksFor(r);
  let h = `<div class="btns" style="margin:0 0 8px"><button onclick="agent=null;render()">‹ All desks</button></div>`;
  h += `<div class="card"><div class="top" style="cursor:default"><div><b style="font-size:17px">${esc(tn(r))}</b><br><span class="mu">${ROLES[r].t}</span></div><div style="text-align:right">${scChip(s)}<br><small class="mu">KRA score</small></div></div><div class="mu" style="margin-top:6px">${ROLES[r].d}</div></div>`;
  if (amsg) h += `<div class="card" style="background:var(--aml)">${esc(amsg)}</div>`;
  h += `<div class="card"><b>To-do today (${t.length})</b>` + (t.length ? t.map(x => `<div class="st" style="cursor:pointer" onclick="${x[2].replace(/"/g, "&quot;")}"><div style="flex:1">${esc(x[1])}</div><span>›</span></div>`).join("") : `<div class="mu">Nothing pending.</div>`) + `</div>`;
  h += `<div class="card"><b>KRA – ${new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</b>` +
    k.map(m => `<div class="st"><div style="flex:1">${esc(m.l)}<small>actual ${esc(m.v)} · target ${esc(m.t)}</small></div>${chipOf(m.p)}</div>`).join("") + `</div>`;
  const tools = { dispatch: deskDispatch, production: deskProduction, samples: deskSamples, crm: deskCrm, marketing: deskMarketing, accounts: deskAccounts, sales: deskSales }[r];
  return h + (tools ? tools() : "");
}

// Dispatch desk (Rogers)
function sizesOf(o) { const z = SZ8.filter(s => (o.cut && +o.cut[s]) || (o.rs && +o.rs[s])); return z.length ? z : ["All"]; }
function deskDispatch() {
  const ready = active().filter(o => stagesOf(o)[o.done] === "finish"), next = active().filter(o => { const st = stagesOf(o); return st.indexOf("finish") - o.done === 1; });
  let h = `<div class="card"><b>Ready to dispatch (${ready.length})</b><div class="mu">Count every size. The app compares it with the cutting count and will not close an order with a gap above ${TOL * 100}% unless you write the reason.</div></div>`;
  h += ready.map(o => dForm(o)).join("");
  if (next.length) h += `<div class="card"><b>Coming next (${next.length})</b><div class="mu">In the stage before packing. Plan transport and keep the challan book ready.</div>` + next.map(o => `<div class="st"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)} · ${o.qty} pcs<small>quoted ${fmt(parse(o.quoted))}</small></div></div>`).join("") + `</div>`;
  const rec = S.orders.flatMap(o => (o.disp || []).map(d => ({ o, d }))).sort((a, b) => b.d.d.localeCompare(a.d.d)).slice(0, 15);
  h += `<div class="card"><b>Recent dispatches</b>` + (rec.length ? rec.map(({ o, d }) => { const c = cutT(o), x = dispT(o), bad = c && Math.abs(c - x) / c > TOL && isDone(o); return `<div class="st"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)} · ${sum(d.sz)} pcs<small>${fmt(parse(d.d))} · challan ${esc(d.challan || "–")} · ${esc(d.courier || "")} ${esc(d.trk || "")}${d.note ? " · " + esc(d.note) : ""}</small>${!d.challan || !(d.trk || d.courier) ? `<div style="display:flex;gap:6px;margin-top:4px"><input id="dc_${o.id}_${d.id}" placeholder="challan" value="${esc(d.challan || "")}"><input id="dt_${o.id}_${d.id}" placeholder="courier / tracking" value="${esc(d.trk || "")}"><button onclick="dDocs('${o.id}','${d.id}')">Save</button></div>` : ""}</div><span class="chip ${bad ? "rd" : "gn"}">${c ? x + "/" + c : x}</span></div>`; }).join("") : `<div class="mu">No dispatches logged yet.</div>`) + `</div>`;
  return h;
}
function dForm(o) {
  const z = sizesOf(o), pq = planQty(o), c = cutT(o), x = dispT(o), late = o.quoted < today();
  return `<div class="card"><div class="top" style="cursor:default;justify-content:flex-start">${thumb(o, 44)}<div><b>${esc(o.no)}</b> ${esc(o.buyer)} ${esc(o.style)}<br><span class="mu">Quoted ${fmt(parse(o.quoted))}${late ? " – LATE" : ""} · ordered ${o.qty} · cut ${c || "not entered"} · already dispatched ${x}</span></div></div>
  <div style="overflow-x:auto;margin-top:6px"><table><tr><th></th>${z.map(s => `<th>${s}</th>`).join("")}</tr>
  <tr><td>Cut</td>${z.map(s => `<td style="padding:2px">${o.cut && o.cut[s] !== undefined && o.cut[s] !== "" ? esc(o.cut[s]) : `<input id="cq_${o.id}_${s}" style="width:52px;margin:0;padding:4px" inputmode="numeric" placeholder="${pq[s] || ""}">`}</td>`).join("")}</tr>
  <tr><td>Dispatch now</td>${z.map(s => `<td style="padding:2px"><input id="dq_${o.id}_${s}" style="width:52px;margin:0;padding:4px" inputmode="numeric"></td>`).join("")}</tr></table></div>
  <div class="g2"><label>Date<input id="dd_${o.id}" type="date" value="${today()}"></label><label>Challan no.<input id="dc_${o.id}" placeholder="blank = auto DC-no."></label><label>Courier / transport<input id="dk_${o.id}"></label><label>Tracking / LR no.<input id="dt_${o.id}"></label></div>
  <label>Note (reason if counts do not match)<input id="dn_${o.id}"></label>
  <label class="ck"><input type="checkbox" id="df_${o.id}" checked> This completes the order (last dispatch)</label>
  <button class="pri" style="margin-top:8px;width:100%" onclick="dSave('${o.id}')">Save dispatch</button></div>`;
}
function dSave(id) {
  const o = ordr(id), g = s => { const e = document.getElementById(s); return e ? e.value.trim() : ""; }, z = sizesOf(o);
  const cut = {}; z.forEach(s => { const v = g(`cq_${id}_${s}`); if (v !== "") cut[s] = +v; });
  const sz = {}; z.forEach(s => { const v = g(`dq_${id}_${s}`); if (+v > 0) sz[s] = +v; });
  if (!sum(sz)) { amsg = "Enter the pieces dispatched for at least one size."; render(); return; }
  if (Object.keys(cut).length) o.cut = { ...(o.cut || {}), ...cut };
  const fin = document.getElementById("df_" + id).checked, note = g("dn_" + id), c = cutT(o), x = dispT(o) + sum(sz);
  const gaps = c ? z.filter(s => o.cut[s] !== undefined).map(s => { const dv = (o.disp || []).reduce((a, d) => a + (+d.sz[s] || 0), 0) + (sz[s] || 0); return [s, +o.cut[s], dv]; }).filter(([, a, b]) => a !== b) : [];
  if (fin && !c && !note) { amsg = `No cutting count for ${o.no}. Enter the cut row, or write in the note why it is missing.`; render(); return; }
  if (fin && c && Math.abs(c - x) / c > TOL && !note) { amsg = `${o.no} does not match cutting: cut ${c}, dispatched ${x}. ` + gaps.map(([s, a, b]) => `${s}: cut ${a}, sent ${b}`).join("; ") + `. Recount, or write the reason in the note.`; render(); return; }
  o.disp = o.disp || [];
  o.disp.push({ id: String(Date.now()), d: g("dd_" + id) || today(), sz, challan: g("dc_" + id), courier: g("dk_" + id), trk: g("dt_" + id), note, by: tn("dispatch") });
  if (fin) { o.done = stagesOf(o).length; o.sd = o.sd || {}; o.sd.finish = g("dd_" + id) || today(); if (c && Math.abs(c - x) / c > TOL) o.gapOk = note; }
  amsg = `Dispatch of ${sum(sz)} pcs saved for ${o.no}.` + (fin ? " Order closed." : "") + (gaps.length && !fin ? " Still open: " + gaps.map(([s, a, b]) => `${s} ${a - b}`).join(", ") : "");
  save(); render();
}
function dDocs(oid, did) { const o = ordr(oid), d = o.disp.find(x => x.id === did); d.challan = document.getElementById(`dc_${oid}_${did}`).value.trim(); d.trk = document.getElementById(`dt_${oid}_${did}`).value.trim(); save(); render(); }

// Production head desk
function deskProduction() {
  const need = active().filter(o => { const i = stagesOf(o).indexOf("cut"); return i >= 0 && o.done > i && !cutT(o); });
  let h = `<div class="card"><b>Cutting counts to enter (${need.length})</b><div class="mu">Pieces actually cut, by size. Dispatch is checked against these numbers.</div>` + need.map(o => { const z = sizesOf(o), pq = planQty(o); return `<div class="st"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)} · planned ${o.qty}<div style="overflow-x:auto"><table><tr>${z.map(s => `<th>${s}</th>`).join("")}</tr><tr>${z.map(s => `<td style="padding:2px"><input id="cq_${o.id}_${s}" style="width:52px;margin:0;padding:4px" inputmode="numeric" placeholder="${pq[s] || ""}"></td>`).join("")}</tr></table></div><button style="margin-top:4px" onclick="cutSave('${o.id}')">Save cutting count</button></div></div>`; }).join("") + `</div>`;
  h += deptQ();
  return h;
}
function cutSave(id) { const o = ordr(id), cut = {}; sizesOf(o).forEach(s => { const e = document.getElementById(`cq_${id}_${s}`); if (e && e.value !== "") cut[s] = +e.value; }); if (!sum(cut)) return; o.cut = cut; amsg = `Cutting count saved for ${o.no}: ${sum(cut)} pcs.`; save(); render(); }

// Sampling desk (Natasha)
function deskSamples() {
  const sm = active().filter(o => o.kind === "sample");
  return `<div class="card"><b>Open samples (${sm.length})</b>` + (sm.length ? sm.map(o => { const day = Math.floor((Date.now() - parse(o.start)) / DAY), st = stagesOf(o); return `<div class="st" style="cursor:pointer" onclick="tab='orders';open='${o.id}';render()">${thumb(o, 40)}<div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)} ${esc(o.style)}<small>now at: ${ST[st[o.done]] ? ST[st[o.done]].l : "done"}</small></div><span class="chip ${day >= 8 ? "rd" : day >= 6 ? "am" : "gn"}">day ${day}</span></div>`; }).join("") : `<div class="mu">No open samples.</div>`) + `</div>`;
}

// CRM desk
function deskCrm() {
  const dn = S.orders.filter(o => isDone(o) && ddate(o) && ddate(o) <= daysAgo(3) && ddate(o) >= daysAgo(30) && !o.checkin);
  const sm = S.orders.filter(o => o.kind === "sample" && isDone(o) && ddate(o) && ddate(o) >= daysAgo(60) && !o.fb);
  const dm = dormant();
  let h = `<div class="card"><b>Feedback calls after dispatch (${dn.length})</b>` + (dn.length ? dn.map(o => `<div class="st"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)}<small>dispatched ${fmt(parse(ddate(o)))}</small><input id="ck_${o.id}" placeholder="what did they say?" style="margin-top:4px"></div><button onclick="ckDone('${o.id}')">Done</button></div>`).join("") : `<div class="mu">All done.</div>`) + `</div>`;
  h += `<div class="card"><b>Sample feedback pending (${sm.length})</b>` + (sm.length ? sm.map(o => `<div class="st"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)} ${esc(o.style)}<small>dispatched ${fmt(parse(ddate(o)))}</small><div class="btns" style="margin-top:4px">${["Approved", "Revision", "Dropped"].map(v => `<button onclick="fbSet('${o.id}','${v}')">${v}</button>`).join("")}</div></div></div>`).join("") : `<div class="mu">Nothing pending.</div>`) + `</div>`;
  h += `<div class="card"><b>Quiet clients – no order for 60+ days (${dm.length})</b>` + (dm.length ? dm.map((c, i) => `<div class="st"><div style="flex:1"><b>${esc(c.n)}</b> <span class="chip ${c.called ? "gn" : "am"}">${c.called ? "contacted" : c.days + " days"}</span><small>last order ${fmt(parse(c.d))}${(S.crm || {})[c.n] ? " · last note: " + esc(S.crm[c.n].slice(-1)[0].note) : ""}</small><div style="display:flex;gap:6px;margin-top:4px"><input id="cr_${i}" placeholder="call note"><button data-n="${esc(c.n)}" onclick="crmLog(this.dataset.n,'cr_${i}')">Log call</button></div></div></div>`).join("") : `<div class="mu">No quiet clients.</div>`) + `</div>`;
  return h;
}
function ckDone(id) { const o = ordr(id); o.checkin = today(); o.checkNote = (document.getElementById("ck_" + id) || {}).value || ""; save(); render(); }
function fbSet(id, v) { const o = ordr(id); o.fb = v; o.fbDate = today(); save(); render(); }
function crmLog(n, el) { S.crm = S.crm || {}; (S.crm[n] = S.crm[n] || []).push({ d: today(), note: document.getElementById(el).value.trim() || "called" }); save(); render(); }

// Marketing desk
const MCH = ["Instagram post", "Instagram reel", "Instagram story", "WhatsApp broadcast", "Marketplace listing", "Paid ads", "Email", "Event / exhibition", "Other"];
function deskMarketing() {
  const mk = (S.mkt || []).slice().sort((a, b) => b.d.localeCompare(a.d)), src = {};
  (S.leads || []).filter(l => l.d >= MS()).forEach(l => src[l.s] = (src[l.s] || 0) + 1);
  return `<div class="card"><b>Log an activity</b><div class="g2"><label>Channel<select id="mk_c">${MCH.map(c => `<option>${c}</option>`).join("")}</select></label><label>Date<input id="mk_d" type="date" value="${today()}"></label><label>Cost (₹)<input id="mk_x" type="number"></label><label>Leads from it<input id="mk_l" type="number"></label></div><label>What was it<input id="mk_w" placeholder="reel of puff print process"></label><button class="pri" style="margin-top:8px" onclick="mkAdd()">Save activity</button></div>` +
    `<div class="card"><b>Leads this month by source</b>` + (Object.keys(src).length ? Object.entries(src).map(([s, n]) => `<div class="st"><div style="flex:1">${esc(s)}</div><b>${n}</b></div>`).join("") : `<div class="mu">No leads yet this month.</div>`) + `</div>` +
    `<div class="card"><b>Recent activities</b>` + (mk.length ? mk.slice(0, 15).map(m => `<div class="st"><div style="flex:1">${esc(m.ch)} – ${esc(m.what)}<small>${fmt(parse(m.d))}${m.cost ? " · " + rupee(m.cost) : ""}${m.leads ? " · " + m.leads + " leads" : ""}</small></div><button onclick="mkDel('${m.id}')">×</button></div>`).join("") : `<div class="mu">Nothing logged yet.</div>`) + `</div>`;
}
function mkAdd() { const g = i => document.getElementById(i).value.trim(); S.mkt = S.mkt || []; S.mkt.push({ id: String(Date.now()), ch: g("mk_c"), d: g("mk_d") || today(), cost: +g("mk_x") || 0, leads: +g("mk_l") || 0, what: g("mk_w") }); save(); render(); }
function mkDel(id) { S.mkt = S.mkt.filter(m => m.id !== id); save(); render(); }

// Accounts desk
function deskAccounts() {
  const rows = []; S.orders.forEach(o => pays(o).forEach(m => { const b = m.amt - m.got; if (b > 1 && m.due) rows.push({ o, m, b }); }));
  rows.sort((a, b) => a.m.due.localeCompare(b.m.due));
  const tot = rows.reduce((s, r) => s + r.b, 0), td = today();
  return `<div class="card"><b>Receivables – ${rupee(tot)} open</b><div class="mu">Tap a row to enter money received on the order.</div>` + (rows.length ? rows.map(({ o, m, b }) => `<div class="st" style="cursor:pointer" onclick="tab='orders';open='${o.id}';render()"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)}<small>${m.l} · due ${fmt(parse(m.due))}</small></div><span class="chip ${m.due < td ? "rd" : "ac"}">${rupee(b)}</span></div>`).join("") : `<div class="mu">Nothing open. Orders need a value to show here.</div>`) + `</div>`;
}

// Sales desk
function deskSales() {
  const L = S.leads || [], c = {}; L.forEach(l => c[l.st] = (c[l.st] || 0) + 1);
  return `<div class="card"><b>Pipeline</b>` + LS.map(s => `<div class="st"><div style="flex:1">${s}</div><b>${c[s] || 0}</b></div>`).join("") + `<div class="btns"><button class="pri" onclick="tab='leads';render()">Open leads</button><button onclick="tab='new';render()">New order</button></div></div>`;
}

// ---------- To-do with owner filter, and the new tab ----------
viewToday0 = function () {
  team();
  const all = todos(), t = todoBy ? all.filter(x => x[3] === todoBy) : all;
  const f = `<div class="tabs" style="margin:0 0 8px"><button class="${!todoBy ? "on" : ""}" onclick="todoBy='';render()">Everyone (${all.length})</button>` + Object.keys(ROLES).map(r => { const n = all.filter(x => x[3] === r).length; return n ? `<button class="${todoBy === r ? "on" : ""}" onclick="todoBy='${r}';render()">${esc(tn(r))} (${n})</button>` : ""; }).join("") + `</div>`;
  return `<div class="card"><b>Today's priorities</b><div class="mu">Highest priority first, with who owns each one. Rebuilt every time you open the app.</div></div>` + f +
    t.map((x, i) => `<div class="card"><div class="top" onclick="${x[2].replace(/"/g, "&quot;")}"><div><span class="chip ${i < 2 ? "rd" : i < 4 ? "am" : "ac"}">${i + 1}</span> ${esc(x[1])}<br><small class="mu">${esc(tn(x[3]))} · ${ROLES[x[3]].t}</small></div><span>›</span></div></div>`).join("");
};
render = function () {
  $("#today").textContent = "Today: " + fmt(new Date());
  $("#tabs").innerHTML = [["todo", "To-do"], ["team", "Team"], ["orders", "Orders (" + active().length + ")"], ["new", "New"], ["plan", "Planner"], ["req", "Buy list"], ["inv", "Store"], ["leads", "Leads"], ["gar", "Garments"], ["set", "Settings"]]
    .map(t => `<button class="${tab === t[0] ? "on" : ""}" onclick="tab='${t[0]}';msg='';${t[0] === "team" ? "agent=null;" : ""}render()">${t[1]}</button>`).join("");
  try {
    $("#v").innerHTML = tab === "todo" ? viewToday() : tab === "team" ? viewTeam() : tab === "orders" ? viewOrders() : tab === "new" ? viewNew() : tab === "leads" ? viewLeads() : tab === "gar" ? viewGar() : tab === "plan" ? viewPlan() : tab === "inv" ? viewInv() : tab === "req" ? viewReq() : viewSet();
    if (tab === "new") { pv(); sh(); }
  } catch (e) { $("#v").innerHTML = '<div class="card" style="color:var(--rd)">This screen hit a problem: ' + esc(e.message) + '. Please send me this message.</div>'; }
};
team();
render();
