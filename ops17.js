// Round 18: (1) challans with many products, (2) payments due in Billing + payments and job cards on every order
// (also completed ones), (3) staff logins: Natasha / Dubey see only Challans, Planner, New order and Counts.

// ======================================================================
// 1. CHALLAN WITH MANY PRODUCTS
// ======================================================================
let chItems = null;
const chRow = () => ({ desc: "", hsn: "", qty: "", rate: "" });
function chItemsUI() {
  if (!chItems) chItems = [{ desc: (chForm || {}).desc || "", hsn: "", qty: (chForm || {}).qty || "", rate: "" }];
  const tq = chItems.reduce((a, i) => a + (+i.qty || 0), 0);
  return `<div class="lgbox" style="margin-top:10px"><b>Products in this challan</b>${chItems.map((it, i) => `<div class="st" style="flex-wrap:wrap;gap:6px"><input style="flex:1 1 100%" placeholder="Product ${i + 1} – e.g. Black oversized tee, front panels" value="${esc(it.desc)}" onchange="chItems[${i}].desc=this.value"><label style="flex:1">Qty (pcs)<input type="number" value="${esc(it.qty)}" onchange="chItems[${i}].qty=this.value;render()"></label><label style="flex:1">HSN<input value="${esc(it.hsn)}" placeholder="6109" onchange="chItems[${i}].hsn=this.value"></label><label style="flex:1">Rate ₹ (optional)<input type="number" value="${esc(it.rate)}" onchange="chItems[${i}].rate=this.value"></label>${chItems.length > 1 ? `<button style="align-self:end" onclick="chItems.splice(${i},1);render()">×</button>` : ""}</div>`).join("")}
  <div class="btns"><button onclick="chItems.push(chRow());render()">➕ Add product</button><span class="mu" style="align-self:center">Total ${tq} pcs</span></div></div>`;
}
const _vc17 = viewChallans;
viewChallans = function () {
  if (isStaff() && chTab === "vend") chTab = "out";
  let h = _vc17(); if (isStaff()) h = h.replace(/<button class="[^"]*" onclick="chTab='vend';render\(\)">[^<]*<\/button>/, "").replace(/<div class="tile" onclick="tab='bill';render\(\)">.*?<\/div><\/div>/, "");
  if (chTab !== "new") return h;
  return h.replace(/<label>Quantity sent \(pcs\)<input id="ch_q"[^>]*><\/label>/, "").replace(/<label>HSN \/ SAC<input id="ch_h"[^>]*><\/label>/, "").replace(/<label>Rate ₹\/pc \(optional\)<input id="ch_rt" type="number"><\/label>/, "")
    .replace(/<label>Description<input id="ch_d"[^>]*><\/label>/, chItemsUI());
};
chSave = function () {
  const g = i => (document.getElementById(i) || {}).value.trim(), party = g("ch_p"), items = (chItems || []).filter(i => i.desc.trim() || +i.qty).map(i => ({ desc: i.desc.trim() || "Goods", hsn: i.hsn, sz: {}, qty: +i.qty || 0, rate: +i.rate || 0 }));
  if (!party || !items.length || !items.some(i => i.qty > 0)) { alert("Enter the party and at least one product with quantity."); return; }
  const pt = g("ch_t"), bill = g("ch_b"), tq = items.reduce((a, i) => a + i.qty, 0), val = items.reduce((a, i) => a + i.qty * i.rate, 0);
  if (pt === "vendor") vendAdd(party, g("ch_w"), g("ch_ph")); else if (g("ch_ph")) cli(party).ph = g("ch_ph");
  const c = dcNew({ buyer: party, ptype: pt, order: g("ch_o"), purpose: g("ch_w") || (pt === "vendor" ? "Job work" : "Supply"), items, courier: g("ch_c"), veh: g("ch_v"), wt: g("ch_kg"), bags: g("ch_n"), ret: g("ch_r"), note: g("ch_x"), rate: val && tq ? +(val / tq).toFixed(2) : "", job: chForm && chForm.job });
  if (!c.no) c.no = "DC-" + S.n.DC;
  if (bill === "nb") c.st = "nb"; c.billable = bill !== "nb";
  if (chForm && chForm.job) { const [oid, wid] = chForm.job.split("|"), o = ordr(oid), j = o && (o.out || []).find(x => x.id === wid); if (j) j.st = "sent"; }
  chForm = null; chItems = null; chTab = c.ret ? "out" : "all"; save(); render(); dcSheet(c.no);
};

// ======================================================================
// 2a. PAYMENTS DUE in Billing (every order with a value – running or completed)
// ======================================================================
let payF = "due";
function payRows() {
  const td = today();
  return S.orders.filter(o => +o.value > 0).flatMap(o => pays(o).map(m => ({ o, m, left: Math.max(0, Math.round(m.amt - m.got)), late: m.due && m.due < td })))
    .filter(r => r.left > 0);
}
function payCard() {
  const R = payRows(), td = today(), late = R.filter(r => r.late), due = R.filter(r => r.m.due && !r.late), later = R.filter(r => !r.m.due), sum = a => a.reduce((t, r) => t + r.left, 0);
  const show = payF === "late" ? late : payF === "due" ? late.concat(due) : R, noVal = S.orders.filter(o => !(+o.value > 0) && o.kind === "production");
  return `<div class="card"><b>💰 Payments due from clients</b><div class="mu">50% advance · 30% after PPS approval · 20% at delivery (+ credit days). Type what came in – it saves at once.</div>
  <div class="tiles" style="margin-top:6px"><div class="tile ${late.length ? "warn" : ""}" onclick="payF='late';render()"><b>${inr(sum(late))}</b><span>overdue (${late.length})</span></div><div class="tile" onclick="payF='due';render()"><b>${inr(sum(due))}</b><span>due, not late</span></div><div class="tile" onclick="payF='all';render()"><b>${inr(sum(R))}</b><span>all pending</span></div></div>
  <div class="tabs">${[["late", "Overdue"], ["due", "Due now"], ["all", "All pending"]].map(([k, l]) => `<button class="${payF === k ? "on" : ""}" onclick="payF='${k}';render()">${l}</button>`).join("")}</div>
  ${show.sort((a, b) => (a.m.due || "9").localeCompare(b.m.due || "9")).map(({ o, m, left, late }) => `<div class="st"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)} ${isDone(o) ? '<span class="chip gn">delivered</span>' : ""}<small>${esc(m.l)} – ${inr(m.amt)}${m.got ? " · got " + inr(m.got) : ""} · <b style="color:${late ? "var(--rd)" : "inherit"}">${inr(left)} pending</b>${m.due ? " · due " + fmt(parse(m.due)) : " · not due yet"}</small></div><input type="number" style="width:96px" placeholder="received ₹" value="${m.got || ""}" onchange="rcv('${o.id}','${m.k}',this.value)">${phoneOf(o.buyer) ? `<a class="btn" style="padding:6px 9px" target="_blank" href="${wa(phoneOf(o.buyer), `Hi ${o.buyer}, a gentle reminder from ${co().name}: ${m.l.toLowerCase()} of ${inr(left)} for order ${o.no} is ${late ? "overdue since " + fmt(parse(m.due)) : "due"}. ${co().bank ? "\n\n" + co().bank : ""}\nPlease share a screenshot once paid. Thank you!`)}">💬</a>` : ""}</div>`).join("") || `<div class="mu">Nothing pending here. 🎉</div>`}
  ${noVal.length ? `<details style="margin-top:8px"><summary class="mu">⚠️ ${noVal.length} production orders have no order value – payments can't be tracked</summary>${noVal.slice(0, 30).map(o => `<div class="st"><div style="flex:1">${esc(o.no)} ${esc(o.buyer)} · ${o.qty} pcs</div><input type="number" style="width:110px" placeholder="order value ₹" onchange="fldNum('${o.id}','value',this.value)"></div>`).join("")}</details>` : ""}</div>`;
}
const _vb17 = viewBill;
viewBill = function () { const h = _vb17(), k = h.indexOf('<div class="tabs">'); return k > 0 ? h.slice(0, k) + payCard() + h.slice(k) : payCard() + h; };

// ======================================================================
// 2b. JOB CARDS on every order (who did what) – editable by the team
// ======================================================================
function kwEdit(id, f, v) { const x = (S.kw || []).find(z => z.id === id); if (!x) return; x[f] = ["pcs", "rate"].includes(f) ? +v || 0 : v; x.ed = today(); save(); render(); }
function jobBlock(o) {
  const L = (S.kw || []).filter(x => x.jo === o.id).sort((a, b) => a.d.localeCompare(b.d)), staff = isStaff();
  const ks = karigars(), sel = (x) => `<select style="margin:0;padding:3px" onchange="kwEdit('${x.id}','e',this.value)">${ks.map(k => `<option value="${k.id}" ${x.e === k.id ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select>`;
  return `<details style="margin-top:8px"${L.some(x => x.d >= daysAgo(3)) ? " open" : ""}><summary><b>🧵 Job cards – who did what</b> <span class="mu">${L.length ? L.reduce((a, x) => a + x.pcs, 0) + " pcs entered" : "no entries yet"}</span></summary>
  ${L.length ? joCheckCard(o.id).replace('<div class="card">', '<div>') + `<div class="sc"><table style="margin-top:6px"><tr><th>Date</th><th>Karigar</th><th>Operation</th><th>Pcs</th>${staff ? "" : "<th>Rate</th>"}<th></th></tr>${L.map(x => `<tr><td>${x.d.slice(8)}/${x.d.slice(5, 7)}</td><td>${sel(x)}</td><td><select style="margin:0;padding:3px" onchange="kwEdit('${x.id}','op',this.value)">${OPS.map(([k, n]) => `<option value="${k}" ${x.op === k ? "selected" : ""}>${n}</option>`).join("")}</select></td><td><input type="number" style="width:64px;margin:0;padding:3px" value="${x.pcs}" onchange="kwEdit('${x.id}','pcs',this.value)"></td>${staff ? "" : `<td><input type="number" step="0.5" style="width:56px;margin:0;padding:3px" value="${x.rate}" onchange="kwEdit('${x.id}','rate',this.value)"></td>`}<td><button style="padding:2px 8px" onclick="kDel('${x.id}')">×</button></td></tr>`).join("")}</table></div>` : `<div class="mu">Nothing entered for this JO yet.</div>`}
  <div class="btns"><button onclick="kJo='${o.id}';tab=isStaff()?'counts':'people';pplTab='kar';kTab='add';render();setTimeout(()=>{const d=document.querySelector('details.card');if(d)d.open=true},50)">➕ Add count for ${esc(o.no)}</button></div></details>`;
}
const _ex17 = extras;
extras = function (o) { return _ex17(o) + `<div class="card" style="margin-top:8px">${jobBlock(o)}</div>`; };
const _vd17 = viewDone;
viewDone = function () {
  return _vd17().replace(/<div class="btns"><button onclick="sheet\('([^']+)'\)">Job order<\/button>/g, (m, id) => { const o = ordr(id); if (!o) return m; return `<details style="margin-top:6px"><summary><b>💰 Payments</b> <span class="mu">${+o.value ? pays(o).map(x => Math.round(x.amt - x.got) > 0 ? "pending " + inr(x.amt - x.got) : "").filter(Boolean)[0] || "all received ✓" : "no order value"}</span></summary>${payUi(o)}</details>${jobBlock(o)}` + m; });
};

// ======================================================================
// 3. TEAM LOGINS – staff see only Challans, Planner, New order, Counts
// ======================================================================
const STAFF_TABS = ["plan", "new", "challans", "counts"];
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ds|" + s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const users = () => (S.users = S.users || []);
const meId = () => localStorage.getItem("dsUser") || "";
const me = () => users().find(u => u.id === meId());
const isStaff = () => !!S.ownerPinH && meId() !== "owner" && !!me();
const needLogin = () => !!S.ownerPinH && meId() !== "owner" && !me();
TABS.push(["counts", "🔢", "Counts"]);
function viewCounts() {
  const keepT = kTab; if (!["add", "chk"].includes(kTab)) kTab = "add";
  let h = karView(); kTab = keepT === "his" || keepT === "rates" ? "add" : kTab;
  h = h.replace(/<button class="[^"]*" onclick="kTab='his';render\(\)">[^<]*<\/button>/, "").replace(/<button class="[^"]*" onclick="kTab='rates';render\(\)">[^<]*<\/button>/, "")
    .replace(/<label style="flex:1">Rate<input[^>]*><\/label>/g, "").replace(/ × ₹[\d.?]* = ₹[\d.]*/g, "").replace(/ × ₹[\d.]* = <b>₹[\d.]*<\/b>/g, "").replace(/<label>Rate \(blank = from rate card\)<input id="k1_r"[^>]*><\/label>/, "");
  const need = active().filter(o => { const i = stagesOf(o).indexOf("cut"); return i >= 0 && o.done > i && !cutT(o); });
  return `<div class="hero" style="--h1:#1971c2;--h2:#0c8599"><div style="font-size:30px">🔢</div><div><b>Counts</b><br><span>Cutting counts and every karigar's pieces, per JO.</span></div></div>` +
    (need.length ? deskProduction().split('<div class="mu" style="margin:14px 0 6px">What each department')[0] : "") + h;
}
async function loginTry() {
  const who = document.getElementById("lg_u").value, pin = document.getElementById("lg_p").value, m = document.getElementById("lg_m"), h = await sha(pin), h2 = await sha(pin.trim()), want = who === "owner" ? S.ownerPinH : (users().find(u => u.id === who) || {}).pinH;
  if (want && (h === want || h2 === want)) { localStorage.setItem("dsUser", who); document.getElementById("lg").remove(); tab = who === "owner" ? "todo" : "plan"; render(); }
  else m.textContent = "Wrong PIN or password. It is case-sensitive.";
}
function loginShow() {
  if (document.getElementById("lg")) return; const d = document.createElement("div"); d.id = "lg";
  d.style.cssText = "position:fixed;inset:0;z-index:50;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:16px";
  d.innerHTML = `<div class="card" style="max-width:380px;width:100%"><b style="font-size:18px">Who is using the app?</b><label>Name<select id="lg_u"><option value="owner">${esc(tn("owner"))} (owner)</option>${users().map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join("")}</select></label><label>PIN or password<input id="lg_p" type="password" inputmode="text" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" onkeydown="if(event.key==='Enter')loginTry()"></label><button class="pri" style="width:100%;margin-top:10px" onclick="loginTry()">Open</button><div id="lg_m" class="mu" style="margin-top:6px"></div></div>`;
  document.body.appendChild(d); setTimeout(() => document.getElementById("lg_p").focus(), 50);
}
function logout() { localStorage.removeItem("dsUser"); if (S.ownerPinH) loginShow(); render(); }
async function ownerPin() { const p = prompt("Set the owner PIN or password (4 or more letters/digits). Staff will need their own PIN; you need this one to see everything."); if (!p || p.length < 4) return; S.ownerPinH = await sha(p); localStorage.setItem("dsUser", "owner"); save(); render(); }
async function userAdd() { const n = document.getElementById("us_n").value.trim(), p = document.getElementById("us_p").value.trim(); if (!n || p.length < 4) { alert("Enter the name and a PIN or password of at least 4 characters."); return; } users().push({ id: "u" + Date.now(), name: n, pinH: await sha(p), tabs: STAFF_TABS }); save(); render(); }
async function userPin(id) { const p = prompt("New PIN or password (4 or more letters/digits):"); if (!p || p.length < 4) return; users().find(u => u.id === id).pinH = await sha(p); save(); render(); }
function userDel(id) { if (!confirm("Remove this login?")) return; S.users = users().filter(u => u.id !== id); save(); render(); }
const _vs17 = viewSet;
viewSet = function () {
  return `<div class="card"><b>👥 Team logins</b><div class="mu">Staff logins (e.g. Natasha, Dubey) only see <b>Challans, Planner, New order and Counts</b> – no money, billing, salaries, vendors or settings. Set your owner PIN first; then every device asks who is using it.</div>
  ${S.ownerPinH ? `<div class="chip gn" style="margin-top:6px">Owner PIN set · this device: ${meId() === "owner" ? "owner" : esc((me() || {}).name || "–")}</div>` : `<div class="btns"><button class="pri" onclick="ownerPin()">Set owner PIN</button></div>`}
  ${users().map(u => `<div class="st"><div style="flex:1"><b>${esc(u.name)}</b><small>Challans · Planner · New order · Counts</small></div><button onclick="userPin('${u.id}')">Change PIN</button><button class="dg" onclick="userDel('${u.id}')">×</button></div>`).join("")}
  ${S.ownerPinH ? `<div class="g2"><label>Name<input id="us_n" placeholder="Natasha"></label><label>PIN or password for them<input id="us_p" inputmode="text" autocapitalize="off" placeholder="4+ letters or digits"></label></div><button style="margin-top:8px" onclick="userAdd()">➕ Add staff login</button><div class="btns"><button onclick="ownerPin()">Change owner PIN</button><button onclick="logout()">Switch user on this device</button></div>` : ""}
  <div class="mu" style="margin-top:6px">On a staff phone: open the app, turn on Cloud sync (scan the QR from your device), then log in with their name and PIN. Note: this keeps screens tidy and private in daily use; it is not bank-grade security.</div></div>` + _vs17();
};
// render guard: staff only see their tabs; everyone without a login sees the login card
const _r17 = render;
render = function () {
  if (needLogin()) { loginShow(); }
  if (isStaff()) {
    if (!STAFF_TABS.includes(tab)) tab = "plan";
    const keep = TABS.slice(); TABS.length = 0; keep.filter(t => STAFF_TABS.includes(t[0])).forEach(t => TABS.push(t));
    try { _r17(); } finally { TABS.length = 0; keep.forEach(t => TABS.push(t)); }
    if (tab === "counts") $("#v").innerHTML = `<div class="fade">${viewCounts()}</div>`;
    const t = document.getElementById("today"); if (t && !t.dataset.u) { t.dataset.u = 1; } $("#today").innerHTML += ` · 👤 ${esc(me().name)} <a href="#" onclick="logout();return false">switch</a>`;
    return;
  }
  const keep = TABS.slice(); TABS.length = 0; keep.filter(t => t[0] !== "counts").forEach(t => TABS.push(t));
  try { _r17(); } finally { TABS.length = 0; keep.forEach(t => TABS.push(t)); }
  if (tab === "counts") { tab = "people"; pplTab = "kar"; _r17(); }
};
render();
