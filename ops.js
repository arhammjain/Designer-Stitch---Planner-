// Operations: billing + delivery challans, attendance + salary, karigar payments,
// tax & compliance calendar, sales follow-ups + meetings, client order updates, team names, friendly home.

// ---------- team names and new desks ----------
ROLES.hr = { t: "HR & Payroll", def: "HR & Payroll", d: "Marks attendance every day, prepares everyone's salary sheet by the 5th and pays karigars on the 5th and 20th." };
TGD.hr = [["att", "Days with attendance marked (%)", 100], ["sal", "Salaries ready by the 5th (%)", 100]];
(function names() {
  team();
  if (!S.namesV2) {
    const N = { sales: "Jordan Belfort", accounts: "Morgan", van: "Van Gogh", marketing: "David", crm: "Trisha", dispatch: "Rogers" };
    for (const r in N) if (S.team[r]) S.team[r].name = N[r];
    S.namesV2 = 1;
  }
  Object.assign(ROLES.sales, { def: "Jordan Belfort" }); Object.assign(ROLES.accounts, { def: "Morgan", d: "Bills every dispatch the same day (invoice, cash or waived), collects 50 / 30 / 20 payments, keeps overdue at zero and files GST, TDS and advance tax on time." });
  Object.assign(ROLES.van, { def: "Van Gogh" }); Object.assign(ROLES.marketing, { def: "David" }); Object.assign(ROLES.crm, { def: "Trisha", d: "Keeps every client informed without being chased: an update at every stage, dispatch details with challan and tracking, feedback after delivery, and calls to quiet clients." });
  team();
})();
const AV = { sales: "🤝", samples: "🧵", crm: "💬", marketing: "📣", accounts: "💰", production: "🏭", dispatch: "🚚", van: "🎨", hr: "🗓️", owner: "⭐" };
const AVC = { sales: "#e8590c", samples: "#c2255c", crm: "#0c8599", marketing: "#7048e8", accounts: "#2b8a3e", production: "#1971c2", dispatch: "#5c940d", van: "#e67700", hr: "#862e9c", owner: "#1a4fa0" };
const avatar = (r, s = 40) => `<span class="av" style="width:${s}px;height:${s}px;background:${AVC[r] || "#555"};font-size:${s * 0.48}px">${AV[r] || "👤"}</span>`;

// ---------- helpers ----------
const inr = n => "₹" + Math.round(+n || 0).toLocaleString("en-IN");
const ym = d => d.slice(0, 7);
const dim = m => { const [y, mo] = m.split("-").map(Number); return new Date(y, mo, 0).getDate(); };
const mName = m => { const [y, mo] = m.split("-").map(Number); return new Date(y, mo - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" }); };
const prevM = m => { const [y, mo] = m.split("-").map(Number); const d = new Date(y, mo - 2, 1); return iso(d).slice(0, 7); };
const nextM = m => { const [y, mo] = m.split("-").map(Number); const d = new Date(y, mo, 1); return iso(d).slice(0, 7); };
const hrs = t => { if (!t) return null; const [h, m] = t.split(":").map(Number); return h + (m || 0) / 60; };
const t12 = t => { if (!t) return ""; let [h, m] = t.split(":").map(Number); const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return h + ":" + String(m).padStart(2, "0") + " " + ap; };
const fy = d => { const x = parse(d), y = x.getMonth() >= 3 ? x.getFullYear() : x.getFullYear() - 1; return String(y).slice(2) + "-" + String(y + 1).slice(2); };
const cli = n => { S.cli = S.cli || {}; return S.cli[n] = S.cli[n] || { ph: "", gstin: "", addr: "", state: "" }; };
const phoneOf = n => ((S.cli || {})[n] || {}).ph || "";
const wa = (ph, text) => `https://wa.me/${(ph || "").replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(text)}`;
function words(n) {
  n = Math.round(n); if (!n) return "Zero";
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"], b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? " " + a[x % 10] : ""), three = x => (x >= 100 ? a[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " : "") : "") + (x % 100 ? two(x % 100) : "");
  let s = ""; const cr = Math.floor(n / 1e7), la = Math.floor(n / 1e5) % 100, th = Math.floor(n / 1000) % 100, rest = n % 1000;
  if (cr) s += three(cr) + " Crore "; if (la) s += two(la) + " Lakh "; if (th) s += two(th) + " Thousand "; if (rest) s += three(rest);
  return s.trim();
}
function sheetOpen(html) { $("#ov").innerHTML = `<div class="np btns" style="margin:0 0 10px"><button class="pri" onclick="window.print()">Print / save as PDF</button><button onclick="$('#ov').hidden=true">Close</button></div>` + html; $("#ov").hidden = false; $("#ov").scrollTop = 0; }
function co() { S.co = S.co || { name: "Designer Stitch", addr: "", gstin: "", state: "", ph: "", email: "", bank: "" }; return S.co; }

// ======================================================================
// 1. DELIVERY CHALLANS + BILLING (every dispatch gets a challan; every challan is billed, cash or waived)
// ======================================================================
function dcNew(x) {
  S.dc = S.dc || []; if (!x.no) S.n.DC = (S.n.DC || 1000) + 1;
  const c = { id: String(Date.now()) + Math.random().toString(36).slice(2, 5), no: "DC-" + S.n.DC, d: today(), st: "open", purpose: "Supply", ...x };
  S.dc.unshift(c); return c;
}
const _dSave = dSave;
dSave = function (id) {
  const o = ordr(id), n = (o.disp || []).length; _dSave(id);
  if ((o.disp || []).length > n) {
    const d = o.disp[o.disp.length - 1], q = sum(d.sz);
    const c = dcNew({ no: d.challan && !(S.dc || []).some(z => z.no === d.challan) ? d.challan : undefined, d: d.d, order: o.no, oid: o.id, buyer: o.buyer, items: [{ desc: [o.code, o.style, o.colour].filter(Boolean).join(" · ") || "Garments", hsn: hsnOf(o), sz: d.sz, qty: q }], courier: d.courier, trk: d.trk, rate: +o.value && o.qty ? Math.round(o.value / o.qty * 100) / 100 : "", purpose: o.kind === "sample" ? "Sample" : "Supply" });
    if (!c.no) c.no = "DC-" + S.n.DC; d.dc = d.challan = c.no;
    upd(o, `🚚 Dispatched today: ${q} pcs. Delivery challan ${c.no}${d.courier ? ", via " + d.courier : ""}${d.trk ? ", tracking " + d.trk : ""}.`, true);
    amsg += ` Delivery challan ${c.no} created – Morgan will bill it.`;
    save(); render();
  }
};
const hsnOf = o => /hood|sweat/i.test((o.style || "") + (o.gar || "")) || o.gar === "hood" ? "6110" : /shirt/.test(o.gar) ? "6105" : /lower|pant|short/i.test((o.style || "") + o.gar) ? "6103" : "6109";
const dcQty = c => c.items.reduce((s, i) => s + (+i.qty || 0), 0);
function dcSheet(no) {
  const c = S.dc.find(x => x.no === no), C = co(), k = cli(c.buyer), szs = [...new Set(c.items.flatMap(i => Object.keys(i.sz || {})))];
  sheetOpen(`<div style="border:2px solid #000;padding:12px;color:#000;background:#fff">
  <div style="display:flex;justify-content:space-between;align-items:flex-start"><div><b style="font-size:20px">${esc(C.name)}</b><br><small>${esc(C.addr).replace(/\n/g, "<br>")}${C.gstin ? "<br>GSTIN: " + esc(C.gstin) : ""}${C.ph ? "<br>Ph: " + esc(C.ph) : ""}</small></div><div style="text-align:right"><b style="font-size:18px">DELIVERY CHALLAN</b><br>No: <b>${c.no}</b><br>Date: ${fmt(parse(c.d))}<br>Purpose: ${esc(c.purpose)}</div></div>
  <table style="margin-top:10px"><tr><td style="width:50%"><small>CONSIGNEE (SHIP TO)</small><br><b>${esc(c.buyer)}</b><br>${esc(k.addr).replace(/\n/g, "<br>")}${k.gstin ? "<br>GSTIN: " + esc(k.gstin) : ""}${k.ph ? "<br>Ph: " + esc(k.ph) : ""}</td><td><small>ORDER / TRANSPORT</small><br>Order: <b>${esc(c.order || "–")}</b><br>Courier / transport: ${esc(c.courier || "–")}<br>LR / tracking: ${esc(c.trk || "–")}<br>Vehicle: ${esc(c.veh || "–")}</td></tr></table>
  <table style="margin-top:8px"><tr><th>#</th><th>Description of goods</th><th>HSN</th>${szs.map(s => `<th>${s}</th>`).join("")}<th>Qty (pcs)</th>${(c.rate || c.items.some(i => +i.rate)) ? "<th>Rate</th><th>Value</th>" : ""}</tr>
  ${c.items.map((i, n) => `<tr><td>${n + 1}</td><td>${esc(i.desc)}</td><td>${esc(i.hsn || "")}</td>${szs.map(s => `<td>${(i.sz || {})[s] || ""}</td>`).join("")}<td><b>${i.qty}</b></td>${(c.rate || c.items.some(x => +x.rate)) ? `<td>${+i.rate || c.rate || ""}</td><td>${inr((+i.rate || +c.rate || 0) * i.qty)}</td>` : ""}</tr>`).join("")}
  <tr><th colspan="${3 + szs.length}" style="text-align:right">TOTAL</th><th>${dcQty(c)}</th>${(c.rate || c.items.some(x => +x.rate)) ? `<th></th><th>${inr(c.items.reduce((a, x) => a + (+x.rate || +c.rate || 0) * x.qty, 0))}</th>` : ""}</tr></table>
  <p style="font-size:12px">Received the above goods in good condition. Count checked against the packing list.${c.note ? "<br>Note: " + esc(c.note) : ""}</p>
  <table style="margin-top:30px"><tr><td style="height:50px;vertical-align:bottom">Receiver's signature & stamp</td><td style="vertical-align:bottom">Dispatched by: ${esc(tn("dispatch"))}</td><td style="vertical-align:bottom">For ${esc(C.name)}<br>Authorised signatory</td></tr></table></div>`);
}
function invSheet(no) {
  const c = S.dc.find(x => x.no === no), b = c.bill, C = co(), k = cli(c.buyer), inter = k.state && C.state && k.state.trim().toLowerCase() !== C.state.trim().toLowerCase();
  const taxable = b.amt, gst = taxable * b.gst / 100, tot = taxable + gst;
  sheetOpen(`<div style="border:2px solid #000;padding:12px;color:#000;background:#fff">
  <div style="display:flex;justify-content:space-between"><div><b style="font-size:20px">${esc(C.name)}</b><br><small>${esc(C.addr).replace(/\n/g, "<br>")}${C.gstin ? "<br>GSTIN: " + esc(C.gstin) : ""}${C.state ? "<br>State: " + esc(C.state) : ""}</small></div><div style="text-align:right"><b style="font-size:18px">TAX INVOICE</b><br>No: <b>${esc(b.inv)}</b><br>Date: ${fmt(parse(b.d))}<br>Against challan ${c.no}</div></div>
  <table style="margin-top:10px"><tr><td><small>BILL TO</small><br><b>${esc(c.buyer)}</b><br>${esc(k.addr).replace(/\n/g, "<br>")}${k.gstin ? "<br>GSTIN: " + esc(k.gstin) : ""}<br>Place of supply: ${esc(k.state || C.state || "")}</td><td><small>ORDER</small><br>${esc(c.order || "–")}<br>Dispatched ${fmt(parse(c.d))}</td></tr></table>
  <table style="margin-top:8px"><tr><th>#</th><th>Description</th><th>HSN</th><th>Qty</th><th>Rate</th><th>Taxable value</th></tr>
  ${c.items.map((i, n) => `<tr><td>${n + 1}</td><td>${esc(i.desc)}</td><td>${esc(i.hsn || "")}</td><td>${i.qty}</td><td>${+i.rate || b.rate}</td><td>${inr(i.qty * (+i.rate || b.rate))}</td></tr>`).join("")}
  <tr><td colspan="5" style="text-align:right">Taxable value</td><td>${inr(taxable)}</td></tr>
  ${inter ? `<tr><td colspan="5" style="text-align:right">IGST ${b.gst}%</td><td>${inr(gst)}</td></tr>` : `<tr><td colspan="5" style="text-align:right">CGST ${b.gst / 2}%</td><td>${inr(gst / 2)}</td></tr><tr><td colspan="5" style="text-align:right">SGST ${b.gst / 2}%</td><td>${inr(gst / 2)}</td></tr>`}
  <tr><th colspan="5" style="text-align:right">INVOICE TOTAL</th><th>${inr(tot)}</th></tr></table>
  <p><b>Rupees ${words(tot)} only</b></p>${C.bank ? `<p style="font-size:12px">Bank: ${esc(C.bank).replace(/\n/g, "<br>")}</p>` : ""}
  <table style="margin-top:30px"><tr><td style="height:50px;vertical-align:bottom">Customer's signature</td><td style="vertical-align:bottom;text-align:right">For ${esc(C.name)}<br>Authorised signatory</td></tr></table></div>`);
}
function dcAct(no, how) {
  const c = S.dc.find(x => x.no === no), g = i => (document.getElementById(i + no) || {}).value || "";
  if (how === "bill") {
    const rate = +g("br_"), gst = +g("bg_");
    if (!rate) { alert("Enter the rate per piece."); return; }
    S.n.INV = (S.n.INV || 0) + 1;
    c.bill = { how: "bill", inv: g("bi_") || `DS/${fy(today())}/${String(S.n.INV).padStart(3, "0")}`, rate, gst, amt: (c.items.some(i => +i.rate) && +rate === +c.rate) ? c.items.reduce((t, i) => t + (+i.rate || rate) * i.qty, 0) : rate * dcQty(c), d: today() };
    c.st = "billed"; if (k => 1) cli(c.buyer).gstin = g("bgst_") || cli(c.buyer).gstin;
  } else if (how === "cash") {
    const a = +g("bc_"); if (!a) { alert("Enter the cash amount received."); return; }
    c.bill = { how: "cash", amt: a, d: today(), note: g("bcn_") }; c.st = "cash";
  } else if (how === "waive") {
    const r = g("bw_").trim(); if (!r) { alert("Write why this is waived (free sample, replacement, own use…)."); return; }
    c.bill = { how: "waive", reason: r, d: today() }; c.st = "waived";
  } else if (how === "reopen") { delete c.bill; c.st = "open"; }
  save(); render();
}
function dcManual() {
  const g = i => document.getElementById(i).value.trim(), b = g("mc_b"), q = +g("mc_q");
  if (!b || !q) { alert("Enter the party and the quantity."); return; }
  dcNew({ buyer: b, order: g("mc_o"), items: [{ desc: g("mc_d") || "Goods", hsn: g("mc_h"), sz: {}, qty: q }], courier: g("mc_c"), purpose: g("mc_p"), note: g("mc_n") });
  save(); render();
}
let billF = "open";
function viewBill() {
  const L = S.dc || [], ms = MS(), op = L.filter(c => c.st === "open");
  const bm = L.filter(c => c.st === "billed" && c.bill.d >= ms), cm = L.filter(c => c.st === "cash" && c.bill.d >= ms);
  let h = `<div class="hero" style="--h1:#2b8a3e;--h2:#5c940d">${avatar("accounts", 46)}<div><b>${esc(tn("accounts"))}'s billing desk</b><br><span>Every dispatch makes a delivery challan. Each challan must be billed, paid in cash or waived – nothing leaves unbilled.</span></div></div>
  <div class="tiles"><div class="tile ${op.length ? "warn" : ""}" onclick="billF='open';render()"><b>${op.length}</b><span>to bill</span></div><div class="tile"><b>${inr(bm.reduce((s, c) => s + c.bill.amt * (1 + c.bill.gst / 100), 0))}</b><span>billed this month</span></div><div class="tile"><b>${inr(cm.reduce((s, c) => s + c.bill.amt, 0))}</b><span>cash this month</span></div><div class="tile" onclick="billF='waived';render()"><b>${L.filter(c => c.st === "waived").length}</b><span>waived</span></div></div>
  <div class="tabs">${[["open", "To bill"], ["billed", "Billed"], ["cash", "Cash"], ["waived", "Waived"], ["all", "All"]].map(([k, l]) => `<button class="${billF === k ? "on" : ""}" onclick="billF='${k}';render()">${l}</button>`).join("")}</div>`;
  const show = L.filter(c => billF === "all" || c.st === billF);
  h += show.length ? show.map(c => dcCard(c)).join("") : `<div class="card mu">${billF === "open" ? "🎉 Nothing waiting to be billed." : "Nothing here yet."}</div>`;
  h += `<details class="card"><summary><b>➕ Make a challan by hand</b> <span class="mu">(samples, job-work returns, parts sent out)</span></summary><div class="g2"><label>Party<input id="mc_b" list="mc_bl"><datalist id="mc_bl">${clientList().map(c => `<option value="${esc(c)}">`).join("")}</datalist></label><label>Order no. (optional)<input id="mc_o" list="vn_ol2"><datalist id="vn_ol2">${S.orders.map(o => `<option value="${esc(o.no)}">`).join("")}</datalist></label><label>Description<input id="mc_d" placeholder="Printed panels, 200 fronts"></label><label>Quantity<input id="mc_q" type="number"></label><label>HSN / SAC<input id="mc_h" placeholder="6109 / 9988"></label><label>Purpose<select id="mc_p"><option>Supply</option><option>Job work</option><option>Job work return</option><option>Sample</option><option>Approval</option><option>Replacement</option></select></label><label>Courier / transport<input id="mc_c"></label><label>Note<input id="mc_n"></label></div><button class="pri" style="margin-top:8px" onclick="dcManual()">Create challan</button></details>
  <details class="card"><summary><b>🏢 Company details for challans and invoices</b></summary><div class="g2">${[["name", "Business name"], ["gstin", "GSTIN"], ["state", "State"], ["ph", "Phone"], ["email", "Email"]].map(([k, l]) => `<label>${l}<input value="${esc(co()[k])}" onchange="co()['${k}']=this.value;save()"></label>`).join("")}</div><label>Address<textarea onchange="co().addr=this.value;save()">${esc(co().addr)}</textarea></label><label>Bank details (printed on invoices)<textarea onchange="co().bank=this.value;save()">${esc(co().bank)}</textarea></label></details>`;
  return h;
}
function dcCard(c) {
  const age = Math.round((Date.now() - parse(c.d)) / DAY), k = cli(c.buyer), b = c.bill;
  const chip = c.st === "open" ? `<span class="chip ${age > 2 ? "rd" : "am"}">to bill · ${age}d</span>` : c.st === "billed" ? `<span class="chip gn">billed ${esc(b.inv)}</span>` : c.st === "cash" ? `<span class="chip gn">cash ${inr(b.amt)}</span>` : `<span class="chip ac">waived</span>`;
  let h = `<div class="card"><div class="top" style="cursor:default"><div><b>${c.no}</b> · ${esc(c.buyer)}<br><span class="mu">${fmt(parse(c.d))} · ${dcQty(c)} pcs · ${esc(c.order || c.purpose)}${c.trk ? " · " + esc(c.trk) : ""}</span></div>${chip}</div>`;
  if (c.st === "open") h += `<div class="g2" style="margin-top:6px"><label>Rate per piece (₹)<input id="br_${c.no}" type="number" value="${esc(c.rate || "")}"></label><label>GST %<select id="bg_${c.no}">${[5, 12, 18, 0].map(x => `<option ${x === 5 ? "selected" : ""}>${x}</option>`).join("")}</select></label><label>Invoice no. (blank = auto)<input id="bi_${c.no}" placeholder="DS/${fy(today())}/…"></label><label>Buyer GSTIN<input id="bgst_${c.no}" value="${esc(k.gstin)}"></label></div>
    <div class="btns"><button class="pri" onclick="dcAct('${c.no}','bill')">🧾 Bill it</button></div>
    <div class="g2"><label>Cash received (₹)<input id="bc_${c.no}" type="number"></label><label>Cash note<input id="bcn_${c.no}" placeholder="received by"></label></div><div class="btns"><button onclick="dcAct('${c.no}','cash')">💵 Paid in cash</button></div>
    <label>Waive reason<input id="bw_${c.no}" placeholder="free sample / replacement / own brand"></label><div class="btns"><button onclick="dcAct('${c.no}','waive')">🚫 Waive off</button></div>`;
  else h += `<div class="mu" style="margin-top:4px">${b.how === "bill" ? `${b.rate} × ${dcQty(c)} = ${inr(b.amt)} + GST ${b.gst}% = <b>${inr(b.amt * (1 + b.gst / 100))}</b>` : b.how === "cash" ? `Cash ${inr(b.amt)} on ${fmt(parse(b.d))} ${esc(b.note || "")}` : "Waived: " + esc(b.reason)}</div>`;
  h += `<div class="btns"><button onclick="dcSheet('${c.no}')">📄 Challan</button>${c.st === "billed" ? `<button onclick="invSheet('${c.no}')">🧾 Invoice</button>` : ""}${c.st !== "open" ? `<button onclick="dcAct('${c.no}','reopen')">Undo</button>` : ""}${phoneOf(c.buyer) ? `<a class="btn" href="${wa(phoneOf(c.buyer), `Hi ${c.buyer}, sharing delivery challan ${c.no} dated ${fmt(parse(c.d))} for ${dcQty(c)} pcs${c.order ? " (order " + c.order + ")" : ""}${c.trk ? ", tracking " + c.trk : ""}.${c.st === "billed" ? " Invoice " + b.inv + " for " + inr(b.amt * (1 + b.gst / 100)) + "." : ""} – ${co().name}`)}" target="_blank">WhatsApp</a>` : ""}</div></div>`;
  return h;
}

// ======================================================================
// 2. PEOPLE: employees, attendance, salary (5th), karigars (5th and 20th)
// ======================================================================
const emps = (t) => (S.emp || []).filter(e => e.on !== false && (!t || e.type === t));
let pplTab = "att", attDay = null, salM = null, kwEmp = null, kwPer = null;
function empAdd() {
  const g = i => document.getElementById(i).value.trim(), n = g("em_n"); if (!n) return;
  S.emp = S.emp || []; S.emp.push({ id: "e" + Date.now(), name: n, desig: g("em_d"), type: g("em_t"), sal: +g("em_s") || 0, ph: g("em_p"), start: today(), on: true });
  save(); render();
}
function empSet(id, k, v) { const e = S.emp.find(x => x.id === id); e[k] = k === "sal" || k === "ot" ? +v || 0 : v; save(); render(); }
const att = d => { S.att = S.att || {}; return S.att[d] = S.att[d] || {}; };
function attSet(d, id, k, v) { const a = att(d); a[id] = a[id] || { st: "P", in: "10:00", out: "19:00" }; a[id][k] = v; if (k === "st" && v !== "P" && v !== "SW") { } save(); render(); }
function attAll(d, st) { emps("staff").forEach(e => { const a = att(d); a[e.id] = a[e.id] || { in: "10:00", out: "19:00" }; a[e.id].st = st; }); save(); render(); }
function dayCalc(r, shift = 9) {
  if (!r) return { st: "", h: 0, ot: 0, night: 0 };
  if (r.st !== "P" && r.st !== "HD") return { st: r.st, h: 0, ot: 0, night: 0 };
  const i = hrs(r.in), o0 = hrs(r.out); if (i === null || o0 === null) return { st: r.st, h: 0, ot: 0, night: 0 };
  const o = o0 < i ? o0 + 24 : o0, h = Math.round((o - i) * 10) / 10;
  return { st: r.st, h, ot: Math.max(0, Math.round(o - i - shift)), night: o >= 23.5 ? 1 : 0 };
}
function salCalc(e, m) {
  const D = dim(m), day = e.sal / D, hour = e.ot || day / 9, rows = [];
  let ab = 0, hd = 0, sw = 0, ni = 0, ot = 0, wh = 0, miss = 0;
  for (let k = 1; k <= D; k++) {
    const d = m + "-" + String(k).padStart(2, "0"), r = ((S.att || {})[d] || {})[e.id], c = dayCalc(r);
    const isSun = parse(d).getDay() === 0;
    if (!r && d <= today() && !isSun) miss++;
    if (r && r.st === "A") ab++; if (r && r.st === "HD") hd++; if (r && r.st === "SW") sw++;
    ni += c.night; ot += c.ot; wh += c.h; rows.push({ d, r, c, isSun });
  }
  const pd = D - ab - hd / 2, adv = (e.adv || []).filter(a => ym(a.d) === m).reduce((s, a) => s + a.amt, 0);
  const prev = (S.salPay || {})[prevM(m) + "|" + e.id], out = prev ? prev.bal : (e.open || 0);
  const pay = { pd: pd * day, ni: ni * day, sw: sw * day, ot: ot * hour }, earned = pay.pd + pay.ni + pay.sw + pay.ot;
  const due = Math.round(earned - adv + out), rec = (S.salPay || {})[m + "|" + e.id] || {};
  return { D, day, hour, rows, ab, hd, sw, ni, ot, wh, miss, pd, pay, earned: Math.round(earned), adv, out, due, paid: rec.paid || 0, bal: due - (rec.paid || 0) };
}
function salPaid(m, id, v) { S.salPay = S.salPay || {}; const x = salCalc(S.emp.find(e => e.id === id), m); S.salPay[m + "|" + id] = { paid: +v || 0, d: today(), bal: x.due - (+v || 0) }; save(); render(); }
function advAdd() { const g = i => document.getElementById(i).value, e = S.emp.find(x => x.id === g("ad_e")), a = +g("ad_a"); if (!e || !a) return; (e.adv = e.adv || []).push({ d: g("ad_d") || today(), amt: a, note: g("ad_n") }); save(); render(); }
function salSheet(id, m) {
  const e = S.emp.find(x => x.id === id), x = salCalc(e, m), lab = { A: "ABSENT", H: "HOLIDAY", HD: "HALF DAY", SW: "SUNDAY – O/T" };
  return `<div style="page-break-after:always;color:#000;background:#fff;padding:6px"><h2 style="text-align:center;text-decoration:underline;font-style:italic;margin:4px">${esc(co().name.toUpperCase())}</h2>
  <p><b>NAME:</b> ${esc(e.name.toUpperCase())} &nbsp; <b>DESIGNATION:</b> ${esc((e.desig || "").toUpperCase())} &nbsp; <b>MONTH:</b> ${mName(m).toUpperCase()}<br><b>DAY SHIFT</b> 10AM to 7PM &nbsp; <b>NIGHT SHIFT</b> 6PM to 01AM</p>
  <table><tr><th>DATE</th><th>IN TIME</th><th>OUT TIME</th><th>WORKING HRS</th><th>OVERTIME</th><th>REMARK</th></tr>
  ${x.rows.map(({ d, r, c, isSun }) => { const dd = d.slice(8) + "." + d.slice(5, 7) + "." + d.slice(0, 4); if (r && (r.st === "P" || r.st === "HD")) return `<tr><td>${dd}</td><td>${t12(r.in)}</td><td>${t12(r.out)}</td><td>${c.h.toFixed(1)}</td><td>${c.ot}</td><td>${c.night ? "NIGHT" : r.st === "HD" ? "HALF DAY" : ""}</td></tr>`; if (r && r.st === "SW") return `<tr style="background:#c6e0b4"><td>${dd}</td><td>${t12(r.in)}</td><td>${t12(r.out)}</td><td></td><td></td><td>O/T</td></tr>`; const t = r ? lab[r.st] : isSun ? "SUNDAY" : ""; return `<tr${isSun && !r ? ' style="background:#c6e0b4"' : ""}><td>${dd}</td><td colspan="2" style="text-align:center;color:${r && r.st === "A" ? "#c00" : r && r.st === "H" ? "#c00" : "#000"}">${t}</td><td></td><td></td><td></td></tr>`; }).join("")}
  <tr><th>TOTAL</th><th></th><th></th><th>${Math.round(x.wh)}</th><th>${x.ot}</th><th></th></tr></table>
  <table style="margin-top:10px;width:60%"><tr><th></th><th>Month</th><th>Day</th><th>Hour</th></tr><tr><td><b>Fixed Salary</b></td><td>${e.sal}</td><td>${Math.round(x.day)}</td><td>${Math.round(x.hour)}</td></tr><tr><td style="color:#c00">Absent</td><td>${x.ab + x.hd / 2}</td><td></td><td></td></tr>
  <tr><td>Payable Days</td><td>${x.pd}</td><td>${Math.round(x.pay.pd)}</td><td></td></tr><tr><td>Night</td><td>${x.ni}</td><td>${Math.round(x.pay.ni)}</td><td></td></tr><tr><td>Sunday</td><td>${x.sw}</td><td>${Math.round(x.pay.sw)}</td><td></td></tr><tr><td>OT</td><td>${x.ot}</td><td>${Math.round(x.pay.ot)}</td><td></td></tr>
  <tr><td><b>${mName(m).toUpperCase()} Salary</b></td><td>Rs</td><td><b>${x.earned}</b></td><td></td></tr><tr><td>Advance</td><td>Rs</td><td>${x.adv}</td><td></td></tr><tr><td>Outstanding</td><td>Rs</td><td>${Math.round(x.out)}</td><td></td></tr>
  <tr><td style="color:#c00"><b>Balance to Pay</b></td><td>Rs</td><td style="color:#c00"><b>${x.due}</b></td><td></td></tr><tr><td>PAID</td><td></td><td>${x.paid}</td><td></td></tr><tr><td>BALANCE</td><td></td><td>${x.bal}</td><td></td></tr></table><p style="margin-top:20px">Employee signature: __________ &nbsp; Authorised: __________</p></div>`;
}
// karigars: half-month periods, paid on the 20th (1–15) and the 5th (16–end)
const perOf = d => ym(d) + (+d.slice(8) <= 15 ? "-A" : "-B");
const perLabel = p => { const m = p.slice(0, 7), a = p.endsWith("A"); return `${a ? "1–15" : "16–" + dim(m)} ${mName(m)} · hisab ${a ? "20" : "5"}, pay ${a ? "25 " + mName(m) : "10 " + mName(nextM(m))}`; };
const prevPer = p => p.endsWith("B") ? p.slice(0, 7) + "-A" : prevM(p.slice(0, 7)) + "-B";
function kwAdd() {
  const g = i => document.getElementById(i).value.trim(), pcs = +g("kw_p"), rate = +g("kw_r"); if (!kwEmp || !pcs) { alert("Pick the karigar and enter pieces."); return; }
  S.kw = S.kw || []; S.kw.push({ id: "k" + Date.now(), e: kwEmp, d: g("kw_d") || today(), cl: g("kw_c"), col: g("kw_o"), pcs, rate, rem: g("kw_m"), rej: g("kw_j"), smp: document.getElementById("kw_s").checked });
  S.kwRate = S.kwRate || {}; S.kwRate[kwEmp + "|" + (g("kw_m") || "TSHIRT").toUpperCase()] = rate; save(); render();
}
function kwDel(id) { S.kw = S.kw.filter(x => x.id !== id); save(); render(); }
function kwCalc(e, p) {
  const L = (S.kw || []).filter(x => x.e === e && perOf(x.d) === p).sort((a, b) => a.d.localeCompare(b.d));
  const work = L.filter(x => !x.smp), smp = L.filter(x => x.smp), toPay = work.reduce((s, x) => s + x.pcs * x.rate, 0), sm = smp.reduce((s, x) => s + x.pcs * x.rate, 0);
  const pv = (S.kwPay || {})[e + "|" + prevPer(p)], out = pv ? pv.rem : 0, bal = toPay + out + sm, rec = (S.kwPay || {})[e + "|" + p] || {};
  return { work, smp, toPay, sm, out, bal, paid: rec.paid || 0, rem: bal - (rec.paid || 0) };
}
function kwPaid(e, p, v) { S.kwPay = S.kwPay || {}; const x = kwCalc(e, p); S.kwPay[e + "|" + p] = { paid: +v || 0, d: today(), rem: x.bal - (+v || 0) }; save(); render(); }
function kwSheet(e, p) {
  const k = S.emp.find(x => x.id === e), x = kwCalc(e, p), row = r => `<tr><td>${fmt(parse(r.d))}</td><td>${esc(r.cl)}</td><td>${esc(r.col)}</td><td>${r.pcs}</td><td>${r.rate}</td><td>${r.pcs * r.rate}</td><td>${esc(r.rem)}</td><td>${esc(r.rej || "")}</td></tr>`;
  return `<div style="page-break-after:always;color:#000;background:#fff;padding:6px"><h3 style="margin:4px 0">${esc(co().name)} – ${esc(k.name.toUpperCase())} (karigar)</h3><div>${perLabel(p)}</div>
  <table style="margin-top:6px"><tr><th>DATE</th><th>CLIENT NAME</th><th>COLOUR</th><th>PCS</th><th>RATE</th><th>AMOUNT</th><th>REMARKS</th><th>REJECT</th></tr>${x.work.map(row).join("")}</table>
  ${x.smp.length ? `<b style="display:block;margin-top:8px">SAMPLE</b><table><tr><th>DATE</th><th>CLIENT NAME</th><th>COLOUR</th><th>PCS</th><th>RATE</th><th>AMOUNT</th><th>REMARKS</th><th></th></tr>${x.smp.map(row).join("")}<tr><th colspan="5" style="text-align:right">TOTAL</th><th>${x.sm}</th><th colspan="2"></th></tr></table>` : ""}
  <table style="margin-top:8px;width:50%"><tr><td>TO PAY</td><td><b>${x.toPay}</b></td></tr><tr><td>Outstanding</td><td>${x.out}</td></tr><tr><td>Sample</td><td>${x.sm}</td></tr><tr><td><b>BALANCE</b></td><td><b>${x.bal}</b></td></tr><tr><td>PAID</td><td>${x.paid}</td></tr><tr><td>REMAINING</td><td>${x.rem}</td></tr></table><p style="margin-top:20px">Karigar signature: __________</p></div>`;
}
function viewPeople() {
  const T = [["att", "📅 Attendance"], ["sal", "💵 Salaries"], ["kar", "🧵 Karigars"], ["emp", "👥 Team list"]];
  let h = `<div class="hero" style="--h1:#862e9c;--h2:#c2255c">${avatar("hr", 46)}<div><b>${esc(tn("hr"))}</b><br><span>Attendance every day · salaries ready on the 5th · karigar hisab on the 20th &amp; 5th, paid on the 25th &amp; 10th.</span></div></div><div class="tabs">${T.map(([k, l]) => `<button class="${pplTab === k ? "on" : ""}" onclick="pplTab='${k}';render()">${l}</button>`).join("")}</div>`;
  if (!(S.emp || []).length && pplTab !== "emp") return h + `<div class="card">👋 Add your team first – staff on monthly salary and karigars paid per piece.<div class="btns"><button class="pri" onclick="pplTab='emp';render()">Add people</button></div></div>`;
  if (pplTab === "emp") {
    h += `<div class="card"><b>Add a person</b><div class="g2"><label>Name<input id="em_n"></label><label>Designation<input id="em_d" placeholder="Helper, Cutting master, Tailor"></label><label>Paid as<select id="em_t"><option value="staff">Monthly salary (attendance)</option><option value="karigar">Karigar – per piece</option></select></label><label>Monthly salary ₹ (staff)<input id="em_s" type="number"></label><label>Phone<input id="em_p" type="tel"></label></div><button class="pri" style="margin-top:8px" onclick="empAdd()">Add</button></div>`;
    h += (S.emp || []).map(e => `<div class="card"><div class="top" style="cursor:default"><div><b>${esc(e.name)}</b> <span class="chip ${e.type === "staff" ? "ac" : "am"}">${e.type === "staff" ? "salary" : "karigar"}</span>${e.on === false ? ' <span class="chip rd">left</span>' : ""}<br><span class="mu">${esc(e.desig || "")} ${esc(e.ph || "")}</span></div></div>${e.type === "staff" ? `<div class="g2"><label>Monthly salary ₹<input type="number" value="${e.sal}" onchange="empSet('${e.id}','sal',this.value)"></label><label>OT rate per hour ₹ (blank = day ÷ 9)<input type="number" value="${e.ot || ""}" onchange="empSet('${e.id}','ot',this.value)"></label><label>Opening outstanding ₹ (owed to them)<input type="number" value="${e.open || ""}" onchange="empSet('${e.id}','open',+this.value||0)"></label></div>` : ""}<div class="btns"><button onclick="empSet('${e.id}','on',${e.on === false})">${e.on === false ? "Re-join" : "Mark as left"}</button></div></div>`).join("");
  }
  if (pplTab === "att") {
    const d = attDay || today(), a = att(d), st = emps("staff"), done = st.filter(e => a[e.id]).length, isSun = parse(d).getDay() === 0;
    h += `<div class="card"><div class="g2"><label>Date<input type="date" value="${d}" onchange="attDay=this.value;render()"></label><div><div class="mu" style="margin-top:22px">${done} of ${st.length} marked${isSun ? " · Sunday" : ""}</div></div></div><div class="btns"><button class="pri" onclick="attAll('${d}','P')">✅ Everyone present</button><button onclick="attAll('${d}','H')">🎉 Holiday for all</button></div></div>`;
    const SB = [["P", "Present"], ["A", "Absent"], ["HD", "½ day"], ["SW", "Sunday O/T"], ["H", "Holiday"]];
    h += st.map(e => { const r = a[e.id], c = dayCalc(r); return `<div class="card"><div class="top" style="cursor:default"><div><b>${esc(e.name)}</b><br><span class="mu">${esc(e.desig || "")}</span></div>${r ? `<span class="chip ${r.st === "A" ? "rd" : "gn"}">${r.st === "P" ? c.h + "h" + (c.ot ? " · OT " + c.ot : "") + (c.night ? " · night" : "") : SB.find(s => s[0] === r.st)[1]}</span>` : `<span class="chip am">not marked</span>`}</div>
      <div class="seg">${SB.map(([k, l]) => `<button class="${r && r.st === k ? "on" : ""}" onclick="attSet('${d}','${e.id}','st','${k}')">${l}</button>`).join("")}</div>
      ${r && ["P", "HD", "SW"].includes(r.st) ? `<div class="g2"><label>In<input type="time" value="${r.in || "10:00"}" onchange="attSet('${d}','${e.id}','in',this.value)"></label><label>Out<input type="time" value="${r.out || "19:00"}" onchange="attSet('${d}','${e.id}','out',this.value)"></label></div>` : ""}</div>`; }).join("");
  }
  if (pplTab === "sal") {
    const m = salM || (new Date().getDate() <= 10 ? prevM(ym(today())) : ym(today())), st = emps("staff"), X = st.map(e => [e, salCalc(e, m)]);
    const tot = X.reduce((s, [, x]) => s + x.due, 0), paid = X.reduce((s, [, x]) => s + x.paid, 0);
    h += `<div class="card"><div class="g2"><label>Month<input type="month" value="${m}" onchange="salM=this.value;render()"></label><div class="mu" style="margin-top:22px">Ready on the 5th of ${mName(nextM(m))}</div></div>
      <div class="tiles"><div class="tile"><b>${inr(tot)}</b><span>to pay</span></div><div class="tile"><b>${inr(paid)}</b><span>paid</span></div><div class="tile ${tot - paid > 0 ? "warn" : ""}"><b>${inr(tot - paid)}</b><span>balance</span></div></div>
      <div class="btns"><button class="pri" onclick="sheetOpen(emps('staff').map(e=>salSheet(e.id,'${m}')).join(''))">🖨️ All salary sheets</button></div></div>`;
    h += `<div class="card sc"><table><tr><th>Name</th><th>Days</th><th>OT</th><th>Night</th><th>Sun</th><th>Salary</th><th>Adv.</th><th>Prev.</th><th>To pay</th><th>Paid</th><th>Bal.</th></tr>${X.map(([e, x]) => `<tr><td><a href="#" onclick="sheetOpen(salSheet('${e.id}','${m}'));return false">${esc(e.name)}</a>${x.miss ? ` <span class="chip am">${x.miss} days not marked</span>` : ""}</td><td>${x.pd}</td><td>${x.ot}</td><td>${x.ni}</td><td>${x.sw}</td><td>${x.earned}</td><td>${x.adv}</td><td>${Math.round(x.out)}</td><td><b>${x.due}</b></td><td><input type="number" style="width:80px;margin:0;padding:4px" value="${x.paid || ""}" onchange="salPaid('${m}','${e.id}',this.value)"></td><td>${x.bal}</td></tr>`).join("")}</table></div>
      <div class="card"><b>Record an advance</b><div class="g2"><label>Person<select id="ad_e">${st.map(e => `<option value="${e.id}">${esc(e.name)}</option>`).join("")}</select></label><label>Amount ₹<input id="ad_a" type="number"></label><label>Date<input id="ad_d" type="date" value="${today()}"></label><label>Note<input id="ad_n"></label></div><button style="margin-top:8px" onclick="advAdd()">Save advance</button></div>`;
  }
  if (pplTab === "kar") {
    const ks = emps("karigar"); if (!ks.length) return h + `<div class="card">No karigars yet. Add them in Team list as "Karigar – per piece".</div>`;
    kwEmp = kwEmp && ks.find(k => k.id === kwEmp) ? kwEmp : ks[0].id;
    const p = kwPer || perOf(today()), x = kwCalc(kwEmp, p), ps = [perOf(today()), prevPer(perOf(today())), prevPer(prevPer(perOf(today())))];
    h += `<div class="card"><div class="tabs" style="margin:0">${ks.map(k => `<button class="${kwEmp === k.id ? "on" : ""}" onclick="kwEmp='${k.id}';render()">${esc(k.name)}</button>`).join("")}</div><label>Period<select onchange="kwPer=this.value;render()">${ps.map(q => `<option value="${q}" ${q === p ? "selected" : ""}>${perLabel(q)}</option>`).join("")}</select></label>
      <div class="tiles"><div class="tile"><b>${inr(x.toPay)}</b><span>work</span></div><div class="tile"><b>${inr(x.sm)}</b><span>samples</span></div><div class="tile"><b>${inr(x.out)}</b><span>outstanding</span></div><div class="tile ${x.rem > 0 ? "warn" : ""}"><b>${inr(x.rem)}</b><span>remaining</span></div></div>
      <div class="g2"><label>Paid ₹<input type="number" value="${x.paid || ""}" onchange="kwPaid('${kwEmp}','${p}',this.value)"></label><div><button style="margin-top:20px" onclick="sheetOpen(kwSheet('${kwEmp}','${p}'))">🖨️ Sheet</button> <button style="margin-top:20px" onclick="sheetOpen(emps('karigar').map(k=>kwSheet(k.id,'${p}')).join(''))">All karigars</button></div></div></div>
      <div class="card"><b>Add work</b><div class="g2"><label>Date<input id="kw_d" type="date" value="${today()}"></label><label>Client<input id="kw_c" list="kw_cl"><datalist id="kw_cl">${clientList().map(c => `<option value="${esc(c)}">`).join("")}</datalist></label><label>Colour<input id="kw_o"></label><label>Pieces<input id="kw_p" type="number"></label><label>Garment<select id="kw_m" onchange="const r=(S.kwRate||{})[kwEmp+'|'+this.value];if(r)document.getElementById('kw_r').value=r">${["TSHIRT", "HOODIE", "LOWER", "SHIRT", "SHORTS", "OTHER"].map(g => `<option>${g}</option>`).join("")}</select></label><label>Rate ₹/pc<input id="kw_r" type="number" value="${(S.kwRate || {})[kwEmp + "|TSHIRT"] || ""}"></label><label>Rejects / note<input id="kw_j" placeholder="3 reject"></label><label class="ck" style="margin-top:22px"><input type="checkbox" id="kw_s"> Sample</label></div><button class="pri" style="margin-top:8px" onclick="kwAdd()">Add</button></div>
      <div class="card sc"><table><tr><th>Date</th><th>Client</th><th>Colour</th><th>Pcs</th><th>Rate</th><th>Amt</th><th>Rem.</th><th></th></tr>${x.work.concat(x.smp).map(r => `<tr><td>${r.d.slice(8)}/${r.d.slice(5, 7)}</td><td>${esc(r.cl)}${r.smp ? ' <span class="chip am">sample</span>' : ""}</td><td>${esc(r.col)}</td><td>${r.pcs}</td><td>${r.rate}</td><td>${r.pcs * r.rate}</td><td>${esc(r.rem)} ${esc(r.rej || "")}</td><td><button onclick="kwDel('${r.id}')">×</button></td></tr>`).join("")}</table></div>`;
  }
  return h;
}

// ======================================================================
// 3. TAX & COMPLIANCE CALENDAR (sole proprietorship)
// ======================================================================
function cmpCfg() { if (!S.cmpStart) S.cmpStart = today(); S.cmpCfg = S.cmpCfg || { gst: "monthly", grp: "22", tds: true, pf: false, esi: false, audit: false, g9: false }; return S.cmpCfg; }
function dues() {
  const C = cmpCfg(), out = [], now = new Date(), add = (key, t, d, who = "accounts", how = "") => out.push({ key, t, d, who, how });
  for (let k = -3; k <= 4; k++) {
    const base = new Date(now.getFullYear(), now.getMonth() + k, 1), y = base.getFullYear(), mo = base.getMonth(), prev = new Date(y, mo - 1, 1), pm = prev.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
    const D = dd => iso(new Date(y, mo, dd));
    if (C.gst === "monthly") { add("g1|" + iso(prev), `GSTR-1 for ${pm}`, D(11), "accounts", "Outward invoices for the month – from the billed challans."); add("g3|" + iso(prev), `GSTR-3B + GST payment for ${pm}`, D(20)); }
    else {
      const q = [3, 6, 9, 0].includes(mo); // month after a quarter (Apr, Jul, Oct, Jan)
      if (q) { add("q1|" + iso(prev), `GSTR-1 (quarterly) for quarter ending ${pm}`, D(13)); add("q3|" + iso(prev), `GSTR-3B (quarterly) for quarter ending ${pm}`, D(+C.grp)); }
      else { add("pmt|" + iso(prev), `GST payment PMT-06 for ${pm}`, D(25)); add("iff|" + iso(prev), `IFF (optional) – B2B invoices for ${pm}`, D(13)); }
    }
    if (C.tds) { add("tdsp|" + iso(prev), `TDS deposit for ${pm} (challan 281)`, mo === 3 ? D(30) : D(7), "accounts", "TDS deducted on contractor / job-work / rent payments last month."); }
    if (C.pf) add("pf|" + iso(prev), `PF payment + ECR for ${pm}`, D(15), "hr");
    if (C.esi) add("esi|" + iso(prev), `ESI payment for ${pm}`, D(15), "hr");
    if (C.tds) { const qr = { 6: "Apr–Jun", 9: "Jul–Sep", 0: "Oct–Dec", 4: "Jan–Mar" }[mo]; if (qr) add("tdsr|" + y + "-" + mo, `TDS return 26Q/24Q for ${qr}`, mo === 4 ? D(31) : iso(new Date(y, mo, 31))); }
    if (mo === 5) add("adv1|" + y, "Advance tax – 1st instalment (15%)", D(15)); if (mo === 8) add("adv2|" + y, "Advance tax – 2nd instalment (45% total)", D(15));
    if (mo === 11) add("adv3|" + y, "Advance tax – 3rd instalment (75% total)", D(15)); if (mo === 2) add("adv4|" + y, "Advance tax – last instalment (100%)", D(15));
    if (mo === 6 && !C.audit) add("itr|" + y, "Income tax return (ITR) – no audit", D(31)); if (mo === 8 && C.audit) add("tar|" + y, "Tax audit report (3CB/3CD)", D(30)); if (mo === 9 && C.audit) add("itr|" + y, "Income tax return (ITR) – audit case", D(31));
    if (mo === 11 && C.g9) add("g9|" + y, "GSTR-9 annual return", D(31)); if (mo === 5) add("f16|" + y, "Issue Form 16 to employees (if TDS on salary)", D(15));
  }
  return out.filter(x => x.d >= S.cmpStart).sort((a, b) => a.d.localeCompare(b.d));
}
function cmpDone(k, on) { S.cmp = S.cmp || {}; if (on) S.cmp[k] = today(); else delete S.cmp[k]; save(); render(); }
function deskCompliance() {
  const C = cmpCfg(), L = dues(), td = today(), done = S.cmp || {};
  const rows = L.filter(x => !done[x.key] && x.d <= iso(new Date(Date.now() + 45 * DAY))).concat(L.filter(x => done[x.key] && x.d >= daysAgo(40)));
  return `<div class="card"><b>📅 Tax & compliance calendar</b><div class="mu">For Designer Stitch as a sole proprietorship. Tick when filed. Reminders start 7 days before. Dates are the standard due dates – your CA should confirm any extension.</div>` +
    rows.map(x => { const late = !done[x.key] && x.d < td, soon = !done[x.key] && x.d <= iso(new Date(Date.now() + 7 * DAY)); return `<div class="st"><input type="checkbox" ${done[x.key] ? "checked" : ""} onchange="cmpDone('${x.key}',this.checked)"><div style="flex:1" class="${done[x.key] ? "dn" : ""}"><b>${esc(x.t)}</b><small>due ${fmt(parse(x.d))}${x.how ? " · " + esc(x.how) : ""}${done[x.key] ? " · filed " + fmt(parse(done[x.key])) : ""}</small></div><span class="chip ${done[x.key] ? "gn" : late ? "rd" : soon ? "am" : "ac"}">${done[x.key] ? "done" : late ? "LATE" : Math.round((parse(x.d) - parse(td)) / DAY) + "d"}</span></div>`; }).join("") +
    `<details style="margin-top:8px"><summary class="mu">Settings</summary><div class="g2"><label>GST filing<select onchange="cmpCfg().gst=this.value;save();render()"><option value="monthly" ${C.gst === "monthly" ? "selected" : ""}>Monthly (GSTR-1 11th, 3B 20th)</option><option value="qrmp" ${C.gst === "qrmp" ? "selected" : ""}>Quarterly QRMP (turnover up to ₹5 cr)</option></select></label><label>QRMP 3B due date (by state)<select onchange="cmpCfg().grp=this.value;save();render()"><option value="22" ${C.grp === "22" ? "selected" : ""}>22nd (MH, GJ, KA, TN, WB, MP…)</option><option value="24" ${C.grp === "24" ? "selected" : ""}>24th (DL, UP, HR, PB, RJ, BR…)</option></select></label></div>${[["tds", "We deduct TDS (job work 194C, rent, professionals)"], ["pf", "PF registered (20+ employees)"], ["esi", "ESI registered (10+ employees)"], ["audit", "Tax audit applies"], ["g9", "GSTR-9 applies (turnover above ₹2 cr)"]].map(([k, l]) => `<label class="ck"><input type="checkbox" ${C[k] ? "checked" : ""} onchange="cmpCfg()['${k}']=this.checked;save();render()"> ${l}</label>`).join("")}</details></div>`;
}

// ======================================================================
// 4. SALES: richer leads, follow-up log, cadence, templates, meetings
// ======================================================================
const CAD = { "New": 1, "Contacted": 2, "Sample requested": 3, "Quote sent": 2, "Negotiating": 2 };
function ldLog(id) {
  const l = S.leads.find(x => x.id === id), g = k => (document.getElementById(k + id) || {}).value || "";
  const txt = g("lg_t").trim(); if (!txt) { alert("Write what was done in this follow-up."); return; }
  (l.log = l.log || []).unshift({ d: today(), t: txt, by: tn("sales") });
  if (g("lg_l")) l.left = g("lg_l"); if (g("lg_w")) l.wants = g("lg_w"); if (g("lg_y")) l.why = g("lg_y");
  if (l.st === "New") l.st = "Contacted";
  l.nx = g("lg_n") || iso(addWork(new Date(), CAD[l.st] || 3));
  save(); render();
}
let ldOpen = null, ldF = "open";
const TPL = {
  "First message": l => `Hi ${l.n}! This is ${tn("sales")} from ${co().name} – we manufacture for streetwear and D2C brands: cut & sew, screen printing (puff, HD, discharge), embroidery and washes, with low MOQs and 10-day samples. Could I share our catalogue and price list?`,
  "After sample": l => `Hi ${l.n}, hope the sample reached you well! How did the fit, fabric and print feel? Happy to tweak anything – we can confirm bulk dates as soon as you're happy.`,
  "After quote": l => `Hi ${l.n}, just checking on the quote we shared. Any questions on pricing or timelines? We're planning our cutting schedule for next week and would love to lock in your slot.`,
  "Gone quiet": l => `Hi ${l.n}, it's been a while! We've added new fabrics and prints this season. Anything coming up for your next drop that we can sample for you?`
};
viewLeads = function () {
  const t = today(), op = l => l.st !== "Won" && l.st !== "Lost", L = (S.leads || []).filter(l => ldF === "all" || (ldF === "open" ? op(l) : ldF === "due" ? op(l) && l.nx <= t : l.st === ldF)).sort((a, b) => (!op(a)) - (!op(b)) || (a.nx || "").localeCompare(b.nx || ""));
  const A = S.leads || [], due = A.filter(l => op(l) && l.nx <= t).length;
  let h = `<div class="hero" style="--h1:#e8590c;--h2:#f59f00">${avatar("sales", 46)}<div><b>${esc(tn("sales"))}'s pipeline</b><br><span>${A.filter(op).length} open leads · ${due} follow-ups due today · every follow-up logged with what's done, what's left and why it hasn't closed.</span></div></div>
  <div class="tabs">${[["due", "Due today (" + due + ")"], ["open", "Open"], ["Won", "Won"], ["Lost", "Lost"], ["all", "All"]].map(([k, l]) => `<button class="${ldF === k ? "on" : ""}" onclick="ldF='${k}';render()">${l}</button>`).join("")}</div>
  <details class="card"><summary><b>➕ New lead</b></summary><div class="g2"><label>Name / brand<input id="ld_n"></label><label>Phone (WhatsApp)<input id="ld_c" type="tel"></label><label>Source<select id="ld_s"><option>Instagram</option><option>WhatsApp</option><option>Referral</option><option>Marketplace</option><option>Cold call</option><option>Exhibition</option><option>Website</option><option>Other</option></select></label><label>Expected order value (₹)<input id="ld_v" type="number"></label><label>Next follow-up<input id="ld_d" type="date" value="${iso(addWork(new Date(), 1))}"></label></div><label>What they're looking for<input id="ld_w" placeholder="300 heavy oversized tees, puff print, 15-day delivery"></label><button class="pri" style="margin-top:8px" onclick="ldAdd()">Add lead</button></details>`;
  h += L.map(l => {
    const late = op(l) && l.nx <= t, isO = ldOpen === l.id, ph = l.c && /\d{7,}/.test(l.c) ? l.c : phoneOf(l.n);
    return `<div class="card"><div class="top" onclick="ldOpen=ldOpen==='${l.id}'?null:'${l.id}';render()"><div><b>${esc(l.n)}</b> <span class="chip ac">${esc(l.st)}</span><br><span class="mu">${esc(l.w || "")}${l.v ? " · " + inr(l.v) : ""} · ${esc(l.s)}</span>${(l.log || [])[0] ? `<br><small class="mu">Last: ${fmt(parse(l.log[0].d))} – ${esc(l.log[0].t)}</small>` : ""}</div>${op(l) ? `<span class="chip ${late ? "rd" : "gn"}">${late ? "follow up now" : fmt(parse(l.nx))}</span>` : ""}</div>` +
      (isO ? `<div class="g2"><label>Status<select onchange="ldSet('${l.id}','st',this.value)">${LS.map(s => `<option ${l.st === s ? "selected" : ""}>${s}</option>`).join("")}</select></label><label>Phone<input value="${esc(l.c || "")}" onchange="ldSet('${l.id}','c',this.value)"></label></div>
      <div class="lgbox"><b>📝 Log a follow-up</b><label>What was done<input id="lg_t${l.id}" placeholder="Called, sent catalogue, shared quote ₹245/pc…"></label><label>Client is looking for<input id="lg_w${l.id}" value="${esc(l.wants || l.w || "")}"></label><label>What's left / next step<input id="lg_l${l.id}" value="${esc(l.left || "")}" placeholder="send puff sample, confirm GSM"></label><label>Why it hasn't closed yet<input id="lg_y${l.id}" value="${esc(l.why || "")}" placeholder="price, MOQ, timeline, waiting for funds…"></label><label>Next follow-up (blank = auto ${CAD[l.st] || 3} working days)<input id="lg_n${l.id}" type="date"></label><button class="pri" style="margin-top:6px" onclick="ldLog('${l.id}')">Save follow-up</button></div>
      ${(l.log || []).length ? `<div class="mu" style="margin-top:8px"><b>History</b>${l.log.map(x => `<div class="st"><div style="flex:1">${esc(x.t)}<small>${fmt(parse(x.d))} · ${esc(x.by || "")}</small></div></div>`).join("")}</div>` : ""}
      <div class="btns">${Object.keys(TPL).map(k => `<a class="btn" target="_blank" href="${wa(ph, TPL[k](l))}">💬 ${k}</a>`).join("")}</div>
      <div class="btns"><button onclick="mtNew('${esc(l.n).replace(/'/g, "")}')">📅 Fix a meeting</button><button onclick="ldWin('${l.id}')">🏆 Won – open order</button><button class="dg" onclick="ldDel('${l.id}')">Remove</button></div>` : "") + `</div>`;
  }).join("");
  h += `<details class="card"><summary><b>💡 Where to find new leads</b></summary><div class="mu" style="line-height:1.7">• Instagram: search #streetwearindia, #indianstreetwear, #oversizedtshirt – brands with 2k–50k followers and no own factory. DM 15 a day using "First message".<br>• Brands already in your Garments list (Saylo, Kaizen, Drip Studio…) – ask each for one referral.<br>• Marketplaces (Myntra, Ajio, Amazon fashion new sellers) – contact the brand pages.<br>• Fashion institutes' graduating designers and Instagram thrift/ drop pages.<br>• Exhibitions: Sourcing at MAGIC-style local apparel fairs, college fests, flea markets.<br>• Every lead gets a follow-up date – the app reminds ${esc(tn("sales"))} every day until it is Won or Lost with a reason.</div></details>`;
  return h + mtCard();
};
// meetings
function mtNew(who) { mtDraft = who || ""; tab = "leads"; render(); setTimeout(() => { const e = document.getElementById("mt_w"); if (e) { e.scrollIntoView({ block: "center" }); e.focus(); } }, 50); }
let mtDraft = "";
function mtAdd() {
  const g = i => document.getElementById(i).value.trim(); if (!g("mt_w") || !g("mt_d")) { alert("Who and when?"); return; }
  S.meet = S.meet || []; S.meet.push({ id: "m" + Date.now(), w: g("mt_w"), d: g("mt_d"), t: g("mt_t"), at: g("mt_a"), ag: g("mt_g"), done: false }); mtDraft = ""; save(); render();
}
function gcal(m) {
  const s = m.d.replace(/-/g, "") + "T" + (m.t || "11:00").replace(":", "") + "00", [h, mi] = (m.t || "11:00").split(":").map(Number), e = m.d.replace(/-/g, "") + "T" + String(h + 1).padStart(2, "0") + String(mi).padStart(2, "0") + "00";
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("Meeting – " + m.w)}&dates=${s}/${e}&ctz=Asia/Kolkata&details=${encodeURIComponent(m.ag || "")}&location=${encodeURIComponent(m.at || "")}`;
}
function mtCard() {
  const M = (S.meet || []).filter(m => !m.done).sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t));
  return `<div class="card"><b>📅 Meetings</b>${M.map(m => `<div class="st"><div style="flex:1"><b>${esc(m.w)}</b> · ${fmt(parse(m.d))} ${t12(m.t)}<small>${esc(m.at || "")} ${m.ag ? "· " + esc(m.ag) : ""}</small><div class="btns"><a class="btn" target="_blank" href="${gcal(m)}">Add to Google Calendar</a>${phoneOf(m.w) ? `<a class="btn" target="_blank" href="${wa(phoneOf(m.w), `Hi ${m.w}, confirming our meeting on ${fmt(parse(m.d))} at ${t12(m.t)}${m.at ? " – " + m.at : ""}. Looking forward! – ${co().name}`)}">Confirm on WhatsApp</a>` : ""}<button onclick="S.meet.find(x=>x.id==='${m.id}').done=true;save();render()">Done</button></div></div></div>`).join("") || `<div class="mu">No meetings fixed.</div>`}
  <div class="g2"><label>With<input id="mt_w" value="${esc(mtDraft)}" list="mt_l"><datalist id="mt_l">${clientList().concat((S.leads || []).map(l => l.n)).map(c => `<option value="${esc(c)}">`).join("")}</datalist></label><label>Date<input id="mt_d" type="date" value="${iso(addWork(new Date(), 1))}"></label><label>Time<input id="mt_t" type="time" value="11:00"></label><label>Where / link<input id="mt_a" placeholder="Factory / Google Meet"></label></div><label>Agenda<input id="mt_g" placeholder="Show fabric swatches, close SS27 order"></label><button class="pri" style="margin-top:8px" onclick="mtAdd()">Fix meeting</button></div>`;
}

// ======================================================================
// 5. CLIENT ORDER UPDATES (Trisha) – a message at every stage, ready to send
// ======================================================================
function upd(o, line, now) {
  S.upd = S.upd || []; const r = plan(active())[o.id], eta = r ? fmt(r.eta) : "";
  const st = stagesOf(o), nx = st[o.done], nr = r && nx ? r.rows[o.done] : null;
  const txt = `Hi ${o.buyer} 👋 Update on your order ${o.no}${o.style ? " – " + o.style : ""} (${o.qty} pcs):\n${line}${nx && !now ? `\nNext: ${ST[nx].l}${nr && nr.e ? ", planned by " + fmt(nr.e) : ""}.` : ""}${eta && !now && !isDone(o) ? `\nExpected dispatch: ${eta}.` : ""}\n– Team ${co().name}`;
  S.upd.unshift({ id: "u" + Date.now() + Math.random().toString(36).slice(2, 4), o: o.id, no: o.no, b: o.buyer, d: today(), txt, sent: false });
}
const _done2 = done;
done = function (id, i, on) {
  const o = ordr(id), before = o ? o.done : 0; _done2(id, i, on);
  if (o && on && o.done > before && o.done < stagesOf(o).length) { const k = stagesOf(o)[o.done - 1]; upd(o, `✅ ${ST[k].l} completed today.`); save(); }
};
function updSent(id) { const u = S.upd.find(x => x.id === id); u.sent = today(); save(); render(); }
function updWeekly(oid) { const o = ordr(oid), k = stagesOf(o)[o.done]; upd(o, `⏳ Currently at: ${ST[k] ? ST[k].l : "final checks"}. All on plan.`); save(); render(); }
function deskUpdates() {
  const U = (S.upd || []).filter(u => !u.sent), act = active().filter(o => o.kind === "production" || o.kind === "sample");
  const stale = act.filter(o => { const l = (S.upd || []).filter(u => u.o === o.id && u.sent).map(u => u.sent).sort().pop(); return !l || l <= daysAgo(6); });
  return `<div class="card"><b>💬 Order updates to send (${U.length})</b><div class="mu">Made automatically at every stage and dispatch. Tap to open WhatsApp with the message ready, then mark it sent.</div>` +
    (U.length ? U.map(u => `<div class="st"><div style="flex:1"><b>${esc(u.no)}</b> · ${esc(u.b)}<small style="white-space:pre-wrap">${esc(u.txt)}</small><div class="g2"><label>Client phone<input type="tel" value="${esc(phoneOf(u.b))}" onchange="cli('${esc(u.b).replace(/'/g, "")}').ph=this.value;save();render()"></label></div><div class="btns"><a class="btn pri" target="_blank" href="${wa(phoneOf(u.b), u.txt)}" onclick="setTimeout(()=>updSent('${u.id}'),400)">Send on WhatsApp</a><button onclick="updSent('${u.id}')">Mark sent</button></div></div></div>`).join("") : `<div class="mu">All clients are up to date. 🎉</div>`) + `</div>` +
    (stale.length ? `<div class="card"><b>No update in 6+ days (${stale.length})</b>${stale.map(o => `<div class="st"><div style="flex:1">${esc(o.no)} · ${esc(o.buyer)}</div><button onclick="updWeekly('${o.id}')">Write weekly update</button></div>`).join("")}</div>` : "");
}

// ======================================================================
// tasks, KRAs and desks for the new parts
// ======================================================================
const _extra2 = extraTasks;
extraTasks = function () {
  const t = _extra2(), now = new Date(), d = now.getDate(), td = today(), hr = now.getHours();
  // billing
  (S.dc || []).filter(c => c.st === "open").forEach(c => { const a = Math.round((Date.now() - parse(c.d)) / DAY); t.push([a > 2 ? 93 : 84, `Bill ${c.no} – ${c.buyer}, ${dcQty(c)} pcs dispatched ${a ? a + " days ago" : "today"} (invoice, cash or waive)`, "tab='bill';billF='open';render()", "accounts"]); });
  // compliance
  dues().filter(x => !(S.cmp || {})[x.key] && x.d <= iso(new Date(Date.now() + 7 * DAY))).forEach(x => t.push([x.d < td ? 97 : 71, `${x.d < td ? "OVERDUE: " : ""}${x.t} – due ${fmt(parse(x.d))}`, go("accounts"), x.who]));
  // attendance + salary + karigars
  const st = emps("staff");
  if (st.length && now.getDay() !== 0 && hr >= 11 && st.some(e => !att(td)[e.id])) t.push([79, `Mark today's attendance (${st.filter(e => !att(td)[e.id]).length} not marked)`, "tab='people';pplTab='att';attDay=null;render()", "hr"]);
  if (st.length && d <= 5) { const m = prevM(ym(td)), un = st.filter(e => !((S.salPay || {})[m + "|" + e.id])); if (un.length) t.push([d >= 4 ? 90 : 74, `Salaries for ${mName(m)} – ${un.length} to pay by the 5th (sheets are ready)`, `tab='people';pplTab='sal';salM='${m}';render()`, "hr"]); }
  const ks = emps("karigar");
  if (ks.length) { // work 1–15: hisab 20th, pay 25th · work 16–end: hisab 5th, pay 10th
    const p = d <= 15 ? prevM(ym(td)) + "-B" : ym(td) + "-A", hd = d <= 15 ? 5 : 20, pd = d <= 15 ? 10 : 25;
    const unH = ks.filter(k => !(S.kwHis || {})[p]), unP = ks.filter(k => !((S.kwPay || {})[k.id + "|" + p]));
    if (d >= hd && d < pd && !(S.kwHis || {})[p]) t.push([d === hd ? 91 : 86, `Make karigar hisab for ${perLabel(p)} (due ${hd}th) – check every JO, then lock it`, `tab='people';pplTab='kar';kTab='his';kwPer='${p}';render()`, "hr"]);
    if (d >= hd && unP.length) t.push([d >= pd ? 94 : 70, `Pay karigars for ${perLabel(p)} by the ${pd}th – ${unP.length} to pay`, `tab='people';pplTab='kar';kTab='his';kwPer='${p}';render()`, "hr"]);
  }
  // sales: stale leads
  (S.leads || []).filter(l => l.st !== "Won" && l.st !== "Lost" && (!(l.log || [])[0] || l.log[0].d <= daysAgo(7)) && l.nx > td).forEach(l => t.push([54, `No follow-up logged with ${l.n} for a week – call and log it`, "tab='leads';ldF='open';render()", "sales"]));
  (S.leads || []).filter(l => l.st === "Lost" && !l.why).forEach(l => t.push([46, `Write why ${l.n} was lost`, "tab='leads';ldF='Lost';render()", "sales"]));
  // meetings
  (S.meet || []).filter(m => !m.done).forEach(m => { if (m.d === td) t.push([94, `Meeting today ${t12(m.t)} with ${m.w}${m.at ? " – " + m.at : ""}${m.ag ? " · " + m.ag : ""}`, "tab='leads';render()", "owner"]); else if (m.d === iso(new Date(Date.now() + DAY))) t.push([62, `Tomorrow ${t12(m.t)}: meeting with ${m.w} – prepare and confirm on WhatsApp`, "tab='leads';render()", "owner"]); else if (m.d < td) t.push([58, `Meeting with ${m.w} on ${fmt(parse(m.d))} – write the outcome and mark done`, "tab='leads';render()", "sales"]); });
  // client updates
  const U = (S.upd || []).filter(u => !u.sent); if (U.length) t.push([67, `Send ${U.length} order update${U.length > 1 ? "s" : ""} to clients on WhatsApp`, go("crm"), "crm"]);
  return t;
};
const _kras2 = kras;
kras = function (r) {
  if (r === "hr") {
    const st = emps("staff"), days = []; for (let k = 1; k <= new Date().getDate(); k++) { const d = ym(today()) + "-" + String(k).padStart(2, "0"); if (parse(d).getDay() !== 0) days.push(d); }
    const m = prevM(ym(today())), paid = st.filter(e => { const p = (S.salPay || {})[m + "|" + e.id]; return p && p.d <= ym(today()) + "-05"; });
    return [ratio("Days with attendance marked (this month)", days.filter(d => st.length && st.every(e => ((S.att || {})[d] || {})[e.id])).length, st.length ? days.length : 0, tgt("hr", "att")), ratio(`Salaries for ${mName(m)} paid by the 5th`, paid.length, new Date().getDate() > 5 ? st.length : 0, tgt("hr", "sal"))];
  }
  const k = _kras2(r);
  if (r === "accounts") { const L = (S.dc || []).filter(c => c.d >= MS()); k.push(ratio("Challans billed / cash / waived within 2 days", L.filter(c => c.bill && c.bill.d <= iso(new Date(parse(c.d).getTime() + 2 * DAY))).length, L.length, 100)); const D = dues().filter(x => x.d >= MS() && x.d <= today()); k.push(ratio("Filings done on time (this month)", D.filter(x => (S.cmp || {})[x.key] && S.cmp[x.key] <= x.d).length, D.length, 100)); }
  if (r === "crm") { const U = (S.upd || []).filter(u => u.d >= MS()); k.push(ratio("Order updates sent same day", U.filter(u => u.sent && u.sent <= u.d).length, U.length, 100)); }
  if (r === "sales") { const op = (S.leads || []).filter(l => l.st !== "Won" && l.st !== "Lost"); k.push(ratio("Open leads with a follow-up logged in 7 days", op.filter(l => (l.log || [])[0] && l.log[0].d > daysAgo(7)).length, op.length, 90)); }
  return k;
};
const _va = viewAgent;
viewAgent = function (r) {
  let h = _va(r);
  if (r === "accounts") h += `<div class="btns" style="margin-bottom:10px"><button class="pri" onclick="tab='bill';render()">🧾 Open billing desk</button></div>` + deskCompliance();
  if (r === "crm") h = h + deskUpdates() + `<div class="card"><b>📇 Client contacts</b><div class="mu">Phone and GST details used for WhatsApp updates, challans and invoices.</div>${clientList().slice(0, 80).map(c => { const k = cli(c); return `<details class="st"><summary style="flex:1"><b>${esc(c)}</b> <span class="mu">${esc(k.ph || "no phone")}</span></summary>${[["ph", "Phone"], ["gstin", "GSTIN"], ["state", "State"], ["addr", "Address"]].map(([f, l]) => `<label>${l}<input value="${esc(k[f])}" onchange="cli(this.dataset.c)['${f}']=this.value;save()" data-c="${esc(c)}"></label>`).join("")}</details>`; }).join("")}</div>`;
  if (r === "hr") h += `<div class="btns"><button class="pri" onclick="tab='people';render()">Open attendance & payroll</button></div>`;
  if (r === "sales") h = h.replace(/<div class="card"><b>Pipeline<\/b>[\s\S]*$/, "") + `<div class="btns"><button class="pri" onclick="tab='leads';render()">Open pipeline & follow-ups</button><button onclick="tab='leads';ldF='due';render()">Due today</button></div>` + mtCard();
  return h;
};

// ======================================================================
// friendly home + navigation
// ======================================================================
function hello() { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; }
viewToday = function () {
  const a = active(), p = plan(a), wk = iso(new Date(Date.now() + 7 * DAY)), all = todos();
  const due7 = a.filter(o => o.quoted <= wk).length, slip = a.filter(o => Math.round((p[o.id].quote - parse(o.quoted)) / DAY) > 0).length;
  const tb = (S.dc || []).filter(c => c.st === "open").length, st = emps("staff"), am = st.filter(e => att(today())[e.id]).length;
  const fu = (S.leads || []).filter(l => l.st !== "Won" && l.st !== "Lost" && l.nx <= today()).length;
  let h = `<div class="hero big"><div><div class="hi">${hello()}, ${esc(tn("owner"))} 👋</div><div>${all.length ? `${all.length} things need attention today. Your team is on it.` : "All clear today. 🎉"}</div></div><div class="hero-emoji">🧵</div></div>
  <div class="tiles">
   <div class="tile" onclick="tab='orders';render()"><b>${a.length}</b><span>📦 running orders</span></div>
   <div class="tile ${slip ? "warn" : ""}" onclick="tab='plan';render()"><b>${slip}</b><span>⚠️ slipping</span></div>
   <div class="tile" onclick="tab='team';agent='dispatch';render()"><b>${due7}</b><span>🚚 due in 7 days</span></div>
   <div class="tile ${tb ? "warn" : ""}" onclick="tab='bill';render()"><b>${tb}</b><span>🧾 to bill</span></div>
   <div class="tile ${fu ? "warn" : ""}" onclick="tab='leads';ldF='due';render()"><b>${fu}</b><span>🤝 follow-ups</span></div>
   <div class="tile" onclick="tab='people';pplTab='att';render()"><b>${st.length ? am + "/" + st.length : "–"}</b><span>🗓️ attendance</span></div>
  </div>
  <div class="row-av">${Object.keys(ROLES).filter(r => r !== "owner").map(r => { const n = all.filter(x => x[3] === r).length; return `<div class="avb" onclick="tab='team';agent='${r}';render()">${avatar(r, 48)}${n ? `<i>${n}</i>` : ""}<small>${esc(tn(r).split(" ")[0])}</small></div>`; }).join("")}</div>`;
  return h + viewToday0() + deptQ();
};
const TABS = [["todo", "🏠", "Home"], ["team", "👥", "Team"], ["orders", "📦", "Orders"], ["new", "➕", "New"], ["plan", "🗂️", "Planner"], ["bill", "🧾", "Billing"], ["people", "🗓️", "People"], ["leads", "🤝", "Sales"], ["req", "🛒", "Buy list"], ["inv", "🏬", "Store"], ["gar", "👕", "Garments"], ["set", "⚙️", "Settings"]];
render = function () {
  $("#today").textContent = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const n = active().length, tb = (S.dc || []).filter(c => c.st === "open").length;
  $("#tabs").innerHTML = TABS.map(([k, i, l]) => `<button class="${tab === k ? "on" : ""}" onclick="tab='${k}';msg='';${k === "team" ? "agent=null;" : ""}render();window.scrollTo(0,0)"><span>${i}</span>${l}${k === "orders" ? ` <em>${n}</em>` : k === "bill" && tb ? ` <em class="r">${tb}</em>` : ""}</button>`).join("");
  try {
    const V = { todo: viewToday, team: viewTeam, orders: viewOrders, new: viewNew, leads: viewLeads, gar: viewGar, plan: viewPlan, inv: viewInv, req: viewReq, bill: viewBill, people: viewPeople, set: viewSet };
    $("#v").innerHTML = `<div class="fade">${(V[tab] || viewToday)()}</div>`;
    if (tab === "new") { pv(); sh(); }
  } catch (e) { $("#v").innerHTML = '<div class="card" style="color:var(--rd)">This screen hit a problem: ' + esc(e.message) + '. Please send me this message.</div>'; }
};
// team overview with avatars
const _vt = viewTeam;
viewTeam = function () {
  if (agent && ROLES[agent]) { const h = viewAgent(agent); return h.replace(/<div class="card"><div class="top" style="cursor:default"><div><b style="font-size:17px">/, `<div class="card"><div class="top" style="cursor:default">${avatar(agent, 52)}<div style="flex:1;margin-left:10px"><b style="font-size:17px">`); }
  return _vt().replace(/<div class="card"><div class="top" onclick="tab='team';agent='(\w+)'[^"]*">/g, (m, r) => m + avatar(r, 44) + `<div style="width:10px"></div>`);
};
document.querySelector("h1").innerHTML = `<span class="logo">DS</span> Designer Stitch`;
render();

// ======================================================================
// 6. CONTACTS: phone numbers from the phone's contacts or a .vcf file
// ======================================================================
const normPh = p => { const d = (p || "").replace(/\D/g, ""); return d.length === 10 ? "91" + d : d.replace(/^0+/, ""); };
async function ctPick(name) {
  if (!("contacts" in navigator && navigator.contacts.select)) { alert("This phone's browser cannot open contacts directly (works in Chrome on Android). Type the number, or import a contacts file (.vcf) below."); return; }
  try { const r = await navigator.contacts.select(["name", "tel"], { multiple: false }); if (r[0] && r[0].tel[0]) { cli(name).ph = r[0].tel[0]; save(); render(); } } catch (e) { }
}
async function vcfImport(f) {
  if (!f) return; const t = await f.text(), cards = t.split(/END:VCARD/i), C = [];
  cards.forEach(c => { const n = (c.match(/\nFN[^:]*:(.*)/i) || [])[1], tel = (c.match(/\nTEL[^:]*:(.*)/i) || [])[1]; if (n && tel) C.push({ n: n.trim(), ph: tel.trim() }); });
  S.contacts = C; let m = 0; const low = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  clientList().forEach(cl => { if (cli(cl).ph) return; const k = low(cl); const hit = C.find(x => low(x.n) === k) || C.find(x => k.length > 3 && low(x.n).includes(k)); if (hit) { cli(cl).ph = hit.ph; m++; } });
  save(); alert(`Read ${C.length} contacts. Matched phone numbers for ${m} clients. Check the rest by hand.`); render();
}

// ======================================================================
// 7. TRISHA: reconnect with old clients (one tap per client on WhatsApp Business)
// ======================================================================
function lastOrders() { const L = {}; S.orders.forEach(o => { const c = (o.buyer || "").trim(); if (!c) return; const d = cdate(o); if (!L[c] || d > L[c].d) L[c] = { d, o }; }); return L; }
const RTPL = {
  "Catch-up": (n, o) => `Hi ${n}! ${tn("crm")} here from ${co().name} 😊 Hope the ${o && o.style ? o.style : "last batch"} did well for you! We're planning our production slots for the coming weeks – anything new in the pipeline we can sample or quote for you?`,
  "New season": (n) => `Hi ${n}! New season at ${co().name} 🧵 – fresh fabrics (heavy 240–300 GSM, French terry, waffle), puff / HD / discharge prints and quick 10-day samples. Want me to share the latest catalogue and price list?`,
  "Reorder": (n, o) => `Hi ${n}! Shall we run a repeat of ${o ? (o.style || o.code || "your last order") : "your last order"}? Patterns and screens are ready with us, so a reorder can ship faster. Just send the quantities by size 👍`,
  "Feedback": (n, o) => `Hi ${n}, quick check from ${co().name} – how was the quality and delivery on ${o ? o.no : "your last order"}? Anything we should do better next time? Your feedback really helps us 🙏`
};
let rcTpl = "Catch-up";
function deskReconnect() {
  const L = lastOrders(), act = new Set(active().map(o => o.buyer)), rows = Object.entries(L).filter(([n]) => !act.has(n)).sort((a, b) => a[1].d.localeCompare(b[1].d)), crm = S.crm || {};
  const done30 = n => (crm[n] || []).some(x => x.d >= daysAgo(30)), todo = rows.filter(([n]) => !done30(n)), noPh = rows.filter(([n]) => !phoneOf(n)).length;
  return `<div class="card"><b>📣 Reconnect with old clients (${todo.length} to contact)</b><div class="mu">Every client with no running order. Pick a message, tap WhatsApp – it opens in WhatsApp Business with the message ready (it opens whichever WhatsApp the phone uses; set WhatsApp Business as the default). Then tap "Contacted" and note the reply. Target: everyone contacted once a month.</div>
  <div class="seg">${Object.keys(RTPL).map(k => `<button class="${rcTpl === k ? "on" : ""}" onclick="rcTpl='${k}';render()">${k}</button>`).join("")}</div>
  ${noPh ? `<div class="mu" style="margin-top:8px">⚠️ ${noPh} clients have no phone number. <label style="display:inline">Import phone contacts (.vcf)<input type="file" accept=".vcf,text/vcard,text/x-vcard" onchange="vcfImport(this.files[0])"></label><small>Android: Contacts app → menu → Export (.vcf). iPhone: select contacts → Share.</small></div>` : ""}
  ${todo.slice(0, 40).map(([n, x]) => { const ph = phoneOf(n), id = "rc_" + n.replace(/\W/g, ""); return `<div class="st"><div style="flex:1"><b>${esc(n)}</b> <span class="chip am">${Math.round((Date.now() - parse(x.d)) / DAY)} days</span><small>last: ${esc(x.o.no)} ${esc(x.o.style || "")} · ${fmt(parse(x.d))}${(crm[n] || []).length ? " · note: " + esc(crm[n].slice(-1)[0].note) : ""}</small>
   ${ph ? "" : `<div style="display:flex;gap:6px;margin-top:4px"><input type="tel" placeholder="phone" onchange="cli(this.dataset.c).ph=this.value;save();render()" data-c="${esc(n)}"><button onclick="ctPick(this.dataset.c)" data-c="${esc(n)}">📇</button></div>`}
   <div style="display:flex;gap:6px;margin-top:4px"><input id="${id}" placeholder="their reply / note"><button onclick="crmLog(this.dataset.c,'${id}')" data-c="${esc(n)}">Contacted</button></div>
   ${ph ? `<div class="btns"><a class="btn pri" target="_blank" href="${wa(ph, RTPL[rcTpl](n, x.o))}">💬 WhatsApp</a><a class="btn" href="tel:${esc(ph)}">📞 Call</a></div>` : ""}</div></div>`; }).join("") || `<div class="mu">Everyone was contacted in the last 30 days. 🎉</div>`}</div>`;
}

// ======================================================================
// 8. SALES: find leads in exported WhatsApp chats
// ======================================================================
async function unzipTxt(buf) { // minimal zip reader for WhatsApp "_chat.txt"
  const v = new DataView(buf), out = []; let p = 0;
  while (p + 30 < buf.byteLength && v.getUint32(p, true) === 0x04034b50) {
    const m = v.getUint16(p + 8, true), cs = v.getUint32(p + 18, true), nl = v.getUint16(p + 26, true), el = v.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 30, nl)), st = p + 30 + nl + el;
    if (/\.txt$/i.test(name)) { const data = new Uint8Array(buf, st, cs); out.push(m === 0 ? new TextDecoder().decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text()); }
    p = st + cs;
  }
  return out.join("\n");
}
const LEADW = /\b(price|prices|pricing|rate|rates|quote|quotation|cost|moq|minimum|sample|samples|bulk|pcs|pieces|qty|quantity|order|manufactur\w*|t-?shirts?|tees?|hoodies?|sweatshirts?|oversized|joggers?|lowers?|gsm|print(ing)?|puff|dtf|embroider\w*|catalog(ue)?|delivery|deliver|brand|launch|drop|collection|tech ?pack|fabric)\b/gi;
function parseChat(txt, fname) {
  const re = /^\[?(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?\]?\s*(?:-\s*)?([^:]{1,60}):\s(.*)$/i, msgs = [];
  txt.replace(/\r/g, "").replace(/[\u200e\u200f\u202a-\u202e]/g, "").split("\n").forEach(l => { const m = l.match(re); if (m) { let y = +m[3]; if (y < 100) y += 2000; msgs.push({ d: `${y}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`, a: m[6].trim(), t: m[7] }); } else if (msgs.length) msgs[msgs.length - 1].t += " " + l; });
  if (!msgs.length) return null;
  const cnt = {}; msgs.forEach(x => cnt[x.a] = (cnt[x.a] || 0) + 1);
  let them = ((fname || "").match(/WhatsApp Chat (?:with|-)\s*(.+?)(?:\.txt|\.zip)?$/i) || [])[1];
  const me = (S.waMe || "").toLowerCase(), people = Object.keys(cnt);
  if (!them || !cnt[them]) them = people.filter(p => !me || !p.toLowerCase().includes(me)).sort((a, b) => cnt[b] - cnt[a])[0] || people[0];
  const theirs = msgs.filter(x => x.a === them), words = {}; theirs.forEach(x => (x.t.match(LEADW) || []).forEach(w => words[w.toLowerCase()] = (words[w.toLowerCase()] || 0) + 1));
  const score = Object.values(words).reduce((a, b) => a + b, 0), last = msgs[msgs.length - 1];
  return { n: them, ph: /^[+\d][\d\s-]{8,}$/.test(them) ? them : "", n0: msgs.length, first: msgs[0].d, last: last.d, lastBy: last.a === them ? "them" : "us", score, words: Object.keys(words).sort((a, b) => words[b] - words[a]).slice(0, 6), recent: theirs.slice(-3).map(x => x.t.slice(0, 160)) };
}
async function waImport(files) {
  const res = [];
  for (const f of files) { const buf = await f.arrayBuffer(), txt = /\.zip$/i.test(f.name) ? await unzipTxt(buf) : new TextDecoder().decode(buf); const r = parseChat(txt, f.name); if (r) res.push(r); }
  S.waScan = (S.waScan || []).filter(x => !res.some(r => r.n === x.n)).concat(res); save(); render();
  alert(`Read ${res.length} chat${res.length === 1 ? "" : "s"}.`);
}
function waLead(i) {
  const r = S.waScan[i]; S.leads = S.leads || [];
  S.leads.push({ id: String(Date.now()), n: r.n, c: r.ph, s: "WhatsApp", v: "", w: r.words.join(", "), wants: r.recent.slice(-1)[0] || "", nx: today(), st: "Contacted", note: "", log: [{ d: today(), t: `Found in WhatsApp chat (${r.n0} messages, last ${fmt(parse(r.last))}${r.lastBy === "them" ? ", waiting for OUR reply" : ""})`, by: tn("sales") }] });
  if (r.ph) cli(r.n).ph = r.ph; r.added = 1; save(); render();
}
function deskWaScan() {
  const L = (S.waScan || []).map((r, i) => ({ ...r, i })).filter(r => !r.added && !r.skip).sort((a, b) => (b.lastBy === "them") - (a.lastBy === "them") || b.score - a.score), cl = new Set(clientList().map(c => c.toLowerCase()));
  return `<details class="card" ${L.length ? "open" : ""}><summary><b>🔎 Find leads in WhatsApp Business chats</b> <span class="mu">${L.length ? L.length + " to review" : ""}</span></summary>
  <div class="mu" style="line-height:1.6">In WhatsApp Business open a chat → ⋮ → More → <b>Export chat</b> → <b>Without media</b> → save to Files. Do this for every enquiry chat (or all chats with unknown numbers), then pick them all here. Nothing leaves the phone – Jordan's desk reads them and shows who asked about prices, MOQ, samples etc., and who is still waiting for a reply.</div>
  <label>Your own name as it appears in chats<input value="${esc(S.waMe || "")}" placeholder="Designer Stitch" onchange="S.waMe=this.value;save()"></label>
  <label>Chat files (.txt or .zip, many at once)<input type="file" multiple accept=".txt,.zip,text/plain,application/zip" onchange="waImport([...this.files])"></label>
  ${L.map(r => `<div class="st"><div style="flex:1"><b>${esc(r.n)}</b> ${r.lastBy === "them" ? '<span class="chip rd">waiting for our reply</span>' : ""} ${cl.has(r.n.toLowerCase()) ? '<span class="chip gn">existing client</span>' : ""} <span class="chip ${r.score >= 5 ? "gn" : r.score ? "am" : "ac"}">interest ${r.score}</span><small>${r.n0} messages · last ${fmt(parse(r.last))} · ${esc(r.words.join(", "))}</small>${r.recent.map(t => `<small>“${esc(t)}”</small>`).join("")}<div class="btns"><button class="pri" onclick="waLead(${r.i})">➕ Add as lead</button><button onclick="S.waScan[${r.i}].skip=1;save();render()">Not a lead</button></div></div></div>`).join("")}</details>`;
}

// ======================================================================
// 9. DAVID: Instagram + WhatsApp Business auto-replies and content plan
// ======================================================================
const AUTO = [
  ["Greeting message (WhatsApp Business)", () => `Hi! 👋 Welcome to ${co().name} – clothing manufacturing & screen printing for brands.\nWe do: cut & sew tees, hoodies, joggers · puff / HD / discharge / DTF print · embroidery · washes.\nMOQ from 50 pcs per style · samples in 7–10 days.\nTell us: garment, quantity, fabric/GSM and print – we'll send a quote today.`],
  ["Away message", () => `Thanks for messaging ${co().name}! We're away right now (10 AM–7 PM, Mon–Sat). Share your garment, quantity and design – ${tn("sales")} will reply first thing.`],
  ["Quick reply /price", () => `Our pricing depends on fabric, GSM, print and quantity. Typical oversized 240 GSM tee with 1 print: ₹___ – ₹___ at 100 pcs. Send your tech pack or reference and quantity for an exact quote.`],
  ["Quick reply /moq", () => `MOQ is 50 pcs per style per colour (sizes can be split). Samples can be made in 1 pc.`],
  ["Quick reply /sample", () => `Sampling takes 7–10 working days. Sample cost ₹___ per piece, adjusted in the bulk order. Share your design / tech pack to start.`],
  ["Quick reply /catalogue", () => `Here's our catalogue and fabric list: ___ (link). Which style are you looking at?`],
  ["Instagram DM auto-reply (Meta Business Suite → Inbox → Automations → Instant reply)", () => `Hey! Thanks for reaching out to ${co().name} 🧵 We manufacture for streetwear & D2C brands – tees, hoodies, joggers with premium prints. Drop your WhatsApp number or message us on WhatsApp for a quick quote!`],
  ["Instagram comment reply (keyword 'PRICE')", () => `Sent you a DM with prices! 📩`]
];
const POSTS = ["Behind the scenes: screen being exposed / printed (Reel, 15 s)", "Fabric close-up: 240 vs 300 GSM, feel and drape (Carousel)", "Client drop spotlight – tag the brand (Post + Story)", "Puff print / HD print process in slow motion (Reel)", "‘How to start your clothing brand’ tip – MOQ, tech pack, sampling (Carousel)", "Packing & dispatch day – boxes going out (Story)", "Before/after: sample → bulk (Reel)"];
function copyTxt(t) { navigator.clipboard && navigator.clipboard.writeText(t).then(() => alert("Copied – paste it in WhatsApp Business / Instagram.")); }
function deskAuto() {
  const d = new Date().getDay();
  return `<div class="card"><b>🤖 Auto-replies – paste once, they run forever</b><div class="mu">WhatsApp Business app → ⚙️ Business tools → Greeting message / Away message / Quick replies. Instagram → Meta Business Suite → Inbox → Automations (instant reply, FAQs, comment keywords). Fill the ___ once.</div>${AUTO.map(([t, f], i) => `<div class="st"><div style="flex:1"><b>${esc(t)}</b><small style="white-space:pre-wrap">${esc(f())}</small></div><button onclick="copyTxt(AUTO[${i}][1]())">Copy</button></div>`).join("")}</div>
  <div class="card"><b>📸 Instagram plan this week</b>${POSTS.map((p, i) => `<div class="st"><div style="flex:1;${i === (d + 6) % 7 ? "font-weight:700" : ""}">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]} – ${esc(p)}</div></div>`).join("")}<div class="mu" style="margin-top:6px">Post at 7–9 PM. Every post ends with "DM / WhatsApp us to make your brand's merch".</div></div>`;
}

// wire into desks
const _va2 = viewAgent;
viewAgent = function (r) { let h = _va2(r); if (r === "crm") h += deskReconnect(); if (r === "marketing") h += deskAuto(); if (r === "sales") h += deskWaScan(); return h; };
const _vl2 = viewLeads;
viewLeads = function () { const h = _vl2(), k = h.indexOf('<details class="card"><summary><b>➕ New lead'); return k > 0 ? h.slice(0, k) + deskWaScan() + h.slice(k) : h + deskWaScan(); };
const _ex3 = extraTasks;
extraTasks = function () {
  const t = _ex3(), L = lastOrders(), act = new Set(active().map(o => o.buyer)), crm = S.crm || {};
  const n = Object.keys(L).filter(c => !act.has(c) && !(crm[c] || []).some(x => x.d >= daysAgo(30))).length;
  if (n) t.push([52, `Reconnect with ${Math.min(n, 5)} old clients today (${n} not contacted this month)`, go("crm"), "crm"]);
  const w = (S.waScan || []).filter(r => !r.added && !r.skip && r.lastBy === "them").length;
  if (w) t.push([88, `${w} WhatsApp enquiries are waiting for our reply`, "tab='leads';render()", "sales"]);
  return t;
};
render();
