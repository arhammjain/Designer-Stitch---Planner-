// Round 23
//  1. Agents get an ANALYST that works without any key: each desk finds problems in your own data, says why it
//     matters and proposes the fix. Jordan also drafts leads (win-backs, sample-to-bulk, cross-sell, seasonal).
//  2. Natasha (was Rakhi), per-person "My day" screens, role based access (Natasha, Dubey ji, Kavita, Disha).
//  3. Separate Samples tab with reminders that keep coming until the sample is chased.
//  4. Any printed sheet / challan can be saved as an image (PNG) and shared on WhatsApp.
//  5. Job-order picker: client + JO number + photo wherever a JO is chosen.
//  6. Goals tab: 5 CR plan for FY 2027-28 with monthly targets, and a team efficiency report.

// ---------- small helpers (every rule is wrapped so one bad record can never break a screen) ----------
const pl = (n, a, b) => n + " " + (n === 1 ? a : b);
const SEV = { 3: "🔴", 2: "🟠", 1: "🟡" };
const fdg = (sev, p, w, f, go, lead) => ({ sev, p, w, f, go: go || "", lead: lead || null });
const guard = fn => { try { return fn() || []; } catch (e) { console.error("analyst", e); return []; } };
const avg22 = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const gName = g => (typeof GAR !== "undefined" && GAR[g] && GAR[g].n) || g || "garment";
const ym22 = d => (d || "").slice(0, 7);
const clientBook = () => {
  const m = {};
  S.orders.forEach(o => {
    const c = (o.buyer || "").trim(); if (!c) return;
    const x = m[c] = m[c] || { n: c, prod: 0, smp: 0, val: 0, qty: 0, gars: {}, last: "", lastProd: "" };
    const d = cdate(o) || "";
    if (o.kind === "sample") x.smp++; else { x.prod++; x.val += +o.value || 0; x.qty += +o.qty || 0; x.gars[o.gar] = (x.gars[o.gar] || 0) + 1; if (d > x.lastProd) x.lastProd = d; }
    if (d > x.last) x.last = d;
  });
  return Object.values(m);
};
const daysSince = d => d ? Math.round((Date.now() - parse(d)) / DAY) : 9999;
const leadHas = n => (S.leads || []).some(l => (l.n || "").trim().toLowerCase() === n.trim().toLowerCase());
const fmtK = n => n >= 1e7 ? (n / 1e7).toFixed(2) + " Cr" : n >= 1e5 ? (n / 1e5).toFixed(1) + " L" : inr(n);

// ---------- names: Rakhi is now Natasha ----------
(function rename22() {
  team();
  if (S.team.samples && /rakhi/i.test(S.team.samples.name || "")) S.team.samples.name = "Natasha";
  (S.users || []).forEach(u => { if (/^rakhi$/i.test((u.name || "").trim())) u.name = "Natasha"; });
  ROLES.samples.def = "Natasha";
})();

// ======================================================================
// 1. THE ANALYST – problems, proposals and leads for every desk
// ======================================================================
const SEASON = [ // what to pitch in each month (India, streetwear / D2C brands)
  ["Jan", "Summer tees: brands must lock fabric and prints now to launch in March. College fest merch (Feb–Mar). Holi capsule drops."],
  ["Feb", "Summer tees and oversized basics in production now. Pitch college / cultural-fest merch and corporate event tees."],
  ["Mar", "Last call for summer drops. Pitch IPL / cricket-season fan tees and sports-club kits. Start planning monsoon basics."],
  ["Apr", "Monsoon basics and co-ords. Corporate kits for new financial year. Pitch wedding-season group merch."],
  ["May", "Start hoodie and sweatshirt pitches NOW for winter – fabric lead times are long. Raksha Bandhan / festive capsules."],
  ["Jun", "Winter 1st-drop sampling: hoodies, zippers, joggers. Pitch brands to lock fabric and prints by July."],
  ["Jul", "Winter production starts. Pitch Diwali corporate gifting and festive tees. Re-activate last winter's clients."],
  ["Aug", "Heavy winter production. Pitch Diwali gifting kits and Christmas / New-Year merch. Pitch repeat orders of last winter's best sellers."],
  ["Sep", "Diwali gifting, festive and winter drops. Quote early for Dec-Jan restocks."],
  ["Oct", "Peak hoodie season. Pitch year-end team merch, New-Year drops. Capacity is tight: quote honest timelines."],
  ["Nov", "Year-end restocks, winter top-ups. Pitch Jan-Feb summer sampling so next season starts early."],
  ["Dec", "Summer sampling season: book Jan–Feb sample slots. Pitch new-year brand launches and college-fest merch."]
];
const seasonNow = () => SEASON[new Date().getMonth()][1];

const BRAIN = {
  sales() {
    const out = [], L = S.leads || [], td = today(), op = L.filter(l => l.st !== "Won" && l.st !== "Lost"), book = clientBook();
    guard(() => { const late = op.filter(l => l.nx && l.nx < td); if (late.length) out.push(fdg(3, `${pl(late.length, 'lead is', 'leads are')} past their follow-up date (oldest: ${late.sort((a, b) => a.nx.localeCompare(b.nx))[0].n}).`, "A lead that is not called within 3 days goes cold – brands talk to 3–4 manufacturers at once.", "Clear 'Due today' before 12 noon every day. Start with the oldest.", "tab='leads';render()")); });
    guard(() => { const stale = op.filter(l => daysSince(l.d) > 21 && !(l.log || []).some(x => x.d >= daysAgo(10))); if (stale.length) out.push(fdg(2, `${stale.length} open leads have had no activity for 10+ days.`, "They are sitting in the pipeline making it look healthier than it is.", "Send each one a last-chance WhatsApp with a sample offer; if no reply in 3 days mark Lost with a reason.", "tab='leads';render()")); });
    guard(() => { const won = L.filter(l => l.st === "Won").length, lost = L.filter(l => l.st === "Lost").length; if (won + lost >= 5) out.push(fdg(1, `Conversion so far: ${won} won, ${lost} lost (${Math.round(100 * won / (won + lost))}% of closed leads).`, "This is the number that decides how many leads you need per month for the 5 Cr plan.", won / (won + lost) < .25 ? "Read the lost reasons – if price: offer a smaller first batch; if timeline: quote from the planner's realistic ETA." : "Good. Keep feeding the top of the pipeline.")); });
    guard(() => { const sm = book.filter(c => c.smp > 0 && c.prod === 0 && daysSince(c.last) >= 5 && daysSince(c.last) <= 60); sm.slice(0, 6).forEach(c => { const n = `Bulk follow-up: ${c.n}`; out.push(fdg(2, `${c.n} took ${pl(c.smp, 'sample', 'samples')} but has not ordered bulk (last activity ${daysSince(c.last)} days ago).`, "Samples cost us ₹ and factory days. A sample without a follow-up call is a loss.", "Call and ask for the fit/print feedback, then offer a 60-pc first batch.", "", !leadHas(n) && { n, s: "Sample → bulk", w: `Took ${c.smp} sample(s), no bulk order yet. Ask: feedback on fit/print, then offer a 60-pc first batch (MOQ).` })); }); });
    guard(() => { dormant().slice(0, 8).forEach(c => { const b = book.find(x => x.n === c.n) || {}, top = Object.entries(b.gars || {}).sort((x, y) => y[1] - x[1])[0]; const n = `Win-back: ${c.n}`; out.push(fdg(2, `${c.n} has not ordered for ${c.days} days${b.val ? ` (lifetime ${fmtK(b.val)})` : ""}.`, "Repeat clients cost nothing to acquire. Every quiet one is the cheapest order you can win.", `Call with this season's offer: ${seasonNow().split(".")[0]}.`, "", !leadHas(n) && { n, s: "Win-back", v: Math.round((b.val || 0) / Math.max(1, b.prod)), w: `Last order ${c.days} days ago${top ? ", usually " + gName(top[0]) : ""}. Season pitch: ${seasonNow().split(".")[0]}.` })); }); });
    guard(() => { // cross-sell: what the best clients have never ordered
      const all = Object.keys(GAR), top = book.filter(c => c.prod >= 2).sort((a, b) => b.val - a.val).slice(0, 5);
      top.forEach(c => { const miss = all.filter(g => g !== "plain" && !c.gars[g]); if (miss.length) { const n = `Cross-sell: ${c.n}`; out.push(fdg(1, `${c.n} (${c.prod} orders) has never ordered ${miss.map(gName).slice(0, 3).join(" / ")}.`, "Selling a second product to an existing client is 5x easier than a new client.", `Show them a ${gName(miss[0])} sample idea built on their best-selling print.`, "", !leadHas(n) && { n, s: "Cross-sell", w: `Buys ${Object.keys(c.gars).map(gName).join(", ")}. Never tried ${miss.map(gName).join(", ")}.` })); } });
    });
    guard(() => { const tot = book.reduce((s, c) => s + c.val, 0), t = book.slice().sort((a, b) => b.val - a.val)[0]; if (tot > 0 && t && t.val / tot > .3) out.push(fdg(2, `${t.n} is ${Math.round(100 * t.val / tot)}% of all order value.`, "If this one client pauses, your factory goes quiet. Concentration is the biggest revenue risk.", "Aim to bring on 3 new clients of similar size this quarter so no client is above 25%.")); });
    guard(() => { const aov = avg22(S.orders.filter(o => o.kind === "production" && +o.value > 0).map(o => +o.value)); if (aov) out.push(fdg(1, `Average production order is ${fmtK(aov)}.`, `For 5 Cr a year you need about ${Math.ceil(5e7 / aov / 12)} such orders every month.`, "Track this in Goals. Raising average order size (fewer tiny orders) is the fastest way to get there.", "tab='goals';render()")); });
    out.push(fdg(1, `Season pitch for ${SEASON[new Date().getMonth()][0]}: ${seasonNow()}`, "Brands buy 6–10 weeks before they sell. Pitching the right garment at the right month is how you stay ahead of every other factory.", "Every call this week should carry this pitch."));
    return out;
  },
  accounts() {
    const out = [], R = payRows(), late = R.filter(r => r.late), sumL = a => a.reduce((t, r) => t + r.left, 0);
    guard(() => { if (late.length) { const by = {}; late.forEach(r => by[r.o.buyer] = (by[r.o.buyer] || 0) + r.left); const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, v]) => `${n} ${inr(v)}`).join(", "); out.push(fdg(3, `${inr(sumL(late))} is overdue from ${Object.keys(by).length} clients. Biggest: ${top}.`, "Overdue money is a free loan from us to the client – and it is the money that buys fabric.", "Call the biggest first. For anyone over 15 days late, stop cutting their next order until the balance is in.", "tab='bill';render()")); } });
    guard(() => { const due = R.filter(r => !r.late && r.m.due && r.m.due <= iso(new Date(Date.now() + 14 * DAY))); if (due.length) out.push(fdg(1, `${inr(sumL(due))} should come in over the next 14 days (${due.length} payments).`, "This is your cash runway for fabric and the karigar payouts.", "Confirm the biggest three with the clients this week.", "tab='bill';render()")); });
    guard(() => { const open = (S.dc || []).filter(c => c.st === "open" && daysSince(c.d) > 2); if (open.length) out.push(fdg(2, `${open.length} challans are dispatched but not billed for more than 2 days.`, "Unbilled goods = no GST invoice = payment gets delayed and the books do not match.", "Bill or mark 'not billed' today.", "tab='bill';render()")); });
    guard(() => { const n = S.orders.filter(o => o.kind === "production" && !(+o.value > 0) && !isDone(o)); if (n.length) out.push(fdg(2, `${n.length} running production orders have no order value.`, "Without a value the app cannot chase the 50/30/20 payments and cannot show margin.", "Enter the order value on each one (Billing → Payments due).", "tab='bill';render()")); });
    guard(() => { const adv = active().filter(o => o.kind === "production" && +o.value > 0 && o.done > 0 && pays(o).some(m => m.k === "adv" && Math.round(m.amt - m.got) > 0)); if (adv.length) out.push(fdg(3, `${pl(adv.length, 'order is', 'orders are')} already in production without the full 50% advance (${adv.slice(0, 3).map(o => o.no).join(", ")}).`, "Production on credit is exactly how the cash gets stuck.", "Hold further cutting on these until the advance is received, or get Arham's written OK.", "tab='bill';render()")); });
    guard(() => { const p = new Date().getDate() <= 15 ? 1 : 16, ks = (S.kw || []).filter(x => +x.d.slice(8) >= p && (p === 1 ? +x.d.slice(8) <= 15 : true) && ym22(x.d) === ym22(today())), est = ks.reduce((s, x) => s + (+x.pcs || 0) * (+x.rate || 0), 0); if (est) out.push(fdg(1, `Karigar work entered this fortnight is about ${inr(est)} at the rates typed on cards.`, "Your next hisab and payout will be about this much. Have the cash ready before the 10th / 25th.", "Check it against the cutting counts before locking the hisab.", "tab='people';render()")); });
    guard(() => { const ed = S.orders.filter(o => isDone(o) && +o.value > 0 && oGot(o) < +o.value * .999 && daysSince(ddate(o)) > 30); if (ed.length) out.push(fdg(3, `${pl(ed.length, 'delivered order is', 'delivered orders are')} still not fully paid after 30+ days.`, "Every day older, the chance of recovering the last payment drops.", "Send a formal reminder with the challan copy attached, then call.", "tab='bill';render()")); });
    return out;
  },
  crm() {
    const out = [], book = clientBook();
    guard(() => { const dn = S.orders.filter(o => isDone(o) && ddate(o) && ddate(o) <= daysAgo(3) && ddate(o) >= daysAgo(30) && !o.checkin); if (dn.length) out.push(fdg(2, `${dn.length} delivered orders have had no feedback call.`, "The call after delivery is where complaints are caught early and the next order gets planted.", "Call each one this week: quality, timeline, what to change next time.")); });
    guard(() => { const late = S.orders.filter(o => isDone(o) && ddate(o) && o.quoted && ddate(o) > o.quoted && ddate(o) >= daysAgo(60)); if (late.length) out.push(fdg(2, `${late.length} orders in the last 60 days were delivered after the promised date.`, "Late deliveries are the top reason a brand quietly goes to another factory.", `Call ${[...new Set(late.map(o => o.buyer))].slice(0, 4).join(", ")} to ask how it affected them, and offer priority on their next order.`)); });
    guard(() => { const d = dormant().slice(0, 5); if (d.length) out.push(fdg(2, `${dormant().length} past clients are quiet for 60+ days. Longest: ${d.map(c => c.n + " (" + c.days + "d)").join(", ")}.`, "Quiet is the first stage of churn.", "Send a 'what are you planning for the next season?' message to each.")); });
    guard(() => { const rep = book.filter(c => c.prod >= 2).length, tot = book.filter(c => c.prod >= 1).length; if (tot) out.push(fdg(1, `${rep} of ${tot} clients have ordered more than once (${Math.round(100 * rep / tot)}% repeat).`, "Repeat clients are the stable base of turnover.", rep / tot < .5 ? "Goal is 50%. Follow each first-time client with a 30-day check-in offering a reorder of the best-selling size set." : "Healthy. Keep the 30-day check-in.")); });
    return out;
  },
  marketing() {
    const out = [], mk = S.mkt || [];
    guard(() => { const pw = mk.filter(m => m.d >= daysAgo(7)).length, T = tgt("marketing", "posts"); if (pw < T) out.push(fdg(2, `${pw} of ${T} marketing activities done in the last 7 days.`, "Instagram rewards consistency; brands researching manufacturers check your page before they message.", "Post the ideas below, log each one, and keep 2 stories a day.")); });
    guard(() => { const L = S.leads || [], by = {}; L.forEach(l => { const s = l.s || "Unknown"; by[s] = by[s] || { n: 0, w: 0 }; by[s].n++; if (l.st === "Won") by[s].w++; }); const r = Object.entries(by).sort((a, b) => b[1].w - a[1].w || b[1].n - a[1].n)[0]; if (r && L.length >= 5) out.push(fdg(1, `Best lead source so far: ${r[0]} (${r[1].n} leads, ${r[1].w} won).`, "Spend your time where leads actually turn into orders.", `Do more of ${r[0]} and write down a monthly target for it.`)); });
    guard(() => { // content from what is happening on the floor
      const done = S.orders.filter(o => isDone(o) && ddate(o) && ddate(o) >= daysAgo(14)).slice(0, 3), on = active().filter(o => ["print", "emb"].includes(stagesOf(o)[o.done])).slice(0, 2);
      done.forEach(o => out.push(fdg(1, `Content idea: finished ${o.qty} ${gName(o.gar)}s (${o.no}) dispatched recently.`, "Real work beats stock photos for a manufacturer's page.", "Reel: 15 seconds – the folded, packed pile → close-up of the print → the dispatch box. Caption: 'Just shipped ' + qty + ' pieces for a D2C brand. MOQ 60.' (do not name the client without permission).")));
      on.forEach(o => out.push(fdg(1, `Content idea: ${o.no} is in printing right now.`, "Process videos (screen, squeegee, cure) perform well with brand founders.", "Film the print pull for 10 seconds with a screen close-up and post it as a reel.")));
    });
    guard(() => { out.push(fdg(1, `Season content for ${SEASON[new Date().getMonth()][0]}: ${seasonNow().split(".")[0]}.`, "Posting before the season starts catches brands while they are planning.", "Two posts: (1) 'what to order now for the next season', (2) a client-style before/after (tech pack → finished piece).")); });
    return out;
  },
  production() {
    const out = [], a = active(), p = plan(a);
    guard(() => { const late = a.filter(o => p[o.id] && p[o.id].quote > parse(o.quoted)); if (late.length) out.push(fdg(3, `${pl(late.length, 'running order', 'running orders')} will miss the date quoted to the buyer (${late.slice(0, 4).map(o => o.no).join(", ")}).`, "These are promises already made. The planner's dates are the realistic ones.", "Either move them up in the queue, add outsourced stitching, or call the buyer today with the new date – before they chase you.", "tab='plan';render()")); });
    guard(() => { const by = {}; a.forEach(o => { const s = stagesOf(o)[o.done]; if (s) by[s] = (by[s] || 0) + (+o.qty || 0); }); const top = Object.entries(by).sort((x, y) => y[1] - x[1])[0]; if (top) out.push(fdg(1, `Most pieces are waiting at the "${(ST[top[0]] || {}).l || top[0]}" stage (${top[1]} pcs).`, "The stage with the biggest pile is the bottleneck – everything behind it waits.", "Look at why that stage is slow before adding work in front of it.", "tab='plan';render()")); });
    guard(() => { const pcs = a.filter(o => o.kind === "production").reduce((s, o) => s + (+o.qty || 0), 0), cap = +S.settings.cap.stitch || 375, days = pcs / cap; if (days > 15) out.push(fdg(2, `The open queue is ${pcs} pcs = about ${Math.round(days)} stitching days.`, "Anything quoted inside that window will be late unless capacity changes.", "Quote new orders from the planner's date, or outsource a part of the stitching.", "tab='plan';render()")); });
    // --- stitching loopholes ---
    const stitching = a.filter(o => ["stitch"].includes(stagesOf(o)[o.done]));
    guard(() => { const nocard = stitching.filter(o => !(S.kw || []).some(x => x.jo === o.id)); if (nocard.length) out.push(fdg(3, `${pl(nocard.length, 'order is', 'orders are')} in stitching but with NO karigar job-card entries (${nocard.slice(0, 4).map(o => o.no).join(", ")}).`, "If no one records pieces, no one can see leakage, and karigar pay cannot be checked against output.", "Job cards must be entered the same evening. Natasha/Dubey ji check this list at 6 PM.", "tab='plan';render()")); });
    guard(() => { const quiet = stitching.filter(o => { const L = (S.kw || []).filter(x => x.jo === o.id); return L.length && L.every(x => x.d < daysAgo(2)); }); if (quiet.length) out.push(fdg(2, `${quiet.length} stitching orders have had no job-card entry in 2+ days (${quiet.slice(0, 4).map(o => o.no).join(", ")}).`, "Either the work has stopped (a stuck order) or the entries are not being made.", "Walk the floor: find out which it is and write the reason against the order.")); });
    guard(() => { const over = []; a.forEach(o => { const c = cutT(o); if (!c) return; const by = {}; (S.kw || []).filter(x => x.jo === o.id).forEach(x => by[x.op] = (by[x.op] || 0) + (+x.pcs || 0)); Object.entries(by).forEach(([op, q]) => { if (q > c * 1.02) over.push(`${o.no} ${op}: ${q} vs cut ${c}`); }); }); if (over.length) out.push(fdg(3, `Karigar entries are MORE than pieces cut on ${over.length} lines (${over.slice(0, 3).join("; ")}).`, "Paying for more pieces than were cut means double entry or wrong JO.", "Check with the karigar and fix before the hisab.")); });
    guard(() => { const nocut = a.filter(o => { const i = stagesOf(o).indexOf("cut"); return i >= 0 && o.done > i && !cutT(o); }); if (nocut.length) out.push(fdg(2, `${nocut.length} orders are past cutting with no cutting count recorded.`, "Dispatch is checked against the cutting count; with no count there is no leakage control.", "Enter the cut count by size for each (Counts tab).", "tab='plan';render()")); });
    guard(() => { // karigar output per day, last 10 days
      const by = {}; (S.kw || []).filter(x => x.d >= daysAgo(10) && x.op !== "cut").forEach(x => { by[x.e] = by[x.e] || { pcs: 0, days: new Set() }; by[x.e].pcs += +x.pcs || 0; by[x.e].days.add(x.d); });
      const rows = Object.entries(by).map(([e, v]) => ({ n: ((S.emp || []).find(z => z.id === e) || {}).name || "?", pd: v.pcs / Math.max(1, v.days.size), d: v.days.size })).filter(r => r.d >= 3); if (rows.length >= 3) { const m = avg22(rows.map(r => r.pd)), low = rows.filter(r => r.pd < m * .6); if (low.length) out.push(fdg(1, `${low.map(r => r.n + " (" + Math.round(r.pd) + "/day)").join(", ")} are producing under 60% of the team average (${Math.round(m)}/day).`, "Could be a harder operation, machine trouble, or low effort – the job cards cannot tell which.", "Ask each one what slows them down. Fix machine or bundle problems before judging people.")); }
    });
    guard(() => { const L = S.inv.log.filter(l => l.t === "count" && l.book && Math.abs(l.q) / Math.abs(l.book) > .02); if (L.length) out.push(fdg(2, `${L.length} stock counts were off by more than 2%.`, "This is the leakage signal – material leaving the store that is not on a job order.", "Find which items repeat; move those to a locked shelf and issue them only against a JO.", "tab='inv';render()")); });
    return out;
  },
  samples() {
    const out = [], sm = active().filter(o => o.kind === "sample");
    guard(() => { const late = sm.filter(o => daysSince(o.start) >= 8); if (late.length) out.push(fdg(3, `${late.length} samples are on day 8 or later (${late.slice(0, 4).map(o => o.no).join(", ")}).`, "The promise is 10 days. Day 8 is your last chance to push it out or warn the buyer.", "Open the Samples tab and chase each one today.", "tab='smp';render()")); });
    guard(() => { const un = sm.filter(o => !o.by); if (un.length) out.push(fdg(2, `${un.length} samples have no 'converted by' name.`, "Without a name nobody feels chased.", "Set who brought each sample in (Samples tab).", "tab='smp';render()")); });
    guard(() => { const pps = active().filter(o => o.kind === "production" && !o.pps && o.done > 0); if (pps.length) out.push(fdg(3, `${pps.length} production orders have progressed without an approved pre-production sample.`, "That is the classic way to produce 500 pieces the buyer rejects.", "Stop them at cutting until PPS is approved or waived in writing.")); });
    return out;
  },
  dispatch() {
    const out = [], a = active();
    guard(() => { const late = a.filter(o => o.quoted && o.quoted < today()); if (late.length) out.push(fdg(3, `${late.length} orders are already past their quoted date.`, "The buyer is waiting on each of these right now.", "Call the buyer with a firm date before they call you.")); });
    guard(() => { const gap = S.orders.filter(o => isDone(o) && cutT(o) && Math.abs(cutT(o) - dispT(o)) / cutT(o) > .02 && !o.gapOk && ddate(o) >= daysAgo(60)); if (gap.length) out.push(fdg(2, `${gap.length} recently closed orders have cut vs dispatched gaps above 2%.`, "Pieces unaccounted for are either shortages at the buyer (claims) or stock in the factory.", "Recount the stock of those JOs and write the reason against each.")); });
    return out;
  },
  hr() {
    const out = [];
    guard(() => { const k = (S.emp || []).filter(e => e.type === "karigar" && e.on !== false).length; if (k) out.push(fdg(1, `${k} karigars are on the payout list. Pay runs twice a month (hisab 20th / 5th, pay 25th / 10th).`, "A predictable fortnightly payday is the best retention tool you have.", "Dubey ji locks the hisab on the due date; nobody is paid from memory.", "tab='people';render()")); });
    return out;
  },
  owner() { return []; }
};
const findings = r => guard(() => (BRAIN[r] || (() => []))()).sort((a, b) => b.sev - a.sev);
let IDEAS = [];
function analystCard(r) {
  const f = findings(r); IDEAS = IDEAS.filter(x => x.r !== r);
  if (!f.length) return `<div class="card" style="border-left:4px solid #2b8a3e"><b>🔎 ${esc(tn(r).split(" ")[0])}'s analysis</b><div class="mu">Nothing is wrong that the data can show. Keep the records coming so this desk has something to examine.</div></div>`;
  return `<div class="card" style="border-left:4px solid #e8590c"><b>🔎 ${esc(tn(r).split(" ")[0])}'s analysis – problems found & what to do</b><div class="mu">Worked out from your own orders, payments, job cards and leads. It refreshes every time you open this screen.</div>` +
    f.map(x => { let btn = ""; if (x.lead) { const i = IDEAS.push({ r, lead: x.lead }) - 1; btn = `<button style="padding:4px 10px;margin-top:4px" onclick="ideaAdd(${i})">➕ Add to Leads</button>`; }
      return `<div class="st" style="flex-wrap:wrap"><div style="flex:1"><div>${SEV[x.sev] || ""} <b>${esc(x.p)}</b></div><small>Why it matters: ${esc(x.w)}</small>${x.f ? `<small style="color:var(--tx)">➜ ${esc(x.f)}</small>` : ""}<div class="btns" style="margin:2px 0 0">${x.go ? `<button style="padding:4px 10px;margin-top:4px" onclick="${x.go}">Open</button>` : ""}${btn}</div></div></div>`; }).join("") + `</div>`;
}
function ideaAdd(i) {
  const x = IDEAS[i]; if (!x || !x.lead) return; S.leads = S.leads || [];
  const l = x.lead; if (leadHas(l.n)) { alert("Already in Leads."); return; }
  S.leads.push({ id: "i" + Date.now() + i, n: l.n, c: "", s: l.s || "Jordan idea", v: l.v || "", w: l.w || "", nx: today(), st: "New", note: "", d: today(), log: [{ d: today(), t: "Lead idea from " + tn(x.r) + ": " + (l.w || ""), by: tn(x.r) }] });
  save(); render();
}
function ideaAddAll() { let n = 0; IDEAS.filter(x => x.r === "sales" && x.lead).forEach(x => { if (!leadHas(x.lead.n)) { S.leads = S.leads || []; S.leads.push({ id: "i" + Date.now() + n, n: x.lead.n, c: "", s: x.lead.s || "Jordan idea", v: x.lead.v || "", w: x.lead.w || "", nx: today(), st: "New", note: "", d: today(), log: [{ d: today(), t: "Lead idea from " + tn("sales") + ": " + (x.lead.w || ""), by: tn("sales") }] }); n++; } }); save(); render(); if (n) alert(n + " leads added to Sales."); }

// Jordan's prospecting playbook – where new leads come from (he cannot browse; the team works these lists)
const PROSPECT = [
  ["D2C clothing brands on Instagram", "Search hashtags #streetwearindia #indianstreetwear #oversizedtees #clothingbrandindia. Look for pages with 1k–50k followers that post 'new drop soon' or 'restock'. DM the founder, not the page.", "Pitch: MOQ 60, full customisation, cut-to-pack under one roof, realistic timeline."],
  ["Brands that complain about their manufacturer", "Comments like 'delayed', 'quality issue', 'print peeled' on brand pages and Reddit r/IndianFashion. Note the brand, reach out a week later.", "Pitch: a sample in 10 days and a timeline from the planner."],
  ["College fest & society merch", "Cultural fest / sports-club committees (Delhi NCR colleges, Noida, Greater Noida). Approach 6–8 weeks before the fest.", "Pitch: 100–300 pc tees, one print, fixed date."],
  ["Corporate and startup merch / gifting", "Noida sector 62/63/132, Gurgaon and Delhi startups: HR and marketing heads on LinkedIn. Diwali and year-end kits.", "Pitch: branded hoodies/tees with the logo, delivery date guaranteed."],
  ["Print-only & stitch-only jobs", "Small tailors, boutiques and other print shops with no print capacity: offer print-only or stitch-only slots. Target: 5 calls a day.", "Pitch: fast screen / puff / HD print turnaround, fill the idle machine days."],
  ["Export and marketplace sellers", "Amazon, Myntra, Meesho and Shopify sellers needing 200–1000 basic tees: check seller pages with few SKUs.", "Pitch: consistent quality, labels and polybags included, repeat orders."]
];
function prospectCard() {
  return `<div class="card"><b>🧭 Where new leads come from (work these daily)</b><div class="mu">Jordan cannot browse the internet from inside the app, so these are the lists the team works every day. Anything found goes into Leads so it is tracked.</div>` +
    PROSPECT.map(([t, h, p]) => `<details style="margin-top:6px"><summary><b>${t}</b></summary><div class="mu" style="margin:4px 0">${h}</div><div class="mu"><i>${p}</i></div></details>`).join("") + `</div>`;
}

// put the analysis on each desk, and a weekly review on the Team screen
const _va22 = viewAgent;
viewAgent = function (r) {
  const h = _va22(r), k = '<div class="card"><b>To-do today';
  let add = analystCard(r); if (r === "sales") add = `<div class="btns" style="margin:0 0 8px"><button class="pri" onclick="ideaAddAll()">➕ Add all lead ideas to Leads</button></div>` + add + prospectCard();
  const i = h.indexOf(k); return i > 0 ? h.slice(0, i) + add + h.slice(i) : h + add;
};
function weeklyReview() {
  const all = []; Object.keys(ROLES).filter(r => r !== "owner" && r !== "van").forEach(r => findings(r).forEach(x => all.push({ r, x })));
  const top = all.sort((a, b) => b.x.sev - a.x.sev).filter(a => a.x.sev >= 2).slice(0, 8);
  return `<div class="card" style="border-left:4px solid #c0392b"><b>🧠 What the team found this week</b><div class="mu">Every desk examines its own area of the business. These are the most serious problems across all of them.</div>` +
    (top.length ? top.map(({ r, x }) => `<div class="st"><div style="flex:1">${SEV[x.sev]} <b>${esc(tn(r).split(" ")[0])}:</b> ${esc(x.p)}<small>➜ ${esc(x.f)}</small></div>${x.go ? `<button style="padding:4px 10px" onclick="${x.go}">Open</button>` : ""}</div>`).join("") : `<div class="mu">Nothing serious found.</div>`) + `</div>`;
}
const _vt22 = viewTeam;
viewTeam = function () { const h = _vt22(); return (agent && ROLES[agent]) ? h : weeklyReview() + h; };

// the Claude brain (if the relay has a key) also sees what the analyst found
const _dig22 = digest;
digest = function (r) { const d = _dig22(r); try { d.analystFindings = findings(r).map(x => ({ severity: x.sev, problem: x.p, why: x.w, suggestedFix: x.f })); d.season = seasonNow(); if (r === "sales") { const b = clientBook(); d.clientBook = b.sort((x, y) => y.val - x.val).slice(0, 25).map(c => ({ client: c.n, orders: c.prod, samples: c.smp, value: c.val, lastOrder: c.lastProd, garments: Object.keys(c.gars).map(gName) })); d.openLeads = (S.leads || []).filter(l => l.st !== "Won" && l.st !== "Lost").slice(0, 40).map(l => ({ name: l.n, source: l.s, status: l.st, next: l.nx, wants: l.w })); } } catch (e) { } return d; };

// ======================================================================
// 2. PEOPLE: roles, access and "My day"
// ======================================================================
const ROLEGUESS = n => /natasha|rakhi/i.test(n) ? "samples" : /dubey|abhishek/i.test(n) ? "accounts" : /kavita|disha/i.test(n) ? "sales" : "production";
const roleOf = u => (u && (u.role || ROLEGUESS(u.name))) || "production";
// every tab the owner can tick for a person (Home "My day" and Challans are always on)
const ALLTABS = [["smp", "🧵 Samples"], ["orders", "📦 Orders"], ["new", "➕ New order"], ["plan", "🗂️ Planner"], ["challans", "🚚 Challans"], ["counts", "🔢 Counts (cutting & karigar pieces)"], ["leads", "🤝 Sales / Leads"], ["bill", "🧾 Billing & payments"], ["people", "🗓️ People, salary & karigar pay"], ["req", "🛒 Buy list"], ["inv", "🏬 Store"], ["team", "👥 Team desks"], ["rep", "📊 Staff report"], ["goals", "🎯 Goals"]];
const ROLE_TABS = { samples: ["smp", "orders", "new", "plan", "counts", "challans"], sales: ["smp", "leads", "new", "challans", "plan"], accounts: ["smp", "bill", "people", "counts", "challans", "plan"], production: ["smp", "plan", "new", "counts", "challans", "inv", "req"], crm: ["smp", "leads", "challans"], dispatch: ["smp", "plan", "challans", "counts"], marketing: ["leads", "challans"], hr: ["people", "challans"] };
const allowOf = u => Array.isArray(u.allow) ? u.allow : (ROLE_TABS[roleOf(u)] || ["smp", "plan", "new", "challans", "counts"]);
const userTabs = u => [...new Set(["me", "challans", ...allowOf(u)])];
function userSet(id, k, v) { const u = users().find(x => x.id === id); if (!u) return; if (k === "role") { u.role = v; delete u.allow; } else if (k === "ph") u.ph = v.trim(); save(); render(); }
function userTick(id, t, on) { const u = users().find(x => x.id === id); if (!u) return; const a = allowOf(u).slice(), i = a.indexOf(t); if (on && i < 0) a.push(t); if (!on && i >= 0) a.splice(i, 1); u.allow = a; save(); render(); }
function accessCard() {
  return `<div class="card"><b>🔐 Who can see what</b><div class="mu">Tick the tabs each person may open. Everyone always has <b>My day</b> and <b>Challans</b>. Settings is never available to staff. Add the person's login above first.</div>` +
    (users().length ? users().map(u => `<details class="card" style="margin-top:8px"><summary><b>${esc(u.name)}</b> <span class="mu">· ${esc(ROLES[roleOf(u)].t)} · ${userTabs(u).length - 2} extra tabs</span></summary>
      <label>Role (decides their My day tasks and KRAs)<select onchange="userSet('${u.id}','role',this.value)">${Object.keys(ROLES).filter(r => r !== "owner" && r !== "van").map(r => `<option value="${r}" ${roleOf(u) === r ? "selected" : ""}>${esc(ROLES[r].t)}</option>`).join("")}</select></label>
      <label>WhatsApp number (for reminders)<input type="tel" value="${esc(u.ph || "")}" onchange="userSet('${u.id}','ph',this.value)"></label>
      ${ALLTABS.filter(([k]) => k !== "challans").map(([k, l]) => `<label class="ck"><input type="checkbox" ${allowOf(u).includes(k) ? "checked" : ""} onchange="userTick('${u.id}','${k}',this.checked)"> ${l}</label>`).join("")}</details>`).join("") : `<div class="mu">No staff logins yet. Set your owner PIN and add Natasha, Dubey ji, Kavita and Disha above.</div>`) + `</div>`;
}
const _vs22 = viewSet;
viewSet = function () { const h = _vs22(), k = h.indexOf('<div class="card"><b>'); const i = h.indexOf("</div>\n", h.indexOf("Team logins")); return accessCard() + h; };

const personTasks = (r, name) => { const f = (name || "").split(" ")[0].toLowerCase(); return tasksFor(r).concat(todos().filter(x => f && x[1].toLowerCase().includes(f) && x[3] !== r)); };
function viewMe() {
  const u = me(), role = roleOf(u), name = (u || {}).name || "you", t = personTasks(role, name), k = kras(role), s = score(role), hr = new Date().getHours();
  const hi = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  let h = `<div class="hero" style="--h1:${AVC[role] || "#4c3fe0"};--h2:#e8590c">${typeof avatar === "function" ? avatar(role, 50) : ""}<div><div class="hi">${hi}, ${esc(name.split(" ")[0])}</div><span>${esc(ROLES[role].t)} · ${t.length} thing${t.length === 1 ? "" : "s"} to do today</span></div></div>`;
  h += `<div class="btns" style="margin:0 0 10px"><button class="pri" onclick="tab='challans';render()">🚚 Make a challan</button><button onclick="tab='smp';render()">🧵 Samples</button>${userTabs(u).includes("leads") ? `<button onclick="tab='leads';render()">🤝 Leads</button>` : ""}${userTabs(u).includes("bill") ? `<button onclick="tab='bill';render()">🧾 Billing</button>` : ""}${userTabs(u).includes("people") ? `<button onclick="tab='people';render()">💸 Karigar pay</button>` : ""}</div>`;
  h += sampleBanner(true);
  h += `<div class="card"><b>My to-do today (${t.length})</b>` + (t.length ? t.slice(0, 25).map(x => `<div class="st" style="cursor:pointer" onclick="${x[2].replace(/"/g, "&quot;")}"><div style="flex:1">${esc(x[1])}</div><span>›</span></div>`).join("") : `<div class="mu">Nothing waiting. 🎉</div>`) + `</div>`;
  h += `<div class="card"><div class="top" style="cursor:default"><b>My KRAs / KPIs – ${new Date().toLocaleDateString("en-IN", { month: "long" })}</b><div>${scChip(s)}</div></div>` + (k.length ? k.map(m => `<div class="st"><div style="flex:1">${esc(m.l)}<small>actual ${esc(m.v)} · target ${esc(m.t)}</small></div>${chipOf(m.p)}</div>`).join("") : `<div class="mu">No KRAs yet for this role.</div>`) + `</div>`;
  h += analystCard(role);
  return h;
}

// ======================================================================
// 3. SAMPLES TAB
// ======================================================================
const salesPeople = () => { const n = new Set(["Arham"]); (S.users || []).forEach(u => n.add(u.name)); n.add(tn("sales")); return [...n]; };
const openSamples = () => active().filter(o => o.kind === "sample");
const chasedToday = o => (o.chase || []).some(c => c.d === today());
const sampleDay = o => Math.max(1, daysSince(o.start) + 1);
function smpBy(id, v) { const o = ordr(id); if (o) { o.by = v; save(); render(); } }
function smpChase(id) { const o = ordr(id), t = prompt("What happened? (e.g. called buyer, waiting for print, pushed to Friday)") ; if (!o || t === null) return; (o.chase = o.chase || []).push({ d: today(), by: (me() || {}).name || "Arham", t: t.trim() || "chased" }); if (typeof act === "function") act("chase"); save(); render(); }
function sampleAlerts() { return openSamples().filter(o => !chasedToday(o) || sampleDay(o) >= 8); }
function sampleBanner(force) {
  const u = me(), role = u ? roleOf(u) : "owner", A = sampleAlerts().filter(o => !u || role === "samples" || (o.by || "").toLowerCase().split(" ")[0] === (u.name || "").toLowerCase().split(" ")[0] || !o.by);
  if (!A.length) return "";
  const worst = Math.max(...A.map(sampleDay));
  return `<div class="card" onclick="tab='smp';render()" style="cursor:pointer;border:2px solid ${worst >= 8 ? "#c0392b" : "#e08a00"};background:${worst >= 8 ? "#c0392b14" : "#f3c96933"}"><b>🧵 ${A.length} sample${A.length > 1 ? "s" : ""} need${A.length > 1 ? "" : "s"} chasing</b><div class="mu">${A.slice(0, 4).map(o => `${esc(o.no)} ${esc(o.buyer)} (day ${sampleDay(o)}${o.by ? ", " + esc(o.by) : ", no owner"})`).join(" · ")}${A.length > 4 ? " …" : ""}</div></div>`;
}
function viewSmp() {
  const sm = openSamples(), p = plan(sm);
  let h = `<div class="card" style="border:2px solid #e08a00"><b>🧵 Sample orders</b><div class="mu">Kept apart from job orders. The person who converted the sample is reminded first, then ${esc(tn("samples"))}, every time they open the app until it is chased. A sample is promised in 10 days.</div></div>`;
  if (!sm.length) h += `<div class="card">No open samples. 🎉</div>`;
  sm.sort((a, b) => sampleDay(b) - sampleDay(a)).forEach(o => {
    const d = sampleDay(o), late = d > 10, warn = d >= 8, r = p[o.id];
    h += `<div class="card" style="border:2px solid ${late ? "#c0392b" : warn ? "#e08a00" : "#f3c969"};background:${late ? "#c0392b14" : "#f3c96922"}"><div class="top" onclick="tab='orders';open='${o.id}';render()">${thumb(o, 56)}<div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)}${o.style ? " · " + esc(o.style) : ""}<br><span class="chip ${late ? "rd" : warn ? "am" : "ac"}">Day ${d} of 10</span> ${chasedToday(o) ? '<span class="chip gn">chased today</span>' : '<span class="chip rd">not chased today</span>'}<br><span class="mu">${(ST[stagesOf(o)[o.done]] || {}).l || ""}${r ? " · ETA " + fmt(r.eta || r.quote) : ""}</span></div><span>›</span></div>
    <label>Converted by<select onchange="smpBy('${o.id}',this.value)"><option value="">— who brought this sample? —</option>${salesPeople().map(n => `<option ${o.by === n ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
    <div class="mu">Chase order: <b>${esc(o.by || "nobody set")}</b> → then <b>${esc(tn("samples"))}</b>${(o.chase || []).length ? "<br>Last: " + esc(o.chase[o.chase.length - 1].d) + " – " + esc(o.chase[o.chase.length - 1].t) + " (" + esc(o.chase[o.chase.length - 1].by) + ")" : ""}</div>
    <div class="btns"><button class="pri" onclick="smpChase('${o.id}')">✅ I chased this</button><button onclick="sheet('${o.id}')">Sample sheet</button></div></div>`; });
  const fin = S.orders.filter(o => o.kind === "sample" && isDone(o) && ddate(o) >= daysAgo(30) && !S.orders.some(x => x.kind !== "sample" && x.buyer === o.buyer && cdate(x) >= ddate(o)));
  if (fin.length) h += `<div class="card"><b>Sent in the last 30 days – no bulk order yet (${fin.length})</b><div class="mu">Sales calls these for feedback and bulk.</div>` + fin.map(o => `<div class="st"><div style="flex:1"><b>${esc(o.no)}</b> ${esc(o.buyer)}<small>dispatched ${fmt(parse(ddate(o)))}${o.by ? " · " + esc(o.by) : ""}</small></div></div>`).join("") + `</div>`;
  return h;
}
// job orders tab no longer mixes samples in
const _vo22 = viewOrders;
viewOrders = function () {
  const keep = S.orders, op = keep.find(o => o.id === open);
  S.orders = keep.filter(o => o.kind !== "sample" || (op && op.id === o.id));
  try { return `<div class="card"><div class="mu">Sample orders live in their own <b>🧵 Samples</b> tab.</div></div>` + _vo22(); } finally { S.orders = keep; }
};
const _td22 = todos;
todos = function () {
  const t = _td22();
  try { openSamples().forEach(o => { const d = sampleDay(o); if (chasedToday(o) && d < 8) return; const who = o.by || "salesperson not set";
    t.push([d >= 8 ? 99 : 88, `Chase sample ${o.no} (${o.buyer}) – day ${d} of 10 – ${who} first, then ${tn("samples")}`, "tab='smp';render()", "samples"]);
    if (o.by) t.push([d >= 8 ? 99 : 88, `Chase sample ${o.no} (${o.buyer}) – day ${d} of 10 – ${o.by} converted it`, "tab='smp';render()", "sales"]); }); } catch (e) { }
  return t.sort((x, y) => y[0] - x[0]);
};

// ======================================================================
// 4. ANY SHEET OR CHALLAN → PNG (share on WhatsApp)
// ======================================================================
async function ovImage(share) {
  const ov = document.getElementById("ov"), c = ov.cloneNode(true); c.querySelectorAll(".np").forEach(e => e.remove());
  const W = Math.min(900, Math.max(360, ov.scrollWidth)); const holder = document.createElement("div");
  holder.style.cssText = `position:fixed;left:-9999px;top:0;width:${W}px;background:#fff;color:#000;font:13px Arial,sans-serif;padding:12px`; holder.innerHTML = c.innerHTML; document.body.appendChild(holder);
  const H = holder.scrollHeight + 24; holder.remove();
  const css = "table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #555;padding:5px;text-align:left;vertical-align:top}small{font-size:11px}";
  const xhtml = `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${W}px;background:#fff;color:#000;font:13px Arial,sans-serif;padding:12px;box-sizing:border-box"><style>${css}</style>${c.innerHTML.replace(/<br>/g, "<br/>").replace(/&nbsp;/g, "&#160;")}</div>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%">${xhtml}</foreignObject></svg>`;
  const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error("could not draw the sheet")); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
  const sc = 2, cv = document.createElement("canvas"); cv.width = W * sc; cv.height = H * sc; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.scale(sc, sc); g.drawImage(img, 0, 0);
  const blob = await new Promise(r => cv.toBlob(r, "image/png")), t = (ov.textContent.match(/\b(?:DC|JO|SO|PI|PO|INV)-?\d+/) || [])[0] || (ov.querySelector("b,h2,h3") || {}).textContent || "sheet", fn = "DS-" + t.trim().replace(/[^A-Za-z0-9]+/g, "-").slice(0, 40) + ".png";
  const file = new File([blob], fn, { type: "image/png" });
  if (share && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: t }); return; } catch (e) { if (e.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fn; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
new MutationObserver(() => {
  const b = document.querySelector("#ov .np"); if (!b || b.querySelector(".im")) return;
  const x = document.createElement("button"); x.className = "im pri"; x.textContent = "🖼️ Save as image"; x.onclick = () => ovImage(false).catch(e => alert(e.message));
  const y = document.createElement("button"); y.className = "im"; y.textContent = "💬 Share image"; y.onclick = () => ovImage(true).catch(e => alert(e.message));
  b.insertBefore(y, b.children[1] || null); b.insertBefore(x, y);
}).observe(document.getElementById("ov"), { childList: true });

// ======================================================================
// 5. JOB-ORDER PICKER: photo + client + JO no. wherever a JO is chosen
// ======================================================================
function jpList(q) {
  const a = active(), d = S.orders.filter(o => !a.includes(o)).slice(-40).reverse(), all = a.concat(d); q = (q || "").toLowerCase();
  return all.filter(o => !q || [o.no, o.buyer, o.style, o.code].join(" ").toLowerCase().includes(q));
}
function jpRow(o) { return `<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--bd)">${o.photos && o.photos[0] ? `<img src="${esc(o.photos[0].url)}" style="width:46px;height:46px;object-fit:cover;border-radius:8px;flex:0 0 auto">` : `<div style="width:46px;height:46px;border-radius:8px;background:var(--acl);flex:0 0 auto;display:grid;place-items:center">👕</div>`}<div style="flex:1;min-width:0"><b>${esc(o.buyer || "–")}</b> <span class="mu">· ${esc(o.no)}</span><br><span class="mu">${esc(o.style || "")} ${o.qty || ""} pcs${isDone(o) ? " · done" : ""}</span></div></div>`; }
function jpOpen(el) {
  const d = document.createElement("div"); d.style.cssText = "position:fixed;inset:0;z-index:60;background:var(--bg);overflow:auto;padding:12px";
  const draw = q => { d.querySelector("#jp_l").innerHTML = jpList(q).map(o => `<div data-id="${o.id}" style="cursor:pointer">${jpRow(o)}</div>`).join("") || '<div class="mu">No match.</div>'; };
  d.innerHTML = `<div class="btns"><button onclick="this.closest('div[style]').parentNode.remove()">‹ Close</button></div><b style="font-size:17px">Choose the job order</b><input id="jp_q" placeholder="Search client, JO no., style" style="margin:8px 0"><div id="jp_l"></div>`;
  document.body.appendChild(d); draw(""); d.querySelector("#jp_q").oninput = e => draw(e.target.value);
  d.querySelector("#jp_l").onclick = e => { const r = e.target.closest("[data-id]"); if (!r) return; const o = ordr(r.dataset.id); if (!o) return; el.value = el.tagName === "SELECT" ? o.id : o.no; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); d.remove(); jpEnhance(true); };
}
function jpEnhance(force) {
  document.querySelectorAll('#v #ch_o, #v #k1_j, #v select[onchange*="\'jo\'"]').forEach(el => {
    let b = el.previousElementSibling; if (b && b.classList && b.classList.contains("jp")) { if (!force) return; b.remove(); }
    const o = el.tagName === "SELECT" ? ordr(el.value) : S.orders.find(x => x.no === el.value);
    b = document.createElement("div"); b.className = "jp"; b.style.cssText = "border:1px solid var(--bd);border-radius:12px;padding:0 10px;background:var(--card);cursor:pointer;margin:4px 0";
    b.innerHTML = o ? jpRow(o).replace("border-top:1px solid var(--bd)", "") : `<div style="padding:12px 0" class="mu">Tap to choose job order ▾</div>`; b.onclick = () => jpOpen(el);
    el.style.display = "none"; el.parentNode.insertBefore(b, el);
    const dl = el.getAttribute("list"); if (dl) el.removeAttribute("list");
  });
}
new MutationObserver(() => { clearTimeout(window.__jp); window.__jp = setTimeout(() => jpEnhance(false), 30); }).observe(document.getElementById("v"), { childList: true, subtree: true });

// ======================================================================
// 6. GOALS: 5 Cr for FY 2027-28 and the team efficiency report
// ======================================================================
const G = () => { S.goal = S.goal || { target: 50000000, fy: 2027, conv: 20, rep: 50, aov: 0, prior: 0, m: {} }; return S.goal; };
const FYW = [.08, .09, .08, .06, .07, .09, .10, .11, .10, .07, .07, .08]; // Apr..Mar: summer tees + winter hoodies peaks
const fyMonths = fy => Array.from({ length: 12 }, (_, i) => { const y = i < 9 ? fy : fy + 1, m = (i + 3) % 12; return `${y}-${String(m + 1).padStart(2, "0")}`; });
const MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const bookedIn = ym => S.orders.filter(o => o.kind !== "sample" && ym22(cdate(o)) === ym).reduce((s, o) => s + (+o.value || 0), 0);
function goalSet(k, v) { const g = G(); g[k] = +v || 0; save(); render(); }
function goalM(ym, v) { const g = G(); if (+v > 0) g.m[ym] = +v; else delete g.m[ym]; save(); render(); }
function snapScores() { S.snap = S.snap || {}; const k = ym22(today()); S.snap[k] = S.snap[k] || {}; Object.keys(ROLES).filter(r => r !== "owner" && r !== "van").forEach(r => { try { const s = score(r); if (s !== null) S.snap[k][r] = s; } catch (e) { } }); }
function verdict(r) {
  const s = score(r), snap = S.snap || {}, prev = Object.keys(snap).sort().slice(-3, -1).map(k => snap[k][r]).filter(x => x !== undefined), open = tasksFor(r).length, hi = tasksFor(r).filter(x => x[0] >= 90).length;
  if (s === null) return ["ac", "No data yet", "Start recording so this desk can be measured."];
  if (open > 12 || hi > 5) return ["am", "Overloaded", `${open} tasks open (${hi} urgent). Remove work from this desk or add a helper before the person burns out.`];
  if (s >= 90) return ["gn", "Performing", "Keep as is. Raise the targets next month."];
  if (s >= 70) return ["am", "Coach", "Close to target. Sit with them on the lowest KRA this week."];
  if (prev.length && prev.every(x => x < 70)) return ["rd", "Review the desk", "Below 70% for 3 months. Change the job, the person or the tools – do not wait another month."];
  return ["rd", "Behind", "Below 70% this month. Find the one blocker and fix it; re-check in 2 weeks."];
}
function viewGoals() {
  const g = G(), ms = fyMonths(g.fy), bk = ms.map(bookedIn); snapScores();
  const vals = S.orders.filter(o => o.kind !== "sample" && +o.value > 0), aov = g.aov || Math.round(avg22(vals.map(o => +o.value))) || 300000;
  const ppp = vals.reduce((s, o) => s + (+o.qty || 0), 0) ? vals.reduce((s, o) => s + o.value, 0) / vals.reduce((s, o) => s + (+o.qty || 0), 0) : 0;
  const plan = ms.map((m, i) => g.m[m] || Math.round(g.target * FYW[i] / 1000) * 1000), tot = plan.reduce((a, b) => a + b, 0);
  const L = S.leads || [], won = L.filter(l => l.st === "Won").length, lost = L.filter(l => l.st === "Lost").length, conv = won + lost >= 5 ? Math.round(100 * won / (won + lost)) : g.conv;
  const fyLast = ms.map(m => { const [y, mm] = m.split("-"); return bookedIn(`${+y - 1}-${mm}`); }).reduce((a, b) => a + b, 0);
  const perM = g.target / 12, ordersM = Math.ceil(perM / aov), newOrdersM = Math.ceil(ordersM * (1 - g.rep / 100)), leadsM = Math.ceil(newOrdersM / Math.max(.05, conv / 100)), callsD = Math.ceil(leadsM / 22 / .25);
  const cap = (+S.settings.cap.stitch || 375) * 26, pcsM = ppp ? Math.round(perM / ppp) : 0;
  let h = `<div class="hero" style="--h1:#1a4fa0;--h2:#7048e8"><div style="font-size:34px">🎯</div><div><div class="hi">${fmtK(g.target)} · FY ${g.fy}-${String((g.fy + 1) % 100).padStart(2, "0")}</div><span>Team goal for April ${g.fy} – March ${g.fy + 1}</span></div></div>`;
  h += `<div class="card"><b>The goal</b><div class="g2"><label>Yearly target ₹<input type="number" value="${g.target}" onchange="goalSet('target',this.value)"></label><label>Average order value ₹ (blank = from your orders)<input type="number" value="${g.aov || ""}" placeholder="${aov}" onchange="goalSet('aov',this.value)"></label><label>Repeat share of orders %<input type="number" value="${g.rep}" onchange="goalSet('rep',this.value)"></label><label>Lead → order % (used until 5 leads are closed)<input type="number" value="${g.conv}" onchange="goalSet('conv',this.value)"></label></div></div>`;
  h += `<div class="card"><b>What 5 Cr needs every month</b><div class="tiles"><div class="tile"><b>${fmtK(perM)}</b><span>avg per month</span></div><div class="tile"><b>${ordersM}</b><span>orders of ${fmtK(aov)}</span></div><div class="tile"><b>${newOrdersM}</b><span>from NEW clients</span></div><div class="tile"><b>${leadsM}</b><span>new leads (at ${conv}%)</span></div><div class="tile"><b>${callsD}</b><span>sales calls / day</span></div>${pcsM ? `<div class="tile ${pcsM > cap ? "warn" : ""}"><b>${pcsM}</b><span>pcs/month (capacity ${cap})</span></div>` : ""}</div>` +
    (pcsM > cap ? `<div class="chip rd">Capacity gap: the plan needs ${pcsM} pcs a month but stitching does about ${cap}. You need ~${Math.ceil((pcsM - cap) / (+S.settings.cap.stitch || 375) / 26 * 100)}% more stitching capacity, or outsource the peak months.</div>` : pcsM ? `<div class="chip gn">Stitching capacity is enough on paper.</div>` : `<div class="mu">Enter order values so the app can work out pieces per month.</div>`) +
    `<div class="mu" style="margin-top:6px">Last year in the same months the app has ${fmtK(fyLast)} booked. Assumptions are editable above.</div></div>`;
  h += `<div class="card"><b>Month-by-month targets</b><div class="mu">Split follows your seasons (summer tees, winter hoodies). Type a number to change a month.</div><div class="sc"><table><tr><th>Month</th><th>Target ₹</th><th>Booked ₹</th><th></th></tr>${ms.map((m, i) => { const [y, mm] = m.split("-"), bl = bk[i], pc = plan[i] ? Math.min(100, Math.round(100 * bl / plan[i])) : 0; return `<tr><td>${MN[+mm - 1]} ${y.slice(2)}</td><td><input type="number" style="width:100px;margin:0;padding:4px" value="${plan[i]}" onchange="goalM('${m}',this.value)"></td><td>${bl ? inr(bl) : "–"}</td><td>${bl ? pc + "%" : ""}</td></tr>`; }).join("")}<tr><th>Total</th><th>${fmtK(tot)}</th><th>${fmtK(bk.reduce((a, b) => a + b, 0))}</th><th></th></tr></table></div></div>`;
  // efficiency report
  const roles = Object.keys(ROLES).filter(r => r !== "owner" && r !== "van");
  h += `<div class="card"><b>📊 Team efficiency report</b><div class="mu">One line per desk from its KRAs and workload. Use it to decide: keep, coach, hire, or hand the work to the app.</div>` +
    roles.map(r => { const v = verdict(r), s = score(r), sn = Object.keys(S.snap || {}).sort().slice(-3).map(k => ((S.snap[k] || {})[r] ?? "–")).join(" → "); return `<div class="st"><div style="flex:1"><b>${esc(tn(r))}</b> <span class="mu">· ${ROLES[r].t}</span><small>Score now ${s === null ? "–" : s + "%"} · last months ${sn || "–"}</small><small>${esc(v[2])}</small></div><span class="chip ${v[0]}">${v[1]}</span></div>`; }).join("") +
    `<div class="mu" style="margin-top:8px"><b>How to read it:</b> "Performing" for 3 months = raise targets. "Review the desk" = the desk's design is the problem first, the person second. Desks that mostly read data and write reports (Accounts reports, Client care follow-ups, Marketing calendar) are the ones the app and Claude already do the thinking for – a person is needed only for the calls and the doing.</div></div>`;
  return h;
}
const _vt23 = viewToday;
viewToday = function () { if (tab === "smp") return viewSmp(); if (tab === "me") return viewMe(); if (tab === "goals") return viewGoals(); if (tab === "rep") return viewRep(); return _vt23(); };

// ---------- tabs + render wrapper ----------
TABS.splice(1, 0, ["me", "🏠", "My day"]);
TABS.splice(3, 0, ["smp", "🧵", "Samples"]);
TABS.push(["goals", "🎯", "Goals"]);
let landed22 = "";
const _r22 = render;
render = function () {
  const keep = TABS.slice(), staff = isStaff();
  if (staff) {
    const allow = userTabs(me()); STAFF_TABS.length = 0; allow.forEach(t => STAFF_TABS.push(t));
    if (landed22 !== meId()) { landed22 = meId(); tab = "me"; } else if (!allow.includes(tab)) tab = "me";
  } else { TABS.length = 0; keep.filter(t => t[0] !== "me").forEach(t => TABS.push(t)); }
  try { _r22(); } finally { TABS.length = 0; keep.forEach(t => TABS.push(t)); }
  try { const v = document.getElementById("v"); if (v && tab !== "smp" && tab !== "me") { const b = sampleBanner(); if (b) v.insertAdjacentHTML("afterbegin", b); } } catch (e) { }
};
render();

// Claude-brain extras (only present once the relay has the updated prompt): problems, improvements, lead ideas
const _bc22 = brainCard;
brainCard = function (r) {
  let h = _bc22(r); const x = B()[r]; if (!x) return h;
  const add = [];
  if ((x.problems || []).length) add.push(`<div class="card"><b>🧠 ${esc(tn(r).split(" ")[0])} spotted these problems</b>` + x.problems.map(p => `<div class="st"><div style="flex:1"><b>${esc(p.problem)}</b><small>Evidence: ${esc(p.evidence)}</small><small>➜ ${esc(p.fix)}</small><small>Worth: ${esc(p.impact)}</small></div></div>`).join("") + `</div>`);
  if ((x.improvements || []).length) add.push(`<div class="card"><b>🚀 How ${esc(tn(r).split(" ")[0])} would improve the factory</b>` + x.improvements.map(t => `<div class="st"><div style="flex:1">${esc(t)}</div></div>`).join("") + `</div>`);
  if ((x.leads || []).length) add.push(`<div class="card"><b>🎯 Lead ideas from ${esc(tn(r).split(" ")[0])}</b>` + x.leads.map((l, i) => `<div class="st"><div style="flex:1"><b>${esc(l.name)}</b><small>${esc(l.why)}</small><small>Angle: ${esc(l.angle)}</small></div><button style="padding:3px 9px" onclick="brainLead(${i})">➕ Lead</button></div>`).join("") + `</div>`);
  return h + add.join("");
};
function brainLead(i) { const l = ((B().sales || {}).leads || [])[i]; if (!l || leadHas(l.name)) return; S.leads = S.leads || []; S.leads.push({ id: "b" + Date.now() + i, n: l.name, c: "", s: "Jordan's brain", v: "", w: l.why + " – " + l.angle, nx: today(), st: "New", note: "", d: today(), log: [] }); save(); render(); }
