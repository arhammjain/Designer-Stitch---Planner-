// Round 13: karigar job cards. Daily entry (type, dictate or paste), rate card per karigar per operation × garment,
// cross-check of every JO operation against the cutting count, hisab on the 20th / 5th, payment on the 25th / 10th.

const OPS = [["cut", "Cutting", /\b(cut|cutting|katai|kataai)\b/], ["ol", "Overlock", /\b(ol|over ?lock|overlok|5 ?thread)\b/], ["fl", "Flatlock", /\b(fl|flat ?lock|flatlok|flat)\b/], ["sn", "Single needle", /\b(sn|single ?needle|single|neck ?tape|tape)\b/], ["dh", "Thread cutting", /\b(dh|dhaga|thread ?cut\w*|threading)\b/], ["pp", "Press & pack", /\b(pp|press|pack|packing|iron)\b/], ["oth", "Other work", /\b(other|kaj|button|bartack)\b/]];
const opName = k => (OPS.find(o => o[0] === k) || [, "Work"])[1];
const OPSEQ = ["cut", "ol", "fl", "sn", "dh", "pp"];
const famOf = g => ({ tee: "tee", tank: "tee", crop: "tee", polo: "tee", hood: "hood", zip: "hood", qzip: "hood", sweat: "hood", track: "hood", jacket: "hood", coord: "hood", lower: "lower", jogger: "lower", shorts: "lower", cargo: "lower", shirt: "shirt" }[g] || (GAR[g] && GAR[g].base) || "tee");
const FAMS = [["tee", "T-shirt"], ["hood", "Hoodie / sweatshirt"], ["lower", "Lower / joggers"], ["shirt", "Shirt"]];
function rateStd() { S.rateStd = S.rateStd || { "cut|tee": 5.5, "ol|tee": 7, "fl|tee": 7, "sn|tee": 5, "pp|tee": 7 }; return S.rateStd; }
const rateOf = (e, op, gar) => { const k = (S.emp || []).find(x => x.id === e) || {}, f = famOf(gar), key = op + "|" + f; return +((k.rates || {})[key] ?? rateStd()[key] ?? 0); };
const karigars = () => emps("karigar");
let kTab = "add", kDraft = [], kJo = null;

// ---------- parsing a dictated / pasted line ----------
function joFind(txt) {
  const m = txt.match(/\b(?:jo|so|j\.?o\.?|order)?[\s#-]*(\d{3,5})\b/i); if (!m) return null;
  const n = m[1], cands = S.orders.filter(o => (o.no || "").replace(/\D/g, "") === n);
  return cands.sort((a, b) => isDone(a) - isDone(b))[0] || null;
}
function kParse(line) {
  const L = line.trim(); if (!L) return null; const low = " " + L.toLowerCase() + " ";
  const r = { line: L, d: today(), e: "", op: "", jo: "", pcs: 0, rate: "", smp: /sample|sampling/.test(low), warn: [] };
  if (/\byesterday|kal\b/.test(low)) r.d = iso(new Date(Date.now() - DAY));
  const dm = L.match(/\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?\b/); if (dm) { const y = dm[3] ? (+dm[3] < 100 ? 2000 + +dm[3] : +dm[3]) : new Date().getFullYear(); r.d = `${y}-${String(dm[2]).padStart(2, "0")}-${String(dm[1]).padStart(2, "0")}`; }
  const ks = karigars(); let best = null; ks.forEach(k => { const f = k.name.toLowerCase().split(/\s+/)[0]; if (f && low.includes(" " + f) && (!best || f.length > best.f.length)) best = { k, f }; }); if (best) r.e = best.k.id;
  const op = OPS.find(o => o[2].test(low)); r.op = op ? op[0] : (best && (best.k.ops || [])[0]) || "";
  let rest = L.replace(dm ? dm[0] : "", " ");
  const rm = rest.match(/(?:@|rate|rs\.?|₹)\s*(\d+(?:\.\d+)?)/i); if (rm) { r.rate = +rm[1]; rest = rest.replace(rm[0], " "); }
  const o = joFind(rest); if (o) { r.jo = o.id; rest = rest.replace(new RegExp("(?:jo|so|order)?[\\s#-]*" + o.no.replace(/\D/g, ""), "i"), " "); }
  const nums = (rest.match(/\b\d+\b/g) || []).map(Number).filter(n => n > 0 && n < 100000); if (nums.length) r.pcs = nums[nums.length - 1];
  if (!r.e) r.warn.push("karigar?"); if (!r.op) r.warn.push("operation?"); if (!r.jo) r.warn.push("JO?"); if (!r.pcs) r.warn.push("pieces?");
  if (r.rate === "" && r.e && r.op) r.rate = rateOf(r.e, r.op, r.jo ? ordr(r.jo).gar : "tee") || "";
  return r;
}
function kRead() { kDraft = (document.getElementById("k_txt").value || "").split(/\n|;/).map(kParse).filter(Boolean); render(); }
function kDraftSet(i, f, v) { const r = kDraft[i]; r[f] = ["pcs", "rate"].includes(f) ? +v : v; if (["e", "op", "jo"].includes(f) && r.e && r.op) r.rate = rateOf(r.e, r.op, r.jo ? ordr(r.jo).gar : "tee") || r.rate; r.warn = []; render(); }
function kSaveAll() {
  const ok = kDraft.filter(r => r.e && r.op && r.jo && r.pcs > 0), bad = kDraft.length - ok.length; if (!ok.length) { alert("Nothing complete to save – every row needs karigar, operation, JO and pieces."); return; }
  const miss = ok.filter(r => !(+r.rate > 0)); if (miss.length && !confirm(`${miss.length} row(s) have no rate yet. Save anyway? (set the rate in the Rates tab and it fills in)`)) return;
  S.kw = S.kw || [];
  ok.forEach(r => { const o = ordr(r.jo); S.kw.push({ id: "k" + Date.now() + Math.random().toString(36).slice(2, 5), e: r.e, d: r.d, jo: r.jo, no: o.no, op: r.op, pcs: r.pcs, rate: +r.rate || 0, cl: o.buyer, col: o.colour || "", rem: opName(r.op) + " · " + ((GAR[o.gar] || {}).n || ""), smp: r.smp || o.kind === "sample", by: tn("owner"), at: Date.now() }); });
  const over = [...new Set(ok.map(r => r.jo))].flatMap(j => joCheck(j).filter(x => x.diff > 0).map(x => `${ordr(j).no} ${opName(x.op)}: ${x.got} entered vs ${x.base} cut (+${x.diff})`));
  kDraft = kDraft.filter(r => !ok.includes(r)); save(); render();
  if (over.length) alert("⚠️ More pieces than were cut:\n" + over.join("\n") + "\n\nCheck with the karigars before the hisab.");
  else if (!bad) setTimeout(() => { const e = document.getElementById("k_txt"); if (e) e.value = ""; }, 0);
}
function kAddOne() { const g = i => (document.getElementById(i) || {}).value || ""; kDraft.push({ line: "", d: g("k1_d") || today(), e: g("k1_e"), op: g("k1_o"), jo: g("k1_j"), pcs: +g("k1_p") || 0, rate: +g("k1_r") || "", warn: [] }); const r = kDraft[kDraft.length - 1]; if (!r.rate && r.e && r.op) r.rate = rateOf(r.e, r.op, r.jo ? ordr(r.jo).gar : "tee"); kSaveAll(); }
function kDel(id) { if (!confirm("Delete this entry?")) return; S.kw = S.kw.filter(x => x.id !== id); save(); render(); }

// ---------- cross-check per JO ----------
function joCheck(jo) {
  const o = ordr(jo), base = cutT(o) || +o.qty || 0, E = (S.kw || []).filter(x => x.jo === jo && !x.dup);
  const ops = [...new Set(OPSEQ.filter(op => E.some(x => x.op === op) || ["cut", "ol", "fl", "sn", "pp"].includes(op)).concat(E.map(x => x.op)))];
  return ops.map(op => { const L = E.filter(x => x.op === op), got = L.reduce((a, x) => a + (+x.pcs || 0), 0); return { op, base, got, diff: got - base, who: L.reduce((m, x) => { const n = ((S.emp || []).find(k => k.id === x.e) || {}).name || "?"; m[n] = (m[n] || 0) + x.pcs; return m; }, {}) }; }).filter(x => x.got > 0 || OPSEQ.includes(x.op));
}
function joCheckCard(jo) {
  const o = ordr(jo), C = joCheck(jo), base = C[0] ? C[0].base : o.qty;
  return `<div class="card"><div class="top" style="cursor:default"><div><b>${esc(o.no)}</b> ${esc(o.buyer)} · ${esc(o.style || "")} ${esc(o.colour || "")}<br><span class="mu">${cutT(o) ? "cut " + base : "ordered " + base + " (no cutting count yet)"} · ${(GAR[o.gar] || {}).n || ""}</span></div></div>
  <table style="margin-top:6px"><tr><th>Operation</th><th>Done</th><th>vs ${cutT(o) ? "cut" : "order"}</th><th>Who</th></tr>${C.map(x => `<tr><td>${opName(x.op)}</td><td><b>${x.got || "–"}</b></td><td>${!x.got ? '<span class="mu">not started</span>' : x.diff > 0 ? `<span class="chip rd">+${x.diff} EXCESS</span>` : x.diff < 0 ? `<span class="chip am">${x.diff} pending</span>` : '<span class="chip gn">✓</span>'}</td><td><small>${Object.entries(x.who).map(([n, q]) => `${esc(n)} ${q}`).join(", ")}</small></td></tr>`).join("")}</table></div>`;
}

// ---------- hisab ----------
kwCalc = function (e, p) {
  const L = (S.kw || []).filter(x => x.e === e && perOf(x.d) === p).sort((a, b) => a.d.localeCompare(b.d) || (a.no || "").localeCompare(b.no || ""));
  L.forEach(x => { if (!(+x.rate > 0) && x.jo && x.op) { const r = rateOf(e, x.op, (ordr(x.jo) || {}).gar); if (r) x.rate = r; } });
  const work = L.filter(x => !x.smp), smp = L.filter(x => x.smp), toPay = work.reduce((s, x) => s + x.pcs * x.rate, 0), sm = smp.reduce((s, x) => s + x.pcs * x.rate, 0);
  const adv = (S.kwAdv || []).filter(a => a.e === e && perOf(a.d) === p).reduce((s, a) => s + a.amt, 0);
  const pv = (S.kwPay || {})[e + "|" + prevPer(p)], out = pv ? pv.rem : 0, bal = toPay + out + sm - adv, rec = (S.kwPay || {})[e + "|" + p] || {};
  return { work, smp, toPay, sm, adv, out, bal, paid: rec.paid || 0, rem: bal - (rec.paid || 0), noRate: L.filter(x => !(+x.rate > 0)).length };
};
kwSheet = function (e, p) {
  const k = S.emp.find(x => x.id === e), x = kwCalc(e, p), row = r => `<tr><td>${r.d.slice(8)}/${r.d.slice(5, 7)}</td><td>${esc(r.no || "")}</td><td>${esc(r.cl || "")}</td><td>${esc(r.col || "")}</td><td>${esc(r.op ? opName(r.op) : r.rem || "")}</td><td style="text-align:right">${r.pcs}</td><td style="text-align:right">${r.rate}</td><td style="text-align:right">${(r.pcs * r.rate).toFixed(0)}</td></tr>`;
  const B = "border:1px solid #999;padding:3px 5px";
  return `<div style="page-break-after:always;color:#000;background:#fff;padding:6px;font:11px Arial"><style>.ks td,.ks th{${B};color:#000;background:#fff}</style><div style="display:flex;justify-content:space-between"><div><b style="font-size:15px">${esc(k.name.toUpperCase())}</b> · ${esc(k.desig || "Karigar")}<br>${esc(co().name)}</div><div style="text-align:right">${perLabel(p)}</div></div>
  <table class="ks" style="border-collapse:collapse;width:100%;margin-top:6px"><tr><th>Date</th><th>JO No.</th><th>Client</th><th>Colour</th><th>Operation</th><th>Pcs</th><th>Rate</th><th>Amount</th></tr>${x.work.map(row).join("")}<tr><th colspan="5" style="text-align:right">Work total</th><th style="text-align:right">${x.work.reduce((a, r) => a + r.pcs, 0)}</th><th></th><th style="text-align:right">${x.toPay.toFixed(0)}</th></tr></table>
  ${x.smp.length ? `<b style="display:block;margin-top:6px">SAMPLE</b><table class="ks" style="border-collapse:collapse;width:100%"><tr><th>Date</th><th>JO No.</th><th>Client</th><th>Colour</th><th>Operation</th><th>Pcs</th><th>Rate</th><th>Amount</th></tr>${x.smp.map(row).join("")}</table>` : ""}
  <table class="ks" style="border-collapse:collapse;width:45%;margin-top:8px;margin-left:auto"><tr><td>To pay (work)</td><td style="text-align:right">${x.toPay.toFixed(0)}</td></tr><tr><td>Sample</td><td style="text-align:right">${x.sm.toFixed(0)}</td></tr><tr><td>Outstanding (last period)</td><td style="text-align:right">${x.out.toFixed(0)}</td></tr><tr><td>Less advance</td><td style="text-align:right">${x.adv ? "−" + x.adv.toFixed(0) : 0}</td></tr><tr><th style="text-align:left">BALANCE</th><th style="text-align:right">${x.bal.toFixed(0)}</th></tr><tr><td>PAID</td><td style="text-align:right">${x.paid}</td></tr><tr><td>REMAINING</td><td style="text-align:right">${x.rem.toFixed(0)}</td></tr></table>
  <p style="margin-top:18px">Karigar signature: ____________ &nbsp; Checked by: ____________</p></div>`;
};
function kAdv() { const g = i => document.getElementById(i).value, a = +g("ka_a"); if (!a) return; (S.kwAdv = S.kwAdv || []).push({ e: g("ka_e"), amt: a, d: g("ka_d") || today(), note: g("ka_n") }); save(); render(); }
function kLock(p) { S.kwHis = S.kwHis || {}; S.kwHis[p] = today(); save(); render(); }
function jobCard(e, p) { // blank printable job card for the floor
  const k = S.emp.find(x => x.id === e), ops = (k.ops && k.ops.length ? k.ops : ["ol"]);
  return `<div style="page-break-after:always;color:#000;background:#fff;padding:6px;font:11px Arial"><div style="display:flex;justify-content:space-between"><div><b style="font-size:16px">JOB CARD – ${esc(k.name.toUpperCase())}</b><br>${esc(co().name)} · ${ops.map(opName).join(", ")}</div><div style="text-align:right">${perLabel(p)}<br>Rates: ${ops.map(op => FAMS.map(([f, n]) => { const r = (k.rates || {})[op + "|" + f] ?? rateStd()[op + "|" + f]; return r ? `${n.split(" ")[0]} ₹${r}` : ""; }).filter(Boolean).join(", ")).join(" | ")}</div></div>
  <table style="border-collapse:collapse;width:100%;margin-top:8px">${"<tr>" + ["Date", "JO No.", "Client / style", "Operation", "Pcs", "Supervisor ✓"].map(h => `<th style="border:1px solid #000;padding:5px;color:#000;background:#eee">${h}</th>`).join("") + "</tr>"}${Array.from({ length: 24 }, () => "<tr>" + [0, 0, 0, 0, 0, 0].map(() => `<td style="border:1px solid #000;height:22px;background:#fff"></td>`).join("") + "</tr>").join("")}</table>
  <p style="font-size:10px;margin-top:6px">At the end of the day read each line out to the office: "<i>${esc(k.name.split(" ")[0])} ${opName(ops[0]).toLowerCase()} JO 1032 60</i>" – the app does the hisab.</p></div>`;
}
function kRate(e, key, v) { const k = e ? S.emp.find(x => x.id === e) : null; if (k) { k.rates = k.rates || {}; if (v === "") delete k.rates[key]; else k.rates[key] = +v; } else { if (v === "") delete rateStd()[key]; else rateStd()[key] = +v; } save(); }
function kOps(e, op, on) { const k = S.emp.find(x => x.id === e); k.ops = k.ops || []; if (on && !k.ops.includes(op)) k.ops.push(op); if (!on) k.ops = k.ops.filter(x => x !== op); save(); render(); }

// ---------- the Karigars screen ----------
function karView() {
  const ks = karigars(), td = today(), recentJo = S.orders.filter(o => !isDone(o) || (S.kw || []).some(x => x.jo === o.id && x.d >= daysAgo(20)));
  const T = [["add", "📝 Today's work"], ["chk", "🔍 JO check"], ["his", "💵 Hisab"], ["rates", "🏷️ Rates"]];
  let h = `<div class="tabs">${T.map(([k, l]) => `<button class="${kTab === k ? "on" : ""}" onclick="kTab='${k}';render()">${l}</button>`).join("")}</div>`;
  if (!ks.length) return h + `<div class="card">Add your karigars first (People → Team list → "Karigar – per piece"): cutting master, overlock, flatlock, single needle, press & pack.</div>`;
  const ksel = (id, v) => `<select id="${id}">${ks.map(k => `<option value="${k.id}" ${v === k.id ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select>`, osel = (id, v, oc = "") => `<select id="${id}" ${oc}>${OPS.map(([k, n]) => `<option value="${k}" ${v === k ? "selected" : ""}>${n}</option>`).join("")}</select>`, jsel = (id, v, oc = "") => `<select id="${id}" ${oc}><option value="">– JO –</option>${recentJo.map(o => `<option value="${o.id}" ${v === o.id ? "selected" : ""}>${esc(o.no)} · ${esc(o.buyer)} ${esc(o.colour || "")}</option>`).join("")}</select>`;
  if (kTab === "add") {
    const todayL = (S.kw || []).filter(x => x.d === td).sort((a, b) => b.at - a.at);
    h += `<div class="card"><b>🎙️ Dictate or paste the day's work</b><div class="mu">One line per entry: <b>name · operation · JO · pieces</b>. Tap the 🎤 on your keyboard and speak, or paste lines from WhatsApp / Excel. Examples:<br><i>Ravi overlock 1032 60</i> · <i>Sunil cutting JO-1035 120</i> · <i>Raju flat 1032 50 @6.5</i> · <i>Mohan press pack 1030 80 sample</i></div>
      <textarea id="k_txt" style="min-height:110px" placeholder="Ravi overlock 1032 60&#10;Raju overlock 1032 50"></textarea><div class="btns"><button class="pri" onclick="kRead()">Read lines</button></div></div>`;
    if (kDraft.length) h += `<div class="card"><b>Check before saving (${kDraft.length})</b>${kDraft.map((r, i) => `<div class="st" style="flex-wrap:wrap;gap:6px">${r.line ? `<small style="flex:1 1 100%" class="mu">“${esc(r.line)}”</small>` : ""}
      <select style="flex:1 1 30%" onchange="kDraftSet(${i},'e',this.value)"><option value="">karigar?</option>${ks.map(k => `<option value="${k.id}" ${r.e === k.id ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select>
      <select style="flex:1 1 30%" onchange="kDraftSet(${i},'op',this.value)"><option value="">operation?</option>${OPS.map(([k, n]) => `<option value="${k}" ${r.op === k ? "selected" : ""}>${n}</option>`).join("")}</select>
      <select style="flex:1 1 30%" onchange="kDraftSet(${i},'jo',this.value)"><option value="">JO?</option>${recentJo.map(o => `<option value="${o.id}" ${r.jo === o.id ? "selected" : ""}>${esc(o.no)} ${esc(o.buyer)}</option>`).join("")}</select>
      <label style="flex:1">Pcs<input type="number" value="${r.pcs || ""}" onchange="kDraftSet(${i},'pcs',this.value)"></label><label style="flex:1">Rate<input type="number" step="0.5" value="${r.rate}" onchange="kDraftSet(${i},'rate',this.value)"></label><label style="flex:1">Date<input type="date" value="${r.d}" onchange="kDraftSet(${i},'d',this.value)"></label>
      <button style="align-self:end" onclick="kDraft.splice(${i},1);render()">×</button>${r.e && r.op && r.jo && r.pcs ? `<small style="flex:1 1 100%;color:var(--gn)">✓ ${r.pcs} × ₹${r.rate || "?"} = ₹${(r.pcs * (+r.rate || 0)).toFixed(0)}</small>` : `<small style="flex:1 1 100%;color:var(--rd)">Missing: ${[!r.e && "karigar", !r.op && "operation", !r.jo && "JO", !r.pcs && "pieces"].filter(Boolean).join(", ")}</small>`}</div>`).join("")}
      <div class="btns"><button class="pri" onclick="kSaveAll()">Save all complete rows</button><button onclick="kDraft=[];render()">Clear</button></div></div>`;
    h += `<details class="card"><summary><b>➕ Add one entry by hand</b></summary><div class="g2"><label>Karigar${ksel("k1_e")}</label><label>Operation${osel("k1_o", (ks[0].ops || [])[0])}</label><label>JO${jsel("k1_j", kJo)}</label><label>Pieces<input id="k1_p" type="number"></label><label>Rate (blank = from rate card)<input id="k1_r" type="number" step="0.5"></label><label>Date<input id="k1_d" type="date" value="${td}"></label></div><button class="pri" style="margin-top:8px" onclick="kAddOne()">Save</button></details>`;
    h += `<div class="card"><b>Entered today (${todayL.length})</b>${todayL.map(x => `<div class="st"><div style="flex:1"><b>${esc(((S.emp || []).find(k => k.id === x.e) || {}).name || "?")}</b> · ${esc(opName(x.op))} · ${esc(x.no || "")} · ${x.pcs} pcs × ₹${x.rate} = <b>₹${(x.pcs * x.rate).toFixed(0)}</b>${x.smp ? ' <span class="chip am">sample</span>' : ""}</div><button style="padding:3px 9px" onclick="kDel('${x.id}')">×</button></div>`).join("") || `<div class="mu">Nothing yet today.</div>`}</div>`;
  }
  if (kTab === "chk") {
    const js = [...new Set((S.kw || []).filter(x => x.d >= daysAgo(45) && x.jo).map(x => x.jo))].filter(j => ordr(j));
    const flag = js.filter(j => joCheck(j).some(x => x.diff > 0));
    h += `<div class="card"><b>Pieces by operation vs cutting</b><div class="mu">Every JO's pieces are added up across all karigars for each operation. <span class="chip rd">EXCESS</span> = more written than were cut (someone double-counted). <span class="chip am">pending</span> = still to be done or not written.</div></div>` + (flag.length ? `<div class="card" style="background:var(--rdl)">⚠️ ${flag.length} JO${flag.length > 1 ? "s have" : " has"} more pieces written than cut: ${flag.map(j => esc(ordr(j).no)).join(", ")}</div>` : "") + (js.sort((a, b) => flag.includes(b) - flag.includes(a)).map(joCheckCard).join("") || `<div class="card mu">No job-card entries yet.</div>`);
  }
  if (kTab === "his") {
    const p = kwPer || (new Date().getDate() <= 15 ? prevM(ym(td)) + "-B" : ym(td) + "-A"), ps = [perOf(td), prevPer(perOf(td)), prevPer(prevPer(perOf(td))), prevPer(prevPer(prevPer(perOf(td))))];
    const X = ks.map(k => [k, kwCalc(k.id, p)]), tot = X.reduce((a, [, x]) => a + x.bal, 0), paid = X.reduce((a, [, x]) => a + x.paid, 0), nr = X.reduce((a, [, x]) => a + x.noRate, 0);
    const js = [...new Set((S.kw || []).filter(x => perOf(x.d) === p && x.jo).map(x => x.jo))], flag = js.filter(j => ordr(j) && joCheck(j).some(x => x.diff > 0));
    h += `<div class="card"><label>Period<select onchange="kwPer=this.value;render()">${ps.map(q => `<option value="${q}" ${q === p ? "selected" : ""}>${perLabel(q)}</option>`).join("")}</select></label>
      <div class="tiles"><div class="tile"><b>${inr(tot)}</b><span>total hisab</span></div><div class="tile"><b>${inr(paid)}</b><span>paid</span></div><div class="tile ${tot - paid > 0 ? "warn" : ""}"><b>${inr(tot - paid)}</b><span>remaining</span></div></div>
      ${flag.length ? `<div class="chip rd">⚠️ Excess pieces on ${flag.map(j => esc(ordr(j).no)).join(", ")} – fix in JO check before paying</div>` : ""}${nr ? `<div class="chip am">${nr} entries have no rate – set them in Rates</div>` : ""}
      <div class="btns">${(S.kwHis || {})[p] ? `<span class="chip gn">Hisab locked ${fmt(parse(S.kwHis[p]))}</span>` : `<button class="pri" onclick="kLock('${p}')">✅ Hisab checked – lock it</button>`}<button onclick="sheetOpen(karigars().map(k=>kwSheet(k.id,'${p}')).join(''))">🖨️ All hisab sheets</button><button onclick="sheetOpen(karigars().map(k=>jobCard(k.id,'${p}')).join(''))">🖨️ Blank job cards</button></div></div>
      <div class="card sc"><table><tr><th>Karigar</th><th>Pcs</th><th>Work ₹</th><th>Sample</th><th>Prev.</th><th>Adv.</th><th>Balance</th><th>Paid</th><th>Rem.</th></tr>${X.map(([k, x]) => `<tr><td><a href="#" onclick="sheetOpen(kwSheet('${k.id}','${p}'));return false">${esc(k.name)}</a></td><td>${x.work.concat(x.smp).reduce((a, r) => a + r.pcs, 0)}</td><td>${x.toPay.toFixed(0)}</td><td>${x.sm.toFixed(0)}</td><td>${x.out.toFixed(0)}</td><td>${x.adv}</td><td><b>${x.bal.toFixed(0)}</b></td><td><input type="number" style="width:78px;margin:0;padding:4px" value="${x.paid || ""}" onchange="kwPaid('${k.id}','${p}',this.value)"></td><td>${x.rem.toFixed(0)}</td></tr>`).join("")}</table></div>
      <div class="card"><b>Advance to a karigar</b><div class="g2"><label>Karigar${ksel("ka_e")}</label><label>Amount ₹<input id="ka_a" type="number"></label><label>Date<input id="ka_d" type="date" value="${td}"></label><label>Note<input id="ka_n"></label></div><button style="margin-top:8px" onclick="kAdv()">Save advance</button></div>`;
  }
  if (kTab === "rates") {
    const rs = rateStd(), cell = (e, op, f) => { const k = e ? S.emp.find(x => x.id === e) : null, own = k && (k.rates || {})[op + "|" + f], std = rs[op + "|" + f]; return `<td style="padding:2px"><input type="number" step="0.25" style="width:62px;margin:0;padding:4px" value="${own ?? (e ? "" : std ?? "")}" placeholder="${e && std !== undefined ? std : ""}" onchange="kRate(${e ? `'${e}'` : "null"},'${op}|${f}',this.value)"></td>`; };
    h += `<div class="card"><b>Standard rates (₹ per piece)</b><div class="mu">Used for every karigar unless you set his own rate below.</div><div class="sc"><table><tr><th>Operation</th>${FAMS.map(([, n]) => `<th>${n}</th>`).join("")}</tr>${OPS.filter(o => o[0] !== "oth").map(([op, n]) => `<tr><td>${n}</td>${FAMS.map(([f]) => cell(null, op, f)).join("")}</tr>`).join("")}</table></div></div>`;
    h += ks.map(k => `<details class="card"><summary><b>${esc(k.name)}</b> <span class="mu">${esc((k.ops || []).map(opName).join(", ") || "set operations")}</span></summary><div class="seg">${OPS.map(([op, n]) => `<button class="${(k.ops || []).includes(op) ? "on" : ""}" onclick="kOps('${k.id}','${op}',${!(k.ops || []).includes(op)})">${n}</button>`).join("")}</div>
      <div class="mu" style="margin-top:6px">Own rates (blank = standard rate shown in grey)</div><div class="sc"><table><tr><th></th>${FAMS.map(([, n]) => `<th>${n}</th>`).join("")}</tr>${(k.ops && k.ops.length ? k.ops : OPSEQ).map(op => `<tr><td>${opName(op)}</td>${FAMS.map(([f]) => cell(k.id, op, f)).join("")}</tr>`).join("")}</table></div></details>`).join("");
  }
  return h;
}
const _vpp12 = viewPeople;
viewPeople = function () {
  if (pplTab !== "kar") return _vpp12();
  const keep = pplTab; pplTab = "emp"; let h = _vpp12(); pplTab = keep;
  const k = h.indexOf('<div class="card"><b>Add a person</b>'); h = (k > 0 ? h.slice(0, k) : h).replace(/class="on"( onclick="pplTab='emp')/, 'class=""$1').replace(/class=""( onclick="pplTab='kar')/, 'class="on"$1');
  return h + karView();
};
// HR desk KRA: hisab on time
const _kras12 = kras;
kras = function (r) { const k = _kras12(r); if (r === "hr" && karigars().length) { const p = new Date().getDate() <= 15 ? prevM(ym(today())) + "-B" : ym(today()) + "-A", days = [...new Set((S.kw || []).filter(x => x.d >= MS()).map(x => x.d))].length; k.push(ratio("Karigar hisab locked by the 20th / 5th", (S.kwHis || {})[p] ? 1 : 0, 1, 100)); k.push(ratio("Days with job-card entries (this month)", days, Math.max(1, Math.round((Date.now() - parse(MS())) / DAY * 6 / 7)), 90)); } return k; };
render();
