// Round 22: zippers are stored size by size. Full zip = 28" or 30", quarter zip = 8"; every size has its own
// stock, minimum and shortage. Each order says which size it takes (or a mix), so the store and Buy list count the right one.

const ZRE = /^Zipper (\d+(?:\.\d+)?)"/i, ZBASE = [["zp8", 'Zipper 8" (close-end)'], ["zp28", 'Zipper 28" (open-end)'], ["zp30", 'Zipper 30" (open-end)']];
const zSize = n => (String(n).match(ZRE) || [])[1] || "";
const zItems = () => S.inv.items.filter(x => zSize(x.name)).sort((a, b) => zSize(a.name) - zSize(b.name));
const zName = z => (zItems().find(x => zSize(x.name) === String(z)) || {}).name || `Zipper ${z}" (${+z <= 12 ? "close-end" : "open-end"})`;
const zOld = () => S.inv.items.find(x => /^zippers?$/i.test(x.name.trim()));
function zipInit() {
  if (!S.inv || !S.inv.items) return;
  ZBASE.forEach(([id, name]) => { if (!S.inv.items.some(x => zSize(x.name) === zSize(name))) S.inv.items.push({ id, name, unit: "pcs", min: 0, per: 0, cat: "zipper" }); });
  // the old single "Zippers" line goes away once it holds no history; with stock it stays until sorted into sizes
  S.inv.items = S.inv.items.filter(x => !(/^zippers?$/i.test(x.name.trim()) && !S.inv.log.some(l => l.item === x.id) && !(S.inv.needs || []).some(n => n.item === x.id)));
  S.inv.items.forEach(x => { if (/zipper/i.test(x.name) && ["generic", "legacy", undefined].includes(x.cat)) x.cat = "zipper"; if (zSize(x.name)) x.per = 0; });
  S.orders.forEach(o => { if (o.done < stagesOf(o).length) zipTrims(o); });
}
const _fix21 = fix;
fix = function () { _fix21(); try { zipInit(); } catch (e) { console.error(e); } };

// ---------- which zipper an order takes ----------
// Rule: full zip = 28" up to XL, 30" above XL. A zip that runs from the hem up over the mouth = 30" in every size.
["track", "jacket"].forEach(g => BOM[g].forEach(b => { if (zSize(b[0]) === "26") b[0] = 'Zipper 28" (open-end)'; }));
const zAuto = g => bomOf(g).map(b => zSize(b[0])).filter(Boolean)[0] || "";
const zMain = o => o.zip === "none" ? "" : o.zip === "face" ? "30" : (o.zip || zAuto(o.gar));
const zRule = o => !o.zip && !o.zip2 && zAuto(o.gar) === "28"; // sizes decide
const ZS = ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL"];
const zNorm = t => { t = t.toUpperCase().replace(/\s/g, ""); return ({ XXS: "2XS", SMALL: "S", MEDIUM: "M", LARGE: "L", XXL: "2XL", XXXL: "3XL", XXXXL: "4XL" })[t] || t; };
function zSizes(o) { // share of each size: cutting count, else ratio boxes, else the typed ratio
  const pick = m => { const x = {}; for (const k in m || {}) if (+m[k] > 0) x[zNorm(k)] = +m[k]; return Object.keys(x).length ? x : null; };
  const a = pick(o.cut) || pick(o.rs); if (a) return a;
  const t = String(o.ratio || "").toUpperCase(), T = "(XXXXL|XXXL|XXL|XXS|[2-7]XL|2XS|XL|XS|SMALL|MEDIUM|LARGE|S|M|L)";
  const g = t.match(new RegExp("\\b" + T + "\\s*(?:TO|-|–)\\s*" + T + "\\b"));
  if (g) { const i = ZS.indexOf(zNorm(g[1])), j = ZS.indexOf(zNorm(g[2])); if (i >= 0 && j >= i) return Object.fromEntries(ZS.slice(i, j + 1).map(s => [s, 1])); }
  const x = {}; for (const m of t.matchAll(new RegExp("(?:^|[^A-Z0-9.])" + T + "\\s*[:=\\-–]?\\s*(\\d+(?:\\.\\d+)?)(?![\\d.]*X)", "g"))) if (+m[2] > 0) x[zNorm(m[1])] = +m[2];
  if (Object.keys(x).length) return x;
  const one = t.trim().match(new RegExp("^" + T + "$")); return one ? { [zNorm(one[1])]: 1 } : null;
}
function zBig(o) { const x = zSizes(o); if (!x) return null; let a = 0, b = 0; for (const k in x) { a += x[k]; if (ZS.indexOf(k) > 5) b += x[k]; } return Math.round((+o.qty || 0) * b / a); }
function zipOf(o) { // [size, pcs] for the whole order
  const m = zMain(o), q = +o.qty || 0; if (!m) return [];
  if (zRule(o)) { const b = zBig(o) || 0; return [["28", q - b], ["30", b]].filter(a => a[1] > 0); }
  const q2 = o.zip2 && o.zip2 !== m ? Math.min(q, Math.max(0, +o.zip2q || 0)) : 0;
  return [[m, q - q2], [o.zip2, q2]].filter(a => a[1] > 0);
}
const bomFor = o => bomOf(o.gar).filter(b => !zSize(b[0])).map(([it, u, q]) => [it, u, q * o.qty]).concat(zipOf(o).map(([z, q]) => [zName(z), "pcs", q]));
bomNeed = function () {
  const need = {};
  active().filter(o => o.kind === "production" && ["full", "blank", "bfab"].includes(o.type)).forEach(o => bomFor(o).forEach(([it, u, q]) => { const k = it.toLowerCase(); need[k] = need[k] || { it, u, req: 0, orders: [] }; need[k].req += q * 1.03; need[k].orders.push(o.no); }));
  return Object.values(need).map(n => { const x = S.inv.items.find(i => i.name.toLowerCase() === n.it.toLowerCase()), iss = x ? n.orders.reduce((a, no) => a + issuedTo(no, x.id), 0) : 0, b = x ? bal(x.id) : 0; return { ...n, x, iss, bal: b, short: Math.max(0, n.req - iss - b) }; });
};
const ZLINE = /^Zipper \d+(\.\d+)?" \((open|close)-end\) – (1 pcs\/pc|\d+ pcs|all other pieces|sizes .+)$/;
function zipTrims(o, add) { // keep the app's own zipper line in the trims list (printed on the job order) right; lines you typed yourself are never touched
  const was = o.trims || "", a = was.split("\n"), i = a.findIndex(l => ZLINE.test(l.trim())); if (!was.trim() || (i < 0 && (!add || a.some(l => /zip/i.test(l))))) return;
  const m = zMain(o), Z = zipOf(o), big = zRule(o) ? zBig(o) : 0;
  const L = !m ? [] : zRule(o) && (big || big === null) ? (big !== null && big >= +o.qty ? [`${zName("30")} – 1 pcs/pc`] : [`${zName("28")} – sizes up to XL`, `${zName("30")} – sizes 2XL and above`]) : Z.length > 1 ? [`${zName(o.zip2)} – ${Z[1][1]} pcs`, `${zName(m)} – all other pieces`] : [`${zName(Z[0] ? Z[0][0] : m)} – 1 pcs/pc`];
  const rest = a.filter(l => !ZLINE.test(l.trim())); rest.splice(i < 0 ? rest.length : i, 0, ...L);
  o.trims = rest.join("\n"); if (o._auto === was) o._auto = o.trims;
}
function zipSet(id, k, v) { const o = id ? ordr(id) : D; o[k] = v; if (k === "zip2" && !v) o.zip2q = ""; if (k === "zip") o.zip2 = o.zip2q = ""; zipTrims(o, 1); if (id) save(); render(); }
function zipSay(o) { const b = zBig(o), q = +o.qty || 0; return b === null ? `⚠️ Fill the cutting ratio. Until then all ${q} are counted as 28".` : `28": <b>${q - b}</b> pcs · 30": <b>${b}</b> pcs`; }
function zipUi(o, id) {
  const a = zAuto(o.gar), m = zMain(o), op = (sel, skip) => zItems().map(x => zSize(x.name)).filter((z, i, l) => z !== skip && l.indexOf(z) === i).map(z => `<option value="${z}" ${String(sel) === z ? "selected" : ""}>${z}"</option>`).join("");
  return `<label>Zipper size<select onchange="zipSet('${id}','zip',this.value)"><option value="">${a === "28" ? 'By garment size' : a ? `As per garment (${a}")` : "No zipper"}</option><option value="face" ${o.zip === "face" ? "selected" : ""}>Covers the mouth: 30" in all sizes</option>${op(o.zip)}${a ? `<option value="none" ${o.zip === "none" ? "selected" : ""}>No zipper</option>` : ""}</select></label>` +
    (zRule(o) ? `<div class="mu" id="zpv${id}" style="align-self:end;padding:8px 0">${zipSay(o)}</div>` : m && o.zip !== "face" ? `<label>Some pieces take another size?<select onchange="zipSet('${id}','zip2',this.value)"><option value="">No, all ${m}"</option>${op(o.zip2, m)}</select></label>` : "") +
    (m && o.zip2 && o.zip2 !== m ? `<label>How many pieces take ${esc(o.zip2)}"<input type="number" inputmode="numeric" value="${esc(o.zip2q || "")}" onchange="zipSet('${id}','zip2q',this.value)"></label>` : "");
}
const _vn21 = viewNew;
viewNew = function () { return _vn21().replace("<label>Cutting batches (each", () => zipUi(D, "") + "<label>Cutting batches (each"); };
const _bf21 = bomFill;
bomFill = function () { D.zip = D.zip2 = D.zip2q = ""; _bf21(); zipTrims(D); render(); };
const _pv21 = pv; // the split follows the ratio and quantity as you type
pv = function () { _pv21(); const e = document.getElementById("zpv"); if (e) e.innerHTML = zipSay(D); };
const _rs21 = rsU;
rsU = function () { _rs21(); const e = document.getElementById("zpv"); if (e) e.innerHTML = zipSay(D); };
const _ao21 = addOrder;
addOrder = function () { zipTrims(D); _ao21(); };
const _ex21 = extras;
extras = function (o) { return (zMain(o) || o.zip || /zip/i.test(o.style || "") ? `<div class="card" style="margin-top:8px"><b>Zipper for this order</b><div class="g2">${zipUi(o, o.id)}</div></div>` : "") + _ex21(o); };

// ---------- store ----------
function zipNew() {
  const g = i => document.getElementById(i).value.trim(), z = parseFloat(g("zn_s")); if (!(z > 0)) { alert("Write the zipper size in inches."); return; }
  if (zItems().some(x => +zSize(x.name) === z)) { alert(`${z}" is already in the list. Use "Record a movement" to add stock.`); return; }
  const id = "zp" + String(z).replace(".", "_"); S.inv.items.push({ id, name: `Zipper ${z}" (${g("zn_t")})`, unit: "pcs", min: +g("zn_m") || 0, per: 0, cat: "zipper" });
  const q = parseFloat(g("zn_q")); if (q > 0) S.inv.log.push({ id: id + "o" + Date.now(), d: today(), item: id, t: "in", q, o: "", n: "Opening stock" }); save(); render();
}
function zipSort() { // move old unsized stock into sizes without it looking like leakage
  const old = zOld(), rows = zItems().map(x => [x, parseFloat(document.getElementById("zs_" + x.id).value) || 0]).filter(r => r[1] > 0), t = rows.reduce((a, r) => a + r[1], 0); if (!old || !t) return;
  if (t > bal(old.id)) { alert(`You typed ${t}, but only ${+bal(old.id).toFixed(1)} are recorded. If you really have more, sort these first and then add the rest as "Received".`); return; }
  const id = Date.now(); rows.forEach(([x, q]) => { S.inv.log.push({ id: id + "a" + x.id, d: today(), item: old.id, t: "move", q: -q, o: "", n: "Sorted into " + x.name }, { id: id + "b" + x.id, d: today(), item: x.id, t: "move", q, o: "", n: "Sorted from old Zippers stock" }); }); save(); render();
}
function zipCard() {
  const need = bomNeed(), old = zOld(), ob = old ? bal(old.id) : 0, oth = S.inv.items.filter(x => x.cat === "zipper" && !zSize(x.name) && x !== old);
  return `<div class="card"><b>Zippers (each size is separate)</b><div class="mu">Full zip: 28" up to XL, 30" above XL. Zip that covers the mouth: 30" in all sizes. Quarter zip: 8".</div>` + zItems().map(x => {
    const n = need.find(y => y.x === x), b = bal(x.id), left = n ? Math.max(0, n.req - n.iss) : 0, bad = (n && n.short > .001) || (x.min > 0 && b <= x.min);
    return `<div class="st"><div style="flex:1"><b>${esc(x.name)}</b><small>min <input type="number" style="width:60px;display:inline;padding:2px" value="${x.min}" onchange="itSet('${x.id}','min',this.value)">${left ? ` · orders need ${Math.ceil(left - .001)}` : ""}${n && n.short > .001 ? ` · <b style="color:var(--rd)">short ${Math.ceil(n.short - .001)}</b>` : ""}</small></div><span class="chip ${bad ? "rd" : "gn"}" style="align-self:center;white-space:nowrap">${+b.toFixed(1)} pcs</span></div>`;
  }).join("") + oth.map(itRow).join("") +
    (ob > 0 ? `<div style="margin-top:10px;padding:10px;border-radius:8px;background:var(--aml)"><b>${+ob.toFixed(1)} old zippers have no size</b><div class="mu">Count them and write how many of each size.</div><div class="g2">${zItems().map(x => `<label>${zSize(x.name)}"<input id="zs_${x.id}" type="number" inputmode="numeric"></label>`).join("")}</div><button class="pri" style="margin-top:8px" onclick="zipSort()">Sort into sizes</button></div>` : "") +
    `<details style="margin-top:10px"><summary>Add another zipper size</summary><div class="g2"><label>Size (inches)<input id="zn_s" type="number" inputmode="decimal"></label><label>Type<select id="zn_t"><option>open-end</option><option>close-end</option></select></label><label>Opening stock<input id="zn_q" type="number" inputmode="numeric"></label><label>Minimum<input id="zn_m" type="number" inputmode="numeric"></label></div><button style="margin-top:8px" onclick="zipNew()">Add size</button></details></div>`;
}
const _ig21 = invGroups;
invGroups = function () { return zipCard() + _ig21(); };
// once sorted, the old unsized line is hidden so nobody adds stock to it again (its history stays)
const _vi21 = viewInv;
viewInv = function () { const h = _vi21(), old = zOld(); return old && bal(old.id) <= 0 ? h.replace(new RegExp(`<option value="${old.id}">[^<]*</option>`), "") : h; };
const _ia21 = invAdd;
invAdd = function () { // warn when the wrong size is issued to an order
  const g = i => document.getElementById(i).value, it = S.inv.items.find(x => x.id === g("iv_i")), z = it && zSize(it.name), o = S.orders.find(x => x.no === g("iv_o").trim()), t = g("iv_t"), n = S.inv.log.length; _ia21();
  if (t === "out" && z && o && S.inv.log.length > n) { const u = zipOf(o), m = u.find(a => a[0] === z), i = issuedTo(o.no, it.id);
    const w = !m ? ` Check the size: ${o.no} is set to ${u.length ? u.map(a => a[0] + '"').join(" and ") : "no zipper"}, but ${z}" was issued.` : i > Math.ceil(m[1] * 1.03) ? ` Over-issue: ${o.no} needs ${Math.ceil(m[1] * 1.03)} of ${z}", ${i} issued so far.` : "";
    if (w) { imsg += w; render(); } }
};

// ---------- add any product to the store by hand (tape, needles, tags…) ----------
let itOpen = false, itMsg = "";
const ITUNITS = ["pcs", "rolls", "m", "kg", "cones", "packets", "boxes", "sheets", "pairs", "litres", "dozen"];
function itSave() {
  const g = i => document.getElementById(i).value.trim(), n = [g("nw_n"), g("nw_d")].filter(Boolean).join(" – "), q = parseFloat(g("nw_q")); if (!g("nw_n")) { alert("Write the product name."); return; }
  if (S.inv.items.some(x => x.name.toLowerCase() === n.toLowerCase())) { alert(`"${n}" is already in the store. Use "Record a movement" to add stock.`); return; }
  const id = "i" + Date.now(); S.inv.items.push({ id, name: n, unit: g("nw_u"), min: +g("nw_m") || 0, per: 0, cat: "generic", man: 1 });
  if (q > 0) S.inv.log.push({ id: id + "o", d: today(), item: id, t: "in", q, o: "", n: "Opening stock" });
  itMsg = `${n} added${q > 0 ? ` with ${q} ${g("nw_u")}` : ""}.`; zipInit(); save(); render();
}
function itName(id) { const x = S.inv.items.find(i => i.id === id), n = (prompt("Product name", x.name) || "").trim(); if (!n || n === x.name) return; if (S.inv.items.some(i => i.id !== id && i.name.toLowerCase() === n.toLowerCase())) { alert("Another product already has this name."); return; } x.name = n; save(); render(); }
function itDel(id) {
  const x = S.inv.items.find(i => i.id === id); if (S.inv.log.some(l => l.item === id && l.n !== "Opening stock")) { alert("This product already has stock movements, so it can't be removed."); return; }
  if (!confirm(`Remove ${x.name} from the store?`)) return; S.inv.items = S.inv.items.filter(i => i.id !== id); S.inv.log = S.inv.log.filter(l => l.item !== id); S.inv.needs = S.inv.needs.filter(n => n.item !== id); save(); render();
}
function itCard() {
  const mine = S.inv.items.filter(x => x.man || /^i\d+$/.test(x.id));
  return `<div class="card"><button class="pri" style="width:100%" onclick="itOpen=!itOpen;itMsg='';render()">${itOpen ? "Close" : "➕ Add a product to the store"}</button>${itMsg ? `<div style="margin-top:8px;color:var(--gn);font-weight:600">✓ ${esc(itMsg)}</div>` : ""}${itOpen ? `<div class="g2"><label>Product name<input id="nw_n" placeholder="Tape, needles, tag pins…"></label><label>Size / colour (optional)<input id="nw_d" placeholder="2 inch, brown"></label><label>Counted in<select id="nw_u">${ITUNITS.map(u => `<option>${u}</option>`).join("")}</select></label><label>Stock you have now<input id="nw_q" type="number" inputmode="decimal"></label><label>Remind me to reorder at<input id="nw_m" type="number" inputmode="decimal"></label></div><button class="pri" style="margin-top:10px" onclick="itSave()">Save product</button>` : ""}
  ${itOpen && mine.length ? `<div class="mu" style="margin-top:12px">Products you added</div>` + mine.map(x => `<div class="st" style="align-items:center"><div style="flex:1">${esc(x.name)}<small>${+bal(x.id).toFixed(1)} ${esc(x.unit)}</small></div><button onclick="itName('${x.id}')">Rename</button><button class="dg" onclick="itDel('${x.id}')">Remove</button></div>`).join("") : ""}</div>`;
}
const _vi22 = viewInv;
viewInv = function () { const h = _vi22(), i = h.lastIndexOf('<div class="card"><b>Add a generic item</b>'), j = i < 0 ? -1 : h.indexOf("Add item</button></div>", i); return itCard() + (j < 0 ? h : h.slice(0, i) + h.slice(j + 23)); };
zipInit(); render();

// ---------- drawstrings are bought and stored in pieces, 1 per garment (not metres) ----------
function dsInit() {
  const I = S.inv.items, d = I.find(x => /^drawstrings?$/i.test(x.name.trim()) && x.unit === "m");
  if (d) {
    if (!S.inv.log.some(l => l.item === d.id) && !(S.inv.needs || []).some(n => n.item === d.id && !n.done)) d.unit = "pcs";
    else { d.name = "Drawstring (old stock in metres)"; d.min = 0; d.per = 0; } // metres can't be turned into pieces, so the old figure is kept apart
  }
  if (!I.some(x => /^drawstrings?$/i.test(x.name.trim()))) I.push({ id: "dspcs", name: "Drawstring", unit: "pcs", min: 0, per: 0, cat: "generic" });
  for (const g in S.bomX || {}) S.bomX[g].forEach(b => { if (/^drawstrings?$/i.test(b[0]) && b[1] === "m") { b[1] = "pcs"; b[2] = 1; } });
  S.orders.forEach(o => { if (o.trims && o.done < stagesOf(o).length) o.trims = o.trims.replace(/^Drawstring – [\d.]+ m\/pc$/gm, "Drawstring – 1 pcs/pc"); });
}
const _fix22 = fix;
fix = function () { _fix22(); try { dsInit(); } catch (e) { console.error(e); } };
dsInit(); render();
