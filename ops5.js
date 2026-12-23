// Round 6: WhatsApp Cloud API (official Meta, via your own free Cloudflare relay).
// Off until Settings → WhatsApp has the relay address and app key. Until then every WhatsApp button keeps
// opening WhatsApp Business with the message ready (free, no risk).
const waCfg = () => (S.waApi = S.waApi || { url: "", key: "", tpl: "order_update", lang: "en", since: 0 });
const waOn = () => !!(waCfg().url && waCfg().key);
const last10 = p => String(p || "").replace(/\D/g, "").slice(-10);
async function waCall(path, body) {
  const c = waCfg(), r = await fetch(c.url.replace(/\/$/, "") + path, { method: body ? "POST" : "GET", headers: { "x-app-key": c.key, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || (j.meta && j.meta.error && j.meta.error.message) || "HTTP " + r.status); return j;
}
async function waSendApi(ph, text, params) { const c = waCfg(); return waCall("/send", { to: ph, text, template: params ? c.tpl : undefined, lang: c.lang, params }); }
async function waTest() { const m = document.getElementById("wa_m"); try { const j = await waCall("/ping"); m.textContent = j.phone && j.token && j.kv ? "✓ Connected to your WhatsApp relay." : "Relay answers, but something is missing: " + JSON.stringify(j); } catch (e) { m.textContent = "Not connected: " + e.message; } }
// auto-send order updates
const _upd5 = upd;
upd = function (o, line, now) {
  _upd5(o, line, now); const u = S.upd[0], ph = phoneOf(o.buyer);
  if (waOn() && ph && u) waSendApi(ph, u.txt, [o.buyer, o.no, line.replace(/^\W+\s*/, "")]).then(() => { u.sent = today(); u.auto = 1; save(); }).catch(e => { u.err = e.message; save(); });
};
// inbox: new chats become leads, known leads get the message logged
let waBusy = false;
async function waPoll(show) {
  if (!waOn() || waBusy) return; waBusy = true;
  try {
    const c = waCfg(), L = await waCall("/inbox?since=" + (c.since || 0)); let nNew = 0;
    S.waIn = S.waIn || [];
    L.forEach(m => {
      if (S.waIn.some(x => x.id === m.id)) return; S.waIn.push(m); c.since = Math.max(c.since || 0, m.t);
      if (m.out) return;
      const k = last10(m.from), lead = (S.leads || []).find(l => last10(l.c) === k), client = clientList().find(n => last10(phoneOf(n)) === k);
      if (lead) { (lead.log = lead.log || []).unshift({ d: today(), t: "WhatsApp: " + m.text.slice(0, 200), by: "client" }); lead.nx = today(); }
      else if (!client) { S.leads = S.leads || []; S.leads.push({ id: "w" + m.t, n: m.name || "+" + m.from, c: "+" + m.from, s: "WhatsApp", v: "", w: m.text.slice(0, 120), nx: today(), st: "New", note: "", log: [{ d: today(), t: "First WhatsApp message: " + m.text.slice(0, 200), by: "client" }] }); nNew++; }
    });
    S.waIn = S.waIn.slice(-1500); save(); if (L.length && (show || ["leads", "todo"].includes(tab))) render();
    if (nNew && "Notification" in window && Notification.permission === "granted") new Notification("Designer Stitch", { body: `${nNew} new WhatsApp lead${nNew > 1 ? "s" : ""}` });
  } catch (e) { console.warn("WhatsApp inbox:", e.message); }
  waBusy = false;
}
setInterval(waPoll, 120000); setTimeout(waPoll, 6000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) waPoll(); });
async function waReply(num) {
  const el = document.getElementById("wr_" + num), t = el.value.trim(); if (!t) return;
  el.disabled = true; try { await waSendApi(num, t); el.value = ""; await waPoll(true); } catch (e) { alert("Not sent: " + e.message + (/window|template/.test(e.message) ? "\nOver 24 h since their last message – WhatsApp only allows an approved template now. Use the WhatsApp button instead." : "")); }
  el.disabled = false;
}
function waThreads() {
  const T = {}; (S.waIn || []).forEach(m => { const n = m.out ? m.to : m.from; (T[n] = T[n] || []).push(m); });
  return Object.entries(T).map(([n, ms]) => ({ n, ms, last: ms[ms.length - 1], lastIn: [...ms].reverse().find(m => !m.out) })).sort((a, b) => b.last.t - a.last.t);
}
function waInboxCard() {
  if (!waOn()) return "";
  const T = waThreads().slice(0, 25), nm = n => { const l = (S.leads || []).find(x => last10(x.c) === last10(n)); return l ? l.n : clientList().find(c => last10(phoneOf(c)) === last10(n)) || (T.find(t => t.n === n).lastIn || {}).name || "+" + n; };
  return `<div class="card"><b>💬 WhatsApp inbox</b> <button style="float:right;padding:4px 10px" onclick="waPoll(true)">↻</button><div class="mu">Messages to your business number. New numbers become leads automatically. Replies within 24 h of their last message are free.</div>
  ${T.map(t => { const open = t.lastIn && Date.now() - t.lastIn.t < 23.5 * 3600e3, wait = !t.last.out; return `<details class="st" style="display:block"><summary><b>${esc(nm(t.n))}</b> ${wait ? '<span class="chip rd">waiting for reply</span>' : ""} <small class="mu">${new Date(t.last.t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</small><small>${esc(t.last.text.slice(0, 90))}</small></summary>
    ${t.ms.slice(-12).map(m => `<div style="margin:4px 0;padding:6px 9px;border-radius:10px;max-width:85%;${m.out ? "margin-left:auto;background:var(--acl)" : "background:var(--bg)"}">${esc(m.text)}<br><small class="mu">${new Date(m.t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</small></div>`).join("")}
    ${open ? `<div style="display:flex;gap:6px"><input id="wr_${t.n}" placeholder="Reply…"><button class="pri" onclick="waReply('${t.n}')">Send</button></div>` : `<div class="mu">24 h window closed – <a target="_blank" href="${wa(t.n, "")}">reply from WhatsApp Business</a>.</div>`}</details>`; }).join("") || `<div class="mu">No messages yet.</div>`}</div>`;
}
const _vl5 = viewLeads;
viewLeads = function () { const h = _vl5(), k = h.indexOf("</div></div>") + 12; return k > 11 ? h.slice(0, k) + waInboxCard() + h.slice(k) : waInboxCard() + h; };
// settings
const _vs5 = viewSet;
viewSet = function () {
  const c = waCfg(), f = (k, l, t = "text", ph = "") => `<label>${l}<input type="${t}" value="${esc(c[k] || "")}" placeholder="${ph}" onchange="waCfg()['${k}']=this.value.trim();save()"></label>`;
  return `<div class="card"><b>💬 WhatsApp – automatic (official Meta Cloud API)</b><div class="mu">Leave these empty for now. Jarvis gives you the relay address and app key once the relay is set up on Cloudflare. Until then the WhatsApp buttons work as usual.</div>
  ${f("url", "Relay address", "url", "https://ds-whatsapp.<name>.workers.dev")}${f("key", "App key", "password")}<div class="g2">${f("tpl", "Order-update template name", "text", "order_update")}${f("lang", "Template language", "text", "en")}</div>
  <div class="btns"><button onclick="waTest()">Test connection</button><button onclick="Notification.requestPermission()">Allow lead notifications</button></div><div id="wa_m" class="mu"></div></div>` + _vs5();
};
const _ex6 = extraTasks;
extraTasks = function () { const t = _ex6(); if (waOn()) waThreads().filter(x => !x.last.out && Date.now() - x.last.t > 20 * 60e3).slice(0, 8).forEach(x => t.push([Date.now() - x.last.t > 3 * 3600e3 ? 95 : 85, `Reply on WhatsApp to ${(x.lastIn || {}).name || "+" + x.n}: “${x.last.text.slice(0, 60)}”`, "tab='leads';render()", "sales"])); return t; };
render();
