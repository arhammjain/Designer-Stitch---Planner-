// Round 9: clean, quiet PI layout (one A4 page). Same information, fewer lines, more white space.
piSheet = function (id) {
  const p = (S.pi || []).find(x => x.id === id) || piD, C = co(), x = piCalc(p), K = piSkus(p), k0 = cli(p.client);
  const terms = (C.terms || PI_TERMS.join("\n")).split("\n").filter(Boolean), n2 = v => (+v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const taxable = x.L.reduce((a, l) => a + l.v, 0), gst = x.L.reduce((a, l) => a + l.gst, 0), sched = p.kind === "production" ? [[50, "with order"], [30, "before dispatch"], [20, "on delivery"]] : [[100, "advance for sampling"]];
  const acc = "#1f3a5f", soft = "#f3f5f8", line = "#d9dee5", mu = "#6b7280";
  let row = 0;
  const items = K.map((k, n) => {
    const L = x.L.filter(l => (l.k || 0) === n), spec = [k.fabric, k.colour, k.fit, k.ratio && "Ratio " + k.ratio, k.sizes && "Sizes " + k.sizes].filter(Boolean).join(" · ");
    return `<tr><td colspan="7" style="padding:9px 6px 3px;border-top:1px solid ${line}"><b style="font-size:11.5px">${n + 1}. ${esc(k.design || "Article")}</b>${spec ? `<div style="color:${mu};font-size:9.5px;margin-top:1px">${esc(spec)}</div>` : ""}</td></tr>` +
      L.map(l => `<tr><td style="padding:3px 6px 3px 16px">${esc(l.t)}</td><td class="c">${esc(k.hsn || "")}</td><td class="c">${l.q}</td><td class="r">${n2(l.p)}</td><td class="c">${(+l.g).toFixed(l.g % 1 ? 1 : 0)}%</td><td class="r">${n2(l.gst)}</td><td class="r"><b>${n2(l.tot)}</b></td></tr>`).join("");
  }).join("");
  sheetOpen(`<style>@page{size:A4 portrait;margin:10mm}
  .pi{width:190mm;margin:0 auto;background:#fff;color:#111827;color-scheme:light;font:10.5px/1.4 "Segoe UI",Arial,sans-serif}
  .pi table{border-collapse:collapse;width:100%;background:#fff;color:#111827}.pi td,.pi th{border:0;padding:3px 6px;vertical-align:top;background:transparent;color:inherit;font-size:10.5px}
  .pi .c{text-align:center}.pi .r{text-align:right;white-space:nowrap}.pi .lbl{color:${mu};font-size:9px;text-transform:uppercase;letter-spacing:.6px;margin-bottom:2px}
  .pi .box{background:${soft};border-radius:6px;padding:8px 10px}
  @media print{.pi{zoom:1!important;width:100%}#ov,html,body{background:#fff!important}}</style>
  <div class="pi" id="a4">
   <table><tr><td style="padding:0"><div style="font-size:20px;font-weight:700;color:${acc}">${esc(C.name)}</div><div style="color:${mu};font-size:10px">${esc(C.addr).replace(/\n/g, ", ")}${C.ph ? " · " + esc(C.ph) : ""}${C.email ? " · " + esc(C.email) : ""}${C.gstin ? "<br>GSTIN " + esc(C.gstin) : ""}</div></td>
    <td class="r" style="padding:0"><div style="font-size:17px;font-weight:700;letter-spacing:1px">PROFORMA INVOICE</div><div style="color:${mu}">${esc(p.no || "DRAFT")} · ${fmt(parse(p.d))}<br>Valid till ${fmt(addWork(parse(p.d), 6))}</div></td></tr></table>
   <div style="height:2px;background:${acc};margin:8px 0 10px"></div>
   <table><tr>
    <td style="width:50%;padding:0 10px 0 0"><div class="lbl">Bill to</div><b style="font-size:12px">${esc(p.client)}</b>${p.brand && p.brand !== p.client ? `<br>${esc(p.brand)}` : ""}${k0.gstin ? `<br>GSTIN ${esc(k0.gstin)}` : ""}<div class="lbl" style="margin-top:6px">Ship to</div>${esc(p.addr || "To be shared by the buyer").replace(/\n/g, ", ")}</td>
    <td style="padding:0"><table>${[["Drop / sample no.", p.drop], ["Buyer's order", p.oref], ["Reference", p.ref || p.order], ["Place of supply", (p.state || "–") + " · " + (x.intra ? "CGST + SGST" : "IGST")], ["Dispatch from", (C.state || "Uttar Pradesh") + ", India"]].filter(a => a[1]).map(([a, b]) => `<tr><td style="color:${mu};padding:1px 6px 1px 0;width:42%">${a}</td><td style="padding:1px 0">${esc(b)}</td></tr>`).join("")}</table></td></tr></table>
   <table style="margin-top:12px"><tr style="background:${soft}"><th style="text-align:left;padding:6px">Description</th><th class="c" style="width:9%">HSN</th><th class="c" style="width:7%">Qty</th><th class="r" style="width:12%">Rate ₹</th><th class="c" style="width:8%">${x.intra ? "GST" : "IGST"}</th><th class="r" style="width:12%">GST ₹</th><th class="r" style="width:14%">Amount ₹</th></tr>${items}
   <tr><td colspan="7" style="border-top:1px solid ${line};padding:0"></td></tr></table>
   <table style="margin-top:8px"><tr>
    <td style="width:55%;padding:0 12px 0 0"><div class="lbl">Amount in words</div>Rupees ${words(x.grand)} only
     <div class="lbl" style="margin-top:8px">Payment schedule</div>${sched.map(([pc, l]) => `${pc}% ${l}: <b>₹${n2(x.tot * pc / 100)}</b>`).join("<br>")}
     <div class="box" style="margin-top:8px"><div class="lbl">Bank details</div>${esc(C.bank || "Add bank details in the app").replace(/\n/g, "<br>")}<div style="margin-top:4px;color:${mu};font-size:9.5px">Please share a screenshot once payment is made.</div></div></td>
    <td style="padding:0"><table>
     <tr><td>Taxable value</td><td class="r">${n2(taxable)}</td></tr>
     ${x.intra ? `<tr><td>CGST</td><td class="r">${n2(gst / 2)}</td></tr><tr><td>SGST</td><td class="r">${n2(gst / 2)}</td></tr>` : `<tr><td>IGST</td><td class="r">${n2(gst)}</td></tr>`}
     ${+p.adv ? `<tr><td>Less: advance received</td><td class="r">−${n2(p.adv)}</td></tr>` : ""}${+p.outst ? `<tr><td>Add: previous outstanding</td><td class="r">${n2(p.outst)}</td></tr>` : ""}
     <tr><td colspan="2" style="padding:0"><div style="background:${acc};color:#fff;border-radius:6px;padding:8px 10px;margin-top:6px;display:flex;justify-content:space-between;font-size:13px"><b>Grand total</b><b>₹${n2(x.grand)}</b></div></td></tr>
     <tr><td colspan="2" style="color:${mu};font-size:9.5px;padding-top:4px">Freight, courier and transit insurance extra – paid by the buyer.</td></tr></table></td></tr></table>
   <div style="margin-top:12px;border-top:1px solid ${line};padding-top:8px"><div class="lbl">Terms &amp; conditions</div>
    <ol style="margin:2px 0 0 14px;padding:0;color:#374151;font-size:9.3px;columns:2;column-gap:18px">${terms.map(t => `<li style="margin-bottom:2px;break-inside:avoid">${esc(t)}</li>`).join("")}</ol></div>
   <table style="margin-top:22px"><tr><td style="width:55%;padding:0;color:${mu};font-size:9.5px">We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.<br><br><br>Buyer's acceptance: ______________________</td>
    <td class="r" style="padding:0">For <b>${esc(C.name)}</b><br><br><br><br><span style="border-top:1px solid #9ca3af;padding-top:3px">Authorised signatory</span></td></tr></table>
  </div>`);
  const el = document.getElementById("a4"); if (el) { el.style.zoom = 1; el.style.zoom = Math.min(1, (window.innerWidth - 24) / el.offsetWidth); }
};
