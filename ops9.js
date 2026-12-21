// Round 10: quarterly GST (QRMP, Uttar Pradesh → 3B on the 24th) and removing photos from orders.
function gstQ() { if (S.qrmpV1) return; const c = cmpCfg(); c.gst = "qrmp"; c.grp = "24"; S.qrmpV1 = 1; save(); }
const _fix9 = fix;
fix = function () { _fix9(); try { gstQ(); } catch (e) { } };
try { if (S.orders && S.orders.length) gstQ(); } catch (e) { }

const phBox = (url, del) => `<span style="position:relative;display:inline-block"><img src="${esc(url)}" style="width:64px;height:64px;object-fit:cover;border-radius:8px"><button onclick="${del}" title="Remove photo" style="position:absolute;top:-6px;right:-6px;width:22px;height:22px;padding:0;border-radius:50%;background:#e03131;color:#fff;border:2px solid #fff;font-size:12px;line-height:16px">×</button></span>`;
function phDelD(i) { D.photos.splice(i, 1); render(); }
function phDelO(id, i) { const o = ordr(id); if (!confirm("Remove this photo from " + o.no + "?")) return; o.photos.splice(i, 1); save(); if (!$("#ov").hidden) showPh(id); render(); }
// new / edit order form
const _vn9 = viewNew;
viewNew = function () { let i = 0; return _vn9().replace(/<img src="([^"]*)" style="width:64px;height:64px;object-fit:cover;border-radius:8px">/g, (m, u) => phBox(u, `phDelD(${i++})`)); };
// order card
const _ex9 = extras;
extras = function (o) {
  const strip = (o.photos || []).length ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">${o.photos.map((p, i) => phBox(p.url, `phDelO('${o.id}',${i})`)).join("")}</div>` : "";
  return _ex9(o).replace(`onchange="addPhO('${o.id}',this.files)"></label>`, `onchange="addPhO('${o.id}',this.files)"></label>${strip}`);
};
// big photo view
const _sp9 = showPh;
showPh = function (id) { _sp9(id); const o = ordr(id); let i = 0; $("#ov").innerHTML = $("#ov").innerHTML.replace(/(<img src="[^"]*" style="width:100%;margin-top:8px;border-radius:8px">)/g, m => m + `<button class="dg" style="margin-top:4px" onclick="phDelO('${o.id}',${i++})">Remove this photo</button>`); };
render();
