// Round 7: PI with many Articles; bank details typed on the PI screen or loaded from a private import link (#co=…),
// so they never need to sit on the public website.

// ---------- private import link: https://…/#co=<base64 JSON> ----------
let coPending = null;
try { const m = location.hash.match(/^#co=([A-Za-z0-9_-]+)/); if (m) { coPending = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))))); history.replaceState(null, "", location.pathname); } } catch (e) { }
function coApply() { if (!coPending) return; Object.assign(co(), coPending); coPending = null; save(); setTimeout(() => { alert("✓ Company address and bank details saved on this phone. They will print on every PI."); render(); }, 300); }
const _fix6 = fix;
fix = function () { _fix6(); if (coPending && S.orders && S.orders.length) coApply(); };
setTimeout(() => { if (coPending && S.orders && S.orders.length) coApply(); }, 3500);

// ---------- Articles ----------
function piSkus(p) {
  if (!p.skus || !p.skus.length) { p.skus = [{ design: p.design || "", fabric: p.fabric || "", colour: p.colour || "", fit: p.fit || "", ratio: p.ratio || "", sizes: p.sizes || "", hsn: p.hsn || "6109" }]; (p.lines || []).forEach(l => { if (l.k === undefined) l.k = 0; }); }
  return p.skus;
}
const skuLines = kind => kind === "sample" ? PI_SAMPLE.map(([t, q, p]) => ({ t, q, p, g: 5 })) : [{ t: "Production pcs as per cutting size ratio", q: 100, p: 0, g: 5 }];
function skuAdd(from) { const S0 = piSkus(piD), k = S0.length; S0.push({ design: "", fabric: "", colour: "", fit: "", ratio: "", sizes: "", hsn: "6109", ...(from || {}).sku }); ((from || {}).lines || skuLines(piD.kind)).forEach(l => piD.lines.push({ ...l, k })); render(); }
function skuFromOrder(id) {
  if (!id) return; const o = ordr(id), rate = +o.value && o.qty ? Math.round(o.value / o.qty) : 0;
  if (!piD.client) { piD.client = o.buyer; piD.brand = o.buyer; const c = cli(o.buyer); piD.state = piD.state || c.state || ""; piD.addr = piD.addr || c.addr || ""; }
  const sku = { design: o.style || o.code || "", fabric: o.fabric || "", colour: o.colour || "", fit: (GAR[o.gar] || {}).n || "", ratio: o.ratio || "", sizes: sizeStr(o), hsn: HSN[o.gar] || HSN[(GAR[o.gar] || {}).base] || "6109", order: o.no };
  const ks = piSkus(piD), blank = ks.length === 1 && !ks[0].design && !ks[0].fabric;
  if (blank) { ks[0] = sku; piD.lines = piD.lines.filter(l => (l.k || 0) !== 0); (o.kind === "sample" ? skuLines("sample") : [{ t: `Production pcs as per cutting size ratio`, q: o.qty, p: rate, g: 5 }]).forEach(l => piD.lines.push({ ...l, k: 0 })); render(); }
  else skuAdd({ sku, lines: o.kind === "sample" ? skuLines("sample") : [{ t: "Production pcs as per cutting size ratio", q: o.qty, p: rate, g: 5 }] });
  piD.drop = piD.drop || o.no; piD.order = [piD.order, o.no].filter(Boolean).join(", ");
}
function skuDel(n) { piD.skus.splice(n, 1); piD.lines = piD.lines.filter(l => l.k !== n).map(l => ({ ...l, k: l.k > n ? l.k - 1 : l.k })); if (!piD.skus.length) skuAdd(); else render(); }
function skuSet(n, k, v) { piD.skus[n][k] = v; }
function lnAdd(n) { piD.lines.push({ t: "", q: 1, p: 0, g: 5, k: n }); render(); }
function lnSet(i, k, v) { piD.lines[i][k] = k === "t" ? v : +v; const e = document.getElementById("pi_tot"); if (e) e.textContent = inr(piCalc(piD).grand); }
function lnDel(i) { piD.lines.splice(i, 1); render(); }
piSet = function (k, v) { piD[k] = v; if (k === "kind") { const n = piSkus(piD).length; piD.lines = []; for (let i = 0; i < n; i++) skuLines(v).forEach(l => piD.lines.push({ ...l, k: i })); } render(); };

// ---------- editor ----------
const _vpi6 = viewPI;
viewPI = function () {
  if (!piD) return _vpi6();
  const p = piD, ks = piSkus(p), x = piCalc(p), C = co();
  const f = (k, l, t = "text", ph = "") => `<label>${l}<input type="${t}" value="${esc(p[k] ?? "")}" placeholder="${ph}" onchange="piD['${k}']=this.value${["state", "adv", "outst"].includes(k) ? ";render()" : ""}"></label>`;
  const sf = (n, k, l, ph = "") => `<label>${l}<input value="${esc(ks[n][k] || "")}" placeholder="${ph}" onchange="skuSet(${n},'${k}',this.value)"></label>`;
  const ords = S.orders.slice().sort((a, b) => (b.buyer === p.client) - (a.buyer === p.client) || (b.id > a.id ? 1 : -1));
  return `<div class="btns" style="margin:0 0 8px"><button onclick="piD=null;render()">‹ All PIs</button></div>
  ${C.bank ? "" : `<div class="card" style="background:var(--aml)"><b>🏦 Bank details – printed on every PI</b><div class="mu">Type them once on this phone (or open the private link I sent you in Claude). They stay on this phone only.</div><textarea id="bk_t" style="min-height:110px" placeholder="ACCOUNT NAME - DESIGNER STITCH&#10;BANK NAME - …&#10;ACCOUNT NUMBER - …&#10;IFSC CODE - …&#10;BRANCH - …"></textarea><button class="pri" style="margin-top:6px" onclick="const v=document.getElementById('bk_t').value.trim();if(v){co().bank=v;save();render()}">Save bank details</button></div>`}
  <div class="card"><b>${p.no ? "Edit " + esc(p.no) : "New proforma invoice"}</b>
  <div class="g2"><label>Client name<input list="pi_cl" value="${esc(p.client)}" onchange="piD.client=this.value;const k=cli(this.value);if(!piD.state)piD.state=k.state;if(!piD.addr)piD.addr=k.addr;render()"><datalist id="pi_cl">${clientList().concat((S.leads || []).map(l => l.n)).map(c => `<option value="${esc(c)}">`).join("")}</datalist></label>${f("brand", "Brand name")}${f("drop", "Client's drop / sampling no.")}${f("oref", "Buyer's order no. & date")}${f("ref", "Other reference")}${f("d", "PI date", "date")}${f("state", "State of delivery", "text", "Delhi, Maharashtra…")}${f("country", "Country of delivery")}</div>
  <label>Kind<select onchange="piSet('kind',this.value)"><option value="sample" ${p.kind === "sample" ? "selected" : ""}>Sampling (100% advance)</option><option value="production" ${p.kind === "production" ? "selected" : ""}>Production (50 / 30 / 20)</option></select></label></div>
  ${ks.map((k, n) => { const L = p.lines.map((l, i) => ({ l, i })).filter(z => (z.l.k || 0) === n), sub = x.L.filter(l => (l.k || 0) === n).reduce((a, l) => a + l.tot, 0);
    return `<div class="card" style="border-left:4px solid var(--ac)"><div class="top" style="cursor:default"><b>Article ${n + 1}${k.design ? " – " + esc(k.design) : ""}</b><span>${inr(sub)} ${ks.length > 1 ? `<button style="padding:3px 9px" onclick="skuDel(${n})">×</button>` : ""}</span></div>
    <div class="g2">${sf(n, "design", "Design name", "Not My Circus Hoodie")}${sf(n, "fabric", "Fabric (type, GSM)", "Cotton fleece 380 GSM")}${sf(n, "colour", "Colour", "Black")}${sf(n, "fit", "Size / fit", "Oversized")}${sf(n, "ratio", "Cutting ratio", "S:M:L:XL = 1:2:2:1")}${sf(n, "hsn", "HSN code", "6110")}</div>${sf(n, "sizes", "Size-wise quantity", "S-17, M-33, L-33, XL-17")}${artDetails(n)}
    ${L.map(({ l, i }) => `<div class="st" style="flex-wrap:wrap"><input style="flex:1 1 100%" value="${esc(l.t)}" placeholder="Line description" onchange="lnSet(${i},'t',this.value)"><label style="flex:1">Qty<input type="number" value="${l.q}" onchange="lnSet(${i},'q',this.value)"></label><label style="flex:1">Price ₹<input type="number" value="${l.p}" onchange="lnSet(${i},'p',this.value)"></label><label style="flex:1">GST %<input type="number" value="${l.g}" onchange="lnSet(${i},'g',this.value)"></label><button style="align-self:end" onclick="lnDel(${i})">×</button></div>`).join("")}
    <div class="btns"><button onclick="lnAdd(${n})">+ Line</button></div></div>`; }).join("")}
  <div class="card"><div class="btns" style="margin:0"><button class="pri" onclick="skuAdd()">➕ Add another article</button></div>
  <label>…or add an article from an order<select onchange="skuFromOrder(this.value)"><option value="">– pick an order –</option>${ords.slice(0, 80).map(o => `<option value="${o.id}">${esc(o.no)} · ${esc(o.buyer)} · ${esc(o.style || "")} ${esc(o.colour || "")}</option>`).join("")}</select></label></div>
  <div class="card"><div class="g2">${f("adv", "Advance received ₹", "number")}${f("outst", "Outstanding ₹ (old dues)", "number")}</div>
  <label>Shipping address<textarea onchange="piD.addr=this.value">${esc(p.addr || "")}</textarea></label>
  <div style="font-size:20px;margin-top:10px">${ks.length} Article${ks.length > 1 ? "s" : ""} · Grand total: <b id="pi_tot">${inr(x.grand)}</b></div>
  <div class="btns"><button class="pri" onclick="piSave()">💾 Save + view PDF</button>${p.no ? `<a class="btn" target="_blank" href="${piWa(p.id)}" onclick="piSave(false)">💬 Send on WhatsApp</a>` : ""}</div></div>`;
};
// list screen: bank warning
const _vpi6b = viewPI;
viewPI = function () { const h = _vpi6b(); return !piD && !co().bank ? `<div class="card" style="background:var(--aml)">🏦 Bank details are not on this phone yet – open any PI (or New PI) to add them.</div>` + h : h; };
// PI from an order or a lead starts with one Article filled in
const _pfo6 = piFromOrder;
piFromOrder = function (id) { _pfo6(id); piD.skus = null; piSkus(piD); render(); };
render();
