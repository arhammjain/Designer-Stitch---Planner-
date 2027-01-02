// Designer Stitch – agent brains on Google Gemini (free tier). One file, no build step: paste into a Cloudflare Worker.
// Secrets (Workers → Settings → Variables and secrets, type "Secret"): GEMINI_API_KEY, APP_KEY
// KV namespace binding named INBOX.  Optional variable: GEMINI_MODEL (default gemini-2.5-flash)
const SYS = `You are one member of the team at Designer Stitch, a garment manufacturing and screen-printing unit in Noida, India, that makes streetwear (tees, hoodies, joggers, co-ords) for D2C clothing brands: cut & sew, screen printing (puff, HD, discharge), embroidery via vendors, washes.
You get your job description and a snapshot of the business from the factory app. Think like a sharp, proactive employee who owns the outcome: find what is late, at risk or being missed, and decide what to do today. Be specific – name orders (JO-/SO- numbers), clients, amounts and dates from the data. You are measured on the same KRAs as a human in your role and you are expected to think like the best full-time employee the owner could hire: every day look for problems nobody has noticed, propose fixes, and look for ways to make the unit more efficient and effective. The snapshot includes analystFindings – problems a rule-based checker already found; confirm, go deeper, and add what it missed. Never invent numbers that are not in the data; if data is missing, say what should be recorded.
Write for a busy Indian factory owner: short, plain English, rupees in Indian format. Vendor names must appear only as their codes (FB-01, PR-02 …) – never real vendor names. Messages to clients are polite, warm and brief, signed "Team Designer Stitch".`;
const str = d => ({ type: "STRING", description: d });
const arr = (items, d) => ({ type: "ARRAY", items, description: d });
const obj = (props) => ({ type: "OBJECT", properties: props, required: Object.keys(props) });
const SCHEMA = obj({
  summary: str("2-3 sentences: how this desk is doing today and the one thing that matters most"),
  today: arr(obj({ task: str(""), why: str(""), urgent: { type: "BOOLEAN" } }), "3-8 concrete actions for today, most important first"),
  drafts: arr(obj({ to: str(""), channel: str("WhatsApp / Instagram / email"), text: str("") }), "ready-to-send messages in the voice of the business; empty if none"),
  ideas: arr(str(""), "ideas to grow sales / improve this desk"),
  risks: arr(str(""), "things that will go wrong soon if nobody acts"),
  problems: arr(obj({ problem: str(""), evidence: str(""), fix: str(""), impact: str("") }), "problems found in the data that nobody asked about; empty if none"),
  improvements: arr(str(""), "concrete ways to make the factory or this desk faster, cheaper or more reliable, each with the expected gain"),
  leads: arr(obj({ name: str(""), why: str(""), angle: str("") }), "SALES ONLY: people or segments to approach, from the client book, quiet clients and open leads in the snapshot. Never invent a company, person or phone number. Empty for other desks")
});
async function think(env, job) {
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const body = { systemInstruction: { parts: [{ text: SYS }] },
    contents: [{ role: "user", parts: [{ text: `YOU: ${job.name} – ${job.title}\nYOUR JOB: ${job.job}\n\nAPP SNAPSHOT (${new Date().toISOString().slice(0, 10)}):\n${JSON.stringify(job.data)}${job.ask ? "\n\nTHE OWNER ASKS: " + job.ask : ""}` }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.6 } };
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || "Gemini error " + r.status);
  const t = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts.map(p => p.text || "").join("");
  if (!t) throw new Error("Gemini gave no answer");
  return { ...JSON.parse(t), at: Date.now() };
}
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type,x-app-key", "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS" };
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { "content-type": "application/json", ...cors } });
async function morning(env) {
  const d = JSON.parse((await env.INBOX.get("digest")) || "null"); if (!d || !env.GEMINI_API_KEY) return;
  for (const job of d.jobs) { try { const out = await think(env, job); await env.INBOX.put("brain:" + job.role, JSON.stringify(out)); } catch (e) { } await new Promise(s => setTimeout(s, 6500)); } // free tier allows only a few requests a minute
}
export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(morning(env)); },
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (u.pathname === "/") return new Response("Designer Stitch brains are running.");
    if (!env.APP_KEY || req.headers.get("x-app-key") !== env.APP_KEY) return json({ error: "wrong app key" }, 401);
    if (u.pathname === "/state" && req.method === "GET") { const st = await env.INBOX.get("state"); return json(st ? JSON.parse(st) : { v: 0 }); }
    if (u.pathname === "/state" && req.method === "PUT") {
      const b = await req.json(), cur = JSON.parse((await env.INBOX.get("state")) || '{"v":0}');
      if ((b.prev || 0) !== (cur.v || 0)) return json({ error: "changed on another device", v: cur.v }, 409);
      if (!b.ct || !b.iv) return json({ error: "nothing to save" }, 400);
      const rec = { v: (cur.v || 0) + 1, t: b.t || Date.now(), iv: b.iv, ct: b.ct, salt: b.salt || cur.salt };
      await env.INBOX.put("state", JSON.stringify(rec)); return json({ ok: true, v: rec.v });
    }
    if (u.pathname === "/brain" && req.method === "POST") { if (!env.GEMINI_API_KEY) return json({ error: "no Gemini key on the relay" }, 400); const job = await req.json(); try { const out = await think(env, job); await env.INBOX.put("brain:" + job.role, JSON.stringify(out)); return json(out); } catch (e) { return json({ error: e.message }, 502); } }
    if (u.pathname === "/brains") { const roles = JSON.parse((await env.INBOX.get("roles")) || "[]"), out = {}; for (const r of roles) { const v = await env.INBOX.get("brain:" + r); if (v) out[r] = JSON.parse(v); } return json(out); }
    if (u.pathname === "/digest" && req.method === "POST") { const d = await req.json(); await env.INBOX.put("digest", JSON.stringify(d)); await env.INBOX.put("roles", JSON.stringify(d.jobs.map(j => j.role))); return json({ ok: true }); }
    return json({ error: "not found" }, 404);
  }
};
