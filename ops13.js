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
async function syncNow(quiet) {
  const c = syncCfg(); if (!c.on || !waOn() || syncing || !localStorage.getItem("dsSyncKey")) return; syncing = true;
  try {
    const r = await fetch(waCfg().url.replace(/\/$/, "") + "/state", { headers: { "x-app-key": waCfg().key } }); if (!r.ok) throw new Error("relay " + r.status);
    const remote = await r.json(), bd = await baseDoc(), bs = bd ? await bd.get() : null, base = bs && bs.exists ? bs.data() : {};
    let merged = strip(S);
    if (remote && remote.ct && remote.v !== c.v) merged = merge3(base, merged, await dec(remote));
    const changed = J(merged) !== J(strip(S));
    if (changed) { const keep = { sync: S.sync, waApi: S.waApi }; S = { ...merged, ...keep }; fix(); }
    if (!remote.ct || remote.v !== c.v || J(merged) !== J(base)) {
      const body = { ...(await enc(merged)), salt: localStorage.getItem("dsSyncSalt"), prev: remote.v || 0, t: Date.now() };
      const w = await fetch(waCfg().url.replace(/\/$/, "") + "/state", { method: "PUT", headers: { "x-app-key": waCfg().key, "content-type": "application/json" }, body: JSON.stringify(body) });
      if (w.status === 409) { syncing = false; return syncNow(quiet); } if (!w.ok) throw new Error("save " + w.status);
      c.v = (await w.json()).v;
    } else c.v = remote.v;
    if (bd) await bd.set(merged); c.at = Date.now(); syncMsg = ""; _saveRaw(); if (changed && !quiet) render(); else if (changed) render();
  } catch (e) { syncMsg = e.message; console.warn("sync:", e.message); }
  syncing = false;
}
const _saveRaw = save;
save = function () { _saveRaw(); if (syncCfg().on) { clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(true), 15000); } };
setInterval(() => syncNow(true), 90000); setTimeout(() => syncNow(true), 5000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNow(true); else if (syncCfg().on) { clearTimeout(syncTimer); syncNow(true); } });
async function syncOn() {
  const m = document.getElementById("sy_m"), pw = document.getElementById("sy_pw").value; if (!waOn()) { m.textContent = "Not available yet: sync runs through your private relay on Cloudflare, which Jarvis sets up once your Cloudflare account is ready. He will then tell you the relay address and app key to type in the WhatsApp card below."; return; }
  if (!pw) { m.textContent = "Enter the team password."; return; }
  try {
    m.textContent = "Connecting…"; const r = await fetch(waCfg().url.replace(/\/$/, "") + "/state", { headers: { "x-app-key": waCfg().key } }); if (!r.ok) throw new Error("relay " + r.status);
    const remote = await r.json(), salt = remote.salt || b64(crypto.getRandomValues(new Uint8Array(16)));
    await syncDerive(pw, salt); if (remote.ct) await dec(remote); // wrong password → throws
    syncCfg().on = true; syncCfg().v = -1; _saveRaw(); m.textContent = "Syncing…"; await syncNow(); m.textContent = "✓ Sync is on. This device now shares orders with your other devices.";
  } catch (e) { localStorage.removeItem("dsSyncKey"); m.textContent = e.name === "OperationError" ? "Wrong team password." : "Could not turn on sync: " + e.message; }
}
function syncOff() { syncCfg().on = false; localStorage.removeItem("dsSyncKey"); _saveRaw(); render(); }
const _vs13 = viewSet;
viewSet = function () {
  const c = syncCfg(), ago = c.at ? Math.round((Date.now() - c.at) / 60000) : null;
  return `<div class="card"><b>🔄 Phone ↔ desktop</b><div class="mu">Each device keeps its own copy. Until cloud sync is on, bring orders from another device with a backup file – merging keeps everything on both sides.</div>
  <div class="btns"><button onclick="bkFile()">⬇️ Backup file from this device</button><label style="margin:0"><span class="btn" style="display:inline-block;cursor:pointer">🔀 Merge a backup file</span><input type="file" accept=".json,application/json,text/plain" style="display:none" onchange="bkMerge(this.files[0])"></label></div>
  <div style="margin-top:10px"><b>Cloud sync</b> ${c.on ? `<span class="chip gn">on · ${ago === null ? "not yet" : ago < 1 ? "just now" : ago + " min ago"}</span>${syncMsg ? ` <span class="chip rd">${esc(syncMsg)}</span>` : ""}` : `<span class="chip am">off</span>`}</div>
  <div class="mu">Uses the same Cloudflare relay as WhatsApp. Data is locked with the team password on this device before it is sent – Cloudflare only stores scrambled data.</div>
  ${c.on ? `<div class="btns"><button onclick="syncNow()">Sync now</button><button onclick="syncOff()">Turn off on this device</button></div>` : `<div style="display:flex;gap:6px;margin-top:6px"><input id="sy_pw" type="password" placeholder="Team password"><button class="pri" onclick="syncOn()">Turn on</button></div>`}<div id="sy_m" class="mu"></div></div>` + _vs13();
};
render();
