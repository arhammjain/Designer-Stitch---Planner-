// Round 17: every agent gets a brain (Claude, through your own relay). Each desk sends its own snapshot,
// the brain returns a summary, today's plan, ready-to-send drafts, ideas and risks. The relay also runs every
// brain at 07:30 daily on the last snapshot, so the team "thinks" even when nobody opens the app.
// Until the relay has a Claude key, the rule-based to-dos keep running as before.
ROLES.marketing.d = "Grows the brand: plans reels and posts every week from what is happening on the floor, keeps Instagram active (3–4 posts + daily stories), studies what performs, writes captions and DM replies, and brings in enquiries for Jordan.";
ROLES.sales.d = "Brings in new brands and closes them: works the pipeline daily, follows up every lead on time, sends PIs, fixes meetings, pushes repeat orders and tells the owner why deals are lost.";
const brainOn = () => waOn() && S.brainOn;
const B = () => (S.brain = S.brain || {});
const cut = (a, n) => (a || []).slice(0, n);
function digest(r) {
  const td = today(), a = active(), p = plan(a), d = { tasks: cut(tasksFor(r), 25).map(x => x[1]), kra: kras(r).map(m => ({ kra: m.l, actual: m.v, target: m.t })) };
  const ord = o => ({ no: o.no, client: o.buyer, style: o.style, colour: o.colour, garment: (GAR[o.gar] || {}).n, qty: o.qty, kind: o.kind, stage: (ST[stagesOf(o)[o.done]] || {}).l || "done", due: o.quoted, eta: p[o.id] ? iso(p[o.id].eta) : null, value: +o.value || 0, received: oGot(o), vendor: o.vendor ? vCode(o.vendor) : undefined });
  if (r === "sales") Object.assign(d, { leads: cut((S.leads || []).filter(l => l.st !== "Won" && l.st !== "Lost"), 40).map(l => ({ name: l.n, status: l.st, source: l.s, wants: l.wants || l.w, next: l.nx, last: (l.log || [])[0], whyNot: l.why })), lost: cut((S.leads || []).filter(l => l.st === "Lost"), 15).map(l => ({ name: l.n, why: l.why })), quietClients: cut(dormant(), 12), unpaidPIs: (S.pi || []).filter(p => !p.conv && !piPaid(p)).map(p => ({ no: p.no, client: p.client, total: Math.round(piCalc(p).grand), date: p.d })), meetings: (S.meet || []).filter(m => !m.done) });
  if (r === "marketing") Object.assign(d, { onTheFloorNow: a.map(o => ({ no: o.no, garment: (GAR[o.gar] || {}).n, style: o.style, colour: o.colour, print: (o.pnotes || "").slice(0, 120), stage: (ST[stagesOf(o)[o.done]] || {}).l })), recentDone: cut(S.orders.filter(o => isDone(o)).reverse(), 10).map(o => ({ garment: (GAR[o.gar] || {}).n, style: o.style, print: (o.pnotes || "").slice(0, 80) })), instagram: S.igCache ? { followers: S.igCache.followers, posts: cut(S.igCache.posts, 20) } : "not connected yet", plannedContent: cut(S.mkt, 20), note: "Client brand names/logos may only be shown with the client's permission – default to showing process, fabric and print technique." });
  if (r === "accounts") Object.assign(d, { receivables: a.concat(S.orders.filter(o => isDone(o))).filter(o => +o.value && oGot(o) < +o.value).map(o => ({ no: o.no, client: o.buyer, value: +o.value, received: oGot(o), done: isDone(o) })).slice(0, 40), unbilled: (S.dc || []).filter(c => c.st === "open").map(c => ({ no: c.no, party: c.buyer, qty: dcQty(c), date: c.d })), purchaseOrders: pos().filter(x => !["received", "cancelled"].includes(x.st)).map(x => ({ no: x.no, vendor: vCode(x.vendor), due: x.due, status: x.st, total: Math.round(poTot(x)) })), fabricToOrder: a.filter(o => ["full", "blank"].includes(o.type) && o.fabric && !o.fabPO && stagesOf(o).indexOf("source") >= o.done).map(o => ({ no: o.no, fabric: o.fabric, colour: o.colour, qty: o.fqty, vendor: vCode(o.vendor) })), storeShort: shortages().map(s => ({ item: s.x.name, short: Math.ceil(s.short) })), compliance: dues().filter(x => !(S.cmp || {})[x.key] && x.d <= iso(new Date(Date.now() + 30 * DAY))), vendors: vendors().map(v => ({ code: v.code, category: v.cat, hasPhone: !!v.ph, rates: (v.prices || []).length })) });
  if (r === "production" || r === "dispatch") Object.assign(d, { orders: a.map(ord), jobCardIssues: [...new Set((S.kw || []).filter(x => x.d >= daysAgo(30) && x.jo).map(x => x.jo))].filter(j => ordr(j)).map(j => ({ no: ordr(j).no, ops: joCheck(j).filter(x => x.diff).map(x => `${opName(x.op)} ${x.diff > 0 ? "+" : ""}${x.diff}`) })).filter(x => x.ops.length), storeShort: shortages().map(s => s.x.name) });
  if (r === "dispatch") Object.assign(d, { atVendors: (S.dc || []).filter(c => c.ret && (+c.retQty || 0) < dcQty(c)).map(c => ({ no: c.no, vendor: vCode(c.buyer), due: c.ret })), balancePieces: a.filter(o => o.alt && !o.alt.done).map(o => ({ no: o.no, ...o.alt })) });
  if (r === "crm") Object.assign(d, { pendingUpdates: (S.upd || []).filter(u => !u.sent).length, quietClients: cut(dormant(), 15), running: a.map(o => ({ no: o.no, client: o.buyer, stage: (ST[stagesOf(o)[o.done]] || {}).l, eta: p[o.id] ? iso(p[o.id].eta) : null, due: o.quoted })) });
  if (r === "hr") Object.assign(d, { staff: emps("staff").length, karigars: karigars().map(k => k.name), attendanceMarkedToday: emps("staff").filter(e => att(td)[e.id]).length, hisabLocked: S.kwHis || {}, jobCardDaysThisMonth: [...new Set((S.kw || []).filter(x => x.d >= MS()).map(x => x.d))].length });
  if (r === "samples" || r === "van") Object.assign(d, { samples: a.filter(o => o.kind === "sample" || stagesOf(o)[o.done] === "print").map(ord), separationsThisMonth: (S.van || []).filter(v => (v.done || "") >= MS()).length });
  return d;
}
const jobOf = r => ({ role: r, name: tn(r), title: ROLES[r].t, job: ROLES[r].d, data: digest(r) });
async function brainThink(r, ask) {
  if (!brainOn()) { alert("Turn on Agent brains in Settings first."); return; }
  B()[r] = { ...(B()[r] || {}), busy: 1 }; render();
  try { const x = await waCall("/brain", { ...jobOf(r), ask: ask || "" }); B()[r] = { ...x, ask: ask || "" }; }
  catch (e) { B()[r] = { ...(B()[r] || {}), busy: 0, err: e.message }; }
  delete B()[r].busy; _saveRaw(); render();
}
async function brainSync() { // push today's snapshots for the 07:30 run, pull any newer thoughts
  if (!brainOn()) return; const c = S.brainSync || 0;
  try { const got = await waCall("/brains"); let ch = 0; for (const r in got) if (!B()[r] || (got[r].at || 0) > (B()[r].at || 0)) { B()[r] = got[r]; ch = 1; } if (ch) { _saveRaw(); render(); } } catch (e) { }
  if (Date.now() - c > 3 * 3600e3) { try { await waCall("/digest", { jobs: Object.keys(ROLES).filter(r => r !== "owner").map(jobOf) }); S.brainSync = Date.now(); _saveRaw(); } catch (e) { } }
}
setTimeout(brainSync, 8000); document.addEventListener("visibilitychange", () => { if (!document.hidden) brainSync(); });
function toTodo(r, t) { myT().push({ id: "t" + Date.now() + Math.random().toString(36).slice(2, 4), t, who: r, due: today(), rep: "", hi: false, by: tn(r) + " (brain)", d: today() }); save(); render(); }
function brainCard(r) {
  const x = B()[r], nm = tn(r).split(" ")[0];
  if (!brainOn()) return `<div class="card" style="border-left:4px solid var(--ac)"><b>🧠 ${esc(nm)}'s brain is switched off</b><div class="mu">Right now ${esc(nm)} works from fixed rules (the to-do list above). Switch on Agent brains in Settings to let ${esc(nm)} read the whole app, plan the day, write messages and spot problems – every morning at 7:30, even when nobody opens the app.</div><div class="btns"><button onclick="tab='set';render()">Set up brains</button></div></div>`;
  const ago = x && x.at ? Math.round((Date.now() - x.at) / 3600e3) : null;
  return `<div class="card" style="border-left:4px solid var(--ac)"><div class="top" style="cursor:default"><b>🧠 ${esc(nm)}'s brain</b><small class="mu">${x && x.busy ? "thinking…" : ago === null ? "not run yet" : ago < 1 ? "thought just now" : "thought " + ago + " h ago"}</small></div>
  ${x && x.err ? `<div class="chip rd">${esc(x.err)}</div>` : ""}
  ${x && x.summary ? `<p style="margin:6px 0">${esc(x.summary)}</p>` : ""}
  ${x && (x.today || []).length ? `<b style="font-size:13px">Today</b>${x.today.map(t => `<div class="st"><div style="flex:1">${t.urgent ? "🔴 " : ""}${esc(t.task)}<small>${esc(t.why)}</small></div><button style="padding:3px 9px" title="Add to to-do" data-t="${esc(t.task)}" onclick="toTodo('${r}',this.dataset.t)">➕</button></div>`).join("")}` : ""}
  ${x && (x.drafts || []).length ? `<b style="font-size:13px;display:block;margin-top:8px">Ready to send</b>${x.drafts.map(dr => { const ph = phoneOf(dr.to) || ((S.leads || []).find(l => l.n === dr.to) || {}).c || ""; return `<div class="lgbox" style="margin-top:6px"><small class="mu">${esc(dr.channel)} → ${esc(dr.to)}</small><div style="white-space:pre-wrap;font-size:13px">${esc(dr.text)}</div><div class="btns"><button data-t="${esc(dr.text)}" onclick="copyTxt(this.dataset.t)">Copy</button>${/whatsapp/i.test(dr.channel) ? `<a class="btn" target="_blank" href="${wa(ph, dr.text)}">💬 WhatsApp</a>` : ""}</div></div>`; }).join("")}` : ""}
  ${x && (x.ideas || []).length ? `<details style="margin-top:8px"><summary><b style="font-size:13px">💡 Ideas (${x.ideas.length})</b></summary>${x.ideas.map(i => `<div class="st"><div style="flex:1;white-space:pre-wrap;font-size:13px">${esc(i)}</div></div>`).join("")}</details>` : ""}
  ${x && (x.risks || []).length ? `<div style="margin-top:6px">${x.risks.map(i => `<div class="chip am" style="display:block;margin:3px 0;white-space:normal">⚠️ ${esc(i)}</div>`).join("")}</div>` : ""}
  <div style="display:flex;gap:6px;margin-top:8px"><input id="ask_${r}" placeholder="Ask ${esc(nm)} something…"><button class="pri" onclick="brainThink('${r}',document.getElementById('ask_${r}').value)">${x && x.busy ? "…" : "Think now"}</button></div></div>`;
}
const _va16 = viewAgent;
viewAgent = function (r) { const h = _va16(r), k = h.indexOf('<div class="card"><b>To-do today'); const c = brainCard(r) + (r === "marketing" ? igCard() + shotList() : ""); return k > 0 ? h.slice(0, k) + c + h.slice(k) : h + c; };
const _vt16 = viewToday0;
viewToday0 = function () {
  const L = Object.keys(ROLES).filter(r => r !== "owner" && B()[r] && B()[r].summary);
  return (brainOn() && L.length ? `<details class="card" open><summary><b>☀️ Morning briefing from your team</b></summary>${L.map(r => `<div class="st" style="cursor:pointer" onclick="tab='team';agent='${r}';render()">${avatar(r, 32)}<div style="flex:1"><b>${esc(tn(r))}</b><small>${esc(B()[r].summary)}</small></div><span>›</span></div>`).join("")}</details>` : "") + _vt16();
};
// ---------- David: Instagram + shot list ----------
async function igLoad() {
  try { const j = await waCall("/ig"); if (j.error) throw new Error(j.error); S.igCache = { at: Date.now(), user: j.me.username, followers: j.me.followers_count, count: j.me.media_count, posts: j.media.map(m => ({ type: m.media_type, caption: (m.caption || "").slice(0, 200), likes: m.like_count, comments: m.comments_count, date: (m.timestamp || "").slice(0, 10), link: m.permalink, img: m.thumbnail_url || m.media_url })) }; _saveRaw(); render(); }
  catch (e) { alert("Instagram: " + e.message); }
}
function igCard() {
  const I = S.igCache;
  if (!I) return `<div class="card"><b>📸 Instagram</b><div class="mu">Not connected yet. Once the Meta app is set up, add Instagram to it and David reads your posts, likes and comments here – and plans what to post next from what works.</div>${waOn() ? `<div class="btns"><button onclick="igLoad()">Try loading Instagram</button></div>` : ""}</div>`;
  const P = I.posts || [], avg = P.length ? P.reduce((a, p) => a + (p.likes || 0) + (p.comments || 0) * 3, 0) / P.length : 0, best = P.slice().sort((a, b) => (b.likes + b.comments * 3) - (a.likes + a.comments * 3)).slice(0, 3), last = P[0] ? Math.round((Date.now() - parse(P[0].date)) / DAY) : null;
  return `<div class="card"><b>📸 @${esc(I.user)}</b> <button style="float:right;padding:3px 9px" onclick="igLoad()">↻</button><div class="tiles" style="margin-top:6px"><div class="tile"><b>${(I.followers || 0).toLocaleString("en-IN")}</b><span>followers</span></div><div class="tile ${last > 3 ? "warn" : ""}"><b>${last ?? "–"}d</b><span>since last post</span></div><div class="tile"><b>${Math.round(avg)}</b><span>avg engagement</span></div></div>
  <b style="font-size:13px">Best recent posts</b>${best.map(p => `<div class="st">${p.img ? `<img src="${esc(p.img)}" style="width:52px;height:52px;object-fit:cover;border-radius:8px">` : ""}<div style="flex:1"><small>${esc(p.type)} · ${fmt(parse(p.date))} · ❤️ ${p.likes} 💬 ${p.comments}</small><small>${esc(p.caption.slice(0, 90))}</small></div><a class="btn" target="_blank" href="${esc(p.link)}">Open</a></div>`).join("")}</div>`;
}
function shotList() {
  const a = active(), byStage = k => a.filter(o => stagesOf(o)[o.done] === k), S0 = [];
  const pr = byStage("print").concat(byStage("cure")); if (pr.length) S0.push(["🎬 Reel", `Print pull in slow motion – ${pr.map(o => o.no + " " + ((o.pnotes || "").match(/puff|hd|discharge|plastisol/i) || ["screen"])[0]).slice(0, 3).join(", ")}. Hook: "This is how a ${((pr[0].pnotes || "").match(/puff|hd/i) || ["screen"])[0]} print is born".`]);
  const ct = byStage("cut"); if (ct.length) S0.push(["🎬 Reel", `Fabric cutting ASMR – ${ct.map(o => o.fabric).filter(Boolean).slice(0, 2).join(", ")}. 8–10 s, top-down shot, no talking.`]);
  const sc = byStage("stitch"); if (sc.length) S0.push(["📱 Story", `Overlock / flatlock close-ups on ${sc[0].no} – ${(GAR[sc[0].gar] || {}).n}. Text: "Stitched in Noida 🇮🇳".`]);
  const fn = byStage("finish"); if (fn.length) S0.push(["📷 Post", `Folded & packed ${fn.map(o => (GAR[o.gar] || {}).n).slice(0, 2).join(" + ")} – flat-lay carousel with fabric GSM on each slide.`]);
  const rcv = pos().filter(x => x.recD === today()); if (rcv.length) S0.push(["📱 Story", `New fabric rolls just arrived – a quick pan across the rolls.`]);
  if (!S0.length) S0.push(["📷 Post", "Swatch board of your fabrics (240 / 300 / 380 GSM) – 'Which one for your next drop?' poll in stories."]);
  return `<div class="card"><b>🎥 What to shoot on the floor today</b><div class="mu">From what is actually in production right now. Never show a client's logo without their OK.</div>${S0.map(([k, t]) => `<div class="st"><div style="flex:1"><b>${k}</b><small>${esc(t)}</small></div><button style="padding:3px 9px" data-t="${esc(k + ": " + t)}" onclick="toTodo('marketing',this.dataset.t)">➕</button></div>`).join("")}</div>`;
}
// ---------- settings ----------
const _vs16 = viewSet;
viewSet = function () {
  return `<div class="card"><b>🧠 Agent brains</b> ${brainOn() ? '<span class="chip gn">on</span>' : '<span class="chip am">off</span>'}<div class="mu">Each team member (Jordan, JP Morgan, David, Trisha, Rogers…) reads their part of the app and thinks with Claude: a summary, today's plan, ready-to-send messages, ideas and risks. Runs on your own relay every morning at 7:30 and whenever you tap "Think now". Needs the relay set up (WhatsApp card below) and a Claude API key saved on the relay. Cost: roughly ₹50–80 a day for the whole team (Claude Opus 5.6).</div>
  <label class="ck"><input type="checkbox" ${S.brainOn ? "checked" : ""} onchange="S.brainOn=this.checked;_saveRaw();render();if(this.checked)brainSync()"> Switch on agent brains</label>${S.brainOn && !waOn() ? `<div class="mu" style="color:var(--am)">⏳ Waiting for your private relay on Cloudflare. Jarvis sets it up once your Cloudflare account is ready, then gives you the relay address and app key for the WhatsApp card below.</div>` : ""}</div>` + _vs16();
};
const _fix16 = fix; fix = function () { _fix16(); try { team(); } catch (e) { } };
render();
