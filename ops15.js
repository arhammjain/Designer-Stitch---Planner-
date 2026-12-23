// Round 16: JP Morgan runs purchasing. Vendor book with secret codes (names hidden on screens buyers see),
// purchase orders for fabric / trims / job work, fabric ordering for every order, receiving into the store.

// ---------- JP Morgan ----------
function jpInit() { team(); if (!S.jpV1) { if (S.team.accounts && /^morgan$/i.test(S.team.accounts.name || "")) S.team.accounts.name = "JP Morgan"; S.jpV1 = 1; } }
ROLES.accounts.def = "JP Morgan";
ROLES.accounts.d = "Owns money and purchasing: bills every dispatch, collects 50 / 30 / 20, files GST (quarterly) and TDS on time, keeps the vendor book with secret codes, raises every purchase order (fabric, trims, job work) and makes sure material arrives before cutting.";

// ---------- vendor book with secret codes ----------
const VCAT = [["FB", "Fabric"], ["TR", "Trims & labels"], ["PK", "Packaging"], ["PR", "Printing"], ["EM", "Embroidery"], ["WS", "Washing / dyeing"], ["JW", "Stitching job work"], ["OT", "Other"]];
const catOfWork = w => /embroid|patch/i.test(w) ? "EM" : /print|dtf|dtg|sublim|rubber/i.test(w) ? "PR" : /wash|dye/i.test(w) ? "WS" : /stitch|knit/i.test(w) ? "JW" : "OT";
function vCodeNew(cat) { const n = vendors().filter(v => (v.code || "").startsWith(cat + "-")).map(v => +v.code.split("-")[1] || 0); return cat + "-" + String(Math.max(0, ...n) + 1).padStart(2, "0"); }
function vendSync() { // every vendor named anywhere gets a card and a code
  const add = (n, cat) => { n = (n || "").trim(); if (!n || n.length < 2) return; let v = vendors().find(x => x.n.toLowerCase() === n.toLowerCase()); if (!v) { v = { n, w: [], ph: "" }; vendors().push(v); } if (!v.cat) v.cat = cat; if (!v.code) v.code = vCodeNew(v.cat); };
  (S.vendors || []).forEach(n => add(n, "FB")); S.orders.forEach(o => { add(o.vendor, "FB"); (o.out || []).forEach(j => add(j.v, catOfWork(j.w))); if (o.po && o.po.vendor) add(o.po.vendor, catOfWork(o.po.work || "")); });
  vendors().forEach(v => { if (!v.cat) v.cat = (v.w || []).length ? catOfWork(v.w[0]) : "OT"; if (!v.code) v.code = vCodeNew(v.cat); });
}
const hideV = () => S.hideV !== false;
const vCode = n => { const v = vendors().find(x => x.n.toLowerCase() === String(n || "").trim().toLowerCase()); return v ? v.code : n; };
function maskV(html) { if (!hideV()) return html; const keep = []; html = html.replace(/(value|data-[a-z]+|onclick|onchange)="[^"]*"/g, m => { keep.push(m); return "\u0001" + (keep.length - 1) + "\u0002"; }); html = maskV0(html); return html.replace(/\u0001(\d+)\u0002/g, (m, i) => keep[+i]); }
function maskV0(html) { vendors().filter(v => v.n && v.n.length >= 3 && v.code).sort((a, b) => b.n.length - a.n.length).forEach(v => { const re = new RegExp("(^|[^A-Za-z0-9])(" + v.n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?![A-Za-z0-9])", "gi"); html = html.replace(re, (m, a) => a + v.code); }); return html; }
// screens a buyer might see: orders, planner, completed, job order sheets
const _vo15 = viewOrders; viewOrders = function () { return maskV(_vo15()); };
const _vpl15 = viewPlan; viewPlan = function () { return maskV(_vpl15()); };
const _vd15 = viewDone; viewDone = function () { return maskV(_vd15()); };
const _sh15 = sheet; sheet = function (id) { _sh15(id); if (hideV()) $("#ov").innerHTML = maskV($("#ov").innerHTML); };
function vendEdit(i, k, v) { const x = vendors()[i]; if (k === "cat") { x.cat = v; x.code = vCodeNew(v); } else x[k] = v; save(); render(); }
function vendNew() { const g = i => document.getElementById(i).value.trim(), n = g("vn_n"); if (!n) return; const cat = g("vn_c"); vendors().push({ n, cat, code: vCodeNew(cat), ph: g("vn_p"), gstin: g("vn_g"), who: g("vn_w"), addr: "", w: [], prices: [] }); save(); render(); }
let vbOpen = null, vbQ = "";
function vendBook() {
  vendSync(); const V = vendors().map((v, i) => ({ v, i })).filter(({ v }) => !vbQ || (v.n + " " + v.code + " " + (v.w || []).join(" ")).toLowerCase().includes(vbQ.toLowerCase())).sort((a, b) => (a.v.code || "").localeCompare(b.v.code || ""));
  return `<div class="card"><b>📒 Vendor book</b> <span class="mu">${vendors().length} vendors</span><div class="mu">Every vendor has a secret code (FB-01 = fabric, TR = trims, PR = printing, EM = embroidery…). With codes on, orders, planner and job-order sheets show only the code – safe in front of buyers.</div>
  <label class="ck"><input type="checkbox" ${hideV() ? "checked" : ""} onchange="S.hideV=this.checked;save();render()"> Show codes instead of vendor names on buyer-facing screens</label>
  <input placeholder="🔎 search name, code or work" value="${esc(vbQ)}" oninput="vbQ=this.value;clearTimeout(window._vq);window._vq=setTimeout(()=>{render();const e=document.getElementById('vb_q');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}},350)" id="vb_q" style="margin-top:8px">
  ${V.map(({ v, i }) => `<div class="st" style="display:block"><div class="top" onclick="vbOpen=vbOpen===${i}?null:${i};render()"><div><span class="chip ac" style="font-family:monospace">${esc(v.code)}</span> <b>${esc(v.n)}</b><br><small class="mu">${esc((VCAT.find(c => c[0] === v.cat) || [, ""])[1])}${v.ph ? " · " + esc(v.ph) : " · no phone"}${(v.prices || []).length ? " · " + v.prices.length + " rates" : ""}</small></div><span>${vbOpen === i ? "▾" : "›"}</span></div>
   ${vbOpen === i ? `<div class="g2"><label>Name<input value="${esc(v.n)}" onchange="vendEdit(${i},'n',this.value)"></label><label>Category<select onchange="vendEdit(${i},'cat',this.value)">${VCAT.map(([k, n]) => `<option value="${k}" ${v.cat === k ? "selected" : ""}>${n}</option>`).join("")}</select></label><label>Phone (WhatsApp)<input type="tel" value="${esc(v.ph || "")}" onchange="vendEdit(${i},'ph',this.value)"></label><label>Contact person<input value="${esc(v.who || "")}" onchange="vendEdit(${i},'who',this.value)"></label><label>GSTIN<input value="${esc(v.gstin || "")}" onchange="vendEdit(${i},'gstin',this.value)"></label><label>Payment terms<input value="${esc(v.terms || "")}" placeholder="advance / 15 days / 30 days" onchange="vendEdit(${i},'terms',this.value)"></label></div><label>Address<input value="${esc(v.addr || "")}" onchange="vendEdit(${i},'addr',this.value)"></label>
   <div class="btns">${v.ph ? `<a class="btn" target="_blank" href="${wa(v.ph, "")}">💬 WhatsApp</a><a class="btn" href="tel:${esc(v.ph)}">📞 Call</a>` : ""}<button onclick="poNew({vendor:'${esc(v.n).replace(/'/g, "")}'})">🧾 New PO</button><button onclick="tab='challans';chTab='vend';vpOpen=${i};render()">💹 Price list</button></div>` : ""}</div>`).join("")}
  <details style="margin-top:8px"><summary><b>➕ Add vendor</b></summary><div class="g2"><label>Name<input id="vn_n"></label><label>Category<select id="vn_c">${VCAT.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label><label>Phone<input id="vn_p" type="tel"></label><label>GSTIN<input id="vn_g"></label><label>Contact person<input id="vn_w"></label></div><button class="pri" style="margin-top:8px" onclick="vendNew()">Add</button></details></div>`;
}

// ---------- purchase orders ----------
const pos = () => (S.pos = S.pos || []);
let poD = null;
const numOf = s => { const m = String(s || "").match(/(\d+(?:\.\d+)?)/); return m ? +m[1] : 0; };
const unitOf = s => /roll/i.test(s) ? "rolls" : /\bm(tr|eter|etre)?s?\b/i.test(s) ? "m" : /pcs|pieces/i.test(s) ? "pcs" : "kg";
function poNew(from) {
  poD = { id: "po" + Date.now(), no: "", d: today(), vendor: "", items: [{ desc: "", qty: 0, unit: "kg", rate: 0, gst: 5 }], orders: "", due: iso(addWork(new Date(), 3)), note: "", st: "draft", recv: [], ...from };
  tab = "po"; render(); window.scrollTo(0, 0);
}
function rateFor(vendor, item) { const v = vendors().find(x => x.n === vendor); const p = v && (v.prices || []).find(p => item.toLowerCase().includes(p.it.toLowerCase()) || p.it.toLowerCase().includes(item.toLowerCase())); return p ? p.rt : 0; }
function cheapest(item) { const all = vendors().flatMap(v => (v.prices || []).filter(p => item.toLowerCase().includes(p.it.toLowerCase()) || p.it.toLowerCase().includes(item.toLowerCase())).map(p => ({ v, p }))).sort((a, b) => a.p.rt - b.p.rt); return all[0] ? all[0].v.n : ""; }
function poFabric(oid) {
  const o = ordr(oid), item = `${(o.fabric || "").trim()} – ${(o.colour || "").trim()}`, vendor = (o.vendor || "").trim() || cheapest(o.fabric || "");
  poNew({ vendor, orders: o.no, oid, items: [{ desc: item, qty: numOf(o.fqty) || 0, unit: unitOf(o.fqty || ""), rate: rateFor(vendor, o.fabric || ""), gst: 5, note: `for ${o.no} ${o.buyer} · ${o.qty} pcs` }], due: (() => { const r = plan(active())[o.id], x = r && r.rows.find(z => z.k === "source"); return x && x.e ? iso(x.e) : iso(addWork(new Date(), 2)); })() });
}
function poShort() { const sh = shortages(); poNew({ items: sh.map(s => ({ desc: s.x.name, qty: Math.ceil(s.short), unit: s.x.unit, rate: 0, gst: 18 })) }); }
const poTot = p => p.items.reduce((a, l) => a + (+l.qty || 0) * (+l.rate || 0) * (1 + (+l.gst || 0) / 100), 0);
function poSave(send) {
  if (!poD.vendor) { alert("Choose the vendor."); return; } if (!poD.items.some(l => l.desc && +l.qty > 0)) { alert("Add at least one item with quantity."); return; }
  vendAdd(poD.vendor); vendSync();
  if (!poD.no) { S.n.PO = (S.n.PO || 999) + 1; poD.no = "PO-" + S.n.PO; }
  if (poD.st === "draft") poD.st = "sent"; poD.sentD = poD.sentD || today();
  const i = pos().findIndex(x => x.id === poD.id); if (i >= 0) pos()[i] = JSON.parse(JSON.stringify(poD)); else pos().unshift(JSON.parse(JSON.stringify(poD)));
  if (poD.oid) { const o = ordr(poD.oid); if (o) o.fabPO = poD.no; }
  const id = poD.id, vn = poD.vendor; poD = null; save(); render(); poSheet(id); if (send) { const v = vendors().find(x => x.n === vn); if (v && v.ph) window.open(poWa(id), "_blank"); else alert("Saved. Add the vendor's phone number in the vendor book to send POs on WhatsApp."); }
}
function poWa(id) { const p = pos().find(x => x.id === id) || poD, v = vendors().find(x => x.n === p.vendor) || {}; return wa(v.ph || "", `Purchase order ${p.no} from ${co().name}:\n${p.items.filter(l => l.desc).map(l => `• ${l.desc}: ${l.qty} ${l.unit}${+l.rate ? " @ ₹" + l.rate : ""}`).join("\n")}\nDeliver by: ${fmt(parse(p.due))}\nAddress: ${co().addr.replace(/\n/g, ", ")}\nPlease confirm. – ${tn("accounts")}`); }
function poSheet(id) {
  const p = pos().find(x => x.id === id) || poD, v = vendors().find(x => x.n === p.vendor) || {}, C = co(), B = "border:1px solid #bbb;padding:4px 6px;color:#111;background:#fff";
  sheetOpen(`<div style="background:#fff;color:#111;font:11px Arial;padding:6px;max-width:190mm;margin:auto;color-scheme:light"><div style="display:flex;justify-content:space-between"><div><b style="font-size:18px;color:#1f3a5f">${esc(C.name)}</b><br><small>${esc(C.addr).replace(/\n/g, ", ")}${C.gstin ? " · GSTIN " + esc(C.gstin) : ""}</small></div><div style="text-align:right"><b style="font-size:16px">PURCHASE ORDER</b><br>${esc(p.no || "DRAFT")} · ${fmt(parse(p.d))}<br>Deliver by <b>${fmt(parse(p.due))}</b></div></div>
  <div style="margin-top:8px;background:#f3f5f8;padding:6px 8px;border-radius:6px"><b>To:</b> ${esc(p.vendor)} <span style="color:#666">(${esc(v.code || "")})</span>${v.gstin ? " · GSTIN " + esc(v.gstin) : ""}${v.ph ? " · " + esc(v.ph) : ""}${p.orders ? `<br><b>For job orders:</b> ${esc(p.orders)}` : ""}</div>
  <table style="border-collapse:collapse;width:100%;margin-top:8px"><tr><th style="${B}">#</th><th style="${B};text-align:left">Item</th><th style="${B}">Qty</th><th style="${B}">Rate ₹</th><th style="${B}">GST</th><th style="${B}">Amount ₹</th></tr>${p.items.filter(l => l.desc).map((l, i) => `<tr><td style="${B}">${i + 1}</td><td style="${B}">${esc(l.desc)}${l.note ? `<br><small style="color:#666">${esc(l.note)}</small>` : ""}</td><td style="${B};text-align:center">${l.qty} ${esc(l.unit)}</td><td style="${B};text-align:right">${+l.rate ? (+l.rate).toFixed(2) : "–"}</td><td style="${B};text-align:center">${l.gst}%</td><td style="${B};text-align:right">${+l.rate ? ((+l.qty) * (+l.rate) * (1 + l.gst / 100)).toFixed(2) : "–"}</td></tr>`).join("")}<tr><td colspan="5" style="${B};text-align:right"><b>Total</b></td><td style="${B};text-align:right"><b>${poTot(p).toFixed(2)}</b></td></tr></table>
  <ol style="font-size:10px;color:#444;margin:8px 0 0 14px;padding:0"><li>Quote PO number ${esc(p.no)} on your bill and challan.</li><li>Material must match the approved shade / GSM / quality; rejected material goes back at your cost.</li><li>Delivery by the date above – tell us at once if it will be late.</li><li>Payment ${esc(v.terms || "as agreed")} after receipt of material and correct bill.</li>${p.note ? `<li>${esc(p.note)}</li>` : ""}</ol>
  <div style="text-align:right;margin-top:24px">For <b>${esc(C.name)}</b><br><br>${esc(tn("accounts"))}</div></div>`);
}
function poRecv(id) {
  const p = pos().find(x => x.id === id); let any = 0;
  p.items.forEach((l, i) => { const v = +((document.getElementById(`pr_${id}_${i}`) || {}).value || 0); if (!v) return; any = 1; (p.recv = p.recv || []).push({ d: today(), i, q: v });
    const it = S.inv.items.find(x => x.name.toLowerCase() === l.desc.toLowerCase().split(" – ")[0].trim()); if (it) S.inv.log.push({ id: Date.now() + it.id + i, d: today(), item: it.id, t: "in", q: v, o: "", n: `${p.no} from ${vCode(p.vendor)}` }); });
  if (!any) return; const done = p.items.every((l, i) => p.recv.filter(r => r.i === i).reduce((a, r) => a + r.q, 0) >= (+l.qty || 0) * 0.97);
  p.st = done ? "received" : "part"; if (done) p.recD = today(); save(); render();
}
function poSet(id, k, v) { const p = pos().find(x => x.id === id); p[k] = v; save(); render(); }
let poF = "open";
function viewPO() {
  if (poD) {
    const p = poD, vl = vendors().map(v => `<option value="${esc(v.n)}">${esc(v.code)}</option>`).join("");
    return `<div class="btns" style="margin:0 0 8px"><button onclick="poD=null;render()">‹ All purchase orders</button></div><div class="card"><b>${p.no ? "Edit " + esc(p.no) : "New purchase order"}</b>
    <div class="g2"><label>Vendor<input list="po_vl" value="${esc(p.vendor)}" onchange="poD.vendor=this.value;poD.items.forEach(l=>{if(!+l.rate)l.rate=rateFor(this.value,l.desc)});render()"><datalist id="po_vl">${vl}</datalist></label><label>Deliver by<input type="date" value="${p.due}" onchange="poD.due=this.value"></label><label>For job orders<input value="${esc(p.orders)}" placeholder="JO-1032, JO-1033" onchange="poD.orders=this.value"></label><label>PO date<input type="date" value="${p.d}" onchange="poD.d=this.value"></label></div>
    ${p.items.map((l, i) => `<div class="st" style="flex-wrap:wrap"><input style="flex:1 1 100%" value="${esc(l.desc)}" placeholder="Item – e.g. 240 GSM cotton terry – Black" list="po_il" onchange="poD.items[${i}].desc=this.value;if(!+poD.items[${i}].rate)poD.items[${i}].rate=rateFor(poD.vendor,this.value);render()"><label style="flex:1">Qty<input type="number" value="${l.qty}" onchange="poD.items[${i}].qty=+this.value;render()"></label><label style="flex:1">Unit<input value="${esc(l.unit)}" onchange="poD.items[${i}].unit=this.value"></label><label style="flex:1">Rate ₹<input type="number" step="0.01" value="${l.rate}" onchange="poD.items[${i}].rate=+this.value;render()"></label><label style="flex:1">GST %<input type="number" value="${l.gst}" onchange="poD.items[${i}].gst=+this.value;render()"></label><button style="align-self:end" onclick="poD.items.splice(${i},1);render()">×</button></div>`).join("")}
    <datalist id="po_il">${[...new Set(S.inv.items.map(x => x.name).concat(fabricList()))].map(x => `<option value="${esc(x)}">`).join("")}</datalist>
    <div class="btns"><button onclick="poD.items.push({desc:'',qty:0,unit:'pcs',rate:0,gst:18});render()">+ Item</button></div><label>Note to vendor<input value="${esc(p.note || "")}" onchange="poD.note=this.value"></label>
    <div style="font-size:18px;margin-top:8px">Total: <b>${inr(poTot(p))}</b></div><div class="btns"><button class="pri" onclick="poSave(true)">💾 Save + send on WhatsApp</button><button onclick="poSave(false)">Save + view</button></div></div>`;
  }
  const L = pos().filter(p => poF === "all" || (poF === "open" ? !["received", "cancelled"].includes(p.st) : p.st === poF)), td = today();
  const need = active().filter(o => ["full", "blank"].includes(o.type) && o.fabric && stagesOf(o).indexOf("source") >= o.done && !o.fabPO);
  return `<div class="hero" style="--h1:#2b8a3e;--h2:#1f3a5f">${avatar("accounts", 46)}<div><b>${esc(tn("accounts"))} – purchasing</b><br><span>Every rupee spent goes out on a numbered PO. Fabric is ordered the day the job order is made.</span></div></div>
  ${need.length ? `<div class="card" style="border-left:4px solid var(--rd)"><b>🧵 Fabric to order (${need.length})</b>${need.map(o => `<div class="st"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)} – ${esc(o.fabric)} ${esc(o.colour || "")}<small>${esc(o.fqty || "qty?")} · vendor ${esc(vCode(o.vendor) || "not set")}</small></div><button class="pri" onclick="poFabric('${o.id}')">Make PO</button></div>`).join("")}</div>` : ""}
  ${shortages().length ? `<div class="card" style="border-left:4px solid var(--am)"><b>🧰 Store items short (${shortages().length})</b><div class="mu">${shortages().slice(0, 8).map(s => esc(s.x.name) + " " + Math.ceil(s.short) + " " + esc(s.x.unit)).join(" · ")}</div><div class="btns"><button onclick="poShort()">Make one PO for all</button></div></div>` : ""}
  <div class="btns" style="margin-bottom:8px"><button class="pri" onclick="poNew({})">➕ New PO</button><button onclick="tab='team';agent='accounts';render()">JP Morgan's desk</button></div>
  <div class="tabs">${[["open", "Open"], ["received", "Received"], ["all", "All"]].map(([k, l]) => `<button class="${poF === k ? "on" : ""}" onclick="poF='${k}';render()">${l}</button>`).join("")}</div>
  ${L.map(p => { const late = p.st !== "received" && p.due < td; return `<div class="card"><div class="top" style="cursor:default"><div><b>${esc(p.no)}</b> · <span class="chip ac" style="font-family:monospace">${esc(vCode(p.vendor))}</span> ${esc(p.vendor)}<br><span class="mu">${fmt(parse(p.d))} · ${p.items.filter(l => l.desc).map(l => esc(l.desc) + " " + l.qty + " " + esc(l.unit)).join(", ")}${p.orders ? " · " + esc(p.orders) : ""}</span></div><div style="text-align:right"><b>${inr(poTot(p))}</b><br><span class="chip ${p.st === "received" ? "gn" : late ? "rd" : p.st === "confirmed" ? "ac" : "am"}">${p.st === "received" ? "received" : late ? "LATE – due " + fmt(parse(p.due)) : p.st + " · due " + fmt(parse(p.due))}</span></div></div>
    ${p.st !== "received" ? `<div class="mu" style="margin-top:6px">Received now:</div>${p.items.filter(l => l.desc).map((l, i) => `<div style="display:flex;gap:6px;align-items:center;margin-top:4px"><span style="flex:1;font-size:13px">${esc(l.desc)} <small class="mu">(${(p.recv || []).filter(r => r.i === i).reduce((a, r) => a + r.q, 0)} of ${l.qty} ${esc(l.unit)})</small></span><input id="pr_${p.id}_${i}" type="number" style="width:90px" placeholder="${esc(l.unit)}"></div>`).join("")}<div class="btns"><button onclick="poRecv('${p.id}')">📥 Received</button>${p.st === "sent" ? `<button onclick="poSet('${p.id}','st','confirmed')">Vendor confirmed</button>` : ""}<a class="btn" target="_blank" href="${poWa(p.id)}">💬 Remind vendor</a><button onclick="poSheet('${p.id}')">📄 PO</button><button onclick="poD=JSON.parse(JSON.stringify(pos().find(x=>x.id==='${p.id}')));render()">Edit</button><button class="dg" onclick="if(confirm('Cancel ${esc(p.no)}?'))poSet('${p.id}','st','cancelled')">Cancel</button></div>` : `<div class="btns"><button onclick="poSheet('${p.id}')">📄 PO</button></div>`}</div>`; }).join("") || `<div class="card mu">No purchase orders here.</div>`}`;
}
TABS.splice(TABS.findIndex(t => t[0] === "req"), 0, ["po", "🧾", "Purchase"]);
const _r15 = render;
render = function () { if (tab !== "po") return _r15(); _r15(); try { $("#v").innerHTML = `<div class="fade">${viewPO()}</div>`; } catch (e) { $("#v").innerHTML = '<div class="card" style="color:var(--rd)">Purchase screen problem: ' + esc(e.message) + "</div>"; console.error(e); } };
// JP Morgan's desk shows the vendor book; Challans → Vendors shows it too
const _va15 = viewAgent;
viewAgent = function (r) { let h = _va15(r); if (r === "accounts") h += `<div class="btns"><button class="pri" onclick="tab='po';render()">🧾 Purchase orders</button></div>` + vendBook(); return h; };
const _ex15 = extraTasks;
extraTasks = function () {
  const t = _ex15(), td = today();
  active().filter(o => ["full", "blank"].includes(o.type) && o.fabric && stagesOf(o).indexOf("source") >= o.done && !o.fabPO).forEach(o => t.push([88, `Order fabric for ${o.no} ${o.buyer}: ${o.fabric} ${o.colour || ""} ${o.fqty || ""} – raise a PO`, `tab='po';poD=null;render()`, "accounts"]));
  pos().filter(p => p.st === "sent" && p.sentD <= daysAgo(1)).forEach(p => t.push([72, `${p.no}: ${vCode(p.vendor)} hasn't confirmed – call / WhatsApp`, `tab='po';render()`, "accounts"]));
  pos().filter(p => !["received", "cancelled"].includes(p.st) && p.due < td).forEach(p => t.push([90, `${p.no} is late from ${vCode(p.vendor)} (due ${fmt(parse(p.due))}) – chase today`, `tab='po';render()`, "accounts"]));
  if (shortages().length && !pos().some(p => p.d === td)) t.push([66, `${shortages().length} store items short – make a PO`, `tab='po';render()`, "accounts"]);
  vendors().filter(v => !v.ph).slice(0, 3).forEach(v => t.push([34, `Add the phone number of vendor ${v.code} (${v.n})`, `tab='team';agent='accounts';render()`, "accounts"]));
  return t;
};
const _fix15 = fix; fix = function () { _fix15(); try { jpInit(); vendSync(); } catch (e) { } };
try { if (S.orders && S.orders.length) { jpInit(); vendSync(); } } catch (e) { }
render();
