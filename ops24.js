// ops24: WhatsApp leads – import, Jordan works the hot ones, Trisha re-engages the cold ones
const WAT = { hot: "🔥 Customer waiting", warm: "🟠 Wrote earlier", bot: "🤖 Bot replied", cold: "❄️ No reply" };
const waName = l => /^WhatsApp \+/.test(l.n) ? "" : l.n.split(" (")[0];
function waDraft(l) {
  const n = waName(l), hi = n ? `Hi ${n}` : "Hello", who = `${tn(l.wa === "cold" ? "crm" : "sales")} from Designer Stitch, Noida`;
  if (l.wa === "cold") return `${hi}, ${who}. You had enquired about custom clothing manufacturing. Our MOQ is just 60 pcs per design, cut to pack (fabric, print, embroidery, stitching, packing). If you are still planning your drop, share your design or reference and we will send a quote and sample timeline. Catalogue: designerstitch.com`;
  return `${hi}, ${who}. Thank you for your enquiry${l.w && l.wa === "hot" && !/^Customer messages/.test(l.w) ? " (" + l.w.replace(/^Asked: /, "") + ")" : ""}. Could you share your design or reference, the quantity you are planning and your brand name? We will send the price and sample time right away.`;
}
function waRowsOf(r) {
  const t = today(), L = (S.leads || []).filter(l => l.wa && l.st !== "Won" && l.st !== "Lost");
  return r === "sales" ? L.filter(l => ["hot", "warm", "bot"].includes(l.wa) && l.nx <= t).sort((a, b) => ["hot", "warm", "bot"].indexOf(a.wa) - ["hot", "warm", "bot"].indexOf(b.wa) || (/^Customer messages|^Customer wrote|^Auto-reply/.test(a.w) ? 1 : 0) - (/^Customer messages|^Customer wrote|^Auto-reply/.test(b.w) ? 1 : 0))
    : L.filter(l => l.wa === "cold" && l.nx <= t);
}
function waDone(id, note) {
  const l = (S.leads || []).find(x => x.id === id); if (!l) return; const r = l.wa === "cold" ? "crm" : "sales";
  l.st = l.st === "New" ? "Contacted" : l.st; l.nx = iso(new Date(Date.now() + (l.wa === "cold" ? 5 : 2) * 864e5));
  (l.log = l.log || []).unshift({ d: today(), t: note || "WhatsApp message sent", by: tn(r) }); if (typeof act === "function") act("lead"); save(); render();
}
function waNot(id) { const l = (S.leads || []).find(x => x.id === id); if (!l) return; l.st = "Lost"; l.why = "Not interested / not a fit"; (l.log = l.log || []).unshift({ d: today(), t: "Marked not interested", by: tn("sales") }); save(); render(); }
async function waImportFile(files) {
  let add = 0, skip = 0; S.leads = S.leads || [];
  for (const f of files) {
    let a; try { a = JSON.parse(await f.text()); } catch (e) { alert("That file is not a leads file."); return; }
    const have = new Set(S.leads.map(l => String(l.c || "").replace(/\D/g, "").slice(-10)).filter(Boolean));
    (Array.isArray(a) ? a : []).forEach(l => { const k = String(l.c || "").replace(/\D/g, "").slice(-10); if (!k || have.has(k) || !l.n) { skip++; return; } have.add(k); S.leads.push(l); add++; });
  }
  save(); render(); alert(`Added ${add} WhatsApp leads${skip ? " (" + skip + " were already there)" : ""}.`);
}
function waCard(r) {
  const rows = waRowsOf(r), all = (S.leads || []).filter(l => l.wa && l.st !== "Won" && l.st !== "Lost"), cnt = k => all.filter(l => l.wa === k).length;
  const imp = `<label class="btn" style="display:inline-block;margin-top:6px">📥 Import WhatsApp leads file<input type="file" accept=".json,application/json" style="display:none" onchange="waImportFile(this.files);this.value=''"></label>`;
  if (!all.length) return `<div class="card"><b>💬 WhatsApp leads</b><div class="mu" style="font-size:13px">No WhatsApp leads loaded yet. Import the leads file Claude made from your WhatsApp Business.</div>${imp}</div>`;
  const show = rows.slice(0, 12);
  return `<div class="card"><b>💬 WhatsApp leads – ${r === "sales" ? tn("sales") + " works these" : tn("crm") + " re-engages these"}</b>
  <div class="mu" style="font-size:12px">${Object.keys(WAT).map(k => `${WAT[k]} ${cnt(k)}`).join(" · ")}</div>
  <div class="mu" style="font-size:13px;margin:6px 0">${r === "sales" ? `${rows.length} to answer today. Send the message, then tap Done.` : `${rows.length} to message today (a batch of about 12 a day so nobody is spammed).`}</div>
  ${show.map(l => `<div class="lgbox" style="margin-top:6px"><b>${esc(l.n)}</b> <span class="chip">${WAT[l.wa]}</span><br><small class="mu">${esc(l.c)} · ${esc(l.w || "")}</small><div class="btns"><a class="btn" target="_blank" href="${wa(l.c, waDraft(l))}" onclick="setTimeout(()=>waDone('${l.id}'),600)">💬 Message</a><button onclick="waDone('${l.id}','Handled on WhatsApp')">✅ Done</button><button onclick="waNot('${l.id}')">✖ Not a fit</button></div></div>`).join("")}
  ${rows.length > show.length ? `<div class="mu" style="font-size:12px;margin-top:6px">+ ${rows.length - show.length} more – they appear as you finish these.</div>` : ""}${imp}</div>`;
}
const _va24 = viewAgent;
viewAgent = function (r) { const h = _va24(r); if (r !== "sales" && r !== "crm") return h; const k = h.indexOf('<div class="card"><b>To-do today'); return k > 0 ? h.slice(0, k) + waCard(r) + h.slice(k) : h + waCard(r); };
const _td24 = todos;
todos = function () {
  const wn = new Set((S.leads || []).filter(l => l.wa).map(l => l.n));
  const t = _td24().filter(x => !(x[3] === "sales" || x[3] === "crm") || ![...wn].some(n => x[1].includes(n) && /lead|PI to|follow-up logged|lost/i.test(x[1]))), s = waRowsOf("sales"), c = waRowsOf("crm"), hot = s.filter(l => l.wa === "hot").length;
  if (s.length) t.push([hot ? 108 : 70, `${hot ? hot + " customers are waiting for a WhatsApp reply" : s.length + " WhatsApp enquiries to follow up"}${hot && s.length > hot ? " (+" + (s.length - hot) + " more)" : ""} – answer today`, go("sales"), "sales"]);
  if (c.length) t.push([52, `Message ${Math.min(12, c.length)} cold WhatsApp leads today (${c.length} due) – Trisha's re-engagement batch`, go("crm"), "crm"]);
  return t;
};
render();
