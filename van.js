// VAN – screen-print colour separation designer.
// Give Van a JPG / PNG / PDF and he: finds the print colours, removes the background,
// splits the art into one vector film per screen (black on clear, with registration marks),
// adds a white underbase for dark garments, and makes a proof sheet with colour chips and the
// print size in cm (like the H-1-8 sheets). Everything runs on the phone; nothing is uploaded.

ROLES.van = { t: "Designer – screen separations", def: "Van", d: "Takes any artwork (JPG, PNG or PDF), finds the print colours and makes one vector film per screen with registration marks, a white underbase for dark garments and a proof sheet with colour chips and print size in cm. Print order: underbase, then light to dark, black last." };
TGD.van = [["sameday", "Artwork separated the same day it arrives (%)", 100], ["linked", "Printing orders with separations ready (%)", 100]];
team();

const VN = { job: null, busy: false, msg: "" };
const NAMED = [["Black", "#000000"], ["White", "#ffffff"], ["Red", "#e10600"], ["Maroon", "#7a1020"], ["Pink", "#f08cb4"], ["Orange", "#f07a14"], ["Yellow", "#f5d20a"], ["Gold", "#c9a23a"], ["Beige", "#d8c3a0"], ["Brown", "#6b4428"], ["Olive", "#6b6b2a"], ["Dark green", "#2f5e35"], ["Sage green", "#7f9f7a"], ["Bright green", "#2fa84f"], ["Teal", "#1f8a88"], ["Sky blue", "#6fb6f0"], ["Royal blue", "#2f4fc4"], ["Navy", "#1a2550"], ["Purple", "#6b3fa0"], ["Lavender", "#b9a4dc"], ["Light grey", "#c8c8c8"], ["Grey", "#9a9a9a"], ["Dark grey", "#4a4d4a"]];

// ---------- colour maths ----------
function rgb2lab(r, g, b) {
  const f = v => { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; };
  r = f(r); g = f(g); b = f(b);
  let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  x = h(x); y = h(y); z = h(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const hex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
const unhex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function nameOf(rgb) { const l = rgb2lab(...rgb); let best = NAMED[0], bd = 1e9; NAMED.forEach(n => { const v = d2(l, rgb2lab(...unhex(n[1]))); if (v < bd) { bd = v; best = n; } }); return best[0]; }

function kmeans(pts, k, iters = 12) {
  // k-means++ start, Lab space
  const c = [pts[Math.floor(Math.random() * pts.length)]];
  while (c.length < k) {
    const ds = pts.map(p => Math.min(...c.map(q => d2(p, q)))), tot = ds.reduce((a, b) => a + b, 0);
    let r = Math.random() * tot, i = 0; while (r > ds[i] && i < ds.length - 1) { r -= ds[i]; i++; }
    c.push(pts[i]);
  }
  let err = 0;
  for (let it = 0; it < iters; it++) {
    const s = c.map(() => [0, 0, 0, 0]); err = 0;
    for (const p of pts) { let bi = 0, bd = 1e9; for (let j = 0; j < c.length; j++) { const v = d2(p, c[j]); if (v < bd) { bd = v; bi = j; } } err += Math.sqrt(bd); const q = s[bi]; q[0] += p[0]; q[1] += p[1]; q[2] += p[2]; q[3]++; }
    for (let j = 0; j < c.length; j++) if (s[j][3]) c[j] = [s[j][0] / s[j][3], s[j][1] / s[j][3], s[j][2] / s[j][3]];
  }
  return { c, err: err / pts.length };
}

// ---------- reading the file ----------
const vScript = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const t = document.createElement("script"); t.src = src; t.onload = ok; t.onerror = () => no(new Error("could not load " + src)); document.head.appendChild(t); });
async function vLoad(file) {
  const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [, ""])[1].toLowerCase(), head = new Uint8Array(await file.slice(0, 8).arrayBuffer()), sig = String.fromCharCode(...head.slice(0, 4));
  if (ext === "psd" || ext === "psb" || sig === "8BPS") {
    await vScript("lib/ag-psd.js");
    const psd = agPsd.readPsd(await file.arrayBuffer(), { skipLayerImageData: true, skipThumbnail: true });
    if (!psd.canvas) throw new Error("this PSD was saved without a flattened image. In Photoshop, turn on 'Maximize compatibility' when saving, or export as PNG/PDF.");
    return psd.canvas;
  }
  if (["tif", "tiff"].includes(ext) || sig === "II*\0" || sig === "MM\0*") {
    await vScript("lib/pako.min.js"); await vScript("lib/utif.js");
    const buf = await file.arrayBuffer(), ifds = UTIF.decode(buf); UTIF.decodeImage(buf, ifds[0]);
    const rgba = UTIF.toRGBA8(ifds[0]), cv = document.createElement("canvas"); cv.width = ifds[0].width; cv.height = ifds[0].height;
    cv.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), cv.width, cv.height), 0, 0); return cv;
  }
  if (["eps", "ps"].includes(ext) || sig === "%!PS" || (head[0] === 0xC5 && head[1] === 0xD0)) throw new Error("EPS files cannot be opened on a phone. In Illustrator / CorelDRAW use File → Save As → PDF (or AI with 'PDF compatible'), then give Van that file.");
  if (["cdr"].includes(ext)) throw new Error("CorelDRAW .cdr files cannot be opened outside CorelDRAW. Use File → Export → PDF or PNG (300 dpi), then give Van that file.");
  if (ext === "ai" && sig !== "%PDF") throw new Error("this .ai file was saved without 'Create PDF compatible file'. In Illustrator: File → Save As → tick 'Create PDF Compatible File', or Save a Copy as PDF.");
  if (file.type === "application/pdf" || ["pdf", "ai"].includes(ext) || sig === "%PDF") {
    const pdfjs = await import("./lib/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "lib/pdf.worker.min.mjs";
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pg = await doc.getPage(1), v0 = pg.getViewport({ scale: 1 }), sc = 2400 / Math.max(v0.width, v0.height);
    const vp = pg.getViewport({ scale: sc }), cv = document.createElement("canvas");
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    const cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height);
    await pg.render({ canvasContext: cx, viewport: vp }).promise;
    return cv;
  }
  const url = URL.createObjectURL(file), img = new Image();
  await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error(ext === "heic" || ext === "heif" ? "this phone cannot open HEIC photos here. Share the photo as JPG (iPhone: Settings → Camera → Formats → Most Compatible) and try again." : "this file could not be opened as a picture.")); img.src = url; });
  let w = img.naturalWidth || 2400, h = img.naturalHeight || 2400;
  if (ext === "svg" || file.type === "image/svg+xml") { const k = 2400 / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const cx = cv.getContext("2d");
  if (ext === "svg") { cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h); }
  cx.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url);
  return cv;
}
function fitCanvas(src, max) {
  const k = Math.min(1, max / Math.max(src.width, src.height)), cv = document.createElement("canvas");
  cv.width = Math.max(1, Math.round(src.width * k)); cv.height = Math.max(1, Math.round(src.height * k));
  const cx = cv.getContext("2d"); cx.imageSmoothingQuality = "high"; cx.drawImage(src, 0, 0, cv.width, cv.height);
  return cv;
}

// ---------- the separation ----------
const tick = () => new Promise(r => setTimeout(r, 0));
function say(t) { VN.msg = t; const e = document.getElementById("vn_msg"); if (e) e.textContent = t; }

async function vRun(opts) {
  const J = VN.job; VN.busy = true; render();
  try {
    say("Reading the artwork…"); await tick();
    const cv = fitCanvas(J.src, opts.detail === "high" ? 1600 : opts.detail === "low" ? 800 : 1200);
    const W = cv.width, H = cv.height, px = cv.getContext("2d").getImageData(0, 0, W, H).data, N = W * H;
    // Background: the colour found most around the edges (or transparent pixels)
    const edge = [];
    for (let x = 0; x < W; x += 2) { edge.push((0 * W + x) * 4, ((H - 1) * W + x) * 4); }
    for (let y = 0; y < H; y += 2) { edge.push((y * W) * 4, (y * W + W - 1) * 4); }
    const eLab = edge.filter(i => px[i + 3] > 127).map(i => rgb2lab(px[i], px[i + 1], px[i + 2]));
    let bg = null;
    if (opts.dropBg && eLab.length) { const m = kmeans(eLab, Math.min(2, eLab.length), 6); const cnt = m.c.map(c => eLab.filter(p => d2(p, c) < 200).length); bg = m.c[cnt.indexOf(Math.max(...cnt))]; }
    const lab = new Float32Array(N * 3), fg = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      const l = rgb2lab(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); lab[i * 3] = l[0]; lab[i * 3 + 1] = l[1]; lab[i * 3 + 2] = l[2];
      fg[i] = px[i * 4 + 3] > 127 && !(bg && d2(l, bg) < opts.bgTol * opts.bgTol) ? 1 : 0;
    }
    // Ink colours
    say("Finding the ink colours…"); await tick();
    const smp = []; const step = Math.max(1, Math.floor(N / 25000));
    for (let i = 0; i < N; i += step) if (fg[i]) smp.push([lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]]);
    if (smp.length < 20) throw new Error("No artwork found after removing the background. Untick 'Remove background' and try again.");
    let best;
    if (opts.k > 0) best = kmeans(smp, opts.k);
    else {
      let prev = null;
      for (let k = 2; k <= 12; k++) { const m = kmeans(smp, k); if (prev && (prev.err - m.err) / prev.err < 0.07 && prev.err < 9) { best = prev; break; } best = m; prev = m; if (m.err < 4.5) break; }
    }
    // merge near-identical inks
    let pal = []; best.c.forEach(c => { if (!pal.some(p => d2(p, c) < 49)) pal.push(c); });
    const G = bg || [100, 0, 0], seg = (p, P) => { const v = [P[0] - G[0], P[1] - G[1], P[2] - G[2]], L2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] || 1; let t = ((p[0] - G[0]) * v[0] + (p[1] - G[1]) * v[1] + (p[2] - G[2]) * v[2]) / L2; t = Math.max(0, Math.min(1, t)); return [t, d2(p, [G[0] + v[0] * t, G[1] + v[1] * t, G[2] + v[2] * t])]; };
    if (opts.lpi) pal = pal.filter(c => !pal.some(P => P !== c && d2(P, G) > d2(c, G) && (([t, e]) => t > 0.08 && t < 0.92 && e < 225)(seg(c, P))));
    // Assign every pixel to its nearest ink
    say(`Splitting into ${pal.length} colours…`); await tick();
    let lbl = new Int16Array(N).fill(-1);
    const cov = opts.lpi ? new Float32Array(N) : null;
    for (let i = 0; i < N; i++) if (fg[i]) { const p = [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]]; let bi = 0, bd = 1e9, bt = 1; for (let j = 0; j < pal.length; j++) { if (cov) { const [t, v] = seg(p, pal[j]); if (v < bd) { bd = v; bi = j; bt = t; } } else { const v = d2(p, pal[j]); if (v < bd) { bd = v; bi = j; } } } lbl[i] = bi; if (cov) { cov[i] = bt; if (bt < 0.06) lbl[i] = -1; } }
    // Clean specks: majority filter
    const out = new Int16Array(lbl);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, c = {}; let bk = lbl[i], bn = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const v = lbl[i + dy * W + dx]; c[v] = (c[v] || 0) + 1; if (c[v] > bn) { bn = c[v]; bk = v; } }
      if (bn >= 5) out[i] = +bk;
    }
    lbl = out;
    if (cov) { // keep dots only where there is real shading; anti-aliased edges of solid shapes snap to solid or empty
      const tn0 = new Uint8Array(N); for (let i = 0; i < N; i++) tn0[i] = lbl[i] >= 0 && cov[i] < 0.93 ? 1 : 0;
      const I = new Uint32Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += tn0[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + r; } }
      const R = 3; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!tn0[i]) continue; const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(W, x + R + 1), y1 = Math.min(H, y + R + 1); const n = I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]; if (n < 0.5 * (x1 - x0) * (y1 - y0)) { if (cov[i] >= 0.5) cov[i] = 1; else lbl[i] = -1; } }
    }
    // Average real RGB of each ink; drop inks that cover almost nothing
    const acc = pal.map(() => [0, 0, 0, 0, 0]);
    for (let i = 0; i < N; i++) if (lbl[i] >= 0) { const a = acc[lbl[i]]; a[4]++; if (cov && cov[i] < 0.9) continue; a[0] += px[i * 4]; a[1] += px[i * 4 + 1]; a[2] += px[i * 4 + 2]; a[3]++; }
    const lab2rgb = ([L, A, B]) => { const fy = (L + 16) / 116, fx = fy + A / 500, fz = fy - B / 200, f = t => t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787, X = 0.95047 * f(fx), Y = f(fy), Z = 1.08883 * f(fz), g = c => 255 * Math.max(0, Math.min(1, c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : 12.92 * c)); return [g(3.2406 * X - 1.5372 * Y - 0.4986 * Z), g(-0.9689 * X + 1.8758 * Y + 0.0415 * Z), g(0.0557 * X - 0.204 * Y + 1.057 * Z)]; };
    let inks = acc.map((a, j) => ({ j, rgb: a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] : lab2rgb(pal[j]), n: a[4] })).filter(x => x.n > N * 0.0004);
    // Print order: light to dark (black last)
    inks.forEach(x => x.L = rgb2lab(...x.rgb)[0]);
    inks.sort((a, b) => b.L - a.L);
    // Trace each ink into vector shapes
    const turd = opts.detail === "high" ? 4 : opts.detail === "low" ? 16 : 8;
    const trace = async (mask, label) => {
      say(`Drawing vector film: ${label}…`); await tick();
      const id = new ImageData(W, H);
      for (let i = 0; i < N; i++) { const v = mask(i) ? 0 : 255; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
      const o = { ltres: 1, qtres: 1, pathomit: turd, colorsampling: 0, numberofcolors: 2, colorquantcycles: 1, blurradius: 0, roundcoords: 1, linefilter: false, pal: [{ r: 0, g: 0, b: 0, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }] };
      const td = ImageTracer.imagedataToTracedata(id, o), lay = td.layers[0] || [];
      let d = ""; lay.forEach((p, k) => { if (!p.isholepath) { const s = ImageTracer.svgpathstring(td, 0, k, ImageTracer.checkoptions(o)); const m = s.match(/ d="([^"]*)"/); if (m) d += m[1]; } });
      return d;
    };
    const SOLID = 0.93, cellPx = opts.lpi ? (2.54 / opts.lpi) / ((+J.wcm || 30) / W) : 0;
    const dots = (cf, ang) => {
      if (!cov) return "";
      const a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), n = Math.ceil(Math.hypot(W, H) / cellPx / 2) + 1, q = cellPx / 4, out = [];
      for (let u = -n; u <= n; u++) for (let v = -n; v <= n; v++) {
        const x = W / 2 + (u * ca - v * sa) * cellPx, y = H / 2 + (u * sa + v * ca) * cellPx;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        if (cf(Math.round(y) * W + Math.round(x)) >= SOLID) continue; // solid area already on the film
        let s = 0, c = 0;
        for (const dx of [-q, 0, q]) for (const dy of [-q, 0, q]) { const xx = Math.round(x + dx), yy = Math.round(y + dy); if (xx >= 0 && yy >= 0 && xx < W && yy < H) { s += cf(yy * W + xx); c++; } }
        const m = c ? s / c : 0; if (m < 0.06) continue;
        const r = +(cellPx * Math.min(0.62, Math.sqrt(m / Math.PI))).toFixed(2);
        out.push(`M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`);
      }
      return out.join("");
    };
    const ANG = [22.5, 52.5, 82.5, 7.5, 37.5, 67.5];
    const screens = [];
    if (opts.under) {
      // white underbase: everything that prints, shrunk 1 px so it hides under the colours
      const u = new Uint8Array(N); for (let i = 0; i < N; i++) u[i] = lbl[i] >= 0 && !isWhiteInk(i) ? 1 : 0;
      const ch = new Uint8Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; ch[i] = u[i] && u[i - 1] && u[i + 1] && u[i - W] && u[i + W] ? 1 : 0; }
      const uc = i => lbl[i] < 0 ? 0 : cov ? cov[i] : 1;
      screens.push({ name: "White underbase", rgb: [255, 255, 255], under: true, d: await trace(i => (ch[i] || (lbl[i] >= 0 && isWhiteInk(i))) && (!cov || cov[i] >= SOLID), "white underbase"), dots: dots(uc, 22.5) });
      function isWhiteInk(i) { const x = inks.find(z => z.j === lbl[i]); return x && x.L > 92; }
    }
    for (const x of inks) {
      if (opts.under && x.L > 92) continue; // white ink is already printed by the underbase screen
      const cf = i => lbl[i] === x.j ? (cov ? cov[i] : 1) : 0, sc = { name: nameOf(x.rgb), rgb: x.rgb, d: await trace(i => cf(i) >= (cov ? SOLID : 0.5), nameOf(x.rgb)) };
      if (cov) { say(`Halftone dots: ${sc.name}…`); await tick(); sc.dots = dots(cf, ANG[screens.length % ANG.length]); sc.ang = ANG[screens.length % ANG.length]; }
      screens.push(sc);
    }
    screens.forEach((s, i) => { s.hex = hex(s.rgb); s.mesh = s.dots ? `${Math.round(opts.lpi * 3.5 / 10) * 10}–${Math.round(opts.lpi * 4.5 / 10) * 10}` : s.under ? "110–156" : (opts.detail === "high" ? "200–230" : "156–180"); s.no = i + 1; if (s.dots) s.ht = `${opts.lpi} LPI @ ${s.ang || 22.5}°`; });
    J.W = W; J.H = H; J.screens = screens; J.ran = opts;
    say(`Done: ${screens.length} screen${screens.length > 1 ? "s" : ""}. Check the proof, rename colours if needed, then download.`);
    vLog(J);
  } catch (e) { say("Van could not separate this file: " + e.message); }
  VN.busy = false; render();
}

// ---------- building the vector files ----------
const MARGIN = 2.5; // cm around the art for registration marks and labels
function filmSVG(J, s, n) {
  const w = +J.wcm, h = +(J.wcm * J.H / J.W).toFixed(2), k = w / J.W, Wt = w + 2 * MARGIN, Ht = h + 2 * MARGIN + 1;
  const reg = (x, y) => `<g stroke="#000" stroke-width="0.03" fill="none"><circle cx="${x}" cy="${y}" r="0.35"/><path d="M${x - 0.6} ${y}H${x + 0.6}M${x} ${y - 0.6}V${y + 0.6}"/></g>`;
  const marks = [[MARGIN / 2, MARGIN / 2], [Wt - MARGIN / 2, MARGIN / 2], [MARGIN / 2, Ht - MARGIN / 2], [Wt - MARGIN / 2, Ht - MARGIN / 2], [Wt / 2, MARGIN / 2]].map(p => reg(...p)).join("");
  const label = `${J.name || "Artwork"}${J.order ? " · " + J.order : ""} · Screen ${s.no} of ${n}: ${s.name} ${s.hex.toUpperCase()} · ${w} × ${h} cm · mesh ${s.mesh}${s.ht ? " · halftone " + s.ht : ""}`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${Wt}cm" height="${Ht}cm" viewBox="0 0 ${Wt} ${Ht}">
<title>${esc(label)}</title>
<rect width="${Wt}" height="${Ht}" fill="#fff"/>
${marks}
<text x="${MARGIN}" y="${Ht - 0.45}" font-family="Arial" font-size="0.38" fill="#000">${esc(label)}</text>
<g transform="translate(${MARGIN} ${MARGIN + 0.5}) scale(${k})"><path fill="#000" d="${s.d}${s.dots || ""}"/></g>
</svg>`;
}
function proofSVG(J) {
  const w = +J.wcm, h = +(J.wcm * J.H / J.W).toFixed(2), k = w / J.W, top = 3.2, left = 3, Wt = w + left + 1, Ht = h + top + 1;
  const sc = J.screens.filter(s => !s.under), cw = Math.min(2.4, (w - 4) / Math.max(1, sc.length));
  const chips = sc.map((s, i) => `<rect x="${left + i * cw}" y="0.6" width="${cw - 0.08}" height="1" fill="${s.hex}" stroke="#999" stroke-width="0.02"/><text x="${left + i * cw}" y="2.15" font-family="Arial" font-size="0.32">${s.no}. ${esc(s.name)}</text>`).join("");
  const art = J.screens.map(s => `<path fill="${s.under ? J.garment : s.hex}" d="${s.d}${s.dots || ""}"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${Wt}cm" height="${Ht}cm" viewBox="0 0 ${Wt} ${Ht}">
<rect width="${Wt}" height="${Ht}" fill="#fff"/>
${chips}
<text x="${left + sc.length * cw + 0.3}" y="1.55" font-family="Times New Roman" font-size="1" fill="#e10600">${w}-cm</text>
<text transform="translate(1.6 ${top + h / 2}) rotate(90)" text-anchor="middle" font-family="Times New Roman" font-size="1" fill="#e10600">${h}-cm</text>
<rect x="${left}" y="${top}" width="${w}" height="${h}" fill="${J.showGarment ? J.garment : "#fff"}"/>
<g transform="translate(${left} ${top}) scale(${k})">${art}</g>
<text x="${left}" y="${Ht - 0.3}" font-family="Arial" font-size="0.35" fill="#555">${esc((J.name || "Artwork") + (J.order ? " · " + J.order : ""))} · ${J.screens.length} screens · print order 1 → ${J.screens.length}${J.screens.some(s => s.under) ? " (flash after underbase)" : ""}</text>
</svg>`;
}
// small ZIP writer (stored, no compression) so all films download as one file
function zip(files) {
  const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : f.data, c = crc(data);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(h.buffer), nm, data);
    const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint32(16, c, true); e.setUint32(20, data.length, true); e.setUint32(24, data.length, true); e.setUint16(28, nm.length, true); e.setUint32(42, off, true);
    cen.push(new Uint8Array(e.buffer), nm); off += 30 + nm.length + data.length;
  }
  const cs = cen.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(end.buffer)], { type: "application/zip" });
}
const slug = s => (s || "artwork").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
function vZip() {
  const J = VN.job, n = J.screens.length, b = slug(J.name);
  const files = [{ name: `${b}-00-proof.svg`, data: proofSVG(J) }].concat(J.screens.map(s => ({ name: `${b}-${String(s.no).padStart(2, "0")}-${slug(s.name)}.svg`, data: filmSVG(J, s, n) })));
  files.push({ name: `${b}-README.txt`, data: readme(J) });
  dsDownload(`${b}-separations.zip`, zip(files));
}
function readme(J) {
  return `${J.name || "Artwork"}${J.order ? " – " + J.order : ""}\nPrint size: ${J.wcm} × ${(J.wcm * J.H / J.W).toFixed(2)} cm · Garment colour ${J.garment}\n\nSCREENS IN PRINT ORDER\n` +
    J.screens.map(s => `${s.no}. ${s.name} ${s.hex.toUpperCase()} – mesh ${s.mesh}${s.under ? " – FLASH after this screen" : ""}`).join("\n") +
    `\n\nFILES\n00-proof.svg = colour proof with chips and size (send to buyer / keep with the job order)\n01… = film positives, solid black on white, one per screen, same size and same registration marks on every film.\n\nOPENING SCREENS\n- Print each film at 100% (no "fit to page") on transparent film, toner as dark as possible.\n- Expose emulsion side to the film, right-reading. Line up the crosshairs on every screen before the run.\n- Underbase and light colours first, darkest and black last. Flash-cure the white underbase before the colours.\n- Halftone films: print at 100% with no extra screening in the printer/RIP – the dots are already in the file. Expose a little shorter than solids so small dots hold.\n- Mesh: 110–156 for white / underbase, 156–180 for solid colours, 200–230 for fine lines and detail.\n- Open all .svg files in Illustrator or CorelDRAW – they are vectors and can be scaled or edited.`;
}
function vPrint() {
  const J = VN.job, n = J.screens.length;
  $("#ov").innerHTML = `<div class="np btns" style="margin:0 0 10px"><button class="pri" onclick="window.print()">Print / save as PDF</button><button onclick="$('#ov').hidden=true">Close</button></div><div class="np mu">Print at 100% (actual size), one film per page.</div>` +
    [proofSVG(J)].concat(J.screens.map(s => filmSVG(J, s, n))).map(x => `<div style="page-break-after:always;margin:10px 0">${x.replace(/^<\?xml[^>]*>/, "").replace(/width="[\d.]+cm" height="[\d.]+cm"/, 'style="width:100%;height:auto"')}</div>`).join("");
  $("#ov").hidden = false; $("#ov").scrollTop = 0;
}

// ---------- remembering jobs ----------
function vLog(J) {
  S.van = S.van || [];
  let r = S.van.find(x => x.id === J.id);
  if (!r) { r = { id: J.id, in: today() }; S.van.unshift(r); }
  Object.assign(r, { done: today(), name: J.name, order: J.order, wcm: J.wcm, garment: J.garment, colors: J.screens.map(s => ({ n: s.name, h: s.hex, u: !!s.under })) });
  try { const c = document.createElement("canvas"), sv = proofSVG(J), im = new Image(); im.onload = () => { const k = 240 / Math.max(im.width, im.height); c.width = im.width * k; c.height = im.height * k; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); r.thumb = c.toDataURL("image/jpeg", 0.7); save(); render(); }; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(sv); } catch (e) { }
  save();
}

// ---------- screen ----------
async function vFile(f) {
  if (!f) return;
  const g = i => (document.getElementById(i) || {}).value, opts = vOpts();
  VN.job = { id: String(Date.now()), name: g("vn_n") || f.name.replace(/\.[^.]+$/, ""), order: g("vn_o") || "", wcm: +g("vn_w") || 30, garment: g("vn_g") || "#ffffff", showGarment: true, file: f.name, ran: opts };
  if (g("vn_u") === "auto") opts.under = rgb2lab(...unhex(VN.job.garment))[0] < 55;
  VN.msg = "Opening " + f.name + "…"; VN.busy = true; render();
  try { VN.job.src = await vLoad(f); } catch (e) { VN.busy = false; VN.msg = "Could not open the file: " + e.message; VN.job = null; render(); return; }
  vRun(opts);
}
function vOpts() {
  const g = i => document.getElementById(i), J = VN.job || {}, gl = rgb2lab(...unhex(J.garment || "#ffffff"))[0];
  return { k: +(g("vn_k") || {}).value || 0, detail: (g("vn_d") || {}).value || "normal", dropBg: g("vn_bg") ? g("vn_bg").checked : true, bgTol: 14, lpi: +(g("vn_h") || {}).value || 0, under: g("vn_u") ? (g("vn_u").value === "auto" ? gl < 55 : g("vn_u").value === "yes") : gl < 55 };
}
function vSet(k, v) { if (!VN.job) return; VN.job[k] = v; render(); }
function vScr(i, k, v) { const s = VN.job.screens[i]; if (k === "hex") { s.hex = v; s.rgb = unhex(v); } else s[k] = v; vLog(VN.job); render(); }
function vDel(i) { VN.job.screens.splice(i, 1); VN.job.screens.forEach((s, j) => s.no = j + 1); vLog(VN.job); render(); }
function vMove(i, d) { const a = VN.job.screens, j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; a.forEach((s, k) => s.no = k + 1); render(); }

function deskVan() {
  const J = VN.job, ol = S.orders.filter(o => !isDone(o)).map(o => `<option value="${esc(o.no)}">${esc(o.buyer)} ${esc(o.style)}</option>`).join("");
  let h = `<div class="card"><b>Give Van an artwork</b><div class="mu">JPG, PNG, PDF, AI, PSD, TIFF, SVG, WEBP. Van starts as soon as you pick the file. Set the print width first (cm across the chest, like 33.44).</div>
  <div class="g2"><label>Job / design name<input id="vn_n" value="${esc(J ? J.name : "")}" placeholder="SAY 10 front"></label><label>Order no.<input id="vn_o" list="vn_ol" value="${esc(J ? J.order : "")}"><datalist id="vn_ol">${ol}</datalist></label>
  <label>Print width (cm)<input id="vn_w" type="number" inputmode="decimal" value="${J ? J.wcm : 30}" onchange="vSet('wcm',+this.value||30)"></label><label>Garment colour<input id="vn_g" type="color" value="${J ? J.garment : "#ffffff"}" onchange="vSet('garment',this.value)"></label>
  <label>Number of colours<select id="vn_k">${["Auto", 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12].map(n => `<option value="${n === "Auto" ? 0 : n}" ${J && J.ran && J.ran.k === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
  <label>Detail<select id="vn_d"><option value="normal">Normal</option><option value="high" ${J && J.ran && J.ran.detail === "high" ? "selected" : ""}>Fine lines (slower)</option><option value="low" ${J && J.ran && J.ran.detail === "low" ? "selected" : ""}>Bold / fast</option></select></label>
  <label>White underbase<select id="vn_u"><option value="auto">Auto (dark garment = yes)</option><option value="yes">Yes</option><option value="no">No</option></select></label></div>
  <label>Soft shading / gradients<select id="vn_h"><option value="0">Solid colours only</option>${[35, 45, 55, 65].map(l => `<option value="${l}" ${J && J.ran && J.ran.lpi === l ? "selected" : ""}>Halftone dots – ${l} LPI${l === 45 ? " (most tees)" : l === 35 ? " (bold, easy to print)" : l === 65 ? " (fine, needs 230 mesh)" : ""}</option>`).join("")}</select></label>
  <label class="ck"><input type="checkbox" id="vn_bg" checked> Remove background (paper / garment colour around the art)</label>
  <label style="margin-top:10px"><span class="pri" style="display:block;text-align:center;padding:12px;border-radius:8px;background:var(--ac);color:#fff;font-size:15px">${VN.busy ? "Van is working…" : "Choose artwork file"}</span><input type="file" accept="image/*,application/pdf,.pdf,.ai,.psd,.psb,.tif,.tiff,.svg,.eps,.cdr,.webp,.heic" style="display:none" ${VN.busy ? "disabled" : ""} onchange="vFile(this.files[0])"></label>
  <div id="vn_msg" class="mu" style="margin-top:8px">${esc(VN.msg)}</div>${J && J.src && !VN.busy ? `<button style="margin-top:6px" onclick="vRun(vOpts())">Run again with these settings</button>` : ""}</div>`;
  if (J && J.screens && !VN.busy) {
    const n = J.screens.length;
    h += `<div class="card"><b>Proof – ${n} screen${n > 1 ? "s" : ""}</b><div style="background:#fff;border-radius:8px;margin-top:6px;overflow:hidden"><img style="width:100%;display:block" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(proofSVG(J))}"></div>
    <label class="ck"><input type="checkbox" ${J.showGarment ? "checked" : ""} onchange="vSet('showGarment',this.checked)"> Show on garment colour</label>
    <div class="btns"><button class="pri" onclick="vZip()">Download all films (ZIP of vector SVGs)</button><button onclick="vPrint()">Print films / save as PDF</button></div></div>`;
    h += `<div class="card"><b>Screens in print order</b><div class="mu">Rename a colour, fix its shade, change the order or delete a screen you do not want.</div>` +
      J.screens.map((s, i) => `<div class="st"><img style="width:56px;height:56px;object-fit:contain;background:#fff;border:1px solid var(--bd);border-radius:6px" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(filmSVG(J, s, n))}"><div style="flex:1"><div style="display:flex;gap:6px;align-items:center"><b>${s.no}.</b><input value="${esc(s.name)}" onchange="vScr(${i},'name',this.value)" style="margin:0"><input type="color" value="${s.hex}" onchange="vScr(${i},'hex',this.value)" style="width:44px;padding:2px;margin:0"></div><small>${s.under ? "Underbase – flash after this screen · " : ""}mesh ${s.mesh}</small><div class="btns" style="margin-top:4px"><button onclick="vMove(${i},-1)">Up</button><button onclick="vMove(${i},1)">Down</button><button onclick="dsDownload('${slug(J.name)}-${String(s.no).padStart(2, "0")}-${slug(s.name)}.svg',filmSVG(VN.job,VN.job.screens[${i}],${n}),'image/svg+xml')">Film</button><button class="dg" onclick="vDel(${i})">Delete</button></div></div></div>`).join("") + `</div>`;
  }
  h += `<div class="card"><b>How Van separates</b><div class="mu" style="line-height:1.6">1. Removes the background and finds the ink colours (or uses the number you set).<br>2. Every pixel goes to its nearest ink; specks are cleaned.<br>3. Each ink is traced into vector shapes – one black-on-white film per screen, same size, crosshair registration marks on every film.<br>4. Dark garment: a white underbase is added first (shrunk slightly so it hides under the colours) – flash it before the colours.<br>5. Print order: underbase, light to dark, black last. Mesh guide: 110–156 underbase, 156–180 solids, 200–230 fine detail.<br>6. Halftones: choose an LPI under "Soft shading" and every gradient, glow or watercolour area becomes round dots – bigger dots where the colour is strong, smaller where it fades. Solid areas stay solid. Each colour gets its own dot angle (22.5°, 52.5°…) to avoid moiré. Mesh ≈ LPI × 3.5 to 4.5 (45 LPI → 160–200 mesh). Use 35–45 LPI for cotton tees, 55–65 only on smooth fabric and fine mesh.</div></div>`;
  const L = S.van || [];
  if (L.length) h += `<div class="card"><b>Past separations</b>` + L.slice(0, 20).map(r => `<div class="st">${r.thumb ? `<img src="${r.thumb}" style="width:56px;height:56px;object-fit:contain;background:#fff;border-radius:6px">` : ""}<div style="flex:1"><b>${esc(r.name)}</b> ${esc(r.order || "")}<small>${fmt(parse(r.done))} · ${r.wcm} cm · ${r.colors.length} screens</small><div>${r.colors.map(c => `<span class="chip" style="background:${c.h};color:${rgb2lab(...unhex(c.h))[0] > 60 ? "#000" : "#fff"};border:1px solid #9994">${esc(c.n)}</span>`).join("")}</div></div></div>`).join("") + `</div>`;
  return h;
}

// KRA + tasks for Van
const _kras = kras;
kras = function (r) {
  if (r !== "van") return _kras(r);
  const L = (S.van || []).filter(x => x.done >= MS()), pr = active().filter(o => { const st = stagesOf(o), i = st.indexOf("print"); return i >= 0 && o.done <= i; });
  return [ratio("Separated the same day (this month)", L.filter(x => x.done === x.in).length, L.length, tgt("van", "sameday")),
    ratio("Printing orders with separations ready", pr.filter(o => (S.van || []).some(v => v.order === o.no)).length, pr.length, tgt("van", "linked"))];
};
const _extra = extraTasks;
extraTasks = function () {
  const t = _extra();
  active().forEach(o => { const st = stagesOf(o), i = st.indexOf("print"); if (i >= 0 && i - o.done <= 1 && i >= o.done && !(S.van || []).some(v => v.order === o.no)) t.push([68, `Give Van the artwork for ${o.no} (${o.buyer}) – printing is coming up and there are no separations yet`, go("van"), "van"]); });
  return t;
};
const _deskOf = viewAgent;
viewAgent = function (r) { const h = _deskOf(r); return r === "van" ? h + deskVan() : h; };
render();
