// ops25: lead routing – small orders (up to Rs 1 lakh or 150 pcs) go to Kavita / Disha, bigger ones stay with Arham
const OWN = { kavita: "Kavita", disha: "Disha", arham: "Arham" };
function leadPcs(l) { const m = String((l.w || "") + " " + (l.wants || "") + " " + (l.note || "")).replace(/,/g, "").match(/(\d{2,6})\s*(pcs|pc|pieces|piece|nos)\b/i); return m ? +m[1] : 0; }
function leadBig(l) { return (+l.v || 0) > 100000 || leadPcs(l) > 150; }
function routeLeads() {
  let n = 0; const L = (S.leads || []).filter(l => !l.own && l.st !== "Won" && l.st !== "Lost");
  const cnt = k => (S.leads || []).filter(l => l.own === k && l.st !== "Won" && l.st !== "Lost").length;
  L.forEach(l => { l.own = leadBig(l) ? "arham" : (cnt("kavita") <= cnt("disha") ? "kavita" : "disha"); n++; });
  if (n) save(); return n;
}
function ownSet(id, k) { const l = (S.leads || []).find(x => x.id === id); if (!l) return; l.own = k; (l.log = l.log || []).unshift({ d: today(), t: "Lead given to " + OWN[k], by: "Arham" }); save(); render(); }
function ownCard() {
  routeLeads();
  const open = (S.leads || []).filter(l => l.st !== "Won" && l.st !== "Lost"), t = today();
  const by = k => open.filter(l => l.own === k), due = k => by(k).filter(l => l.nx <= t).length;
  const big = by("arham").filter(l => l.nx <= t).slice(0, 8);
  return `<div class="card"><b>🧭 Who handles which lead</b>
  <div class="mu" style="font-size:12px">Rule: up to ₹1,00,000 or 60 to 150 pcs goes to Kavita or Disha. Anything bigger stays with Arham.</div>
  <div class="mu" style="font-size:13px;margin:6px 0">Kavita ${by("kavita").length} (${due("kavita")} due) · Disha ${by("disha").length} (${due("disha")} due) · Arham ${by("arham").length} (${due("arham")} due)</div>
  ${big.length ? `<div class="mu" style="font-size:12px">Bigger leads for Arham today:</div>` + big.map(l => `<div class="lgbox" style="margin-top:4px"><b>${esc(l.n)}</b> <small class="mu">${esc(l.c)} · ${esc(l.w || "")}${l.v ? " · ₹" + l.v : ""}</small><div class="btns"><button onclick="ownSet('${l.id}','kavita')">Give to Kavita</button><button onclick="ownSet('${l.id}','disha')">Give to Disha</button></div></div>`).join("") : ""}
  </div>`;
}
const _wc25 = waCard;
waCard = function (r) {
  routeLeads();
  let h = _wc25(r);
  (S.leads || []).forEach(l => { if (l.own && h.includes(`waDone('${l.id}'`)) h = h.replace(new RegExp(`(<b>${esc(l.n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</b> )`), `$1<span class="chip">→ ${OWN[l.own]}</span> `); });
  return h;
};
const _va25 = viewAgent;
viewAgent = function (r) { const h = _va25(r); if (r !== "sales") return h; const k = h.indexOf('<div class="card"><b>💬 WhatsApp leads'); return k > 0 ? h.slice(0, k) + ownCard() + h.slice(k) : h + ownCard(); };
const _td25 = todos;
todos = function () {
  const t = _td25(); routeLeads(); const d = today(), open = (S.leads || []).filter(l => l.st !== "Won" && l.st !== "Lost" && l.nx <= d);
  ["kavita", "disha"].forEach(k => { const n = open.filter(l => l.own === k).length; if (n) t.push([66, `${OWN[k]}: ${n} leads to follow up today (small orders)`, go("sales"), "sales"]); });
  const a = open.filter(l => l.own === "arham").length; if (a) t.push([90, `${a} bigger leads (above ₹1L or 150 pcs) need Arham's call`, go("sales"), "sales"]);
  return t;
};
render();
