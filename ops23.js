// Round 24
//  1. Samples first: open samples sit at the top of the queue and of every to-do list; Samples tab is second in the bar with a red count.
//  2. Reminders without a server: notifications on any phone that has the app open, one-tap WhatsApp nudges,
//     and a calendar file that rings on the phone every morning and evening until each sample is out.
//  3. Karigar hisab does itself: Dubey ji / Natasha only enter pieces. The app works out every karigar's hisab,
//     checks it (excess pieces, missing rates, missing entries) and Dubey ji approves with one tap.
//  4. Staff report for the owner: what each person did, their KRA score and when they last opened the app.

// ---------- activity log (feeds the staff report) ----------
const whoNow = () => (typeof meId === "function" && meId()) || "owner";
function act(k, n) { try { S.act = S.act || []; S.act.push({ d: today(), t: Date.now(), u: whoNow(), k, n: n || 1 }); if (S.act.length > 3000) S.act = S.act.slice(-3000); } catch (e) { } }
const _dcNew23 = dcNew;
dcNew = function (x) { const c = _dcNew23(x); try { c.by = whoNow(); act("challan"); } catch (e) { } return c; };
const _kSaveAll23 = kSaveAll;
kSaveAll = function () { const n0 = (S.kw || []).length; _kSaveAll23(); const n = (S.kw || []).length - n0; if (n > 0) { act("jobcard", n); (S.kw || []).slice(-n).forEach(x => { x.by = whoNow(); }); save(); } };
const _kLock23 = kLock;
kLock = function (p) { _kLock23(p); act("hisab"); };

// ---------- 1. samples first ----------
const isOpenSample = o => o.kind === "sample" && o.done < stagesOf(o).length;
const _fix23 = fix;
fix = function () { _fix23(); try { if (S.orders && S.orders.some((o, i) => !isOpenSample(o) && S.orders.slice(i + 1).some(isOpenSample))) S.orders = S.orders.filter(isOpenSample).concat(S.orders.filter(o => !isOpenSample(o))); } catch (e) { } };
const _td23 = todos;
todos = function () {
  const t = _td23().map(x => { // hisab work belongs to Dubey ji's desk, not the owner
    if (/karigar hisab|Pay karigars|karigar pay/i.test(x[1])) return [x[0], x[1], "tab='people';render()", "accounts"];
    return x;
  });
  t.forEach(x => { if (/sample/i.test(x[1]) && /Chase|day \d+ of 10|Sample .* on day/.test(x[1])) x[0] = Math.max(x[0], 120); });
  return t.sort((a, b) => b[0] - a[0]);
};

// ---------- 2. reminders ----------
const mineAlerts = () => { const u = typeof me === "function" ? me() : null; const f = n => (n || "").toLowerCase().split(" ")[0]; return sampleAlerts().filter(o => !u || roleOf(u) === "samples" || f(o.by) === f(u.name) || !o.by); };
async function notifyAllow() { if (!("Notification" in window)) { alert("This browser cannot show notifications. Use the WhatsApp or calendar reminders instead."); return; } const r = await Notification.requestPermission(); if (r === "granted") { localStorage.removeItem("dsNotifAt"); notifyCheck(true); } render(); }
function notifyCheck(force) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const A = mineAlerts(); if (!A.length) return;
    const last = +localStorage.getItem("dsNotifAt") || 0; if (!force && Date.now() - last < 2 * 3600e3) return;
    const late = A.filter(o => sampleDay(o) >= 8).length, title = `🧵 ${A.length} sample${A.length > 1 ? "s" : ""} need chasing${late ? " – " + late + " late" : ""}`, body = A.slice(0, 4).map(o => `${o.no} ${o.buyer} (day ${sampleDay(o)})`).join(", ");
    localStorage.setItem("dsNotifAt", Date.now());
    if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(r => r.showNotification(title, { body, tag: "samples", renotify: true, icon: "icon-192.png" })).catch(() => { try { new Notification(title, { body }); } catch (e) { } });
    else new Notification(title, { body });
  } catch (e) { }
}
setInterval(notifyCheck, 10 * 60e3); document.addEventListener("visibilitychange", () => { if (!document.hidden) notifyCheck(); }); setTimeout(notifyCheck, 4000);
function nudgeText(o) { return `Reminder from Designer Stitch: sample ${o.no} (${o.buyer}) is on day ${sampleDay(o)} of 10. Please chase it today and update the Samples tab. – ${tn("owner")}`; }
function nudge(id, who) { const o = ordr(id); if (!o) return; const u = (S.users || []).find(x => x.name === who), ph = u && u.ph ? u.ph : ""; window.open(typeof wa === "function" ? wa(ph, nudgeText(o)) : `https://wa.me/${(ph || "").replace(/\D/g, "")}?text=${encodeURIComponent(nudgeText(o))}`, "_blank"); }
function icsStamp(d) { return d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"); }
function sampleIcs() {
  const L = openSamples(); if (!L.length) { alert("No open samples."); return; }
  const ev = []; L.forEach(o => { const s = parse(o.start), end = new Date(s.getTime() + 10 * DAY), from = new Date(Math.max(Date.now(), s.getTime()));
    [["10", "Morning"], ["17", "Evening"]].forEach(([h, w]) => ev.push(`BEGIN:VEVENT\nUID:ds-${o.id}-${h}@designerstitch\nDTSTAMP:${icsStamp(new Date())}T000000Z\nDTSTART:${icsStamp(from)}T${h}0000\nDTEND:${icsStamp(from)}T${h}1500\nRRULE:FREQ=DAILY;UNTIL=${icsStamp(end)}T235959\nSUMMARY:🧵 Chase sample ${o.no} – ${o.buyer}${o.by ? " (" + o.by + ")" : ""}\nDESCRIPTION:${w} check. Sample promised in 10 days. Update the Samples tab in the Designer Stitch app.\nBEGIN:VALARM\nTRIGGER:PT0M\nACTION:DISPLAY\nDESCRIPTION:Chase sample ${o.no}\nEND:VALARM\nEND:VEVENT`)); });
  const txt = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Designer Stitch//EN\n${ev.join("\n")}\nEND:VCALENDAR`, a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt.replace(/\n/g, "\r\n")], { type: "text/calendar" })); a.download = "sample-reminders.ics"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
function reminderCard() {
  const st = "Notification" in window ? Notification.permission : "none";
  return `<div class="card"><b>🔔 Reminders</b><div class="mu">Free, and they work on every phone that has the app.</div>
  <div class="btns">${st === "granted" ? '<span class="chip gn">Notifications on for this phone</span>' : st === "denied" ? '<span class="chip rd">Notifications blocked – allow them in the browser settings</span>' : '<button class="pri" onclick="notifyAllow()">🔔 Allow notifications on this phone</button>'}<button onclick="sampleIcs()">📅 Calendar reminders (rings morning & evening)</button></div>
  <div class="mu">Notifications appear when the app is open or just in the background. The calendar file rings even if the app is closed: open it on the phone and choose "Add to calendar".</div></div>`;
}
const _vSmp23 = viewSmp;
viewSmp = function () {
  let h = _vSmp23(); const i = h.indexOf('</div></div>') + 12; h = h.slice(0, i) + reminderCard() + h.slice(i);
  // WhatsApp nudge buttons under each "I chased this"
  return h.replace(/<button class="pri" onclick="smpChase\('([^']+)'\)">✅ I chased this<\/button>/g, (m, id) => { const o = ordr(id); return m + (o && o.by ? `<button onclick="nudge('${id}','${esc(o.by)}')">💬 Remind ${esc(o.by.split(" ")[0])}</button>` : "") + `<button onclick="nudge('${id}','${esc(tn("samples"))}')">💬 Remind ${esc(tn("samples"))}</button>`; });
};
const _r23 = render;
render = function () {
  _r23();
  try {
    const u = typeof me === "function" && isStaff() ? me() : null; S.seen = S.seen || {}; S.seen[u ? u.id : "owner"] = Date.now();
    const n = openSamples().length, b = [...document.querySelectorAll("#tabs button")].find(x => /Samples/.test(x.textContent));
    if (b) { b.style.borderColor = "#e08a00"; if (n && !b.querySelector("em")) b.insertAdjacentHTML("beforeend", ` <em class="r">${n}</em>`); const t = document.getElementById("tabs"); if (tab !== "smp" && !t.dataset.sc) { t.dataset.sc = 1; } }
    notifyCheck();
  } catch (e) { }
};
// put Samples right next to Orders (after My day / Home when Orders is not in the bar)
(function () { const i = TABS.findIndex(t => t[0] === "smp"); if (i < 0) return; const [x] = TABS.splice(i, 1); const o = TABS.findIndex(t => t[0] === "orders"), m = TABS.findIndex(t => t[0] === "me"); TABS.splice(o >= 0 ? o + 1 : (m >= 0 ? m : 0) + 1, 0, x); })();
// pick up new versions without a double reopen
if ("serviceWorker" in navigator) { let reloaded = false; navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloaded || document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; reloaded = true; location.reload(); }); document.addEventListener("visibilitychange", () => { if (!document.hidden) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => { }); }); }

// ---------- 3. karigar hisab does itself ----------
const canMoney = () => !(typeof isStaff === "function" && isStaff()) || userTabs(me()).some(t => ["people", "bill"].includes(t));
function hisabIssues(p) {
  const ks = karigars(), X = ks.map(k => [k, kwCalc(k.id, p)]), out = [];
  const js = [...new Set((S.kw || []).filter(x => perOf(x.d) === p && x.jo).map(x => x.jo))].filter(j => ordr(j));
  js.forEach(j => joCheck(j).filter(x => x.diff > 0).forEach(x => out.push(`${ordr(j).no} ${opName(x.op)}: ${x.got} entered, only ${x.base} cut (+${x.diff})`)));
  const nr = X.reduce((a, [, x]) => a + x.noRate, 0); if (nr) out.push(`${nr} entries have no rate – set it in People → Karigars → Rates`);
  return { X, out, js };
}
function hisabPay(e, p) { const x = kwCalc(e, p); if (x.rem > 0) { kwPaid(e, p, x.bal); act("hisab-pay"); } }
function hisabPayAll(p) { if (!confirm("Mark every remaining balance for this period as paid?")) return; karigars().forEach(k => { const x = kwCalc(k.id, p); if (x.rem > 0) { S.kwPay = S.kwPay || {}; S.kwPay[k.id + "|" + p] = { paid: x.bal, d: today(), rem: 0 }; } }); act("hisab-pay"); save(); render(); }
function hisabText(p) { const { X } = hisabIssues(p); return `*Karigar hisab – ${perLabel(p).split(" · ")[0]}*\n` + X.filter(([, x]) => x.work.length || x.smp.length || x.bal).map(([k, x]) => `${k.name}: ${x.work.reduce((a, r) => a + r.pcs, 0) + x.smp.reduce((a, r) => a + r.pcs, 0)} pcs · ₹${Math.round(x.bal)}${x.rem <= 0 ? " ✅ paid" : ""}`).join("\n"); }
function hisabCard() {
  const td = today(), cur = perOf(td), prev = prevPer(cur), ks = karigars(); if (!ks.length) return `<div class="card"><b>🧵 Karigar hisab</b><div class="mu">No karigars yet. Add them in People as "Karigar – per piece", then enter their pieces in Counts. The hisab makes itself from there.</div></div>`;
  const money = canMoney(), tod = (S.kw || []).filter(x => x.d === td).length;
  const one = p => {
    const { X, out } = hisabIssues(p), tot = X.reduce((a, [, x]) => a + x.bal, 0), rem = X.reduce((a, [, x]) => a + Math.max(0, x.rem), 0), locked = (S.kwHis || {})[p], any = X.some(([, x]) => x.work.length || x.smp.length);
    const st = !any ? ["ac", "No entries yet"] : rem <= 0 && locked ? ["gn", "All paid"] : out.length ? ["rd", `${out.length} to fix`] : locked ? ["am", "Approved – pay now"] : ["gn", "Ready to approve"];
    return `<div class="st" style="flex-wrap:wrap"><div style="flex:1"><b>${esc(perLabel(p))}</b><small>${money ? `Total ${inr(tot)} · remaining ${inr(rem)}` : "Entries are being collected"}</small></div><span class="chip ${st[0]}">${st[1]}</span>
    ${out.length ? `<div style="flex:1 1 100%">${out.map(x => `<div class="chip rd" style="display:block;margin:2px 0">⚠️ ${esc(x)}</div>`).join("")}</div>` : ""}
    ${money && any ? `<div class="sc" style="flex:1 1 100%"><table><tr><th>Karigar</th><th>Pcs</th><th>Balance</th><th>Paid</th><th></th></tr>${X.filter(([, x]) => x.work.length || x.smp.length || x.bal).map(([k, x]) => `<tr><td><a href="#" onclick="sheetOpen(kwSheet('${k.id}','${p}'));return false">${esc(k.name)}</a></td><td>${x.work.concat(x.smp).reduce((a, r) => a + r.pcs, 0)}</td><td>${inr(x.bal)}</td><td>${x.rem <= 0 ? "✅" : inr(x.paid)}</td><td>${x.rem > 0 && locked ? `<button style="padding:3px 8px" onclick="hisabPay('${k.id}','${p}')">Paid</button>` : ""}</td></tr>`).join("")}</table></div>
    <div class="btns" style="flex:1 1 100%">${locked ? `<span class="chip gn">Approved ${fmt(parse(locked))}</span>` : `<button class="pri" onclick="${out.length ? "if(!confirm('There are warnings above. Approve anyway?'))return;" : ""}kLock('${p}')">✅ Approve hisab</button>`}${locked && rem > 0 ? `<button onclick="hisabPayAll('${p}')">💰 All paid</button>` : ""}<button onclick="sheetOpen(karigars().map(k=>kwSheet(k.id,'${p}')).join(''))">🖼️ Slips</button><button onclick="navigator.clipboard&&navigator.clipboard.writeText(hisabText('${p}')).then(()=>alert('Copied – paste in WhatsApp'))">📋 Copy for WhatsApp</button></div>` : ""}</div>`;
  };
  return `<div class="card" style="border-left:4px solid #2b8a3e"><b>🧵 Karigar hisab – made by the app</b><div class="mu">Enter pieces in <b>Counts</b> (Dubey ji or Natasha, every evening). The app adds them up, prices them from the rate card, checks them against the cutting counts and gets the hisab ready. Dubey ji only approves and pays.</div>
  ${tod ? `<div class="chip gn">${tod} entries today</div>` : `<div class="chip am">No karigar entries today yet</div>`}${one(cur)}${one(prev)}</div>`;
}
const _vaH = viewAgent;
viewAgent = function (r) { const h = _vaH(r); if (r !== "hr" && r !== "accounts") return h; const k = h.indexOf('<div class="card"><b>To-do today'); return k > 0 ? h.slice(0, k) + hisabCard() + h.slice(k) : h + hisabCard(); };
const _vMe23 = viewMe;
viewMe = function () { const h = _vMe23(), u = me(); if (!u || !(roleOf(u) === "accounts" || roleOf(u) === "hr" || roleOf(u) === "samples" || userTabs(u).includes("people"))) return h; const k = h.indexOf('<div class="card"><b>My KRAs'); return k > 0 ? h.slice(0, k) + hisabCard() + h.slice(k) : h + hisabCard(); };
const _tdH = todos;
todos = function () {
  const t = _tdH(), now = new Date(), hr = now.getHours();
  try {
    if (karigars().length && now.getDay() !== 0) { const tod = (S.kw || []).filter(x => x.d === today()).length; if (hr >= 17 && !tod) t.push([89, "Enter today's karigar pieces in Counts – the hisab depends on it", "tab='counts';render()", "accounts"]); }
    const p = prevPer(perOf(today())), { out } = hisabIssues(p); if ((S.kw || []).some(x => perOf(x.d) === p) && !(S.kwHis || {})[p]) t.push([92, `Approve karigar hisab for ${perLabel(p).split(" · ")[0]} – the app has it ready${out.length ? " (" + out.length + " warnings to clear)" : ""}`, "tab='people';render()", "accounts"]);
  } catch (e) { }
  return t.sort((a, b) => b[0] - a[0]);
};

// ---------- 4. staff report (owner) ----------
const KN = { challan: "challans made", jobcard: "job-card entries", chase: "sample chases", hisab: "hisab approvals", "hisab-pay": "payments marked", lead: "leads added" };
function staffStats(uid) { const ms = MS(), L = (S.act || []).filter(x => x.u === uid && x.d >= ms), c = {}; L.forEach(x => c[x.k] = (c[x.k] || 0) + (x.n || 1)); return c; }
const ago = t => { if (!t) return "never"; const h = Math.round((Date.now() - t) / 3600e3); return h < 1 ? "just now" : h < 24 ? h + " h ago" : Math.round(h / 24) + " days ago"; };
function repRows() {
  return (S.users || []).map(u => { const role = roleOf(u), sc = score(role), c = staffStats(u.id), t = personTasks(role, u.name), urgent = t.filter(x => x[0] >= 90).length, seen = (S.seen || {})[u.id], v = verdict(role);
    const mySamples = openSamples().filter(o => (o.by || "").toLowerCase().split(" ")[0] === u.name.toLowerCase().split(" ")[0]), late = mySamples.filter(o => sampleDay(o) >= 8).length;
    return { u, role, sc, c, open: t.length, urgent, seen, v, mySamples: mySamples.length, late };
  });
}
function repText() { const R = repRows(); return `*Designer Stitch – staff report, ${new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}*\n` + R.map(r => `${r.u.name} (${ROLES[r.role].t}): KRA ${r.sc === null ? "–" : r.sc + "%"}, ${r.open} tasks open, last seen ${ago(r.seen)}; ` + (Object.entries(r.c).map(([k, n]) => `${n} ${KN[k] || k}`).join(", ") || "no activity logged") + (r.late ? `; ${r.late} late samples` : "")).join("\n"); }
function viewRep() {
  const R = repRows();
  let h = `<div class="hero" style="--h1:#862e9c;--h2:#1a4fa0"><div style="font-size:34px">📊</div><div><div class="hi">Staff report</div><span>${new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })} · what each person actually did</span></div></div>`;
  h += `<div class="btns" style="margin:0 0 8px"><button onclick="navigator.clipboard&&navigator.clipboard.writeText(repText()).then(()=>alert('Copied – paste in WhatsApp'))">📋 Copy report</button></div>`;
  if (!R.length) return h + `<div class="card">No staff logins yet. Add them in Settings → Team logins; their activity shows here from then on.</div>`;
  h += R.map(r => `<div class="card"><div class="top" style="cursor:default"><div><b style="font-size:16px">${esc(r.u.name)}</b><br><span class="mu">${esc(ROLES[r.role].t)} · last opened the app ${ago(r.seen)}</span></div><div style="text-align:right">${scChip(r.sc)}<br><small class="mu">KRA score</small></div></div>
    <div class="tiles" style="margin-top:8px"><div class="tile ${r.urgent ? "warn" : ""}"><b>${r.open}</b><span>tasks open (${r.urgent} urgent)</span></div>${r.mySamples ? `<div class="tile ${r.late ? "warn" : ""}"><b>${r.mySamples}</b><span>their samples (${r.late} late)</span></div>` : ""}${Object.entries(r.c).map(([k, n]) => `<div class="tile"><b>${n}</b><span>${KN[k] || k}</span></div>`).join("")}</div>
    ${Object.keys(r.c).length ? "" : `<div class="chip am">Nothing logged this month</div>`}
    <div class="st"><div style="flex:1"><span class="chip ${r.v[0]}">${r.v[1]}</span> <span class="mu">${esc(r.v[2])}</span></div></div>
    <details><summary class="mu">KRAs in detail</summary>${kras(r.role).map(m => `<div class="st"><div style="flex:1">${esc(m.l)}<small>actual ${esc(m.v)} · target ${esc(m.t)}</small></div>${chipOf(m.p)}</div>`).join("")}</details></div>`).join("");
  h += `<div class="mu" style="margin:8px 2px">Activity is counted from when each person uses the app: challans they make, karigar entries, sample chases, hisab approvals. If a person shows nothing, they are not using the app.</div>`;
  return h;
}
TABS.push(["rep", "📊", "Staff report"]);
render();
