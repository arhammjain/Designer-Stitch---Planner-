// Standalone replacements for the services the app used inside Claude.
// db        -> IndexedDB on this device (large, survives restarts)
// assets    -> photos shrunk and stored inside the app's data
// downloads -> a normal file download
(function () {
  const DBN = "designer-stitch", ST = "docs";
  function idb() {
    return new Promise((ok, no) => {
      const r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
  }
  async function tx(mode, fn) {
    const d = await idb();
    return new Promise((ok, no) => {
      const t = d.transaction(ST, mode), s = t.objectStore(ST), req = fn(s);
      t.oncomplete = () => ok(req && req.result);
      t.onerror = () => no(t.error);
    });
  }
  const db = {
    doc(path) {
      return {
        async get() {
          const v = await tx("readonly", s => s.get(path));
          return { exists: v !== undefined, data: () => v };
        },
        set(v) { return tx("readwrite", s => s.put(v, path)); }
      };
    }
  };

  function shrink(file, max = 1000, q = 0.75) {
    return new Promise((ok, no) => {
      const fr = new FileReader();
      fr.onerror = () => no(fr.error);
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => no(new Error("Not an image"));
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL("image/jpeg", q));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  const assets = {
    async upload(f) { return { id: "p" + Date.now() + Math.random().toString(36).slice(2, 6), url: await shrink(f) }; }
  };

  function download(filename, data, type) {
    const b = data instanceof Blob ? data : new Blob([data], { type: type || "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const downloads = { async save({ filename, data }) { download(filename, data); } };

  window.claude = { async use(n) { return n === "db" ? db : n === "assets" ? assets : n === "downloads" ? downloads : null; } };
  window.dsDownload = download;

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();

// Backup to a file / restore from a file (used by the Settings tab)
function bkFile() {
  const d = new Date(), n = "designer-stitch-backup-" + d.toISOString().slice(0, 10) + ".json";
  dsDownload(n, JSON.stringify(S), "application/json");
  S.lastBackup = d.toISOString().slice(0, 10); save(); render();
}
function bkRestore(f) {
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      let x = JSON.parse(r.result);
      if (x && x.data && x.data.orders) x = x.data;
      if (!x.orders || !x.settings) throw new Error("This file is not a Designer Stitch backup");
      if (!confirm("Replace everything in the app with this backup (" + x.orders.length + " orders)?")) return;
      S = x; fix(); save(); tab = "orders"; render();
      alert("Backup restored.");
    } catch (e) { alert("Could not restore: " + e.message); }
  };
  r.readAsText(f);
}

// First open: load the saved Designer Stitch data (encrypted on the website) with the unlock code.
async function dsUnlock() {
  const inp = document.getElementById("ul_c"), m = document.getElementById("ul_m"), code = (inp.value || "").trim().toUpperCase();
  if (!code) return;
  m.textContent = "Opening…";
  try {
    const r = await fetch("data.enc.json", { cache: "no-store" }); const e = await r.json();
    const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const km = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveKey"]);
    const k = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b(e.salt), iterations: e.it, hash: "SHA-256" }, km, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b(e.iv) }, k, b(e.ct));
    const x = JSON.parse(new TextDecoder().decode(pt));
    S = x; fix(); S.seeded = 1; save(); document.getElementById("ul").remove(); tab = "todo"; render();
  } catch (err) { m.textContent = err && err.name === "OperationError" ? "Wrong code. Check it and try again." : "Could not load: " + (err.message || err); }
}
function dsSkip() { S.seeded = 1; save(); document.getElementById("ul").remove(); }
addEventListener("load", () => setTimeout(async () => {
  if (typeof S === "undefined" || S.seeded || (S.orders && S.orders.length)) return;
  try { const h = await fetch("data.enc.json", { method: "HEAD", cache: "no-store" }); if (!h.ok) return; } catch (e) { return; }
  const d = document.createElement("div"); d.id = "ul";
  d.style.cssText = "position:fixed;inset:0;background:var(--bg);z-index:20;display:flex;align-items:center;justify-content:center;padding:20px";
  d.innerHTML = `<div class="card" style="max-width:420px;width:100%"><b style="font-size:18px">Welcome to Designer Stitch Planner</b><div class="mu" style="margin:6px 0 10px">Enter the team password to load all your orders, styles and photos onto this phone.</div><input id="ul_c" placeholder="Team password" type="password" autocapitalize="off" autocomplete="off" style="font-size:18px;letter-spacing:1px" onkeydown="if(event.key==='Enter')dsUnlock()"><button class="pri" style="width:100%;margin-top:10px" onclick="dsUnlock()">Load my data</button><div id="ul_m" class="mu" style="margin-top:8px"></div><button style="width:100%;margin-top:14px" onclick="dsSkip()">Start empty instead</button></div>`;
  document.body.appendChild(d);
}, 1500));
