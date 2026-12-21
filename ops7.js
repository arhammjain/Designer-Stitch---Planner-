// Round 8: PI → orders. Each article on a PI carries the order details; payments are logged on the PI;
// once the advance is in, one tap turns every article into its own job / sample order.

const nextCode = () => "DS" + String(Math.max(0, ...S.styles.map(s => parseInt((s.code || "").slice(2)) || 0)) + 1).padStart(2, "0");
const artNeed = (p, k) => p.kind === "sample" ? [["code", "pattern code"], ["fabric", "fabric"], ["colour", "colour"]] : [["fabric", "fabric"], ["colour", "colour"], ["trims", "trims & labels"], ["pnotes", "print / embroidery notes"], ["szn", "size chart"], ["ratio", "cutting ratio"], ["wash", "wash / finish"]];
const artMiss = (p, n) => { const k = piSkus(p)[n]; return artNeed(p, k).filter(([f]) => f === "code" ? false : !String(k[f] || (f === "szn" ? k.sizes : "") || "").trim()).map(x => x[1]); };
function artGar(n, g) { const k = piSkus(piD)[n]; k.gar = g; if (!k.trims || k.trims === k._auto) k.trims = k._auto = bomText(g); k.hsn = HSN[g] || HSN[(GAR[g] || {}).base] || k.hsn; render(); }
function artDetails(n) {
  const p = piD, k = piSkus(p)[n], miss = artMiss(p, n), sf = (f, l, ph = "") => `<label>${l}<input value="${esc(k[f] || "")}" placeholder="${ph}" onchange="skuSet(${n},'${f}',this.value);render()"></label>`;
  if (!k.gar) { k.gar = "tee"; } if (!k.trims) k.trims = k._auto = bomText(k.gar);
  return `<details ${miss.length && (p.pay || []).length ? "open" : ""} style="margin-top:8px"><summary><b>📋 Order details</b> ${miss.length ? `<span class="chip am">${miss.length} to fill: ${esc(miss.join(", "))}</span>` : `<span class="chip gn">ready to become an order</span>`}</summary>
  <div class="g2"><label>Garment<select onchange="artGar(${n},this.value)">${Object.entries(GAR).map(([g, v]) => `<option value="${g}" ${k.gar === g ? "selected" : ""}>${esc(v.n)}</option>`).join("")}</select></label>
  <label>Order type<select onchange="skuSet(${n},'type',this.value)">${Object.entries(TYPES).map(([t, v]) => `<option value="${t}" ${(k.type || "full") === t ? "selected" : ""}>${esc(v.n)}</option>`).join("")}</select></label>
  ${sf("code", "Pattern / style code", "blank = new code")}${sf("due", "Delivery date promised", "yyyy-mm-dd")}${sf("szn", "Size chart", "S 20/27, M 21/28 … or 'as per tech pack'")}${sf("wash", "Wash / finish", "N/A, enzyme wash…")}</div>
  <label>Print / embroidery notes<textarea onchange="skuSet(${n},'pnotes',this.value);render()" placeholder="Front: puff print 3 colours 10 in; back: HD print 12 in">${esc(k.pnotes || "")}</textarea></label>
  <label>Trims & labels (filled from the garment – edit if needed)<textarea onchange="skuSet(${n},'trims',this.value);render()">${esc(k.trims || "")}</textarea></label>
  <label class="ck"><input type="checkbox" ${k.emb ? "checked" : ""} onchange="skuSet(${n},'emb',this.checked)"> Needs embroidery or other outsourced work</label></details>`;
}
// payments on a PI
const piPaid = p => (p.pay || []).reduce((a, x) => a + (+x.amt || 0), 0);
const piNeed = p => Math.round(piCalc(p).grand * (p.kind === "sample" ? 1 : 0.5));
function piPay(id) {
  const p = S.pi.find(x => x.id === id), g = k => (document.getElementById(k + id) || {}).value || "", a = +g("pp_a");
  if (!a) { alert("Enter the amount received."); return; }
  (p.pay = p.pay || []).push({ amt: a, d: g("pp_d") || today(), mode: g("pp_m"), ref: g("pp_r") }); if (piD && piD.id === id) piD.pay = p.pay;
  const l = (S.leads || []).find(x => x.id === p.lead); if (l) (l.log = l.log || []).unshift({ d: today(), t: `Payment ${inr(a)} received against ${p.no}`, by: tn("accounts") });
  save(); render();
}
function piConvert(id) {
  if (piD && piD.id === id) piSave(false);
  const p = S.pi.find(x => x.id === id), ks = piSkus(p), bad = ks.map((k, n) => [n, artMiss(p, n)]).filter(([, m]) => m.length);
  if (bad.length) { piD = JSON.parse(JSON.stringify(p)); tab = "pi"; render(); setTimeout(() => alert("Fill these before the orders can be made:\n" + bad.map(([n, m]) => `Article ${n + 1} (${ks[n].design || "no name"}): ${m.join(", ")}`).join("\n")), 100); return; }
  const x = piCalc(p), paid = piPaid(p), made = [];
  ks.forEach((k, n) => {
    const L = x.L.filter(l => (l.k || 0) === n), val = Math.round(L.reduce((a, l) => a + l.tot, 0)), qty = p.kind === "sample" ? Math.max(1, +(L[0] || {}).q || 1) : Math.max(...L.map(l => +l.q || 0), 1);
    D = { ...blank(), kind: p.kind === "sample" ? "sample" : "production", type: k.type || "full", buyer: p.client, style: k.design || "", code: k.code || nextCode(), gar: k.gar || "tee", fabric: k.fabric || "", colour: k.colour || "", trims: k.trims || bomText(k.gar || "tee"), pnotes: k.pnotes || "N/A", szn: k.szn || k.sizes || "", ratio: k.ratio || "", wash: k.wash || "N/A", qty, due: /^\d{4}-\d\d-\d\d$/.test(k.due || "") ? k.due : "", value: val, emb: !!k.emb, start: today() };
    const before = S.orders.length; addOrder();
    if (S.orders.length > before) { const o = ordr(open); o.pi = p.no; o.rec = o.rec || {}; const share = x.grand ? val / x.grand : 0; o.rec.adv = Math.round(paid * share); o.recD = { adv: today() }; made.push(o.no); }
  });
  $("#ov").hidden = true;
  p.conv = made; p.convD = today(); const l = (S.leads || []).find(z => z.id === p.lead); if (l) { l.st = "Won"; l.wd = l.wd || today(); (l.log = l.log || []).unshift({ d: today(), t: `${p.no} paid – orders ${made.join(", ")} created`, by: tn("sales") }); }
  if (!(S.clients || []).includes(p.client)) (S.clients = S.clients || []).push(p.client);
  save(); piD = null; msg = `${p.no} converted: ${made.join(", ")}. Advance recorded on each order.`; tab = "orders"; render();
}
function piPayCard(p) {
  if (!p.no) return "";
  const paid = piPaid(p), need = piNeed(p), ok = paid >= need - 1;
  return `<div class="card" style="border-left:4px solid ${p.conv ? "var(--gn)" : ok ? "var(--gn)" : "var(--am)"}"><b>💰 Payment against ${esc(p.no)}</b> <span class="mu">received ${inr(paid)} of ${inr(piCalc(p).grand)} · ${p.kind === "sample" ? "100%" : "50%"} advance needed: ${inr(need)}</span>
  ${(p.pay || []).map(x => `<div class="mu">• ${fmt(parse(x.d))} – ${inr(x.amt)} ${esc(x.mode || "")} ${esc(x.ref || "")}</div>`).join("")}
  ${p.conv ? `<div class="chip gn" style="margin-top:6px">✅ Orders made: ${esc(p.conv.join(", "))}</div>` : `<div class="g2"><label>Amount ₹<input id="pp_a${p.id}" type="number"></label><label>Date<input id="pp_d${p.id}" type="date" value="${today()}"></label><label>Mode<select id="pp_m${p.id}"><option>Bank transfer / UPI</option><option>Cash</option><option>Cheque</option></select></label><label>UTR / reference<input id="pp_r${p.id}"></label></div>
  <div class="btns"><button onclick="piPay('${p.id}')">Record payment</button>${paid > 0 ? `<button class="pri" onclick="piConvert('${p.id}')">✅ Convert to ${piSkus(p).length > 1 ? piSkus(p).length + " orders" : "an order"}</button>` : ""}</div>${paid > 0 && !ok ? `<div class="mu">⚠️ Less than the required advance – convert only if you agree to start.</div>` : ""}`}</div>`;
}
const _vpi7 = viewPI;
viewPI = function () {
  let h = _vpi7();
  if (piD) { const sp = (S.pi || []).find(x => x.id === piD.id); return h + (sp ? piPayCard(sp) : ""); }
  // list: payment status + convert on every saved PI
  (S.pi || []).forEach(p => { const st = p.conv ? `<span class="chip gn">orders ${esc(p.conv.join(", "))}</span>` : piPaid(p) ? `<span class="chip ${piPaid(p) >= piNeed(p) - 1 ? "gn" : "am"}">paid ${inr(piPaid(p))}</span>` : `<span class="chip rd">awaiting payment</span>`;
    h = h.replace(`<b>${esc(p.no)}</b> · ${esc(p.client)}<br>`, `<b>${esc(p.no)}</b> · ${esc(p.client)} ${st}<br>`).replace(`<button onclick="piSheet('${p.id}')">📄 View / PDF</button>`, `<button onclick="piSheet('${p.id}')">📄 View / PDF</button>${p.conv ? "" : `<button onclick="piD=JSON.parse(JSON.stringify(S.pi.find(x=>x.id==='${p.id}')));render();setTimeout(()=>window.scrollTo(0,document.body.scrollHeight),50)">💰 Payment / convert</button>`}`); });
  return h;
};
const _ex7 = extraTasks;
extraTasks = function () {
  const t = _ex7();
  (S.pi || []).filter(p => !p.conv && piPaid(p) > 0).forEach(p => { const miss = piSkus(p).map((k, n) => artMiss(p, n).length).reduce((a, b) => a + b, 0);
    t.push([92, miss ? `${p.no} ${p.client} has paid – fill ${miss} missing order details, then convert to orders` : `${p.no} ${p.client} has paid ${inr(piPaid(p))} – convert to orders now`, `tab='pi';piD=JSON.parse(JSON.stringify(S.pi.find(x=>x.id==='${p.id}')));render()`, "sales"]); });
  (S.pi || []).filter(p => !p.conv && !piPaid(p) && p.d <= daysAgo(3) && p.d >= daysAgo(30)).forEach(p => t.push([57, `Follow up payment for ${p.no} (${p.client}, ${inr(piCalc(p).grand)}) – sent ${fmt(parse(p.d))}`, `tab='pi';render()`, "sales"]));
  return t;
};
render();
