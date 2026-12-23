// Round 15: 📈 Insights – how sales is going, where we lose money / clients, and what to do this week.
const normName = n => (n || "").trim().toLowerCase().replace(/\s+(hoodies?|tees?|clothing|apparel|studio|official)$/, "").replace(/[^a-z0-9]/g, "");
function nameTidy() { // stray spaces in client names
  const t = s => (s || "").replace(/\s+/g, " ").trim(); let ch = 0;
  S.orders.forEach(o => { if (o.buyer && o.buyer !== t(o.buyer)) { o.buyer = t(o.buyer); ch++; } }); (S.pi || []).forEach(p => { if (p.client && p.client !== t(p.client)) { p.client = t(p.client); ch++; } });
  (S.dc || []).forEach(c => { if (c.buyer && c.buyer !== t(c.buyer)) { c.buyer = t(c.buyer); ch++; } }); (S.styles || []).forEach(c => { if (c.buyer && c.buyer !== t(c.buyer)) { c.buyer = t(c.buyer); ch++; } }); if (S.clients) { const u = [...new Set(S.clients.map(t))]; if (u.length !== S.clients.length || u.some((x, i) => x !== S.clients[i])) { S.clients = u; ch++; } }
  if (ch) _saveRaw();
}
const _fix14 = fix; fix = function () { _fix14(); try { nameTidy(); } catch (e) { } }; try { if (S.orders && S.orders.length) nameTidy(); } catch (e) { }
function clientGroups() { // same client written in different ways; best spelling first (most orders, then Capitalised)
  const g = {}; clientList().forEach(c => { const k = normName(c); (g[k] = g[k] || []).push(c); });
  const n = c => S.orders.filter(o => o.buyer === c).length;
  return Object.values(g).filter(a => a.length > 1).map(a => a.sort((x, y) => n(y) - n(x) || (/^[A-Z]/.test(y) - /^[A-Z]/.test(x)) || x.length - y.length));
}
function clientRename(from, to) {
  if (!confirm(`Rename "${from}" to "${to}" on every order, PI, challan and lead?`)) return;
  S.orders.forEach(o => { if (o.buyer === from) o.buyer = to; }); (S.pi || []).forEach(p => { if (p.client === from) p.client = to; });
  (S.dc || []).forEach(c => { if (c.buyer === from) c.buyer = to; }); (S.leads || []).forEach(l => { if (l.n === from) l.n = to; });
  if (S.cli && S.cli[from]) { S.cli[to] = { ...S.cli[from], ...(S.cli[to] || {}) }; delete S.cli[from]; }
  S.clients = [...new Set((S.clients || []).map(c => c === from ? to : c))]; save(); render();
}
const oDate = o => (o.start || cdate(o) || today()).slice(0, 10);
const oVal = o => +o.value || 0;
const oGot = o => Object.values(o.rec || {}).reduce((a, v) => a + (+v || 0), 0);
const famName = g => ({ tee: "T-shirts", hood: "Hoodies / sweats", lower: "Lowers / joggers", shirt: "Shirts" }[famOf(g)] || "Other");
const bar = (label, v, max, txt, note = "") => `<div style="margin:6px 0"><div style="display:flex;justify-content:space-between;font-size:13px"><span>${label}</span><b>${txt}</b></div><div title="${esc(label + ": " + txt)}" style="height:10px;background:var(--bg);border-radius:5px;overflow:hidden;margin-top:3px"><div style="height:100%;width:${max ? Math.max(2, 100 * v / max) : 0}%;background:var(--ac);border-radius:0 5px 5px 0"></div></div>${note ? `<small class="mu">${note}</small>` : ""}</div>`;
const lakh = v => v >= 1e5 ? "₹" + (v / 1e5).toFixed(v >= 1e7 ? 0 : 1) + " L" : inr(v);
function viewInsights() {
  const O = S.orders.filter(o => o.buyer), P = O.filter(o => o.kind === "production"), Smp = O.filter(o => o.kind === "sample"), td = today();
  const first = O.map(o => ym(oDate(o))).sort()[0] || ym(td), months = []; for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const m = iso(d).slice(0, 7); if (m >= first || i < 2) months.push(m); }
  const mv = months.map(m => ({ m, v: P.filter(o => ym(oDate(o)) === m).reduce((a, o) => a + oVal(o), 0), n: P.filter(o => ym(oDate(o)) === m).length }));
  const book = P.reduce((a, o) => a + oVal(o), 0), got = O.reduce((a, o) => a + oGot(o), 0), due = O.filter(o => isDone(o)).reduce((a, o) => a + Math.max(0, oVal(o) - oGot(o)), 0);
  // clients (grouped by normalised name)
  const cl = {}; P.forEach(o => { const k = normName(o.buyer); const c = cl[k] = cl[k] || { n: o.buyer, v: 0, q: 0, c: 0, last: "" }; c.v += oVal(o); c.q += +o.qty || 0; c.c++; if (oDate(o) > c.last) c.last = oDate(o); });
  const C = Object.values(cl).sort((a, b) => b.v - a.v), top1 = C[0] ? C[0].v / (book || 1) : 0, top3 = C.slice(0, 3).reduce((a, c) => a + c.v, 0) / (book || 1), repeat = C.filter(c => c.c > 1).length;
  // product mix
  const mix = {}; P.forEach(o => { const f = famName(o.gar); mix[f] = mix[f] || { v: 0, q: 0 }; mix[f].v += oVal(o); mix[f].q += +o.qty || 0; });
  const M = Object.entries(mix).sort((a, b) => b[1].v - a[1].v), hoodShare = (mix["Hoodies / sweats"] || { v: 0 }).v / (book || 1);
  // samples → production
  const smpCl = [...new Set(Smp.map(o => normName(o.buyer)))], conv = smpCl.filter(k => P.some(o => normName(o.buyer) === k && oDate(o) >= (Smp.filter(s => normName(s.buyer) === k).map(oDate).sort()[0] || ""))).length;
  const smpFree = Smp.filter(o => !oVal(o)).length;
  // pipeline
  const Ld = S.leads || [], op = Ld.filter(l => l.st !== "Won" && l.st !== "Lost"), won = Ld.filter(l => l.st === "Won"), lost = Ld.filter(l => l.st === "Lost"), late = op.filter(l => l.nx < td).length;
  const src = {}; Ld.forEach(l => { const s = src[l.s || "Other"] = src[l.s || "Other"] || { n: 0, w: 0 }; s.n++; if (l.st === "Won") s.w++; });
  const why = {}; lost.forEach(l => { const k = (l.why || "no reason written").toLowerCase().trim(); why[k] = (why[k] || 0) + 1; });
  const PIs = S.pi || [], piPaidN = PIs.filter(p => piPaid(p) > 0).length;
  // delivery
  const dn = P.filter(o => isDone(o) && ddate(o)), onT = dn.filter(o => ddate(o) <= o.quoted).length;
  const quiet = (typeof dormant === "function" ? dormant() : []).slice(0, 6), dups = clientGroups();
  // diagnosis
  const tips = [];
  if (top1 > 0.3) tips.push(["🔴", `${C[0].n} is ${Math.round(top1 * 100)}% of your order book and the top 3 clients are ${Math.round(top3 * 100)}%. One client slowing down hurts the whole month.`, "Get 3 new mid-size brands (₹1–3 L each) this quarter. Jordan: 15 Instagram DMs a day to D2C brands with 5k–50k followers."]);
  if (book && got / book < 0.4) tips.push(["🔴", `Only ${Math.round(100 * got / book)}% of the order value is collected (${lakh(got)} of ${lakh(book)}).`, "Morgan: no cutting without the 50% advance, no dispatch without the 30%. Chase the ₹" + Math.round(due).toLocaleString("en-IN") + " due on delivered orders this week."]);
  if (hoodShare > 0.6) tips.push(["🟠", `${Math.round(hoodShare * 100)}% of the order value is hoodies / sweats – a winter product.`, "Start selling summer now: oversized tees, co-ords, shorts. Make 3 summer samples and send to your top 10 clients before February."]);
  if (smpFree >= 3) tips.push(["🟠", `${smpFree} samples have no value entered – sampling done for free?`, "Bill every sample (₹500 + screens + pattern, like your PI) and adjust it in the bulk order. Free samples attract time-wasters."]);
  if (smpCl.length && conv / smpCl.length < 0.5) tips.push(["🟠", `Only ${conv} of ${smpCl.length} sampling clients went on to bulk.`, "Trisha: call every sample client 3 days after dispatch – fit, price, timeline. Log why they didn't go ahead."]);
  if (!Ld.length) tips.push(["🔴", "No leads are being recorded, so the app can't tell where sales come from or why deals are lost.", "Every enquiry – Instagram, WhatsApp, referral – goes into Sales as a lead the same day, with a follow-up date. Load your WhatsApp chats into the lead finder."]);
  if (late) tips.push(["🟠", `${late} leads are past their follow-up date.`, "Jordan clears 'Due today' in Sales before 12 noon every day."]);
  if (lost.length && why["no reason written"]) tips.push(["🟡", `${why["no reason written"]} lost leads have no reason.`, "Write why every lost deal was lost – price, MOQ, timeline, quality – so we fix the real problem."]);
  if (dups.length) tips.push(["🟡", `Same client written in different ways: ${dups.map(g => g.join(" / ")).join("; ")}.`, "Merge them below so sales per client is correct."]);
  if (dn.length >= 3 && onT / dn.length < 0.8) tips.push(["🟠", `On-time delivery is ${Math.round(100 * onT / dn.length)}%.`, "Late deliveries lose repeat orders. Quote with the Planner's date, not a guess."]);
  if (quiet.length) tips.push(["🟡", `${quiet.length} past clients have not ordered in 60+ days.`, "Trisha's Reconnect list – a WhatsApp to each this week."]);
  if (PIs.length && piPaidN / PIs.length < 0.5) tips.push(["🟡", `${piPaidN} of ${PIs.length} PIs have been paid.`, "Follow up every unpaid PI after 3 days; offer the next production slot as the reason to pay now."]);
  const mx = Math.max(...mv.map(x => x.v), 1);
  return `<div class="hero" style="--h1:#1f3a5f;--h2:#4c3fe0"><div style="font-size:34px">📈</div><div><b>How sales is going</b><br><span>From every order, PI, lead and payment in the app. Order value = what's written on each order.</span></div></div>
  <div class="tiles"><div class="tile"><b>${lakh(mv[mv.length - 1].v)}</b><span>orders this month (${mv[mv.length - 1].n})</span></div><div class="tile"><b>${lakh((mv[mv.length - 2] || { v: 0 }).v)}</b><span>last month (${(mv[mv.length - 2] || { n: 0 }).n})</span></div><div class="tile"><b>${lakh(book)}</b><span>total order book</span></div><div class="tile ${book && got / book < 0.4 ? "warn" : ""}"><b>${book ? Math.round(100 * got / book) : 0}%</b><span>collected (${lakh(got)})</span></div><div class="tile"><b>${P.length ? lakh(book / P.length) : "–"}</b><span>avg order value</span></div><div class="tile"><b>${C.length ? Math.round(100 * repeat / C.length) : 0}%</b><span>repeat clients (${repeat}/${C.length})</span></div></div>
  <div class="card"><b>🧭 Where we're going wrong – and what to do</b>${tips.map(([i, a, b]) => `<div class="st"><div style="font-size:18px">${i}</div><div style="flex:1"><b>${esc(a)}</b><small>👉 ${esc(b)}</small></div></div>`).join("") || `<div class="mu">Nothing alarming right now. 🎉</div>`}</div>
  <div class="card"><b>Production order value by month</b>${mv.map(x => bar(new Date(x.m + "-15").toLocaleDateString("en-IN", { month: "short", year: "2-digit" }), x.v, mx, lakh(x.v), x.n + " orders")).join("")}</div>
  <div class="card"><b>Top clients</b> <span class="mu">(share of order book)</span>${C.slice(0, 8).map(c => bar(esc(c.n), c.v, C[0].v, `${lakh(c.v)} · ${Math.round(100 * c.v / (book || 1))}%`, `${c.c} order${c.c > 1 ? "s" : ""} · ${c.q.toLocaleString("en-IN")} pcs · last ${fmt(parse(c.last))}`)).join("")}</div>
  <div class="card"><b>What we sell</b>${M.map(([f, x]) => bar(f, x.v, M[0][1].v, `${lakh(x.v)} · ${Math.round(100 * x.v / (book || 1))}%`, x.q.toLocaleString("en-IN") + " pcs")).join("")}</div>
  <div class="card"><b>Funnel</b><table style="margin-top:6px"><tr><td>Leads recorded</td><td><b>${Ld.length}</b> (${op.length} open, ${won.length} won, ${lost.length} lost${Ld.length ? ", win rate " + Math.round(100 * won.length / Math.max(1, won.length + lost.length)) + "%" : ""})</td></tr><tr><td>PIs sent → paid</td><td><b>${PIs.length} → ${piPaidN}</b></td></tr><tr><td>Sampling clients → bulk</td><td><b>${smpCl.length} → ${conv}</b></td></tr><tr><td>Samples without value</td><td><b>${smpFree}</b> of ${Smp.length}</td></tr><tr><td>On-time delivery</td><td><b>${dn.length ? Math.round(100 * onT / dn.length) + "%" : "not enough data"}</b>${dn.length ? ` (${onT}/${dn.length})` : ""}</td></tr></table>
  ${Object.keys(src).length ? `<div class="mu" style="margin-top:8px"><b>Lead sources</b> – ${Object.entries(src).sort((a, b) => b[1].n - a[1].n).map(([s, x]) => `${esc(s)}: ${x.n} leads, ${x.w} won`).join(" · ")}</div>` : ""}
  ${lost.length ? `<div class="mu" style="margin-top:6px"><b>Why we lost</b> – ${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(k)} (${n})`).join(" · ")}</div>` : ""}</div>
  ${dups.length ? `<div class="card"><b>🧹 Same client, different spellings</b><div class="mu">Tap to put them under one name, so sales per client is correct. Skip it if they really are different clients.</div>${dups.map(g => `<div class="st" style="display:block"><b>${esc(g[0])}</b>${g.slice(1).map(n => `<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><span style="flex:1" class="mu">“${esc(n)}” (${S.orders.filter(o => o.buyer === n).length} orders)</span><button data-f="${esc(n)}" data-t="${esc(g[0])}" onclick="clientRename(this.dataset.f,this.dataset.t)">Merge into ${esc(g[0])}</button></div>`).join("")}</div>`).join("")}</div>` : ""}`;
}
TABS.splice(TABS.findIndex(t => t[0] === "pi") + 1, 0, ["ins", "📈", "Insights"]);
const _r14 = render;
render = function () { if (tab !== "ins") return _r14(); const t = tab; _r14(); try { $("#v").innerHTML = `<div class="fade">${viewInsights()}</div>`; } catch (e) { $("#v").innerHTML = '<div class="card" style="color:var(--rd)">Insights hit a problem: ' + esc(e.message) + "</div>"; } };
render();
