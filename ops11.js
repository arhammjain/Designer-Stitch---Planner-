// Round 12: PI → JO goes through the normal New-order form (all dropdowns: style codes + saved size charts,
// fabrics, vendors, ratios…), one article after another. PI article fields get dropdowns too.
let convQ = null;
function convDraft(p, k, n, x) {
  const L = x.L.filter(l => (l.k || 0) === n), val = Math.round(L.reduce((a, l) => a + l.tot, 0)), qty = p.kind === "sample" ? Math.max(1, +(L[0] || {}).q || 1) : Math.max(...L.map(l => +l.q || 0), 1);
  const d = { ...blank(), kind: p.kind === "sample" ? "sample" : "production", type: k.type || "full", buyer: p.client, style: k.design || "", code: k.code || "", gar: k.gar || "tee", fabric: k.fabric || "", colour: k.colour || "", trims: k.trims || bomText(k.gar || "tee"), pnotes: k.pnotes || "", szn: k.szn || k.sizes || "", ratio: k.ratio || "", wash: k.wash || "", qty, due: /^\d{4}-\d\d-\d\d$/.test(k.due || "") ? k.due : "", value: val, emb: !!k.emb, start: today() };
  const ch = d.code && (S.charts || {})[d.code]; if (ch) { d.chart = JSON.parse(JSON.stringify(ch.chart)); d.gar = ch.gar || d.gar; }
  return d;
}
piConvert = function (id) {
  if (piD && piD.id === id) piSave(false);
  const p = S.pi.find(x => x.id === id), x = piCalc(p), ks = piSkus(p);
  convQ = { pid: id, items: ks.map((k, n) => ({ d: convDraft(p, k, n, x), name: k.design || "Article " + (n + 1) })), i: 0, made: [], paid: piPaid(p), grand: x.grand };
  piD = null; $("#ov").hidden = true; convLoad();
};
function convLoad() { const it = convQ.items[convQ.i]; D = it.d; editId = null; msg = ""; tab = "new"; render(); window.scrollTo(0, 0); }
function convSkip() { convQ.i++; if (convQ.i < convQ.items.length) convLoad(); else convFinish(); }
function convCancel() { convQ = null; D = blank(); tab = "pi"; render(); }
function convFinish() {
  const q = convQ, p = S.pi.find(x => x.id === q.pid); convQ = null; if (!p) return;
  if (q.made.length) { p.conv = (p.conv || []).concat(q.made); p.convD = today(); }
  const l = (S.leads || []).find(z => z.id === p.lead); if (l && q.made.length) { l.st = "Won"; l.wd = l.wd || today(); (l.log = l.log || []).unshift({ d: today(), t: `${p.no} paid – orders ${q.made.join(", ")} created`, by: tn("sales") }); }
  if (!(S.clients || []).includes(p.client)) (S.clients = S.clients || []).push(p.client);
  save(); msg = q.made.length ? `${p.no} converted: ${q.made.join(", ")}. Advance recorded on each order.` : ""; tab = "orders"; D = blank(); render();
}
const _ao11 = addOrder;
addOrder = function () {
  const n = S.orders.length; _ao11();
  if (convQ && S.orders.length > n) {
    const o = ordr(open), it = convQ.items[convQ.i], share = convQ.grand ? (+it.d.value || 0) / convQ.grand : 0;
    o.pi = (S.pi.find(x => x.id === convQ.pid) || {}).no; o.rec = o.rec || {}; o.rec.adv = Math.round(convQ.paid * share); o.recD = { adv: today() }; save();
    convQ.made.push(o.no); convQ.i++;
    if (convQ.i < convQ.items.length) { $("#ov").hidden = true; convLoad(); } else convFinish();
  }
};
const _vn11 = viewNew;
viewNew = function () {
  const h = _vn11(); if (!convQ) return h; const it = convQ.items[convQ.i], p = S.pi.find(x => x.id === convQ.pid) || {};
  return `<div class="hero" style="--h1:#2b8a3e;--h2:#0c8599"><div style="font-size:30px">📄→📦</div><div><b>${esc(p.no)} → job order ${convQ.i + 1} of ${convQ.items.length}</b><br><span>${esc(it.name)} for ${esc(p.client)}. Check every field (pick the style code to load its size chart), then tap Save.${convQ.made.length ? " Done so far: " + convQ.made.join(", ") : ""}</span></div></div>
  <div class="btns" style="margin:-4px 0 10px">${convQ.items.length > 1 ? `<button onclick="convSkip()">Skip this article</button>` : ""}<button class="dg" onclick="convCancel()">Cancel conversion</button></div>` + h;
};
// PI article fields: dropdowns for style code, fabric, colour, wash
const colourList = () => [...new Set(S.orders.map(o => o.colour).filter(Boolean))].sort();
function artCode(n, v) {
  const k = piSkus(piD)[n], s = S.styles.find(x => x.code === v), ch = (S.charts || {})[v];
  k.code = v; if (s) { if (!k.design) k.design = s.style || ""; }
  if (ch) { if (ch.gar) artGar(n, ch.gar); k.szn = k.szn || "as per saved size chart " + v; }
  const last = S.orders.filter(o => o.code === v).pop(); if (last) { ["fabric", "colour", "ratio", "pnotes", "wash"].forEach(f => { if (!k[f] && last[f]) k[f] = last[f]; }); if (!k.trims || k.trims === k._auto) k.trims = last.trims || k.trims; }
  render();
}
const _ad11 = artDetails;
artDetails = function (n) {
  let h = _ad11(n);
  h = h.replace(/<label>Pattern \/ style code<input value="([^"]*)"[^>]*><\/label>/, (m, v) => `<label>Pattern / style code<input value="${v}" list="pc_l" placeholder="type to search codes" onchange="artCode(${n},this.value.split(' ')[0])"></label>`)
       .replace(/<label>Wash \/ finish<input value="([^"]*)" placeholder="([^"]*)" onchange="([^"]*)"><\/label>/, (m, v, ph, oc) => `<label>Wash / finish<input value="${v}" placeholder="${ph}" list="wa_l" onchange="${oc}"></label>`);
  if (n === 0) h += `<datalist id="pc_l">${S.styles.map(s => `<option value="${esc(s.code)}">${esc([s.style, s.buyer, s.cat].filter(Boolean).join(" · "))}</option>`).join("")}</datalist><datalist id="fb_l">${fabricList().map(f => `<option value="${esc(f)}">`).join("")}</datalist><datalist id="cl_l">${colourList().map(c => `<option value="${esc(c)}">`).join("")}</datalist><datalist id="wa_l">${["N/A", "Enzyme wash", "Silicone wash", "Acid wash", "Stone wash", "Garment dye", "Tie-dye"].map(w => `<option value="${w}">`).join("")}</datalist>`;
  return h;
};
const _vpi11 = viewPI;
viewPI = function () {
  let h = _vpi11(); if (!piD) return h;
  return h.replace(/(<label>Fabric \(type, GSM\)<input )/g, '$1list="fb_l" ').replace(/(<label>Colour<input )/g, '$1list="cl_l" ').replace(/(<label>Design name<input )/g, '$1list="ds_l" ') + `<datalist id="ds_l">${[...new Set(S.styles.map(s => s.style).concat(S.orders.map(o => o.style)).filter(Boolean))].map(s => `<option value="${esc(s)}">`).join("")}</datalist>`;
};
render();
