// Round 4: Rogers flags every quantity gap with a reason (alteration/rework → balance out in 3 working days),
// and a price list per vendor with a compare view.

// ======================================================================
// 1. QUANTITY DISCREPANCY ON EVERY CONSIGNMENT
// ======================================================================
const GAPR = ["Alteration / rework", "Rejected – fabric / print damage", "Short cutting", "Fabric shortage", "Stitching reject", "Client asked for fewer", "Extra pieces sent", "Lost / missing", "Sending in parts (balance later)", "Other"];
const isAlt = r => /alteration|rework|stitching reject|balance later/i.test(r || "");
function gapBase(o) { const z = sizesOf(o), c = o.cut && sum(o.cut) ? o.cut : null, pq = planQty(o), b = {}; z.forEach(s => b[s] = c ? (+c[s] || 0) : (pq[s] !== undefined ? pq[s] : (z.length === 1 ? +o.qty : 0))); return b; }
function gapNow(id) { // per-size gap after this consignment, reading the dispatch form
  const o = ordr(id), z = sizesOf(o), base = gapBase(o), cutIn = {};
  z.forEach(s => { const e = document.getElementById(`cq_${id}_${s}`); if (e && e.value !== "") cutIn[s] = +e.value; });
  if (Object.keys(cutIn).length) z.forEach(s => { if (cutIn[s] !== undefined) base[s] = cutIn[s]; });
  return z.map(s => { const prev = (o.disp || []).reduce((a, d) => a + (+d.sz[s] || 0), 0), now = +((document.getElementById(`dq_${id}_${s}`) || {}).value || 0); return [s, base[s], prev + now, now]; }).filter(([, b, t]) => b !== t);
}
function gapPreview(id) {
  const g = gapNow(id), el = document.getElementById("gp_" + id); if (!el) return;
  el.innerHTML = g.length ? `<b style="color:var(--rd)">⚠️ Quantity gap:</b> ` + g.map(([s, b, t]) => `${s}: ${t > b ? "+" : ""}${t - b} (should be ${b}, total sent ${t})`).join(" · ") + `<br><small>Pick the reason below. Alteration / rework → the balance must go out within 3 working days.</small>` : `<span style="color:var(--gn)">✓ Quantities match ${dispT(ordr(id)) ? "with earlier dispatches" : ""}</span>`;
}
const _dForm = dForm;
dForm = function (o) {
  return _dForm(o).replace(`<label>Note (reason if counts do not match)<input id="dn_${o.id}"></label>`,
    `<div id="gp_${o.id}" class="mu" style="margin-top:8px"></div>${o.alt && !o.alt.done ? `<div class="chip rd" style="margin-top:6px">Balance due: ${o.alt.pcs} pcs (${esc(o.alt.r)}) by ${fmt(parse(o.alt.due))}</div>` : ""}
     <div class="g2"><label>Reason for any gap<select id="gr_${o.id}"><option value="">– quantities match –</option>${GAPR.map(r => `<option>${r}</option>`).join("")}</select></label><label>Details<input id="dn_${o.id}" placeholder="which pieces, what is wrong"></label></div>`)
    .replace(/id="dq_([^"]+)"/g, 'id="dq_$1" oninput="gapPreview(\'' + o.id + '\')"').replace(/id="cq_([^"]+)"/g, 'id="cq_$1" oninput="gapPreview(\'' + o.id + '\')"');
};
const _dSave3 = dSave;
dSave = function (id) {
  const o = ordr(id), g = gapNow(id), rEl = document.getElementById("gr_" + id), r = rEl ? rEl.value : "", nEl = document.getElementById("dn_" + id), fEl = document.getElementById("df_" + id);
  const sending = g.some(x => x[3] > 0) || sizesOf(o).some(s => +((document.getElementById(`dq_${id}_${s}`) || {}).value || 0) > 0);
  if (sending && g.length && !r) { gapPreview(id); const el = document.getElementById("gp_" + id); if (el) el.innerHTML += `<div class="chip rd" style="margin-top:4px">Choose the reason for the gap, then tap Save again.</div>`; if (rEl) { rEl.scrollIntoView({ block: "center" }); rEl.focus(); rEl.style.outline = "3px solid var(--rd)"; } return; }
  if (r && nEl) nEl.value = r + (nEl.value.trim() ? " – " + nEl.value.trim() : "");
  const short = g.reduce((a, [, b, t]) => a + Math.max(0, b - t), 0);
  if (isAlt(r) && short > 0 && fEl) fEl.checked = false; // order stays open until the balance goes
  const n = (o.disp || []).length; _dSave3(id);
  if ((o.disp || []).length > n) {
    const d = o.disp[o.disp.length - 1];
    if (g.length && r) {
      d.gap = { r, pcs: g.reduce((a, [, b, t]) => a + (t - b), 0), sizes: g.map(([s, b, t]) => [s, b, t]) };
      (S.gaps = S.gaps || []).unshift({ d: today(), no: o.no, oid: o.id, buyer: o.buyer, r, note: nEl ? nEl.value : "", sizes: d.gap.sizes, dc: d.dc || d.challan || "" });
      if (isAlt(r) && short > 0) { o.alt = { pcs: short, r, from: today(), due: iso(addWork(new Date(), 3)), done: false }; amsg += ` ${short} pcs for ${r.toLowerCase()} must be dispatched by ${fmt(parse(o.alt.due))}.`; }
    } else if (o.alt && !o.alt.done && !g.length) { o.alt.done = today(); amsg += " Balance pieces cleared ✓"; }
    save(); render();
  }
};
// returns from vendors: flag short returns with a reason too
chRet = function (no) {
  const c = S.dc.find(x => x.no === no), v = +(document.getElementById("rq_" + no) || {}).value; if (!v) return;
  const left = dcQty(c) - (+c.retQty || 0) - v, r = (document.getElementById("rr_" + no) || {}).value || "";
  if (left !== 0 && !r && (document.getElementById("rl_" + no) || {}).checked) { alert(`Received ${v}, still ${left} short. Choose the reason.`); return; }
  c.retQty = (+c.retQty || 0) + v; c.retD = today(); (c.rets = c.rets || []).push({ d: today(), q: v, r });
  if ((document.getElementById("rl_" + no) || {}).checked && left > 0) {
    (S.gaps = S.gaps || []).unshift({ d: today(), no: c.no, buyer: c.buyer, r, note: "vendor return short", sizes: [["All", dcQty(c), c.retQty]], dc: c.no });
    if (isAlt(r)) c.ret = iso(addWork(new Date(), 3)); else { c.closedShort = left; c.retQty = dcQty(c); }
  }
  save(); render();
};
const _chCard = chCard;
chCard = function (c) {
  const h = _chCard(c);
  return h.replace(`<button onclick="chRet('${c.no}')">Received</button></div>`, `<button onclick="chRet('${c.no}')">Received</button></div><div class="g2"><label class="ck" style="margin-top:22px"><input type="checkbox" id="rl_${c.no}"> Nothing more is coming</label><label>Reason if short<select id="rr_${c.no}"><option value="">–</option>${GAPR.map(r => `<option>${r}</option>`).join("")}</select></label></div>`) + (c.closedShort ? `<div class="mu" style="margin:-6px 0 10px 12px">Closed ${c.closedShort} pcs short</div>` : "");
};
// discrepancy log on Rogers' desk
function deskGaps() {
  const A = active().filter(o => o.alt && !o.alt.done), G = (S.gaps || []).slice(0, 20);
  return `<div class="card"><b>⚠️ Quantity gaps</b><div class="mu">Every consignment that did not match cutting / order quantity, with the reason. Alteration / rework pieces must go out within 3 working days.</div>
  ${A.map(o => { const late = o.alt.due < today(); return `<div class="st"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)} – ${o.alt.pcs} pcs ${esc(o.alt.r.toLowerCase())}<small>flagged ${fmt(parse(o.alt.from))}</small></div><span class="chip ${late ? "rd" : "am"}">${late ? "LATE – was due " : "due "}${fmt(parse(o.alt.due))}</span></div>`; }).join("")}
  ${G.length ? `<table style="margin-top:8px"><tr><th>Date</th><th>Order / challan</th><th>Gap</th><th>Reason</th></tr>${G.map(x => `<tr><td>${fmt(parse(x.d))}</td><td>${esc(x.no)}${x.dc && x.dc !== x.no ? "<br><small>" + esc(x.dc) + "</small>" : ""}</td><td>${x.sizes.map(([s, b, t]) => `${s} ${t - b > 0 ? "+" : ""}${t - b}`).join(", ")}</td><td>${esc(x.r)}${x.note && x.note !== x.r ? "<br><small>" + esc(x.note) + "</small>" : ""}</td></tr>`).join("")}</table>` : `<div class="mu">No gaps recorded yet.</div>`}</div>`;
}
const _va4 = viewAgent;
viewAgent = function (r) { let h = _va4(r); if (r === "dispatch") h += deskGaps(); if (r === "dispatch") setTimeout(() => document.querySelectorAll('[id^="gp_"]').forEach(e => gapPreview(e.id.slice(3))), 0); return h; };

// ======================================================================
// 2. VENDOR PRICE LIST + COMPARE
// ======================================================================
const rr = n => "₹" + (+n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const UNITS = ["per pc", "per print", "per 1000 stitches", "per design (one-time)", "per screen", "per m", "per kg", "per set", "per hour"];
let vpOpen = null, vpItem = "";
function vpAdd(i) {
  const g = k => (document.getElementById(k + i) || {}).value || "", it = g("vpi_").trim(), rt = +g("vpr_");
  if (!it || !rt) { alert("Enter the product / work and the rate."); return; }
  const v = S.vend[i]; v.prices = v.prices || [];
  const old = v.prices.find(p => p.it.toLowerCase() === it.toLowerCase() && p.u === g("vpu_"));
  if (old) { (old.hist = old.hist || []).push({ d: old.d, rt: old.rt }); Object.assign(old, { rt, moq: g("vpm_"), days: g("vpd_"), note: g("vpn_"), d: today() }); }
  else v.prices.push({ it, u: g("vpu_"), rt, moq: g("vpm_"), days: g("vpd_"), note: g("vpn_"), d: today() });
  const w = WORKS.find(x => x.toLowerCase() === it.toLowerCase()); if (w && !(v.w || []).includes(w)) (v.w = v.w || []).push(w);
  save(); render();
}
function vpDel(i, k) { S.vend[i].prices.splice(k, 1); save(); render(); }
const priceItems = () => [...new Set(vendors().flatMap(v => (v.prices || []).map(p => p.it)))].sort();
function vpCompare(it) {
  const rows = vendors().flatMap(v => (v.prices || []).filter(p => p.it.toLowerCase() === (it || "").toLowerCase()).map(p => ({ v, p }))).sort((a, b) => a.p.rt - b.p.rt);
  return rows;
}
function deskVendPrices() {
  const V = vendors(), items = priceItems(), rows = vpItem ? vpCompare(vpItem) : [];
  let h = `<div class="card"><b>💹 Compare vendor prices</b><div class="mu">Pick a product or work – every vendor's rate, cheapest first.</div>
  <select onchange="vpItem=this.value;render()"><option value="">– choose –</option>${items.map(x => `<option ${x === vpItem ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>
  ${rows.length ? `<table style="margin-top:8px"><tr><th>Vendor</th><th>Rate</th><th>MOQ</th><th>Days</th><th>Updated</th></tr>${rows.map(({ v, p }, k) => `<tr${k === 0 ? ' style="background:var(--gnl)"' : ""}><td><b>${esc(v.n)}</b>${k === 0 ? " 🏆" : ""}${v.ph ? `<br><a href="${wa(v.ph, `Hi ${v.n}, need ${vpItem} – please confirm your current rate (${rr(p.rt)} ${p.u}) and earliest date.`)}" target="_blank">WhatsApp</a>` : ""}</td><td>${rr(p.rt)} <small>${esc(p.u)}</small>${(p.hist || []).length ? `<br><small class="mu">was ${rr(p.hist.slice(-1)[0].rt)}</small>` : ""}</td><td>${esc(p.moq || "–")}</td><td>${esc(p.days || "–")}</td><td><small>${fmt(parse(p.d))}${p.d < daysAgo(90) ? " ⚠️ old" : ""}</small></td></tr>`).join("")}</table>` : vpItem ? `<div class="mu">No rates yet.</div>` : ""}</div>`;
  h += `<div class="card"><b>📒 Vendor price lists</b><div class="mu">Add every product / work each vendor quotes for – embroidery per 1000 stitches, DTF per print, sublimation per pc, fabric per kg, zippers per pc… Changing a rate keeps the old one as history.</div>` +
    V.map((v, i) => `<div class="st" style="display:block"><div class="top" onclick="vpOpen=vpOpen===${i}?null:${i};render()"><div><b>${esc(v.n)}</b> <span class="mu">${(v.prices || []).length} rates · ${esc((v.w || []).join(", "))}</span></div><span>${vpOpen === i ? "▾" : "›"}</span></div>
      ${vpOpen === i ? `<table style="margin-top:6px"><tr><th>Product / work</th><th>Rate</th><th>MOQ</th><th>Days</th><th></th></tr>${(v.prices || []).map((p, k) => `<tr><td>${esc(p.it)}${p.note ? "<br><small>" + esc(p.note) + "</small>" : ""}</td><td>${rr(p.rt)} <small>${esc(p.u)}</small></td><td>${esc(p.moq || "")}</td><td>${esc(p.days || "")}</td><td><button onclick="vpDel(${i},${k})">×</button></td></tr>`).join("")}</table>
      <div class="g2"><label>Product / work<input id="vpi_${i}" list="vpl"></label><label>Rate ₹<input id="vpr_${i}" type="number" step="0.01"></label><label>Unit<select id="vpu_${i}">${UNITS.map(u => `<option>${u}</option>`).join("")}</select></label><label>MOQ<input id="vpm_${i}" placeholder="50 pcs"></label><label>Turnaround (days)<input id="vpd_${i}" type="number"></label><label>Note<input id="vpn_${i}" placeholder="incl. thread, 4 colours max"></label></div>
      <div class="btns"><button class="pri" onclick="vpAdd(${i})">Save rate</button>${v.ph ? `<a class="btn" target="_blank" href="${wa(v.ph, `Hi ${v.n}, please share your latest rate list for all your work (per pc / per print / per 1000 stitches), MOQ and turnaround. – ${co().name}`)}">💬 Ask for rate list</a>` : ""}</div>` : ""}</div>`).join("") +
    `<datalist id="vpl">${[...new Set(WORKS.concat(priceItems(), S.inv.items.map(x => x.name)))].map(x => `<option value="${esc(x)}">`).join("")}</datalist>` + (V.length ? "" : `<div class="mu">Add vendors in the Vendors list above first.</div>`) + `</div>`;
  return h;
}
const _vc = viewChallans;
viewChallans = function () { let h = _vc(); if (chTab === "vend") h += deskVendPrices(); return h; };
// pick a vendor for outsourced work: cheapest first with rates, rate auto-fills
const _outCard = outCard;
outCard = function (o) {
  const h = _outCard(o), best = w => vpCompare(w).map(({ v, p }) => `${v.n}|${p.rt}|${p.u}`);
  return h.replace(`onchange="document.getElementById('ovl_${o.id}')`, `onchange="vpHint('${o.id}',this.value);document.getElementById('ovl_${o.id}')`)
    .replace(`<input id="ov_${o.id}" list="ovl_${o.id}" placeholder="type or pick">`, `<input id="ov_${o.id}" list="ovl_${o.id}" placeholder="type or pick" onchange="vpFill('${o.id}')">`)
    .replace(`<label>Parts / placement`, `<div id="vh_${o.id}" class="mu"></div><label>Parts / placement`);
};
function vpHint(oid, w) { const el = document.getElementById("vh_" + oid), r = vpCompare(w); if (el) el.innerHTML = r.length ? "Rates: " + r.map(({ v, p }, k) => `${k === 0 ? "🏆 " : ""}<a href="#" onclick="document.getElementById('ov_${oid}').value=this.dataset.v;vpFill('${oid}');return false" data-v="${esc(v.n)}">${esc(v.n)} ${rr(p.rt)} ${esc(p.u)}</a>`).join(" · ") : "No vendor rates saved for this work yet (Challans → Vendors)."; }
function vpFill(oid) { const w = document.getElementById("ow_" + oid).value, v = document.getElementById("ov_" + oid).value, r = vpCompare(w).find(x => x.v.n === v); if (r && r.p.u === "per pc") document.getElementById("or_" + oid).value = r.p.rt; }

// tasks
const _ex5 = extraTasks;
extraTasks = function () {
  const t = _ex5(), td = today();
  active().filter(o => o.alt && !o.alt.done).forEach(o => t.push([o.alt.due < td ? 96 : o.alt.due === td ? 90 : 76, `${o.no} ${o.buyer}: dispatch ${o.alt.pcs} pcs after ${o.alt.r.toLowerCase()} – ${o.alt.due < td ? "LATE, was due " : "due "}${fmt(parse(o.alt.due))}`, go("dispatch"), "dispatch"]));
  vendors().filter(v => !(v.prices || []).length).slice(0, 3).forEach(v => t.push([35, `Get the rate list from ${v.n} and save it`, "tab='challans';chTab='vend';render()", "production"]));
  return t;
};
render();
