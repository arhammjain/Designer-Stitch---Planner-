// Round 21: (1) samples never mix with bulk – they stay on their own lane and only show under Sampling
// (planner lists are also sorted by date, earliest first – see viewPlan in index.html);
// (2) packing list (Designer Stitch format) when an order is closed – one sheet per packet, printable.

// ---------- 1. samples never share the bulk machines ----------
S.settings.smpShare = false;
const _vs20 = viewSet;
viewSet = function () { return _vs20().replace(/<label class="ck"><input type="checkbox"[^>]*S\.settings\.smpShare[^<]*<\/label>/, ""); };

// ---------- 2. PACKING LIST ----------
const PSZ = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];
const pkts = o => (o.pk = o.pk || []);
const pkTot = p => PSZ.reduce((a, s) => a + (+((p.q || {})[s]) || 0), 0);
const pkAll = o => pkts(o).reduce((a, p) => a + pkTot(p), 0);
let pkId = null;
function pkOpen(id) { pkId = id; const o = ordr(id); if (!pkts(o).length) pkAdd(true); renderPk(); }
function pkAdd(quiet) { const o = ordr(pkId), L = pkts(o), last = L[L.length - 1] || {}; L.push({ d: today(), no: L.length + 1, w: "", q: {}, by: last.by || "" }); save(); if (!quiet) renderPk(); }
function pkSet(i, k, v) { const p = pkts(ordr(pkId))[i]; if (k.startsWith("q.")) { p.q = p.q || {}; p.q[k.slice(2)] = v === "" ? "" : +v; } else p[k] = v; save(); const o = ordr(pkId); document.querySelectorAll(".pk_tot" + i).forEach(e => e.textContent = pkTot(p) || ""); const r = document.getElementById("pk_left" + i); if (r && !p.left) r.placeholder = pkLeft(o, i); document.getElementById("pk_sum").innerHTML = pkSum(o); }
function pkDel(i) { const o = ordr(pkId); if (!confirm("Remove packet " + (pkts(o)[i].no || i + 1) + "?")) return; o.pk.splice(i, 1); save(); renderPk(); }
const pkLeft = (o, i) => { const upto = pkts(o).slice(0, i + 1).reduce((a, p) => a + pkTot(p), 0), base = dispT(o) || cutT(o) || +o.qty || 0; return Math.max(0, base - upto); };
const pkSum = o => { const base = dispT(o) || cutT(o) || +o.qty || 0, t = pkAll(o); return `${pkts(o).length} packet(s) · <b>${t}</b> pcs packed of ${base}${t !== base ? ` · <b style="color:${t < base ? "var(--am)" : "var(--rd)"}">${t < base ? base - t + " still to pack" : t - base + " more than " + (dispT(o) ? "dispatched" : "cut")}</b>` : " ✓"}`; };
// the printed sheet – same layout as the paper packing list
function pkSheet(o, p, i) {
  const c = "border:1.5px solid #000;padding:5px 4px;font-size:13px", b = c + ";font-weight:700";
  return `<table style="border-collapse:collapse;width:100%;table-layout:fixed;color:#000;background:#fff;margin:0 0 18px;page-break-inside:avoid"><colgroup><col style="width:13%"><col style="width:13%">${PSZ.map(() => "<col>").join("")}</colgroup>
  <tr><td colspan="9" style="${b};text-align:center;text-decoration:underline;font-size:17px">PACKING LIST</td></tr>
  <tr><td style="${b}">DATE</td><td colspan="2" style="${c}">${p.d ? p.d.split("-").reverse().join("/") : ""}</td><td style="${b}">J.O. No.</td><td colspan="2" style="${c}">${esc(o.no)}</td><td style="${b}">Pkt No.</td><td colspan="2" style="${c}">${esc(String(p.no || i + 1))}</td></tr>
  <tr><td colspan="2" style="${b};font-size:16px">CLIENT NAME</td><td colspan="7" style="${c};font-size:18px">${esc(o.buyer || "")}${o.style ? ` <span style="font-size:13px">– ${esc(o.style)} ${esc(o.colour || "")}</span>` : ""}</td></tr>
  <tr><td colspan="2" style="${b};text-align:center">WEIGHT</td><td colspan="7" style="${c}">${p.w ? esc(String(p.w)) + " kg" : ""}</td></tr>
  <tr><td colspan="2" style="${b};text-align:center;text-decoration:underline">SIZE</td>${PSZ.map(s => `<td style="${b};text-align:center;text-decoration:underline">${s}</td>`).join("")}</tr>
  <tr><td colspan="2" style="${b};text-align:center">Qty</td>${PSZ.map(s => `<td style="${c};text-align:center">${(p.q || {})[s] || ""}</td>`).join("")}</tr>
  <tr><td colspan="2" style="${b}">REMAINING</td><td colspan="3" style="${c}">${p.left !== undefined && p.left !== "" ? esc(String(p.left)) : pkLeft(o, i)}</td><td style="${b};font-size:11px">TOTAL</td><td colspan="3" rowspan="2" style="${c};font-size:20px;font-weight:700;text-align:center">${pkTot(p)}</td></tr>
  <tr><td colspan="2" style="${b}">ISSUED BY</td><td colspan="3" style="${c}">${esc(p.by || "")}</td><td style="${b};font-size:11px">PCS</td></tr></table>`;
}
function pkPrint(id, only) { const o = ordr(id), L = pkts(o); sheetOpen(`<div class="np mu" style="margin-bottom:8px">${L.length} packing list(s) for ${esc(o.no)}. Print, or save as PDF and send it on WhatsApp with the parcel.</div>` + L.map((p, i) => only === undefined || only === i ? pkSheet(o, p, i) : "").join("") + `<div class="np btns"><button onclick="pkOpen('${id}')">‹ Back to edit</button></div>`); }
function renderPk() {
  const o = ordr(pkId), L = pkts(o), f = (i, k, v, t = "text", ph = "") => `<input type="${t}" value="${esc(v ?? "")}" placeholder="${ph}" onchange="pkSet(${i},'${k}',this.value)" style="min-width:0">`;
  sheetOpen(`<div style="max-width:600px;margin:auto"><b style="font-size:18px">📦 Packing list – ${esc(o.no)}</b><div class="mu">${esc(o.buyer)} · ${esc(o.style || "")} ${esc(o.colour || "")}. One sheet per packet / carton – fill sizes as you pack.</div>
  <div class="card" id="pk_sum" style="margin-top:8px">${pkSum(o)}</div>
  ${L.map((p, i) => `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><b>Packet ${esc(String(p.no || i + 1))}</b><span><button onclick="pkPrint('${o.id}',${i})">🖨️ Print</button> <button class="dg" onclick="pkDel(${i})">×</button></span></div>
   <div class="g2"><label>Date${f(i, "d", p.d, "date")}</label><label>Pkt No.${f(i, "no", p.no)}</label><label>Weight (kg)${f(i, "w", p.w, "number")}</label><label>Issued by${f(i, "by", p.by, "text", "name")}</label></div>
   <table style="margin-top:8px;table-layout:fixed"><tr>${PSZ.map(s => `<th style="text-align:center;padding:4px 2px">${s}</th>`).join("")}<th style="text-align:center">Total</th></tr><tr>${PSZ.map(s => `<td style="padding:2px">${f(i, "q." + s, (p.q || {})[s], "number")}</td>`).join("")}<td style="text-align:center;font-weight:700" class="pk_tot${i}">${pkTot(p) || ""}</td></tr></table>
   <label>Remaining (left after this packet)<input id="pk_left${i}" type="number" value="${esc(p.left ?? "")}" placeholder="${pkLeft(o, i)}" onchange="pkSet(${i},'left',this.value)"></label></div>`).join("")}
  <div class="btns"><button onclick="pkAdd()">➕ Add packet</button><button class="pri" onclick="pkPrint('${o.id}')">🖨️ Print all packing lists</button><button onclick="${o.close ? "$('#ov').hidden=true;render()" : `closeOpen('${o.id}')`}">${o.close ? "Done" : "Close-out record ›"}</button></div></div>`);
}
// close-out sheet gets a packing-list card; completed orders get a button; reminder if a closed order has none
const _rc20 = renderClose;
renderClose = function () { _rc20(); const o = ordr(coId); if (!o) return; const b = document.querySelector("#ov .btns:last-child"); if (b) b.insertAdjacentHTML("beforebegin", `<div class="card"><b>📦 Packing list</b> <span class="mu">${pkts(o).length ? pkSum(o) : "not made yet"}</span><div class="btns"><button class="${pkts(o).length ? "" : "pri"}" onclick="pkOpen('${o.id}')">${pkts(o).length ? "Open packing list" : "Make packing list"}</button>${pkts(o).length ? `<button onclick="pkPrint('${o.id}')">🖨️ Print</button>` : ""}</div></div>`); };
const _vd20 = viewDone;
viewDone = function () { return _vd20().replace(/<button class="[^"]*" onclick="closeOpen\('([^']+)'\)">[^<]*<\/button>/g, (m, id) => { const o = ordr(id); return m + (o ? `<button onclick="pkOpen('${id}')">📦 ${pkts(o).length ? "Packing list ✓" : "Packing list"}</button>` : ""); }); };
const _ex20 = extraTasks;
extraTasks = function () { const t = _ex20(); S.orders.filter(o => isDone(o) && (ddate(o) || o.quoted || "") >= coStart() && !pkts(o).length && o.kind !== "sample").forEach(o => t.push([76, `Packing list for ${o.no} ${o.buyer}: fill sizes per packet and print`, `pkOpen('${o.id}')`, "dispatch"])); return t; };
// completing an order now asks for the packing list too
closeWatch = function () { const o = S.orders.find(x => needsClose(x) && !coSeen[x.id] && (ddate(x) || "") >= daysAgo(1)); if (o && $("#ov").hidden !== false && !document.getElementById("lg")) { coSeen[o.id] = 1; setTimeout(() => { if (confirm(`${o.no} (${o.buyer}) is complete. Make the packing list and close-out record now?`)) (o.kind === "sample" ? closeOpen : pkOpen)(o.id); }, 400); } };
render();
