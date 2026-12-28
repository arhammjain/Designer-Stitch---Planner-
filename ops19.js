// Round 20: (1) close-out record when an order completes – photo of the filled job-order sheet and/or the numbers
// typed in (fabric issued / returned, cut, rejects by stage, dispatched) → fabric consumption, leakage and reject report;
// (2) payment reminders in their own tab on Home, so the main task list stays short.

// ======================================================================
// 1. CLOSE-OUT RECORD
// ======================================================================
const coStart = () => (S.coStart = S.coStart || today());
const needsClose = o => isDone(o) && !o.close && (ddate(o) || o.quoted || "") >= coStart();
let coId = null;
function closeOpen(id) { coId = id; const o = ordr(id); o.closeDraft = o.closeDraft || {}; renderClose(); }
function renderClose() {
  const o = ordr(coId); if (!o) return; const c = o.close || o.closeDraft || {}, cut = cutT(o) || "", sent = dispT(o) || "", ph = o.closePh || [];
  const f = (k, l, ph2 = "", t = "number") => `<label>${l}<input type="${t}" step="0.01" value="${esc(c[k] ?? "")}" placeholder="${ph2}" onchange="closeSet('${k}',this.value)"></label>`;
  sheetOpen(`<div style="max-width:560px;margin:auto"><b style="font-size:18px">📋 Close-out record – ${esc(o.no)}</b><div class="mu">${esc(o.buyer)} · ${esc(o.style || "")} ${esc(o.colour || "")} · ordered ${o.qty} pcs. Attach a photo of the filled job-order sheet, or type the numbers – or both. This feeds the fabric-consumption and leakage report.</div>
  <div class="card" style="margin-top:10px"><b>📷 Photo of the filled JO sheet</b><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">${ph.map((p, i) => `<span style="position:relative"><img src="${esc(p.url)}" style="width:90px;height:90px;object-fit:cover;border-radius:8px"><button onclick="closePhDel(${i})" style="position:absolute;top:-6px;right:-6px;width:22px;height:22px;padding:0;border-radius:50%;background:#e03131;color:#fff;border:2px solid #fff">×</button></span>`).join("")}</div>
   <label style="margin-top:8px"><span class="btn" style="display:inline-block;cursor:pointer">📷 Take / attach photo</span><input type="file" accept="image/*" capture="environment" multiple style="display:none" onchange="closePh(this.files)"></label></div>
  <div class="card"><b>✍️ Numbers from the sheet</b>
   <div class="mu" style="margin-top:4px">Fabric</div><div class="g2">${f("fabIn", "Fabric issued (kg)", o.fqty || "")}${f("fabBack", "Leftover returned to store (kg)")}</div>
   <div class="mu" style="margin-top:8px">Pieces</div><div class="g2">${f("cut", "Pieces cut", cut)}${f("sent", "Pieces dispatched", sent)}${f("rejCut", "Rejects – cutting")}${f("rejPrint", "Rejects – printing")}${f("rejStitch", "Rejects – stitching")}${f("rejQc", "Rejects – QC / finishing")}${f("extra", "Extra / samples kept")}</div>
   ${f("note", "Notes (why any gap)", "e.g. 3 pcs print smudge, 2 pcs short in bundle", "text")}
   <div id="co_calc" style="margin-top:10px">${closeCalcHtml(o, c)}</div></div>
  <div class="btns"><button class="pri" onclick="closeSave()">✅ Save close-out</button><button onclick="$('#ov').hidden=true;render()">Later</button></div></div>`);
}
function closeCalc(o, c) {
  const n = k => +c[k] || 0, cut = n("cut") || cutT(o) || 0, sent = n("sent") || dispT(o) || 0, rej = n("rejCut") + n("rejPrint") + n("rejStitch") + n("rejQc"), used = n("fabIn") - n("fabBack");
  const leak = cut ? cut - sent - rej - n("extra") : null, per = used > 0 && cut ? used / cut : null;
  return { cut, sent, rej, used, leak, per, rejPct: cut ? 100 * rej / cut : null };
}
function closeCalcHtml(o, c) {
  const x = closeCalc(o, c), plan = numOf(o.fqty) && o.qty ? numOf(o.fqty) / o.qty : null;
  return `<table><tr><td>Fabric used</td><td><b>${x.used > 0 ? x.used.toFixed(2) + " kg" : "–"}</b></td></tr><tr><td>Consumption per piece</td><td><b>${x.per ? (x.per * 1000).toFixed(0) + " g/pc" : "–"}</b>${plan && x.per ? ` <small class="mu">(planned ${(plan * 1000).toFixed(0)} g)</small>` : ""}</td></tr>
  <tr><td>Rejects</td><td><b>${x.rej}</b>${x.rejPct !== null ? ` (${x.rejPct.toFixed(1)}%)` : ""}</td></tr><tr><td>Unaccounted pieces (leakage)</td><td><b style="color:${x.leak > 0 ? "var(--rd)" : x.leak < 0 ? "var(--am)" : "var(--gn)"}">${x.leak === null ? "–" : x.leak > 0 ? x.leak + " missing" : x.leak < 0 ? -x.leak + " more than cut?" : "0 ✓"}</b></td></tr></table>`;
}
function closeSet(k, v) { const o = ordr(coId); o.closeDraft = o.closeDraft || {}; o.closeDraft[k] = k === "note" ? v : v === "" ? "" : +v; const el = document.getElementById("co_calc"); if (el) el.innerHTML = closeCalcHtml(o, o.closeDraft); save(); }
async function closePh(fs) { const o = ordr(coId); o.closePh = (o.closePh || []).concat(await upl([...fs])); save(); renderClose(); }
function closePhDel(i) { const o = ordr(coId); o.closePh.splice(i, 1); save(); renderClose(); }
function closeSave() {
  const o = ordr(coId), c = { ...(o.close || {}), ...(o.closeDraft || {}) }, has = (o.closePh || []).length || ["fabIn", "cut", "sent"].some(k => c[k] !== undefined && c[k] !== "");
  if (!has) { alert("Attach a photo of the JO sheet or fill at least fabric issued / pieces cut / dispatched."); return; }
  o.close = { ...c, d: today(), by: (typeof me === "function" && me()) ? me().name : tn("owner") }; delete o.closeDraft; save(); $("#ov").hidden = true; render();
}
// open the prompt the moment an order is completed
let coSeen = {};
function closeWatch() { const o = S.orders.find(x => needsClose(x) && !coSeen[x.id] && (ddate(x) || "") >= daysAgo(1)); if (o && $("#ov").hidden !== false && !document.getElementById("lg")) { coSeen[o.id] = 1; setTimeout(() => { if (confirm(`${o.no} (${o.buyer}) is complete. Record the close-out now – photo of the JO sheet or the fabric & piece counts?`)) closeOpen(o.id); }, 400); } }
const _dn19 = done; done = function (...a) { _dn19(...a); try { closeWatch(); } catch (e) { } };
const _ds19 = dSave; dSave = function (...a) { _ds19(...a); try { closeWatch(); } catch (e) { } };
// buttons on completed orders + task reminder
const _vd19 = viewDone;
viewDone = function () { return _vd19().replace(/<button onclick="sheet\('([^']+)'\)">Job order<\/button>/g, (m, id) => { const o = ordr(id); return m + (o ? `<button class="${o.close ? "" : "pri"}" onclick="closeOpen('${id}')">📋 ${o.close ? "Close-out ✓" : "Close-out record"}</button>` : ""); }); };
const _ex19 = extraTasks;
extraTasks = function () { const t = _ex19(); S.orders.filter(needsClose).forEach(o => t.push([77, `Close-out record for ${o.no} ${o.buyer}: attach the JO sheet photo or enter fabric & piece counts`, `closeOpen('${o.id}')`, "production"])); return t; };
// report: fabric consumption, rejects and leakage (Insights tab)
function closeReport() {
  const L = S.orders.filter(o => o.close).map(o => ({ o, x: closeCalc(o, o.close) }));
  if (!L.length) return `<div class="card"><b>🧵 Fabric consumption & leakage</b><div class="mu">Fills in as orders are closed out (Completed tab → 📋 Close-out record).</div></div>`;
  const fam = {}; L.forEach(({ o, x }) => { const f = famName(o.gar); const a = fam[f] = fam[f] || { n: 0, g: 0, gc: 0, cut: 0, rej: 0, leak: 0 }; a.n++; if (x.per) { a.g += x.per * 1000; a.gc++; } a.cut += x.cut; a.rej += x.rej; a.leak += Math.max(0, x.leak || 0); });
  return `<div class="card"><b>🧵 Fabric consumption, rejects & leakage</b><table style="margin-top:6px"><tr><th>Garment</th><th>Orders</th><th>Avg fabric / pc</th><th>Reject %</th><th>Missing pcs</th></tr>${Object.entries(fam).map(([f, a]) => `<tr><td>${f}</td><td>${a.n}</td><td>${a.gc ? Math.round(a.g / a.gc) + " g" : "–"}</td><td>${a.cut ? (100 * a.rej / a.cut).toFixed(1) + "%" : "–"}</td><td style="color:${a.leak ? "var(--rd)" : "inherit"}">${a.leak}</td></tr>`).join("")}</table>
  <details style="margin-top:6px"><summary class="mu">Per order</summary><table>${L.map(({ o, x }) => `<tr><td>${esc(o.no)} ${esc(o.buyer)}</td><td>${x.per ? Math.round(x.per * 1000) + " g/pc" : "–"}</td><td>${x.rej} rej</td><td>${x.leak ? x.leak + " missing" : "✓"}</td><td><a href="#" onclick="closeOpen('${o.id}');return false">open</a></td></tr>`).join("")}</table></details></div>`;
}
const _vi19 = viewInsights; viewInsights = function () { return _vi19() + closeReport(); };

// ======================================================================
// 2. PAYMENT REMINDERS IN THEIR OWN TAB ON HOME
// ======================================================================
const isPayTask = x => /^Payment pending:|final 20% ₹|Follow up payment for PI|has paid .*convert|^Enter the order value for/.test(x[1] || "");
let homeTab = "tasks";
const _vt19 = viewToday0;
viewToday0 = function () {
  const all = todos(), pay = all.filter(isPayTask), orig = todos;
  const chips = `<div class="tabs" style="margin-top:0"><button class="${homeTab === "tasks" ? "on" : ""}" onclick="homeTab='tasks';render()">✅ Tasks (${all.length - pay.length})</button><button class="${homeTab === "pay" ? "on" : ""}" onclick="homeTab='pay';render()">💰 Payments due (${pay.length})</button></div>`;
  if (homeTab === "pay") return chips + `<div class="card"><b>💰 Payment follow-ups</b> <span class="mu">${inr(payRows().reduce((a, r) => a + r.left, 0))} pending in all</span><div class="btns"><button class="pri" onclick="tab='bill';payF='due';render()">Open payments in Billing</button></div></div>` + pay.map((x, i) => `<div class="card"><div class="top" onclick="${x[2].replace(/"/g, "&quot;")}"><div><span class="chip ${i < 2 ? "rd" : "am"}">${i + 1}</span> ${esc(x[1])}</div><span>›</span></div></div>`).join("") || chips + `<div class="card mu">No payments to chase. 🎉</div>`;
  todos = () => orig().filter(x => !isPayTask(x));
  try { return chips + _vt19(); } finally { todos = orig; }
};
coStart(); render();
