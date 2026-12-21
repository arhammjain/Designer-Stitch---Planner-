// Round 5: one-page A4 PI with design / fabric / colour / ratio / sizes, numbering from 234, full terms,
// company + bank details loaded from an encrypted profile (team password), and start-up defaults that survive data loading.

// ---------- defaults that must run AFTER the phone's saved data is loaded ----------
function postInit() {
  const N = { sales: "Jordan Belfort", accounts: "Morgan", van: "Van Gogh", marketing: "David", crm: "Trisha", dispatch: "Rogers" };
  team(); if (!S.namesV2) { for (const r in N) if (S.team[r]) S.team[r].name = N[r]; S.namesV2 = 1; }
  const C = co(); if (!C.state) C.state = "Uttar Pradesh"; if (!C.addr) C.addr = "A-14, First Floor\nSector 58\nNoida, Uttar Pradesh - 201301"; if (!C.ph) C.ph = "+91-8700818563";
  if (!C.terms) C.terms = PI_TERMS.join("\n");
  S.n = S.n || {}; if (!(S.n.PI >= 233)) S.n.PI = 233;
  if (!S.cmpStart) S.cmpStart = today();
  try { garInit(); } catch (e) { }
}
const _fix = fix;
fix = function () { _fix(); try { postInit(); } catch (e) { console.error(e); } };

// ---------- company + bank details: encrypted file, opened with the team password ----------
async function profLoad(code) {
  const r = await fetch("profile.enc.json", { cache: "no-store" }), e = await r.json(), b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const km = await crypto.subtle.importKey("raw", new TextEncoder().encode(code.trim().toUpperCase()), "PBKDF2", false, ["deriveKey"]);
  const k = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b(e.salt), iterations: e.it, hash: "SHA-256" }, km, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const x = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b(e.iv) }, k, b(e.ct))));
  Object.assign(co(), x); save(); return x;
}
async function profBtn() {
  const el = document.getElementById("pf_c"), m = document.getElementById("pf_m");
  try { await profLoad(el.value); m.textContent = "✓ Company address and bank details loaded."; setTimeout(render, 600); }
  catch (err) { m.textContent = err && err.name === "OperationError" ? "Wrong password." : "Could not load: " + (err.message || err); }
}
const profCard = () => "" || `<div class="card" style="background:var(--aml)"><b>🔐 Load company address + bank details</b><div class="mu">Kept encrypted – enter the team password once on this phone.</div><div style="display:flex;gap:6px;margin-top:6px"><input id="pf_c" type="password" placeholder="Team password"><button class="pri" onclick="profBtn()">Load</button></div><div id="pf_m" class="mu"></div><div class="mu" style="margin-top:6px">Or type them yourself in Billing → Company details.</div></div>`;
// (company details now come from Billing → Company details or the private import link – see ops6.js)

// ---------- PI ----------
const PI_TERMS = [
  "Prices are ex-factory Noida. Freight, courier, transport and transit insurance are NOT included and will be borne by the buyer.",
  "Payment: 100% advance for sampling. Production: 50% advance with the order, 30% before dispatch, 20% on delivery.",
  "Production timeline starts only after the advance is received and the sample / PPS is approved in writing.",
  "For all job orders 10% rejection is expected, for which we will not reimburse.",
  "10% variation in quantity is expected and will be borne by the client.",
  "Slight shade variation between fabric lots and minor print placement variation are acceptable.",
  "Interest @ 36% per annum will be added in case of delay in payment.",
  "This PI is valid for 7 days. Prices may change after that with fabric / trim rates.",
  "Goods once dispatched will not be taken back without written approval. Any complaint must be raised within 7 days of receipt.",
  "GST as applicable. Subject to Gautam Buddh Nagar (Noida) jurisdiction."
];
const HSN = { tee: "6109", tank: "6109", crop: "6109", polo: "6105", shirt: "6205", hood: "6110", zip: "6110", qzip: "6110", sweat: "6110", track: "6110", jacket: "6201", lower: "6103", jogger: "6103", shorts: "6103", cargo: "6203", coord: "6110" };
const sizeStr = o => { const q = planQty(o); return Object.keys(q).length ? Object.entries(q).map(([s, n]) => `${s}-${n}`).join(", ") : ""; };
const _piNew = piNew;
piNew = function (from) { _piNew({ fabric: "", colour: "", fit: "", ratio: "", sizes: "", hsn: "6109", ...from }); };
piFromOrder = function (id) {
  const o = ordr(id), k = cli(o.buyer), rate = +o.value && o.qty ? Math.round(o.value / o.qty) : 0, smp = o.kind === "sample";
  piNew({ client: o.buyer, brand: o.buyer, drop: o.no, state: k.state || "", addr: k.addr || "", kind: smp ? "sample" : "production", design: o.style || o.code || "", fabric: [o.fabric].filter(Boolean).join(""), colour: o.colour || "", fit: (GAR[o.gar] || {}).n || "", ratio: o.ratio || "", sizes: sizeStr(o), hsn: HSN[o.gar] || HSN[(GAR[o.gar] || {}).base] || "6109", order: o.no,
    lines: smp ? PI_SAMPLE.map(([t, q, p]) => ({ t, q, p, g: 5 })) : [{ t: "Production pcs as per cutting size ratio", q: o.qty, p: rate, g: 5 }] });
};
const _piSave = piSave;
piSave = function (show = true) { if (piD && !piD.no && piD.client) { S.n.PI = Math.max(S.n.PI || 0, 233) + 1; piD.no = "PI-" + S.n.PI; } return _piSave(show); };
const _vpi = viewPI;
viewPI = function () {
  let h = _vpi(); if (!piD) return profCard() + h;
  const p = piD, f = (k, l, ph = "") => `<label>${l}<input value="${esc(p[k] || "")}" placeholder="${ph}" onchange="piD['${k}']=this.value"></label>`;
  h = h.replace(/<label>Design name – fabric, size \/ fit<input[^>]*><\/label>/, `<div class="g2">${f("design", "Design name", "Not My Circus Hoodie")}${f("fabric", "Fabric (type, GSM)", "Cotton fleece 380 GSM")}${f("colour", "Colour", "Black")}${f("fit", "Size / fit", "Oversized, drop shoulder")}${f("ratio", "Cutting ratio", "S:M:L:XL = 1:2:2:1")}${f("hsn", "HSN code", "6110")}</div>${f("sizes", "Size-wise quantity", "S-17, M-33, L-33, XL-17")}`);
  return profCard() + h;
};
piSheet = function (id) {
  const p = (S.pi || []).find(x => x.id === id) || piD, C = co(), x = piCalc(p), terms = (C.terms || PI_TERMS.join("\n")).split("\n").filter(Boolean);
  const b = "border:1px solid #000;padding:2px 4px", T = (s, st = "") => `<td style="${b};${st}">${s}</td>`, red = "color:#c00000", c = "text-align:center", r = "text-align:right";
  const gstT = x.L.reduce((a, l) => a + l.gst, 0), taxable = x.L.reduce((a, l) => a + l.v, 0), sched = p.kind === "production" ? [[50, "Advance with order"], [30, "Before dispatch"], [20, "On delivery"]] : [[100, "Advance for sampling"]];
  const spec = [["Design", p.design], ["Fabric", p.fabric], ["Colour", p.colour], ["Size / fit", p.fit], ["Cutting ratio", p.ratio], ["Size-wise qty", p.sizes]].filter(a => a[1]);
  sheetOpen(`<style>@page{size:A4 portrait;margin:7mm}.a4{width:196mm;background:#fff;color:#000;color-scheme:light;font:10.5px/1.3 Arial,sans-serif;margin:0 auto}.a4 table{border-collapse:collapse;width:100%;table-layout:fixed;color:#000;background:#fff}.a4 td,.a4 th{color:#000;background:#fff;font-size:10.5px;word-wrap:break-word}@media print{.a4{zoom:1!important;width:100%}#ov,html,body{background:#fff!important}}</style>
  <div class="a4" id="a4"><table><colgroup><col style="width:33%"><col style="width:7%"><col style="width:7%"><col style="width:9%"><col style="width:6.5%"><col style="width:6.5%"><col style="width:6.5%"><col style="width:10%"><col style="width:14.5%"></colgroup>
  <tr><td colspan="9" style="${b};${c};font-size:20px;font-weight:800;padding:6px">PROFORMA INVOICE</td></tr>
  <tr><td colspan="4" style="${b};vertical-align:top;width:50%"><b style="${red};font-size:12px">${esc(C.name)}</b><br>${esc(C.addr).replace(/\n/g, "<br>")}<br>INDIA${C.ph ? "<br>Ph No. - " + esc(C.ph) : ""}${C.email ? " · " + esc(C.email) : ""}${C.gstin ? "<br><b>GSTIN: " + esc(C.gstin) + "</b>" : ""}</td>
   <td colspan="5" style="${b};vertical-align:top"><b>Invoice No. &amp; Date:</b> ${esc(p.no || "DRAFT")} · ${fmt(parse(p.d))}<br><b>Buyer's Order No. &amp; Date:</b> ${esc(p.oref || "–")}<br><b>Other Reference(s):</b> ${esc(p.ref || p.order || "–")}<br><b>Valid till:</b> ${fmt(addWork(parse(p.d), 6))}</td></tr>
  <tr><td colspan="4" style="${b};vertical-align:top"><b>CONSIGNEE:</b> <b style="font-size:11px">${esc(p.client)}</b>${p.brand && p.brand !== p.client ? " – <b>" + esc(p.brand) + "</b>" : ""}${p.drop ? "<br>Drop / sampling no.: " + esc(p.drop) : ""}${cli(p.client).gstin ? "<br>GSTIN: " + esc(cli(p.client).gstin) : ""}<br><b>Ship to:</b> <span style="${red}">${esc(p.addr || "to be shared by the buyer").replace(/\n/g, ", ")}</span></td>
   <td colspan="5" style="${b};vertical-align:top">Origin: INDIA, ${esc((C.state || "").toUpperCase())}<br>Delivery: ${esc((p.country || "India").toUpperCase())}, ${esc((p.state || "–").toUpperCase())}<br>Place of supply: ${esc(p.state || "–")} · ${x.intra ? "CGST + SGST" : "IGST"}<br>Freight: <b>to be paid by buyer</b></td></tr>
  <tr><th style="${b}">DESCRIPTION OF GOODS</th><th style="${b}">HSN</th><th style="${b}">QTY</th><th style="${b}">OUR PRICE<br>INR</th><th style="${b}">SGST<br>%</th><th style="${b}">CGST<br>%</th><th style="${b}">IGST<br>%</th><th style="${b}">TOTAL GST<br>INR</th><th style="${b}">AMOUNT WITH GST<br>INR</th></tr>
  ${piSkus(p).map((k, n) => { const sp = [["Fabric", k.fabric], ["Colour", k.colour], ["Size / fit", k.fit], ["Cutting ratio", k.ratio], ["Size-wise qty", k.sizes]].filter(a => a[1]); return `<tr><td colspan="9" style="${b}"><b style="font-size:11px">${n + 1}. ${esc(k.design || "Design")}</b>${sp.length ? "<br>" + sp.map(([a, v]) => `<b>${a}:</b> ${esc(v)}`).join(" &nbsp;|&nbsp; ") : ""}</td></tr>` + x.L.filter(l => (l.k || 0) === n).map(l => `<tr>${T(esc(l.t), red + ";padding-left:12px")}${T(esc(k.hsn || ""), c)}${T(l.q + (l.q == 1 ? " Pc" : " Pcs"), c)}${T((+l.p).toFixed(2), r)}${x.intra ? T((l.g / 2).toFixed(2), c) + T((l.g / 2).toFixed(2), c) + T("N/A", c) : T("N/A", c) + T("N/A", c) + T((+l.g).toFixed(2), c)}${T(l.gst.toFixed(2), r)}${T(l.tot.toFixed(2), r)}</tr>`).join(""); }).join("")}
  <tr><td colspan="4" rowspan="${4 + sched.length}" style="${b};vertical-align:top"><b>BANK DETAILS</b><br>${esc(C.bank || "– add in Billing → Company details –").replace(/\n/g, "<br>")}<br><br><b>PLEASE SHARE A SCREENSHOT ONCE PAYMENT HAS BEEN MADE</b><br><br><b>Amount in words:</b> Rupees ${words(x.grand)} only</td>
   <td colspan="4" style="${b};${r}">Taxable value</td>${T(taxable.toFixed(2), r)}</tr>
  <tr><td colspan="4" style="${b};${r}">Total GST</td>${T(gstT.toFixed(2), r)}</tr>
  <tr><td colspan="4" style="${b};${r}">Advance <span style="${red}">(if any)</span> / Outstanding <span style="${red}">(if any)</span></td>${T("−" + (+p.adv || 0).toFixed(2) + " / +" + (+p.outst || 0).toFixed(2), r)}</tr>
  <tr><td colspan="4" style="${b};${r}"><b>GRAND TOTAL</b></td>${T("<b>" + x.grand.toFixed(2) + "</b>", r + ";font-size:11px")}</tr>
  ${sched.map(([pc, l]) => `<tr><td colspan="4" style="${b};${r}">${pc}% – ${l}</td>${T(Math.round(x.tot * pc / 100).toFixed(2), r)}</tr>`).join("")}
  <tr><td colspan="9" style="${b};vertical-align:top"><b>TERMS &amp; CONDITIONS</b><ol style="margin:2px 0 0 16px;padding:0">${terms.map(t => `<li${/freight|advance|36%/i.test(t) ? ` style="font-weight:700"` : ""}>${esc(t)}</li>`).join("")}</ol></td></tr>
  <tr><td colspan="5" style="${b};vertical-align:top"><b>Declaration:</b> We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.<br><br>Buyer's acceptance (sign &amp; stamp): ____________________</td><td colspan="4" style="${b};${c};vertical-align:top">Signature &amp; Date<br><b style="font-size:11px">FOR ${esc(C.name.toUpperCase())}</b><br><br><br><b>AUTHORISED SIGNATORY</b></td></tr>
  </table></div>`);
  const el = document.getElementById("a4"); if (el) { el.style.zoom = 1; const k = Math.min(1, (window.innerWidth - 24) / el.offsetWidth); el.style.zoom = k; }
};
piWa = function (id) {
  const p = S.pi.find(x => x.id === id), x = piCalc(p), ph = phoneOf(p.client) || ((S.leads || []).find(l => l.id === p.lead) || {}).c || "";
  return wa(ph, `Hi ${p.client}! Sharing proforma invoice ${p.no}:\n${piSkus(p).map((k, n) => `*${n + 1}. ${k.design || "Design"}*${k.fabric ? ", " + k.fabric : ""}${k.colour ? ", " + k.colour : ""}${k.ratio ? " (ratio " + k.ratio + ")" : ""}\n` + x.L.filter(l => (l.k || 0) === n).map(l => `• ${l.t}: ${l.q} × ₹${l.p} + GST ${l.g}% = ₹${l.tot.toFixed(0)}`).join("\n")).join("\n")}\nGrand total: ${inr(x.grand)} (freight extra, paid by buyer)\n${p.kind === "sample" ? "Terms: 100% advance for sampling." : "Terms: 50% advance, 30% before dispatch, 20% on delivery."}\n${co().bank ? "\n" + co().bank + "\n" : ""}Please share a screenshot once payment is made. PDF attached. – ${co().name}`);
};
// company details card: terms editable
const _vb = viewBill;
viewBill = function () { return _vb().replace(`<label>Bank details (printed on invoices)`, `<label>PI terms & conditions (one per line)<textarea style="min-height:160px" onchange="co().terms=this.value;save()">${esc(co().terms || PI_TERMS.join("\n"))}</textarea></label><label>Bank details (printed on invoices)`); };
postInit(); render();
