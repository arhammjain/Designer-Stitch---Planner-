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
}
const _fix21 = fix;
fix = function () { _fix21(); try { zipInit(); } catch (e) { console.error(e); } };

// ---------- which zipper an order takes ----------
const zAuto = g => bomOf(g).map(b => zSize(b[0])).filter(Boolean)[0] || "";
const zMain = o => o.zip === "none" ? "" : (o.zip || zAuto(o.gar));
function zipOf(o) { // [size, pcs] for the whole order
  const m = zMain(o), q = +o.qty || 0; if (!m) return [];
  const q2 = o.zip2 && o.zip2 !== m ? Math.min(q, Math.max(0, +o.zip2q || 0)) : 0;
  return [[m, q - q2], [o.zip2, q2]].filter(a => a[1] > 0);
}
const bomFor = o => bomOf(o.gar).filter(b => !zSize(b[0])).map(([it, u, q]) => [it, u, q * o.qty]).concat(zipOf(o).map(([z, q]) => [zName(z), "pcs", q]));
bomNeed = function () {
  const need = {};
  active().filter(o => o.kind === "production" && ["full", "blank", "bfab"].includes(o.type)).forEach(o => bomFor(o).forEach(([it, u, q]) => { const k = it.toLowerCase(); need[k] = need[k] || { it, u, req: 0, orders: [] }; need[k].req += q * 1.03; need[k].orders.push(o.no); }));
  return Object.values(need).map(n => { const x = S.inv.items.find(i => i.name.toLowerCase() === n.it.toLowerCase()), iss = x ? n.orders.reduce((a, no) => a + issuedTo(no, x.id), 0) : 0, b = x ? bal(x.id) : 0; return { ...n, x, iss, bal: b, short: Math.max(0, n.req - iss - b) }; });
};
function zipTrims(o) { // keep the zipper line in the trims list (printed on the job order) the same as the choice
  const was = o.trims || ""; if (!was.trim()) return;
  const m = zMain(o), mix = zipOf(o).length > 1, L = !m ? [] : mix ? [`${zName(o.zip2)} – ${zipOf(o)[1][1]} pcs`, `${zName(m)} – all other pieces`] : [`${zName(zipOf(o)[0] ? zipOf(o)[0][0] : m)} – 1 pcs/pc`];
  const a = was.split("\n"), i = a.findIndex(l => zSize(l.trim())), rest = a.filter(l => !zSize(l.trim())); rest.splice(i < 0 ? rest.length : i, 0, ...L);
  o.trims = rest.join("\n"); if (o._auto === was) o._auto = o.trims;
}
function zipSet(id, k, v) { const o = id ? ordr(id) : D; o[k] = v; if (k === "zip2" && !v) o.zip2q = ""; zipTrims(o); if (id) save(); render(); }
function zipUi(o, id) {
  const a = zAuto(o.gar), m = zMain(o), op = (sel, skip) => zItems().map(x => zSize(x.name)).filter((z, i, l) => z !== skip && l.indexOf(z) === i).map(z => `<option value="${z}" ${String(sel) === z ? "selected" : ""}>${z}"</option>`).join("");
  return `<label>Zipper size<select onchange="zipSet('${id}','zip',this.value)"><option value="">${a ? `As per garment (${a}")` : "No zipper"}</option>${op(o.zip)}${a ? `<option value="none" ${o.zip === "none" ? "selected" : ""}>No zipper</option>` : ""}</select></label>` +
    (m ? `<label>Some pieces take another size?<select onchange="zipSet('${id}','zip2',this.value)"><option value="">No, all ${m}"</option>${op(o.zip2, m)}</select></label>` : "") +
    (m && o.zip2 && o.zip2 !== m ? `<label>How many pieces take ${esc(o.zip2)}"<input type="number" inputmode="numeric" value="${esc(o.zip2q || "")}" onchange="zipSet('${id}','zip2q',this.value)"></label>` : "");
}
const _vn21 = viewNew;
viewNew = function () { return _vn21().replace("<label>Cutting batches (each", () => zipUi(D, "") + "<label>Cutting batches (each"); };
const _bf21 = bomFill;
bomFill = function () { D.zip = D.zip2 = D.zip2q = ""; _bf21(); render(); };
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
  return `<div class="card"><b>Zippers (each size is separate)</b><div class="mu">Full zip uses 28" or 30". Quarter zip uses 8". Set the size on the order.</div>` + zItems().map(x => {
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
zipInit(); render();
