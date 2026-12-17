// Round 3: PI (proforma invoice), copy JO / colour variants, more garment types, raw-material BOM,
// outward challan register (vendors + clients), outsourced work with vendors, Completed tab.

// ======================================================================
// 1. GARMENT TYPES (built-in + your own)
// ======================================================================
const GAR_MORE = {
  zip: { n: "Zipper hoodie", base: "hood" }, qzip: { n: "Quarter-zip sweatshirt", base: "hood" }, sweat: { n: "Sweatshirt (crew neck)", base: "hood" },
  polo: { n: "Polo T-shirt", base: "tee" }, tank: { n: "Tank top / vest", base: "tee" }, crop: { n: "Crop top", base: "tee" },
  jogger: { n: "Joggers", base: "lower" }, shorts: { n: "Shorts", base: "lower" }, cargo: { n: "Cargo pants", base: "lower" },
  track: { n: "Track jacket", base: "hood" }, jacket: { n: "Jacket / bomber", base: "hood" }, coord: { n: "Co-ord set (top + bottom)", base: "hood" }
};
function garInit() {
  const all = { ...GAR_MORE, ...(S.garX || {}) };
  for (const k in all) {
    const g = all[k], b = GAR[g.base] || GAR.tee;
    GAR[k] = { n: g.n, m: g.m || b.m, base: g.base, own: !!(S.garX || {})[k] };
    GM2[k] = GM2[k] || g.ms || GM2[g.base] || GM2.tee;
    for (const m in S.settings.m) { const r = S.settings.m[m].r; if (r[k] === undefined) r[k] = r[g.base] !== undefined ? r[g.base] : (g.base === "hood" || g.base === "lower" ? r.hood : r.tee); }
  }
}
function garAdd() {
  const g = i => document.getElementById(i).value.trim(), n = g("gx_n"); if (!n) return;
  const k = "x" + n.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12); S.garX = S.garX || {};
  S.garX[k] = { n, base: g("gx_b") }; const bom = g("gx_t"); if (bom) { S.bomX = S.bomX || {}; S.bomX[k] = bom.split("\n").map(l => l.split("|").map(s => s.trim())).filter(a => a[0]).map(([it, u, q]) => [it, u || "pcs", +q || 1]); }
  garInit(); save(); render();
}

// ======================================================================
// 2. RAW MATERIAL PER GARMENT (bill of materials, per piece)
// ======================================================================
const LBL = [["Neck labels", "pcs", 1], ["Size labels", "pcs", 1], ["Washcare labels", "pcs", 1], ["Hangtags", "pcs", 1], ["Polybags", "pcs", 1]];
const BOM = {
  tee: [["Rib fabric (neck)", "kg", 0.02], ["Thread", "cones", 0.03], ["Carton boxes", "pcs", 0.02]],
  tank: [["Thread", "cones", 0.025], ["Carton boxes", "pcs", 0.02]],
  crop: [["Rib fabric (neck)", "kg", 0.015], ["Thread", "cones", 0.025], ["Carton boxes", "pcs", 0.02]],
  polo: [["Polo collar (flat knit)", "pcs", 1], ["Polo cuffs (flat knit)", "pairs", 1], ["Buttons", "pcs", 3], ["Interlining (fusing)", "m", 0.05], ["Thread", "cones", 0.04], ["Carton boxes", "pcs", 0.025]],
  shirt: [["Buttons", "pcs", 10], ["Interlining (fusing)", "m", 0.15], ["Thread", "cones", 0.04], ["Carton boxes", "pcs", 0.025]],
  hood: [["Rib fabric (cuff + hem)", "kg", 0.08], ["Drawstring", "m", 1.4], ["Eyelets", "pcs", 2], ["Thread", "cones", 0.06], ["Carton boxes", "pcs", 0.05]],
  zip: [["Zipper 28\" (open-end)", "pcs", 1], ["Rib fabric (cuff + hem)", "kg", 0.08], ["Drawstring", "m", 1.4], ["Eyelets", "pcs", 2], ["Thread", "cones", 0.07], ["Carton boxes", "pcs", 0.05]],
  qzip: [["Zipper 8\" (close-end)", "pcs", 1], ["Rib fabric (cuff + hem)", "kg", 0.07], ["Thread", "cones", 0.06], ["Carton boxes", "pcs", 0.05]],
  sweat: [["Rib fabric (neck, cuff + hem)", "kg", 0.09], ["Thread", "cones", 0.06], ["Carton boxes", "pcs", 0.05]],
  track: [["Zipper 26\" (open-end)", "pcs", 1], ["Pocket zippers 7\"", "pcs", 2], ["Rib fabric (cuff + hem)", "kg", 0.08], ["Thread", "cones", 0.07], ["Carton boxes", "pcs", 0.05]],
  jacket: [["Zipper 26\" (open-end)", "pcs", 1], ["Rib fabric (collar, cuff + hem)", "kg", 0.1], ["Snap buttons", "pcs", 4], ["Lining fabric", "m", 1.2], ["Thread", "cones", 0.08], ["Carton boxes", "pcs", 0.06]],
  lower: [["Elastic 1.5\" (waist)", "m", 0.8], ["Drawstring", "m", 1.3], ["Eyelets", "pcs", 2], ["Thread", "cones", 0.05], ["Carton boxes", "pcs", 0.04]],
  jogger: [["Elastic 1.5\" (waist)", "m", 0.8], ["Rib fabric (ankle cuffs)", "kg", 0.04], ["Drawstring", "m", 1.3], ["Eyelets", "pcs", 2], ["Thread", "cones", 0.05], ["Carton boxes", "pcs", 0.04]],
  shorts: [["Elastic 1.5\" (waist)", "m", 0.8], ["Drawstring", "m", 1.2], ["Eyelets", "pcs", 2], ["Thread", "cones", 0.03], ["Carton boxes", "pcs", 0.025]],
  cargo: [["Elastic 1.5\" (waist)", "m", 0.8], ["Drawstring", "m", 1.3], ["Eyelets", "pcs", 2], ["Snap buttons", "pcs", 4], ["Cord stoppers", "pcs", 2], ["Thread", "cones", 0.06], ["Carton boxes", "pcs", 0.05]],
  coord: [["Rib fabric (cuff + hem)", "kg", 0.06], ["Elastic 1.5\" (waist)", "m", 0.8], ["Drawstring", "m", 1.3], ["Eyelets", "pcs", 2], ["Thread", "cones", 0.09], ["Carton boxes", "pcs", 0.06]],
  plain: [["Thread", "cones", 0.03]]
};
const bomOf = g => (S.bomX || {})[g] || BOM[g] || BOM[(GAR[g] || {}).base] || BOM.tee;
const bomFull = g => LBL.concat(bomOf(g));
const bomText = g => bomFull(g).map(([it, u, q]) => `${it} – ${q} ${u}/pc`).join("\n");
function bomFill() { if (!D.trims.trim() || D.trims === D._auto) { D.trims = D._auto = bomText(D.gar); render(); } }
function bomItem(name, unit) { let x = S.inv.items.find(i => i.name.toLowerCase() === name.toLowerCase()); if (!x) { x = { id: "b" + Date.now() + Math.random().toString(36).slice(2, 5), name, unit, min: 0, per: 0, cat: "generic", bom: 1 }; S.inv.items.push(x); } return x; }
function bomNeed() { // raw material needed for running production orders vs store balance
  const need = {};
  active().filter(o => o.kind === "production" && ["full", "blank", "bfab"].includes(o.type)).forEach(o => bomOf(o.gar).forEach(([it, u, q]) => { const k = it.toLowerCase(); need[k] = need[k] || { it, u, req: 0, orders: [] }; need[k].req += q * o.qty * 1.03; need[k].orders.push(o.no); }));
  return Object.values(need).map(n => { const x = S.inv.items.find(i => i.name.toLowerCase() === n.it.toLowerCase()), iss = x ? n.orders.reduce((a, no) => a + issuedTo(no, x.id), 0) : 0, b = x ? bal(x.id) : 0; return { ...n, x, iss, bal: b, short: Math.max(0, n.req - iss - b) }; });
}
function bomSync() { bomNeed().forEach(n => bomItem(n.it, n.u)); save(); render(); }
function bomCard() {
  const N = bomNeed(), sh = N.filter(n => n.short > 0.001);
  return `<div class="card"><b>🧰 Raw material for running orders</b><div class="mu">Worked out from each order's garment type (zipper hoodie → 28" zipper, quarter-zip → 8" zipper, lowers → elastic + drawstring…) plus 3% extra. Short items go on the Buy list.</div>
  <table style="margin-top:6px"><tr><th>Item</th><th>Need</th><th>In store</th><th>Short</th></tr>${N.map(n => `<tr><td>${esc(n.it)}${n.x ? "" : ' <span class="chip am">not in store list</span>'}</td><td>${+(n.req - n.iss).toFixed(1)} ${esc(n.u)}</td><td>${+n.bal.toFixed(1)}</td><td>${n.short > 0.001 ? `<b style="color:var(--rd)">${+n.short.toFixed(1)}</b>` : "✓"}</td></tr>`).join("")}</table>
  ${N.some(n => !n.x) ? `<div class="btns"><button class="pri" onclick="bomSync()">Add missing items to the store list</button></div>` : ""}${sh.length ? `<div class="mu" style="margin-top:6px">${sh.length} items short – order them on the next buying day.</div>` : ""}</div>`;
}
const _short = shortages;
shortages = function () { const out = _short(); bomNeed().filter(n => n.x && n.short > 0.001).forEach(n => out.push({ x: n.x, short: n.short, req: n.req })); return out; };

// ======================================================================
// 3. COPY A JOB ORDER / COLOUR VARIANTS
// ======================================================================
const CLEAN = ["id", "no", "done", "sd", "disp", "cut", "gapOk", "rec", "recD", "checkin", "checkNote", "fb", "fbDate", "created", "quoted", "out", "pi", "upd"];
function joCopy(id, keepBuyer = true) {
  const o = ordr(id); D = { ...blank(), ...JSON.parse(JSON.stringify(o)) }; CLEAN.forEach(k => delete D[k]);
  D.po = null; D.parcels = []; D.start = today(); D.due = ""; D.ld = D.ld || { screens: "", trims: "", other: "" }; D.chart = D.chart || { rows: {} }; D.ov = D.ov || {};
  if (!keepBuyer) D.buyer = ""; editId = null; msg = `Copied from ${o.no}. Change the client, colour or quantity, then save.`; tab = "new"; render(); window.scrollTo(0, 0);
}
function joVariants(id) {
  const o = ordr(id), t = (document.getElementById("jv_" + id) || {}).value || "", rows = t.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
  if (!rows.length) { alert("Write the colours, e.g.  Pink Ombre 70, Black 100"); return; }
  const made = [];
  rows.forEach(r => { const m = r.match(/^(.*?)[\s:–-]*(\d+)\s*(pcs)?$/i), col = (m ? m[1] : r).trim(), q = m ? +m[2] : o.qty;
    D = { ...blank(), ...JSON.parse(JSON.stringify(o)) }; CLEAN.forEach(k => delete D[k]); D.po = null; D.parcels = []; D.start = today(); D.due = ""; D.colour = col; D.qty = q; D.ld = D.ld || { screens: "", trims: "", other: "" };
    const n = S.orders.length; addOrder(); if (S.orders.length > n) made.push(ordr(open)); else made.push(null); });
  $("#ov").hidden = true; msg = `Made ${made.filter(Boolean).length} new orders: ${made.filter(Boolean).map(x => x.no + " " + x.colour).join(", ")}`; tab = "orders"; render();
}
const _extras2 = extras;
extras = function (o) {
  return _extras2(o) + outCard(o) + `<div class="card" style="margin-top:8px"><b>📋 Copy this order</b><div class="mu">Same style for another client, or more colours of the same style (like Botnia / Oddgrab zipper hoodies).</div>
  <div class="btns"><button onclick="joCopy('${o.id}')">Copy – same client</button><button onclick="joCopy('${o.id}',false)">Copy – new client</button><button onclick="piFromOrder('${o.id}')">📄 PI for this order</button></div>
  <label>Make colour variants now (colour + pcs, comma separated)<input id="jv_${o.id}" placeholder="Pink Ombre 70, Black 100, Sage 50"></label><div class="btns"><button class="pri" onclick="joVariants('${o.id}')">Create these orders</button></div></div>`;
};

// ======================================================================
// 4. OUTSOURCED WORK with vendors (embroidery, digital print, sublimation…)
// ======================================================================
const WORKS = ["Embroidery", "Digital print (DTG)", "DTF print", "Sublimation print", "Screen print (outside)", "Puff / HD print (outside)", "Rubber / silicone print", "Patch / applique", "Acid / stone wash", "Garment dye", "Tie-dye", "Enzyme / silicone wash", "Laser cut / engrave", "Fabric dyeing", "Knitting (rib / collar)", "Stitching (job work)", "Other"];
const vendors = () => (S.vend = S.vend || []);
function vendFor(w) { return vendors().filter(v => !w || (v.w || []).includes(w)).map(v => v.n).concat((S.vendors || []).filter(n => !vendors().some(v => v.n === n))); }
function vendAdd(n, w, ph) { n = (n || "").trim(); if (!n) return; let v = vendors().find(x => x.n.toLowerCase() === n.toLowerCase()); if (!v) { v = { n, w: [], ph: ph || "" }; vendors().push(v); } if (w && !v.w.includes(w)) v.w.push(w); if (ph) v.ph = ph; return v; }
function outAdd(id) {
  const o = ordr(id), g = k => (document.getElementById(k + id) || {}).value || "", w = g("ow_"), v = g("ov_").trim();
  if (!v) { alert("Choose or type the vendor."); return; }
  vendAdd(v, w); o.out = o.out || []; o.out.push({ id: "w" + Date.now(), w, v, pcs: +g("op_") || o.qty, rate: +g("or_") || 0, parts: g("oq_"), st: "planned" });
  if (!o.emb) o.emb = true; o.po = o.po || {}; o.po.vendor = o.po.vendor || v; o.po.work = o.po.work || w; save(); render();
}
function outSend(oid, wid) { const o = ordr(oid), j = o.out.find(x => x.id === wid); chForm = { party: j.v, ptype: "vendor", order: o.no, work: j.w, desc: `${o.style || o.code || "Garment"} ${o.colour || ""} – ${j.parts || "panels"} for ${j.w}`.trim(), qty: j.pcs, ret: iso(addWork(new Date(), S.settings.d.emb || 3)), bill: "nb", job: oid + "|" + wid }; tab = "challans"; chTab = "new"; render(); window.scrollTo(0, 0); }
function outDel(oid, wid) { const o = ordr(oid); o.out = o.out.filter(x => x.id !== wid); save(); render(); }
function outCard(o) {
  const L = o.out || [];
  return `<div class="card" style="margin-top:8px"><b>🧵 Outsourced work</b>${L.map(j => { const c = (S.dc || []).filter(x => x.job === o.id + "|" + j.id), sent = c.reduce((a, x) => a + dcQty(x), 0), back = c.reduce((a, x) => a + (+x.retQty || 0), 0); return `<div class="st"><div style="flex:1"><b>${esc(j.w)}</b> · ${esc(j.v)} · ${j.pcs} pcs${j.rate ? " @ ₹" + j.rate : ""}<small>${j.parts ? esc(j.parts) + " · " : ""}${c.length ? `sent ${sent}, back ${back}${c[0].ret && back < sent ? " · due back " + fmt(parse(c[0].ret)) : ""}` : "not sent yet"}</small></div>${c.length ? `<span class="chip ${back >= sent ? "gn" : "am"}">${back >= sent ? "returned" : "at vendor"}</span>` : `<button onclick="outSend('${o.id}','${j.id}')">Send + challan</button>`}<button onclick="outDel('${o.id}','${j.id}')">×</button></div>`; }).join("") || `<div class="mu">None. Add embroidery, digital / sublimation print, wash and so on – with the vendor.</div>`}
  <div class="g2"><label>Work<select id="ow_${o.id}" onchange="document.getElementById('ovl_${o.id}').innerHTML=vendFor(this.value).map(v=>'<option value=&quot;'+esc(v)+'&quot;>').join('')">${WORKS.map(w => `<option>${w}</option>`).join("")}</select></label><label>Vendor<input id="ov_${o.id}" list="ovl_${o.id}" placeholder="type or pick"><datalist id="ovl_${o.id}">${vendFor("Embroidery").map(v => `<option value="${esc(v)}">`).join("")}</datalist></label><label>Pieces<input id="op_${o.id}" type="number" value="${o.qty}"></label><label>Rate ₹/pc<input id="or_${o.id}" type="number"></label></div><label>Parts / placement<input id="oq_${o.id}" placeholder="front chest logo 3.5 in, back panel"></label><div class="btns"><button onclick="outAdd('${o.id}')">Add outsourced work</button></div></div>`;
}

// ======================================================================
// 5. OUTWARD CHALLANS register (clients AND vendors) – billed or not, return date, qty, weight
// ======================================================================
let chTab = "out", chForm = null;
function chSave() {
  const g = i => (document.getElementById(i) || {}).value.trim(), party = g("ch_p"), q = +g("ch_q");
  if (!party || !q) { alert("Enter the party and the quantity sent."); return; }
  const pt = g("ch_t"), bill = g("ch_b");
  if (pt === "vendor") vendAdd(party, g("ch_w"), g("ch_ph")); else if (g("ch_ph")) cli(party).ph = g("ch_ph");
  const c = dcNew({ buyer: party, ptype: pt, order: g("ch_o"), purpose: g("ch_w") || (pt === "vendor" ? "Job work" : "Supply"), items: [{ desc: g("ch_d") || "Goods", hsn: g("ch_h"), sz: {}, qty: q }], courier: g("ch_c"), veh: g("ch_v"), wt: g("ch_kg"), bags: g("ch_n"), ret: g("ch_r"), note: g("ch_x"), rate: g("ch_rt") || "", job: chForm && chForm.job });
  if (!c.no) c.no = "DC-" + S.n.DC;
  if (bill === "nb") { c.st = "nb"; } c.billable = bill !== "nb";
  if (chForm && chForm.job) { const [oid, wid] = chForm.job.split("|"), o = ordr(oid), j = o && (o.out || []).find(x => x.id === wid); if (j) j.st = "sent"; }
  chForm = null; chTab = c.ret ? "out" : "all"; save(); render(); dcSheet(c.no);
}
function chRet(no) { const c = S.dc.find(x => x.no === no), v = +(document.getElementById("rq_" + no) || {}).value; if (!v) return; c.retQty = (+c.retQty || 0) + v; c.retD = today(); (c.rets = c.rets || []).push({ d: today(), q: v }); save(); render(); }
function chBill(no, v) { const c = S.dc.find(x => x.no === no); if (v === "nb") { c.st = "nb"; c.billable = false; } else if (c.st === "nb") { c.st = "open"; c.billable = true; } save(); render(); }
function viewChallans() {
  const L = S.dc || [], F = chForm || {}, td = today();
  const out = L.filter(c => c.ret && (+c.retQty || 0) < dcQty(c)), late = out.filter(c => c.ret < td);
  let h = `<div class="hero" style="--h1:#5c940d;--h2:#2b8a3e">${avatar("dispatch", 46)}<div><b>${esc(tn("dispatch"))}'s challan book</b><br><span>Every parcel that leaves the factory – to clients or vendors – gets a numbered challan with quantity, weight and return date.</span></div></div>
  <div class="tiles"><div class="tile ${late.length ? "warn" : ""}" onclick="chTab='out';render()"><b>${out.length}</b><span>at vendors${late.length ? " · " + late.length + " late" : ""}</span></div><div class="tile" onclick="tab='bill';render()"><b>${L.filter(c => c.st === "open").length}</b><span>to bill</span></div><div class="tile" onclick="chTab='all';render()"><b>${L.length}</b><span>challans</span></div></div>
  <div class="tabs">${[["new", "➕ New challan"], ["out", "At vendors"], ["all", "All challans"], ["vend", "Vendors"]].map(([k, l]) => `<button class="${chTab === k ? "on" : ""}" onclick="chTab='${k}';render()">${l}</button>`).join("")}</div>`;
  if (chTab === "new") h += `<div class="card"><b>New outward challan</b><div class="g2">
   <label>Sending to<select id="ch_t"><option value="vendor" ${F.ptype !== "client" ? "selected" : ""}>Vendor (job work)</option><option value="client" ${F.ptype === "client" ? "selected" : ""}>Client</option><option value="other">Other</option></select></label>
   <label>Party name<input id="ch_p" list="ch_pl" value="${esc(F.party || "")}"><datalist id="ch_pl">${vendFor().concat(clientList()).map(c => `<option value="${esc(c)}">`).join("")}</datalist></label>
   <label>Work / purpose<input id="ch_w" list="ch_wl" value="${esc(F.work || "")}" placeholder="Embroidery, Supply, Sample"><datalist id="ch_wl">${WORKS.concat(["Supply", "Sample", "Approval", "Replacement", "Job work return"]).map(w => `<option value="${w}">`).join("")}</datalist></label>
   <label>Order no.<input id="ch_o" list="ch_ol" value="${esc(F.order || "")}"><datalist id="ch_ol">${S.orders.map(o => `<option value="${esc(o.no)}">${esc(o.buyer)}</option>`).join("")}</datalist></label>
   <label>Quantity sent (pcs)<input id="ch_q" type="number" value="${esc(F.qty || "")}"></label><label>Weight of shipment (kg)<input id="ch_kg" type="number" step="0.01"></label>
   <label>No. of bags / cartons<input id="ch_n" type="number"></label><label>Date of return (if it comes back)<input id="ch_r" type="date" value="${esc(F.ret || "")}"></label>
   <label>Billing<select id="ch_b"><option value="bill" ${F.bill !== "nb" ? "selected" : ""}>To be billed (goes to ${esc(tn("accounts"))})</option><option value="nb" ${F.bill === "nb" ? "selected" : ""}>Not billed (job work / returnable)</option></select></label>
   <label>Rate ₹/pc (optional)<input id="ch_rt" type="number"></label><label>Transport / courier<input id="ch_c"></label><label>Vehicle no.<input id="ch_v"></label><label>HSN / SAC<input id="ch_h" placeholder="6109 / 9988 (job work)"></label><label>Party phone<input id="ch_ph" type="tel"></label></div>
   <label>Description<input id="ch_d" value="${esc(F.desc || "")}" placeholder="Front panels for chest embroidery"></label><label>Note<input id="ch_x"></label>
   <button class="pri" style="margin-top:8px;width:100%" onclick="chSave()">Save + print challan</button></div>`;
  if (chTab === "out") h += out.length ? out.sort((a, b) => a.ret.localeCompare(b.ret)).map(c => chCard(c)).join("") : `<div class="card mu">Nothing waiting to come back. 🎉</div>`;
  if (chTab === "all") h += L.slice(0, 80).map(c => chCard(c)).join("") || `<div class="card mu">No challans yet.</div>`;
  if (chTab === "vend") h += `<div class="card"><b>Vendors</b>${vendors().map((v, i) => `<div class="st"><div style="flex:1"><b>${esc(v.n)}</b><small>${esc((v.w || []).join(", ") || "–")}</small><input type="tel" placeholder="phone" value="${esc(v.ph || "")}" onchange="S.vend[${i}].ph=this.value;save()"></div>${v.ph ? `<a class="btn" href="${wa(v.ph, "")}" target="_blank">💬</a>` : ""}</div>`).join("") || `<div class="mu">Vendors are added automatically when you send work.</div>`}
   <div class="g2"><label>Vendor name<input id="vd_n"></label><label>Work<select id="vd_w">${WORKS.map(w => `<option>${w}</option>`).join("")}</select></label><label>Phone<input id="vd_p" type="tel"></label></div><button style="margin-top:8px" onclick="vendAdd(vd_n.value,vd_w.value,vd_p.value);save();render()">Add vendor</button></div>`;
  return h;
}
function chCard(c) {
  const q = dcQty(c), back = +c.retQty || 0, late = c.ret && back < q && c.ret < today();
  return `<div class="card"><div class="top" style="cursor:default"><div><b>${c.no}</b> · ${esc(c.buyer)} ${c.ptype === "vendor" ? '<span class="chip ac">vendor</span>' : ""}<br><span class="mu">${fmt(parse(c.d))} · ${esc(c.purpose || "")} · ${q} pcs${c.wt ? " · " + esc(c.wt) + " kg" : ""}${c.bags ? " · " + esc(c.bags) + " bags" : ""}${c.order ? " · " + esc(c.order) : ""}</span></div>
  <div style="text-align:right">${c.st === "nb" ? '<span class="chip ac">not billed</span>' : c.st === "open" ? '<span class="chip am">to bill</span>' : `<span class="chip gn">${c.st}</span>`}${c.ret ? `<br><span class="chip ${back >= q ? "gn" : late ? "rd" : "am"}">${back >= q ? "returned" : "back " + fmt(parse(c.ret))}</span>` : ""}</div></div>
  ${c.ret && back < q ? `<div style="display:flex;gap:6px;margin-top:6px"><input id="rq_${c.no}" type="number" placeholder="pcs received back (${back} of ${q} so far)"><button onclick="chRet('${c.no}')">Received</button></div>` : ""}
  <div class="btns"><button onclick="dcSheet('${c.no}')">📄 Challan</button>${c.st === "nb" ? `<button onclick="chBill('${c.no}','bill')">Make billable</button>` : c.st === "open" ? `<button onclick="chBill('${c.no}','nb')">Not billed</button>` : ""}</div></div>`;
}
// challan print: add weight, bags, return date
const _dcSheet = dcSheet;
dcSheet = function (no) {
  _dcSheet(no); const c = S.dc.find(x => x.no === no), el = $("#ov");
  const extra = `<table style="margin-top:6px"><tr><td>Weight of shipment: <b>${esc(c.wt || "–")} kg</b></td><td>Bags / cartons: <b>${esc(c.bags || "–")}</b></td><td>${c.ret ? `RETURNABLE – due back by <b>${fmt(parse(c.ret))}</b>` : "Non-returnable"}</td><td>${c.st === "nb" ? "Not for sale – job work, no billing" : "Billable"}</td></tr></table>`;
  el.innerHTML = el.innerHTML.replace(/(<p style="font-size:12px">Received the above goods)/, extra + "$1");
};
// billing screen: job-work challans that are not billable stay out of "to bill"
const _dcCard = dcCard;
dcCard = function (c) { return c.st === "nb" ? chCard(c) : _dcCard(c); };
const _dcAct = dcAct;
dcAct = function (no, how) { const c = S.dc.find(x => x.no === no); if (how === "reopen" && c && c.billable === false) { delete c.bill; c.st = "nb"; save(); render(); return; } _dcAct(no, how); };

// ======================================================================
// 6. PROFORMA INVOICE (your format)
// ======================================================================
let piD = null;
const PI_SAMPLE = [["Sample (size / fit as per tech pack)", 1, 500], ["HD screens", 1, 1500], ["Pattern with grading", 1, 2500], ["Screens", 1, 700]];
function piNew(from) {
  const C = co(); S.n.PI = S.n.PI || 0;
  piD = { id: "p" + Date.now(), no: "", d: today(), client: "", brand: "", drop: "", ref: "", oref: "", state: "", country: "India", addr: "", kind: "sample", design: "", lines: PI_SAMPLE.map(([t, q, p]) => ({ t, q, p, g: 5 })), adv: 0, outst: 0, lead: "", order: "", ...from };
  tab = "pi"; render(); window.scrollTo(0, 0);
}
function piFromLead(id) { const l = S.leads.find(x => x.id === id), k = cli(l.n); piNew({ client: l.n, brand: l.n, state: k.state || "", addr: k.addr || "", design: l.w || "", lead: id }); }
function piFromOrder(id) { const o = ordr(id), k = cli(o.buyer), rate = +o.value && o.qty ? Math.round(o.value / o.qty) : 0; piNew({ client: o.buyer, brand: o.buyer, drop: o.no, state: k.state || "", addr: k.addr || "", kind: o.kind === "sample" ? "sample" : "production", design: [o.style, o.fabric, o.code].filter(Boolean).join(" – "), order: o.no, lines: o.kind === "sample" ? PI_SAMPLE.map(([t, q, p]) => ({ t, q, p, g: 5 })) : [{ t: `Production pcs – ${o.colour || ""} ${o.ratio ? "(ratio " + o.ratio + ")" : ""}`.trim(), q: o.qty, p: rate, g: 5 }] }); }
const piCalc = p => { const C = co(), intra = (p.state || "").trim().toLowerCase() === (C.state || "Uttar Pradesh").trim().toLowerCase(); const L = p.lines.filter(l => l.t).map(l => { const v = (+l.q || 0) * (+l.p || 0), gst = v * (+l.g || 0) / 100; return { ...l, v, gst, tot: v + gst }; }); const tot = L.reduce((a, l) => a + l.tot, 0); return { intra, L, tot, grand: tot - (+p.adv || 0) + (+p.outst || 0) }; };
function piSet(k, v) { piD[k] = v; if (k === "kind") piD.lines = v === "sample" ? PI_SAMPLE.map(([t, q, p]) => ({ t, q, p, g: 5 })) : [{ t: "Production pcs with cutting size ratios", q: 100, p: 0, g: 5 }]; render(); }
function piLine(i, k, v) { piD.lines[i][k] = k === "t" ? v : +v; const x = piCalc(piD); document.getElementById("pi_tot").textContent = inr(x.grand); }
function piSave(show = true) {
  if (!piD.client) { alert("Enter the client name."); return; }
  S.pi = S.pi || []; if (!piD.no) { S.n.PI = (S.n.PI || 0) + 1; piD.no = `PI/${fy(today())}/${String(S.n.PI).padStart(3, "0")}`; }
  const i = S.pi.findIndex(x => x.id === piD.id); if (i >= 0) S.pi[i] = JSON.parse(JSON.stringify(piD)); else S.pi.unshift(JSON.parse(JSON.stringify(piD)));
  if (piD.state) cli(piD.client).state = piD.state; if (piD.addr) cli(piD.client).addr = piD.addr;
  if (piD.lead) { const l = S.leads.find(x => x.id === piD.lead); if (l) { (l.log = l.log || []).unshift({ d: today(), t: `PI ${piD.no} sent – ${inr(piCalc(piD).grand)}`, by: tn("sales") }); if (["New", "Contacted", "Sample requested"].includes(l.st)) l.st = "Quote sent"; l.pi = piD.no; } }
  save(); if (show) piSheet(piD.id);
}
function piSheet(id) {
  const p = (S.pi || []).find(x => x.id === id) || piD, C = co(), x = piCalc(p), na = '<td style="text-align:center">N/A</td>';
  const red = "color:#d00000", B = "border:1px solid #000;padding:3px 6px", td = (s, st = "") => `<td style="${B};${st}">${s}</td>`;
  sheetOpen(`<div style="background:#fff;color:#000;font:12px Arial;overflow-x:auto"><table style="border-collapse:collapse;width:100%;min-width:720px;color:#000">
  <tr><td colspan="8" style="${B};text-align:center;font-size:22px;font-weight:800">PROFORMA INVOICE</td></tr>
  <tr><td colspan="3" style="${B};text-align:center;font-weight:700">Exporter's Warehouse</td><td colspan="5" style="${B};text-align:center;font-weight:700">Invoice No. &amp; Date</td></tr>
  <tr><td colspan="3" rowspan="3" style="${B};vertical-align:top"><b style="${red}">${esc(C.name)}</b><br>${esc(C.addr).replace(/\n/g, "<br>")}<br>INDIA${C.ph ? "<br>Ph No. - " + esc(C.ph) : ""}${C.gstin ? "<br>GSTIN: " + esc(C.gstin) : ""}</td><td colspan="5" style="${B};text-align:center"><b>${esc(p.no || "DRAFT")}</b> &nbsp; DATE: ${fmt(parse(p.d))}</td></tr>
  <tr><td colspan="5" style="${B};height:34px;vertical-align:top">Buyer's Order No. Date<br><b>${esc(p.oref || "")}</b></td></tr>
  <tr><td colspan="5" style="${B};vertical-align:top">Other Reference(s)<br><b>${esc(p.ref || p.order || "")}</b></td></tr>
  <tr><td colspan="3" style="${B};vertical-align:top">CONSIGNEE :<div style="text-align:center;font-size:14px"><b>${esc(p.client)}</b><br><b>${esc(p.brand || "")}</b><br><span style="font-size:12px">${esc(p.drop || "")}</span></div></td><td colspan="5" style="${B};vertical-align:top">Buyer (If any other than Consignee)</td></tr>
  <tr><td colspan="2" style="${B}">Vessel / Flight No.</td><td style="${B}">Place of Receipt by Pre Carrier</td><td colspan="3" style="${B};text-align:center"><b>Country of Origin of Goods</b><br>INDIA</td><td colspan="2" style="${B};text-align:center"><b>Country of Delivery of goods</b><br>${esc(p.country || "India").toUpperCase()}</td></tr>
  <tr><td colspan="2" style="${B}">Port of Discharge</td><td style="${B}">Final Destination</td><td colspan="3" style="${B};text-align:center"><b>State of Origin of Goods</b><br>${esc((C.state || "Uttar Pradesh").toUpperCase())}</td><td colspan="2" style="${B};text-align:center"><b>State of Delivery of Goods</b><br>${esc((p.state || "").toUpperCase())}</td></tr>
  <tr><td colspan="2" rowspan="2" style="${B};text-align:center;font-size:20px;font-weight:800">DESCRIPTION OF GOODS</td><th style="${B}">QUANTITY</th><th style="${B}">OUR PRICE</th><th style="${B}">SGST</th><th style="${B}">CGST</th><th style="${B}">IGST</th><th style="${B}">Amount With GST</th></tr>
  <tr><th style="${B}"></th><th style="${B}">INR</th><th style="${B}">%</th><th style="${B}">%</th><th style="${B}">%</th><th style="${B}">INR</th></tr>
  <tr><td colspan="2" style="${B};font-weight:700">1 ${esc(p.design || "Design Name – Fabric, Size/Fit")}</td>${('<td style="' + B + '"></td>').repeat(6)}</tr>
  ${x.L.map(l => `<tr><td colspan="2" style="${B};${red};padding-left:18px">${esc(l.t)}</td>${td(l.q + (l.q == 1 ? " Pc" : " Pcs"), "text-align:center")}${td((+l.p).toFixed(2), "text-align:center")}${x.intra ? td((l.g / 2).toFixed(2), "text-align:center") + td((l.g / 2).toFixed(2), "text-align:center") + na : na + na + td((+l.g).toFixed(2), "text-align:center")}${td(l.tot.toFixed(2), "text-align:center")}</tr>`).join("")}
  <tr><td colspan="2" style="${B};padding-left:18px"><b>Shipping Address</b><br><span style="${red}">${esc(p.addr || "to be shared by the buyer").replace(/\n/g, "<br>")}</span></td>${('<td style="' + B + '"></td>').repeat(6)}</tr>
  <tr><td colspan="2" rowspan="4" style="${B};text-align:center">${esc(C.bank || "ACCOUNT NAME / BANK / ACCOUNT NUMBER / IFSC – add in Billing → Company details").replace(/\n/g, "<br>")}<br><br>PLEASE SHARE A SCREENSHOT ONCE PAYMENT HAS BEEN MADE</td><td colspan="5" style="${B};text-align:center">TOTAL AMOUNT</td>${td(x.tot.toFixed(2), "text-align:right")}</tr>
  <tr><td colspan="5" style="${B};text-align:center">ADVANCE <span style="${red}">(If Any)</span></td>${td((+p.adv || 0).toFixed(2), "text-align:right")}</tr>
  <tr><td colspan="5" style="${B};text-align:center">OUTSTANDING <span style="${red}">(If Any)</span></td>${td((+p.outst || 0).toFixed(2), "text-align:right")}</tr>
  <tr><td colspan="5" style="${B};text-align:center"><b>GRAND TOTAL</b></td>${td("<b>" + x.grand.toFixed(2) + "</b>", "text-align:right")}</tr>
  <tr><td colspan="2" style="${B};text-align:center"><b style="font-size:14px">TERMS FOR PAYMENT</b><br><b style="${red};font-size:14px">100% ADVANCE FOR SAMPLING<br>50% , 30% &amp; 20% FOR PRODUCTION</b></td><td colspan="6" rowspan="2" style="${B};text-align:center;vertical-align:top">Signature &amp; Date<br><br><b style="font-size:15px">FOR ${esc(C.name.toUpperCase())}</b><br><br><br><b style="font-size:15px">MANAGER</b></td></tr>
  <tr><td colspan="2" style="${B};text-align:center"><b>Declaration :</b><br>We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.<div style="font-size:10px;margin-top:6px;border-top:1px solid #000;padding-top:4px">FOR ALL JOB ORDERS 10% REJECTION IS EXPECTED FOR WHICH WE WILL NOT REIMBURSE<br>10% VARIATION IN QUANTITY IS EXPECTED &amp; WILL BE BORNE BY THE CLIENT.<br>Interest @ 36% per annum will be added incase of delay in payment</div></td></tr>
  </table><p style="font-size:11px">Amount in words: Rupees ${words(x.grand)} only</p></div>`);
}
function piWa(id) {
  const p = S.pi.find(x => x.id === id), x = piCalc(p), ph = phoneOf(p.client) || ((S.leads || []).find(l => l.id === p.lead) || {}).c || "";
  return wa(ph, `Hi ${p.client}! Sharing our proforma invoice ${p.no} for ${p.design || "your order"}:\n${x.L.map(l => `• ${l.t}: ${l.q} × ₹${l.p} + GST ${l.g}% = ₹${l.tot.toFixed(0)}`).join("\n")}\nTotal: ${inr(x.grand)}\n${p.kind === "sample" ? "Terms: 100% advance for sampling." : "Terms: 50% advance, 30% before dispatch, 20% on delivery."}\n${co().bank ? "\n" + co().bank + "\n" : ""}Please share a screenshot once payment is made. I'll send the PDF too. – ${co().name}`);
}
function viewPI() {
  if (!piD) { const L = S.pi || []; return `<div class="hero" style="--h1:#e8590c;--h2:#c2255c">${avatar("sales", 46)}<div><b>Proforma invoices</b><br><span>Send a PI to every new lead before sampling or production – 100% advance for samples, 50 / 30 / 20 for production.</span></div></div>
    <div class="btns" style="margin-bottom:10px"><button class="pri" onclick="piNew({})">➕ New PI</button></div>` + L.map(p => `<div class="card"><div class="top" style="cursor:default"><div><b>${esc(p.no)}</b> · ${esc(p.client)}<br><span class="mu">${fmt(parse(p.d))} · ${p.kind} · ${esc(p.design || "")}</span></div><b>${inr(piCalc(p).grand)}</b></div><div class="btns"><button onclick="piSheet('${p.id}')">📄 View / PDF</button><a class="btn" target="_blank" href="${piWa(p.id)}">💬 WhatsApp</a><button onclick="piD=JSON.parse(JSON.stringify(S.pi.find(x=>x.id==='${p.id}')));render()">Edit</button></div></div>`).join("") || `<div class="card mu">No PIs yet. Make one from a lead in Sales, from an order, or tap New PI.</div>`; }
  const p = piD, x = piCalc(p), f = (k, l, t = "text", ph = "") => `<label>${l}<input type="${t}" value="${esc(p[k] || "")}" placeholder="${ph}" onchange="piD['${k}']=this.value${k === "state" || k === "adv" || k === "outst" ? ";render()" : ""}"></label>`;
  return `<div class="btns" style="margin:0 0 8px"><button onclick="piD=null;render()">‹ All PIs</button></div><div class="card"><b>${p.no ? "Edit " + esc(p.no) : "New proforma invoice"}</b>
  <div class="g2"><label>Client name<input list="pi_cl" value="${esc(p.client)}" onchange="piD.client=this.value;const k=cli(this.value);if(!piD.state)piD.state=k.state;if(!piD.addr)piD.addr=k.addr;render()"><datalist id="pi_cl">${clientList().concat((S.leads || []).map(l => l.n)).map(c => `<option value="${esc(c)}">`).join("")}</datalist></label>${f("brand", "Brand name")}${f("drop", "Client's drop / sampling no.")}${f("oref", "Buyer's order no. & date")}${f("ref", "Other reference")}${f("d", "PI date", "date")}${f("state", "State of delivery", "text", "Delhi, Maharashtra…")}${f("country", "Country of delivery")}</div>
  <label>Kind<select onchange="piSet('kind',this.value)"><option value="sample" ${p.kind === "sample" ? "selected" : ""}>Sampling (100% advance)</option><option value="production" ${p.kind === "production" ? "selected" : ""}>Production (50 / 30 / 20)</option></select></label>
  <label>Design name – fabric, size / fit<input value="${esc(p.design)}" onchange="piD.design=this.value"></label>
  <div class="mu" style="margin-top:10px"><b>Lines</b> · GST: ${x.intra ? "CGST + SGST (same state)" : "IGST (other state)"}</div>
  ${p.lines.map((l, i) => `<div class="st" style="flex-wrap:wrap"><input style="flex:1 1 100%" value="${esc(l.t)}" onchange="piLine(${i},'t',this.value)"><label style="flex:1">Qty<input type="number" value="${l.q}" onchange="piLine(${i},'q',this.value)"></label><label style="flex:1">Price ₹<input type="number" value="${l.p}" onchange="piLine(${i},'p',this.value)"></label><label style="flex:1">GST %<input type="number" value="${l.g}" onchange="piLine(${i},'g',this.value)"></label><button style="align-self:end" onclick="piD.lines.splice(${i},1);render()">×</button></div>`).join("")}
  <div class="btns"><button onclick="piD.lines.push({t:'',q:1,p:0,g:5});render()">+ Line</button></div>
  <div class="g2">${f("adv", "Advance received ₹", "number")}${f("outst", "Outstanding ₹ (old dues)", "number")}</div>
  <label>Shipping address<textarea onchange="piD.addr=this.value">${esc(p.addr || "")}</textarea></label>
  <div style="font-size:20px;margin-top:10px">Grand total: <b id="pi_tot">${inr(x.grand)}</b></div>
  <div class="btns"><button class="pri" onclick="piSave()">💾 Save + view PDF</button>${p.no ? `<a class="btn" target="_blank" href="${piWa(p.id)}" onclick="piSave(false)">💬 Send on WhatsApp</a>` : ""}</div>${co().bank ? "" : `<div class="mu" style="margin-top:6px">⚠️ Add your bank details once in Billing → Company details so they print on every PI.</div>`}</div>`;
}
// leads get a PI button + to-do
const _vl3 = viewLeads;
viewLeads = function () { return _vl3().replace(/<button onclick="mtNew\('([^']*)'\)">📅 Fix a meeting<\/button>/g, (m, n) => { const l = (S.leads || []).find(x => x.n.replace(/'/g, "") === n && ldOpen === x.id) || (S.leads || []).find(x => x.n.replace(/'/g, "") === n); return m + (l ? `<button onclick="piFromLead('${l.id}')">📄 ${l.pi ? "New PI (last " + esc(l.pi) + ")" : "Make PI"}</button>` : ""); }); };

// ======================================================================
// 7. COMPLETED tab
// ======================================================================
let cpF = "all", cpQ = "";
function viewDone() {
  const a = new Set(active()), L = S.orders.filter(o => !a.has(o) && (cpF === "all" || o.kind === cpF) && (!cpQ || (o.no + " " + o.buyer + " " + o.style + " " + o.colour + " " + o.code).toLowerCase().includes(cpQ.toLowerCase())));
  L.sort((x, y) => (ddate(y) || y.quoted || "").localeCompare(ddate(x) || x.quoted || ""));
  const all = S.orders.filter(o => !a.has(o)), pcs = all.filter(o => o.kind === "production").reduce((s, o) => s + (+o.qty || 0), 0);
  return `<div class="hero" style="--h1:#2b8a3e;--h2:#0c8599"><div style="font-size:34px">✅</div><div><b>Completed orders & samples</b><br><span>${all.filter(o => o.kind === "production").length} production orders (${pcs.toLocaleString("en-IN")} pcs) and ${all.filter(o => o.kind === "sample").length} samples delivered.</span></div></div>
  <div class="tabs">${[["all", "All"], ["production", "Production"], ["sample", "Samples"]].map(([k, l]) => `<button class="${cpF === k ? "on" : ""}" onclick="cpF='${k}';render()">${l}</button>`).join("")}</div>
  <input placeholder="🔎 Search client, style, colour, JO no." value="${esc(cpQ)}" oninput="cpQ=this.value;clearTimeout(window._cq);window._cq=setTimeout(()=>{render();const e=document.querySelector('#v input');e.focus();e.setSelectionRange(e.value.length,e.value.length)},350)" style="margin-bottom:10px">` +
    (L.map(o => { const dc = (S.dc || []).filter(c => c.oid === o.id || c.order === o.no), sent = (o.disp || []).reduce((s, d) => s + sum(d.sz), 0), bst = dc.length ? dc.map(c => c.st === "billed" ? "billed" : c.st === "cash" ? "cash" : c.st === "waived" ? "waived" : c.st === "nb" ? "not billed" : "to bill") : [];
      return `<div class="card"><div class="top" style="cursor:default">${thumb(o, 52)}<div style="flex:1;margin-left:8px"><b>${esc(o.no)}</b> ${esc(o.buyer)}${o.style ? " · " + esc(o.style) : ""}<br><span class="chip ${o.kind === "sample" ? "am" : "ac"}">${o.kind === "sample" ? "Sample" : "Production"}</span><span class="mu">${esc(o.colour || "")} · ${o.qty} pcs${sent ? " · sent " + sent : ""} · ${ddate(o) ? "done " + fmt(parse(ddate(o))) : "quoted " + fmt(parse(o.quoted))}</span>${bst.length ? "<br>" + [...new Set(bst)].map(s => `<span class="chip ${s === "to bill" ? "rd" : "gn"}">${s}</span>`).join("") : ""}</div></div>
      <div class="btns"><button onclick="sheet('${o.id}')">Job order</button><button onclick="joCopy('${o.id}')">📋 Copy</button><button onclick="joCopy('${o.id}',false)">Copy for new client</button><button onclick="piFromOrder('${o.id}')">PI</button><button onclick="done('${o.id}',${stagesOf(o).length - 1},false);render()">Reopen</button></div></div>`; }).join("") || `<div class="card mu">Nothing found.</div>`);
}

// ======================================================================
// wiring: tabs, render, garments card, store card, tasks
// ======================================================================
TABS.splice(TABS.findIndex(t => t[0] === "orders") + 1, 0, ["done", "✅", "Completed"]);
TABS.splice(TABS.findIndex(t => t[0] === "bill"), 0, ["challans", "🚚", "Challans"]);
TABS.splice(TABS.findIndex(t => t[0] === "leads") + 1, 0, ["pi", "📄", "PI"]);
render = function () {
  $("#today").textContent = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const n = active().length, tb = (S.dc || []).filter(c => c.st === "open").length, lv = (S.dc || []).filter(c => c.ret && (+c.retQty || 0) < dcQty(c) && c.ret < today()).length;
  $("#tabs").innerHTML = TABS.map(([k, i, l]) => `<button class="${tab === k ? "on" : ""}" onclick="tab='${k}';msg='';${k === "team" ? "agent=null;" : ""}${k === "pi" ? "piD=null;" : ""}render();window.scrollTo(0,0)"><span>${i}</span>${l}${k === "orders" ? ` <em>${n}</em>` : k === "bill" && tb ? ` <em class="r">${tb}</em>` : k === "challans" && lv ? ` <em class="r">${lv}</em>` : ""}</button>`).join("");
  try {
    const V = { todo: viewToday, team: viewTeam, orders: viewOrders, done: viewDone, new: viewNew, leads: viewLeads, pi: viewPI, gar: viewGar, plan: viewPlan, inv: viewInv, req: viewReq, bill: viewBill, challans: viewChallans, people: viewPeople, set: viewSet };
    $("#v").innerHTML = `<div class="fade">${(V[tab] || viewToday)()}</div>`;
    if (tab === "new") { pv(); sh(); }
  } catch (e) { $("#v").innerHTML = '<div class="card" style="color:var(--rd)">This screen hit a problem: ' + esc(e.message) + '. Please send me this message.</div>'; console.error(e); }
};
// orders tab: completed list moves to its own tab; new-order screen shows the copy message
const _vo = viewOrders;
viewOrders = function () { const h = _vo(), k = h.indexOf('<div class="mu" style="margin:14px 0 6px">Completed</div>'); return (k > 0 ? h.slice(0, k) : h) + `<div class="btns"><button onclick="tab='done';render()">✅ See completed orders & samples</button></div>`; };
const _vn = viewNew;
viewNew = function () { return (msg && tab === "new" && /^Copied/.test(msg) ? `<div class="card" style="background:var(--aml)">${esc(msg)}</div>` : "") + _vn(); };
const _vg = viewGar;
viewGar = function () {
  const own = Object.entries(GAR).filter(([, g]) => g.own);
  return `<details class="card"><summary><b>👕 Garment types (${Object.keys(GAR).length})</b> <span class="mu">add your own</span></summary><div class="mu" style="margin:6px 0">${Object.values(GAR).map(g => esc(g.n)).join(" · ")}</div>
  <div class="g2"><label>New garment name<input id="gx_n" placeholder="Varsity jacket, Kids tee, Boxy tee"></label><label>Works like (speed, measurements)<select id="gx_b">${["tee", "hood", "lower", "shirt"].map(k => `<option value="${k}">${GAR[k].n}</option>`).join("")}</select></label></div>
  <label>Raw material per piece – one per line: item | unit | qty (blank = same as "works like")<textarea id="gx_t" placeholder="Zipper 24&quot; | pcs | 1&#10;Snap buttons | pcs | 5"></textarea></label><button style="margin-top:8px" onclick="garAdd()">Add garment type</button>
  ${own.length ? `<div class="mu" style="margin-top:8px">Yours: ${own.map(([k, g]) => esc(g.n)).join(", ")}</div>` : ""}</details>` + _vg();
};
const _vi = viewInv;
viewInv = function () { return bomCard() + _vi(); };
const _ex4 = extraTasks;
extraTasks = function () {
  const t = _ex4(), td = today();
  (S.dc || []).filter(c => c.ret && (+c.retQty || 0) < dcQty(c) && c.ret <= td).forEach(c => t.push([c.ret < td ? 86 : 70, `${c.no}: ${dcQty(c) - (+c.retQty || 0)} pcs due back from ${c.buyer} (${c.purpose})${c.ret < td ? " – LATE since " + fmt(parse(c.ret)) : " today"}`, "tab='challans';chTab='out';render()", "dispatch"]));
  (S.leads || []).filter(l => ["Contacted", "Sample requested", "Negotiating"].includes(l.st) && !l.pi).forEach(l => t.push([48, `Send a PI to ${l.n}`, `piFromLead('${l.id}')`, "sales"]));
  active().filter(o => (o.out || []).some(j => j.st === "planned") && stagesOf(o)[o.done] === "emb").forEach(o => t.push([80, `${o.no}: send panels for ${(o.out || []).filter(j => j.st === "planned").map(j => j.w + " to " + j.v).join(", ")} with a challan`, `tab='orders';open='${o.id}';render()`, "production"]));
  const sh = bomNeed().filter(n => n.short > 0.001 && n.x); if (sh.length) t.push([60, `Raw material short for running orders: ${sh.slice(0, 4).map(n => n.it).join(", ")}${sh.length > 4 ? "…" : ""}`, "tab='inv';render()", "production"]);
  return t;
};
// prefill company details from your PI format (address only – bank details stay on the phone, entered once in Billing)
(function () { const C = co(); if (!C.state) C.state = "Uttar Pradesh"; if (!C.addr) C.addr = "A-14, First Floor\nSector 58\nNoida, Uttar Pradesh - 201301"; if (!C.ph) C.ph = "+91-8700818563"; })();
garInit();
render();
