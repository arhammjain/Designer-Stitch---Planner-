// Round 14: bring data together across devices.
// (a) "Merge a backup file" – adds another device's orders, PIs, entries… without wiping this one.
// (b) Cloud sync through your own Cloudflare relay, encrypted with the team password before it leaves the phone.

// ---------- 3-way merge (base = last common copy, L = this device, R = the other) ----------
const J = x => JSON.stringify(x === undefined ? null : x);
const isObj = x => x && typeof x === "object" && !Array.isArray(x);
const idArr = a => Array.isArray(a) && a.length > 0 && a.every(x => isObj(x) && x.id !== undefined);
function mergeV(b, l, r) {
  if (J(l) === J(r)) return l; if (J(l) === J(b)) return r; if (J(r) === J(b)) return l;
  if ((idArr(l) || idArr(r)) && (Array.isArray(l) || l == null) && (Array.isArray(r) || r == null)) {
    const B = new Map((b || []).filter(isObj).map(x => [x.id, x])), Lm = new Map((l || []).map(x => [x.id, x])), Rm = new Map((r || []).map(x => [x.id, x])), out = [];
    (l || []).forEach(x => { const id = x.id; if (Rm.has(id)) out.push(mergeV(B.get(id), x, Rm.get(id))); else if (!B.has(id) || J(B.get(id)) !== J(x)) out.push(x); /* else: deleted on the other device */ });
    (r || []).forEach(x => { if (!Lm.has(x.id) && (!B.has(x.id) || J(B.get(x.id)) !== J(x))) out.push(x); });
    return out;
  }
  if (Array.isArray(l) && Array.isArray(r)) { const s = new Set(l.map(J)), out = l.slice(); r.forEach(x => { if (!s.has(J(x)) && !(b || []).some(y => J(y) === J(x))) out.push(x); }); return out; }
  if (isObj(l) && isObj(r)) { const o = {}; new Set([...Object.keys(l), ...Object.keys(r)]).forEach(k => { const v = mergeV(isObj(b) ? b[k] : undefined, l[k], r[k]); if (v !== undefined) o[k] = v; }); return o; }
  if (typeof l === "number" && typeof r === "number" && b === undefined) return Math.max(l, r);
  return l === undefined ? r : l;
}
function renumber(S2) { // two devices may have used the same JO / SO / PI / DC number
  const fix = (arr, key, pre) => { const seen = new Map(); (arr || []).forEach(x => { const n = x[key]; if (!n) return; if (seen.has(n) && seen.get(n) !== x.id) { const p = (n.match(/^[A-Z]+/) || [pre])[0], ns = (arr.map(y => +((y[key] || "").replace(/\D/g, "")) || 0)); const nx = Math.max(...ns) + 1; x[key] = p + "-" + nx; S2.n = S2.n || {}; S2.n[p] = Math.max(S2.n[p] || 0, nx); } else seen.set(n, x.id); }); };
  fix(S2.orders, "no", "JO"); fix(S2.pi, "no", "PI"); fix(S2.dc, "no", "DC"); return S2;
}
const merge3 = (b, l, r) => renumber(mergeV(b, l, r));

// ---------- (a) merge a backup file ----------
function bkMerge(f) {
  if (!f) return; const rd = new FileReader();
  rd.onload = () => { try {
    let x = JSON.parse(rd.result); if (x && x.data && x.data.orders) x = x.data; if (!x.orders) throw new Error("not a Designer Stitch backup");
    const before = { o: S.orders.length, pi: (S.pi || []).length, kw: (S.kw || []).length };
    S = merge3({}, S, x); fix(); save();
    alert(`Merged ✓\nOrders: ${before.o} → ${S.orders.length}\nPIs: ${before.pi} → ${(S.pi || []).length}\nJob-card entries: ${before.kw} → ${(S.kw || []).length}\nNothing on this device was removed.`); render();
  } catch (e) { alert("Could not merge: " + e.message); } };
  rd.readAsText(f);
}

// ---------- (b) cloud sync ----------
const devName = () => (/Android/i.test(navigator.userAgent) ? "Android phone" : /iPhone|iPad/i.test(navigator.userAgent) ? "iPhone" : /Windows/i.test(navigator.userAgent) ? "Windows computer" : /Mac/i.test(navigator.userAgent) ? "Mac" : "computer") + (/Edg\//.test(navigator.userAgent) ? " (Edge)" : /Chrome\//.test(navigator.userAgent) ? " (Chrome)" : "");
const syncCfg = () => (S.sync = S.sync || { on: false, v: 0, at: 0 });
const b64 = u => { let s = ""; const a = new Uint8Array(u); for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function syncKey() { const raw = localStorage.getItem("dsSyncKey"); return raw ? crypto.subtle.importKey("raw", unb64(raw), "AES-GCM", false, ["encrypt", "decrypt"]) : null; }
async function syncDerive(pw, salt) { const km = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw.trim().toUpperCase()), "PBKDF2", false, ["deriveBits"]); const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: unb64(salt), iterations: 310000, hash: "SHA-256" }, km, 256); localStorage.setItem("dsSyncKey", b64(bits)); localStorage.setItem("dsSyncSalt", salt); }
async function enc(obj) { const k = await syncKey(), iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(JSON.stringify(obj))); return { iv: b64(iv), ct: b64(ct) }; }
async function dec(rec) { const k = await syncKey(); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(rec.iv) }, k, unb64(rec.ct)))); }
const baseDoc = () => claude.use("db").then(c => c && c.doc("app/syncbase"));
const strip = s => { const c = JSON.parse(JSON.stringify(s)); delete c.sync; delete c.waApi; return c; };
let syncing = false, syncTimer = null, syncMsg = "";
// ---- where the shared copy lives: a private GitHub repo (works today) or the Cloudflare relay ----
const ghCfg = () => { try { return JSON.parse(localStorage.getItem("dsGh") || "null"); } catch (e) { return null; } };
const syncVia = () => ghCfg() ? "gh" : waOn() ? "relay" : null;
const GHF = "ds-state.json";
async function stGet() {
  if (syncVia() === "gh") {
    const g = ghCfg(), u = `https://api.github.com/repos/${g.repo}/contents/${GHF}`, H = { Authorization: "Bearer " + g.token, "X-GitHub-Api-Version": "2022-11-28" };
    const m = await fetch(u, { headers: { ...H, Accept: "application/vnd.github.object" }, cache: "no-store" });
    if (m.status === 404) return { v: 0, rec: {} }; if (!m.ok) throw new Error(m.status === 401 ? "GitHub token not accepted" : "GitHub " + m.status);
    const meta = await m.json(), raw = await fetch(u, { headers: { ...H, Accept: "application/vnd.github.raw+json" }, cache: "no-store" });
    if (!raw.ok) throw new Error("GitHub " + raw.status); return { v: meta.sha, rec: await raw.json() };
  }
  const r = await fetch(waCfg().url.replace(/\/$/, "") + "/state", { headers: { "x-app-key": waCfg().key } }); if (!r.ok) throw new Error("relay " + r.status);
  const x = await r.json(); return { v: x.v || 0, rec: x };
}
async function stPut(rec, prev) { // returns new version, or null on conflict
  if (syncVia() === "gh") {
    const g = ghCfg(), body = JSON.stringify(rec);
    const w = await fetch(`https://api.github.com/repos/${g.repo}/contents/${GHF}`, { method: "PUT", headers: { Authorization: "Bearer " + g.token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "content-type": "application/json" }, body: JSON.stringify({ message: "sync " + new Date().toISOString(), content: btoa(body), ...(prev ? { sha: prev } : {}) }) });
    if (w.status === 409 || w.status === 422) return null; if (!w.ok) throw new Error(w.status === 403 || w.status === 404 ? "GitHub token can't write to " + g.repo : "GitHub save " + w.status);
    return (await w.json()).content.sha;
  }
  const w = await fetch(waCfg().url.replace(/\/$/, "") + "/state", { method: "PUT", headers: { "x-app-key": waCfg().key, "content-type": "application/json" }, body: JSON.stringify({ ...rec, prev: prev || 0 }) });
  if (w.status === 409) return null; if (!w.ok) throw new Error("save " + w.status); return (await w.json()).v;
}
async function syncNow(quiet, tries = 0) {
  const c = syncCfg(); if (!c.on || !syncVia() || syncing || !localStorage.getItem("dsSyncKey")) return; syncing = true;
  try {
    const { v, rec } = await stGet(), bd = await baseDoc(), bs = bd ? await bd.get() : null, base = bs && bs.exists ? bs.data() : {};
    let merged = strip(S);
    if (rec && rec.ct && v !== c.v) merged = merge3(c.v ? base : {}, merged, await dec(rec));
    const changed = J(merged) !== J(strip(S));
    if (changed) { const keep = { sync: S.sync, waApi: S.waApi }; S = { ...merged, ...keep }; fix(); }
    if (!rec.ct || v !== c.v || J(merged) !== J(base)) {
      const nv = await stPut({ ...(await enc(merged)), salt: localStorage.getItem("dsSyncSalt"), t: Date.now(), by: navigator.userAgent.slice(0, 60), dev: devName(), n: (merged.orders || []).length }, v);
      c.remote = { dev: devName(), n: (merged.orders || []).length, t: Date.now(), me: 1 };
      if (nv === null) { syncing = false; if (tries < 3) return syncNow(quiet, tries + 1); throw new Error("busy – try again"); }
      c.v = nv;
    } else { c.v = v; if (rec.t) c.remote = { dev: rec.dev || (/(Android|iPhone)/.test(rec.by || "") ? "a phone" : "a computer"), n: rec.n, t: rec.t, me: rec.dev === devName() }; }
    if (bd) await bd.set(merged); c.at = Date.now(); syncMsg = ""; _saveRaw(); if (changed) render();
  } catch (e) { syncMsg = e.message; console.warn("sync:", e.message); }
  syncing = false;
}
const _saveRaw = save;
save = function () { _saveRaw(); if (syncCfg().on) { clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(true), 15000); } };
setInterval(() => syncNow(true), 90000); setTimeout(() => syncNow(true), 5000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNow(true); else if (syncCfg().on) { clearTimeout(syncTimer); syncNow(true); } });
async function syncOn() {
  const m = document.getElementById("sy_m"), g = id => (document.getElementById(id) || {}).value || "", pw = g("sy_pw").trim(), repo = g("sy_repo").trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, ""), tok = g("sy_tok").trim();
  if (repo && tok) localStorage.setItem("dsGh", JSON.stringify({ repo, token: tok }));
  if (!syncVia()) { m.textContent = "Fill the GitHub repository and token (or wait for the Cloudflare relay)."; return; }
  if (!pw) { m.textContent = "Enter the team password."; return; }
  try {
    m.textContent = "Connecting…"; const { rec } = await stGet(), salt = rec.salt || b64(crypto.getRandomValues(new Uint8Array(16)));
    await syncDerive(pw, salt); if (rec.ct) await dec(rec); // wrong password → throws
    syncCfg().on = true; syncCfg().v = 0; _saveRaw(); m.textContent = "Merging this device with the shared copy…"; await syncNow();
    m.textContent = syncMsg ? "Problem: " + syncMsg : "✓ Sync is on. This device and your other devices now share everything."; render();
  } catch (e) { localStorage.removeItem("dsSyncKey"); m.textContent = e.name === "OperationError" ? "Wrong team password." : "Could not turn on sync: " + e.message; }
}
function syncOff() { syncCfg().on = false; localStorage.removeItem("dsSyncKey"); localStorage.removeItem("dsGh"); _saveRaw(); render(); }
const _vs13 = viewSet;
viewSet = function () {
  const c = syncCfg(), ago = c.at ? Math.round((Date.now() - c.at) / 60000) : null;
  return `<div class="card"><b>🔄 Phone ↔ desktop</b><div class="mu">Each device keeps its own copy. Until cloud sync is on, bring orders from another device with a backup file – merging keeps everything on both sides.</div>
  <div class="btns"><button onclick="bkFile()">⬇️ Backup file from this device</button><label style="margin:0"><span class="btn" style="display:inline-block;cursor:pointer">🔀 Merge a backup file</span><input type="file" accept=".json,application/json,text/plain" style="display:none" onchange="bkMerge(this.files[0])"></label></div>
  <div style="margin-top:10px"><b>Cloud sync</b> ${c.on ? `<span class="chip gn">on · ${ago === null ? "not yet" : ago < 1 ? "just now" : ago + " min ago"}</span>${syncMsg ? ` <span class="chip rd">${esc(syncMsg)}</span>` : ""}` : `<span class="chip am">off</span>`}</div>
  <div class="mu">Stored in a private GitHub repository of yours (or later the Cloudflare relay). Data is locked with the team password on this device before it is sent – Cloudflare only stores scrambled data.</div>
  ${c.on ? `<div class="mu">Via ${syncVia() === "gh" ? "GitHub · " + esc(ghCfg().repo) : "Cloudflare relay"} · this device: <b>${esc(devName())}</b> with ${S.orders.length} orders${c.remote ? `<br>Shared copy: ${c.remote.n ?? "?"} orders, last saved by ${c.remote.me ? "this device" : esc(c.remote.dev)} ${Math.max(0, Math.round((Date.now() - c.remote.t) / 60000))} min ago` : ""}</div><div class="btns"><button onclick="syncNow()">Sync now</button>${syncVia() === "gh" ? `<button class="pri" onclick="syncQR()">📱 Connect another device</button>` : ""}<button onclick="syncOff()">Turn off on this device</button></div>` : `<label>Private GitHub repository<input id="sy_repo" placeholder="arhammjain/DS---Planner-Data" value="${esc((ghCfg() || {}).repo || "arhammjain/DS---Planner-Data")}"></label><label>GitHub token (fine-grained, Contents read & write on that repo only)${ghCfg() && ghCfg().token ? `<div class="mu">✓ Token saved on this device.</div>` : ""}<input id="sy_tok" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…  (long-press → Paste)" style="font-family:monospace;font-size:12px"></label><div style="display:flex;gap:6px;margin-top:6px"><input id="sy_pw" type="password" placeholder="Team password"><button class="pri" onclick="syncOn()">Turn on</button></div><div class="mu" style="margin-top:4px">Do this once on every phone and computer. The first sync on each device merges everything already on it.</div>`}<div id="sy_m" class="mu"></div></div>` + _vs13();
};
render();

// connect a second device without typing the token: QR code / link that carries the repository + token
function syncQR() {
  const g = ghCfg(); if (!g) return; const url = location.origin + location.pathname + "#sync=" + btoa(JSON.stringify(g)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  sheetOpen(`<div style="background:#fff;color:#111;padding:14px;text-align:center;max-width:420px;margin:auto"><b style="font-size:17px">Connect another phone or computer</b><p>On the other device, open the camera and scan this code (or open the link). Then enter the team password and tap Turn on.</p><div id="sy_qr" style="display:inline-block;padding:10px;background:#fff"></div><p style="font-size:11px;color:#666;word-break:break-all;margin-top:10px">Keep this private – it lets a device read and write your shared (password-locked) data.</p><button onclick="navigator.clipboard&&navigator.clipboard.writeText('${url}').then(()=>alert('Link copied'))">Copy link instead</button></div>`);
  try { new QRCode(document.getElementById("sy_qr"), { text: url, width: 260, height: 260, correctLevel: QRCode.CorrectLevel.L }); } catch (e) { document.getElementById("sy_qr").textContent = url; }
}
(function syncLink() {
  const m = location.hash.match(/^#sync=([A-Za-z0-9_-]+)/); if (!m) return;
  try { const g = JSON.parse(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))); if (g.repo && g.token) { localStorage.setItem("dsGh", JSON.stringify(g)); history.replaceState(null, "", location.pathname); setTimeout(() => { tab = "set"; render(); alert("Almost done: enter the team password in Cloud sync and tap Turn on."); const e = document.getElementById("sy_pw"); if (e) { e.scrollIntoView({ block: "center" }); e.focus(); } }, 4000); } } catch (e) { }
})();
