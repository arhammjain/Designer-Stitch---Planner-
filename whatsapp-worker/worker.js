// Designer Stitch – WhatsApp Cloud API relay (Cloudflare Worker, free plan).
// Official Meta API only. Secrets live in Cloudflare (never in the app or on GitHub):
//   WA_TOKEN      permanent system-user token (whatsapp_business_messaging)
//   WA_PHONE_ID   phone number ID from Meta → WhatsApp → API setup
//   APP_SECRET    Meta app secret (to check that webhooks really come from Meta)
//   VERIFY_TOKEN  any word you choose; typed again in Meta's webhook setup
//   APP_KEY       long random password; typed once in the Planner app (Settings → WhatsApp)
// Optional variable: GREETING – auto-reply sent once to every new contact.
// KV namespace binding: INBOX
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
const GRAPH = "https://graph.facebook.com/v21.0";
// ---------- agent brains (Claude) ----------
// Extra secrets: ANTHROPIC_API_KEY (Claude), IG_TOKEN + IG_USER_ID (Instagram, optional), OWNER_PHONE (morning WhatsApp, optional)
const MODEL = "claude-opus-5-6";
const Brain = z.object({
  summary: z.string().describe("2-3 sentences: how this desk is doing today and the one thing that matters most"),
  today: z.array(z.object({ task: z.string(), why: z.string(), urgent: z.boolean() })).describe("3-8 concrete actions for today, most important first"),
  drafts: z.array(z.object({ to: z.string(), channel: z.string(), text: z.string() })).describe("ready-to-send messages (WhatsApp / Instagram / email), written in the voice of the business; empty if none needed"),
  ideas: z.array(z.string()).describe("ideas to grow sales / improve this desk; for marketing: reel and post ideas with hook, shots and caption"),
  risks: z.array(z.string()).describe("things that will go wrong soon if nobody acts"),
  problems: z.array(z.object({ problem: z.string(), evidence: z.string(), fix: z.string(), impact: z.string() })).describe("problems you found in the data that nobody has asked about: what is wrong, the numbers that show it, the fix, and what it is worth (rupees, days or pieces). Empty if none"),
  improvements: z.array(z.string()).describe("concrete ways to make the factory or this desk faster, cheaper or more reliable, each with the expected gain"),
  leads: z.array(z.object({ name: z.string(), why: z.string(), angle: z.string() })).describe("SALES ONLY: people/segments to approach, taken from the client book, samples with no bulk order, quiet clients and open leads in the snapshot. Never invent a company, person or phone number; name only clients that appear in the data, or describe a segment. Empty for other desks")
});
const SYS = `You are one member of the team at Designer Stitch, a garment manufacturing and screen-printing unit in Noida, India, that makes streetwear (tees, hoodies, joggers, co-ords) for D2C clothing brands: cut & sew, screen printing (puff, HD, discharge), embroidery via vendors, washes.
You get your job description and a snapshot of the business from the factory app. Think like a sharp, proactive employee who owns the outcome: find what is late, at risk or being missed, and decide what to do today. Be specific – name orders (JO-/SO- numbers), clients, amounts and dates from the data. You are measured on the same KRAs as a human in your role and you are expected to think like the best full-time employee the owner could hire: every day look for problems nobody has noticed, propose fixes, and look for ways to make the unit more efficient and effective. The snapshot includes analystFindings – problems a rule-based checker already found; confirm, go deeper, and add what it missed. Never invent numbers that are not in the data; if data is missing, say what should be recorded.
Write for a busy Indian factory owner: short, plain English, rupees in Indian format. Vendor names must appear only as their codes (FB-01, PR-02 …) – never real vendor names. Messages to clients are polite, warm and brief, signed "Team Designer Stitch".`;
async function think(env, job) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const req = { model: MODEL, max_tokens: 16000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config: { effort: "medium", format: betaZodOutputFormat(Brain) },
    system: [{ type: "text", text: SYS, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: `YOU: ${job.name} – ${job.title}\nYOUR JOB: ${job.job}\n\nAPP SNAPSHOT (${new Date().toISOString().slice(0, 10)}):\n${JSON.stringify(job.data)}${job.ask ? "\n\nTHE OWNER ASKS: " + job.ask : ""}` }] };
  for (let i = 0; i < 2; i++) {
    let r; try { r = await client.beta.messages.parse(req); } catch (e) { if (e instanceof SyntaxError && i === 0) continue; throw e; }
    if (r.stop_reason === "end_turn" && r.parsed_output) return { ...r.parsed_output, at: Date.now() };
    if (r.stop_reason === "refusal") throw new Error("Claude declined this request");
    if (r.stop_reason !== "schema_enforcement_failed") throw new Error("no usable answer: " + r.stop_reason);
  }
  throw new Error("no usable answer");
}
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type,x-app-key", "Access-Control-Allow-Methods": "GET,POST,OPTIONS" };
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { "content-type": "application/json", ...cors } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
async function sigOk(env, raw, sig) {
  if (!sig || !env.APP_SECRET) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.APP_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = "sha256=" + hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(raw)));
  if (mac.length !== sig.length) return false; let d = 0; for (let i = 0; i < mac.length; i++) d |= mac.charCodeAt(i) ^ sig.charCodeAt(i); return d === 0;
}
async function graphSend(env, body) {
  const r = await fetch(`${GRAPH}/${env.WA_PHONE_ID}/messages`, { method: "POST", headers: { Authorization: `Bearer ${env.WA_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", ...body }) });
  return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
}
const getList = async env => JSON.parse((await env.INBOX.get("msgs")) || "[]");
async function morning(env) { // every agent thinks once a day, even if nobody opens the app
  const d = JSON.parse((await env.INBOX.get("digest")) || "null"); if (!d || !env.ANTHROPIC_API_KEY) return;
  const lines = [];
  for (const job of d.jobs) { try { const out = await think(env, job); await env.INBOX.put("brain:" + job.role, JSON.stringify(out)); lines.push(`*${job.name}*: ${out.summary}`); } catch (e) { lines.push(`*${job.name}*: could not think (${e.message})`); } }
  if (env.OWNER_PHONE && env.WA_TOKEN && lines.length) await graphSend(env, { to: env.OWNER_PHONE, type: "text", text: { body: "Good morning ☀️ – your team's plan for today:\n\n" + lines.join("\n\n") } });
}
export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(morning(env)); },
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    // 1. Meta webhook verification
    if (u.pathname === "/webhook" && req.method === "GET") {
      return u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === env.VERIFY_TOKEN ? new Response(u.searchParams.get("hub.challenge")) : new Response("no", { status: 403 });
    }
    // 2. Incoming messages from Meta
    if (u.pathname === "/webhook" && req.method === "POST") {
      const raw = await req.text();
      if (!(await sigOk(env, raw, req.headers.get("x-hub-signature-256")))) return new Response("bad signature", { status: 401 });
      const b = JSON.parse(raw), list = await getList(env), add = [];
      for (const e of b.entry || []) for (const c of e.changes || []) {
        const v = c.value || {}, names = Object.fromEntries((v.contacts || []).map(x => [x.wa_id, (x.profile || {}).name || ""]));
        for (const m of v.messages || []) {
          const text = m.text ? m.text.body : m.button ? m.button.text : m.interactive ? JSON.stringify(m.interactive) : `[${m.type}]`;
          add.push({ id: m.id, from: m.from, name: names[m.from] || "", t: +m.timestamp * 1000, text, type: m.type });
          const seen = await env.INBOX.get("c:" + m.from);
          await env.INBOX.put("c:" + m.from, String(Date.now()));
          if (!seen && env.GREETING) await graphSend(env, { to: m.from, type: "text", text: { body: env.GREETING } });
        }
      }
      if (add.length) await env.INBOX.put("msgs", JSON.stringify(list.concat(add).slice(-800)));
      return new Response("ok");
    }
    // everything below is for the Planner app only
    if (req.headers.get("x-app-key") !== env.APP_KEY || !env.APP_KEY) return json({ error: "wrong app key" }, 401);
    if (u.pathname === "/inbox") { const since = +u.searchParams.get("since") || 0; return json((await getList(env)).filter(m => m.t > since)); }
    if (u.pathname === "/send" && req.method === "POST") {
      const { to, text, template, lang, params } = await req.json(), num = String(to || "").replace(/\D/g, "").replace(/^(\d{10})$/, "91$1");
      if (!num) return json({ error: "no number" }, 400);
      const last = +(await env.INBOX.get("c:" + num)) || 0, open = Date.now() - last < 23.5 * 3600e3;
      let r;
      if (text && (open || !template)) r = await graphSend(env, { to: num, type: "text", text: { body: text } });
      else if (template) r = await graphSend(env, { to: num, type: "template", template: { name: template, language: { code: lang || "en" }, components: params && params.length ? [{ type: "body", parameters: params.map(p => ({ type: "text", text: String(p) })) }] : [] } });
      else return json({ error: "outside 24h window – a template is needed" }, 400);
      if (r.ok) { const list = await getList(env); list.push({ id: (r.data.messages || [{}])[0].id, to: num, t: Date.now(), text: text || `[template ${template}] ${(params || []).join(" | ")}`, out: 1 }); await env.INBOX.put("msgs", JSON.stringify(list.slice(-800))); }
      return json({ ok: r.ok, window: open, meta: r.data }, r.ok ? 200 : 502);
    }
    // encrypted app data for phone ↔ desktop sync (the relay never sees the team password)
    if (u.pathname === "/state" && req.method === "GET") { const st = await env.INBOX.get("state"); return json(st ? JSON.parse(st) : { v: 0 }); }
    if (u.pathname === "/state" && req.method === "PUT") {
      const b = await req.json(), cur = JSON.parse((await env.INBOX.get("state")) || '{"v":0}');
      if ((b.prev || 0) !== (cur.v || 0)) return json({ error: "changed on another device", v: cur.v }, 409);
      if (!b.ct || !b.iv) return json({ error: "nothing to save" }, 400);
      const rec = { v: (cur.v || 0) + 1, t: b.t || Date.now(), iv: b.iv, ct: b.ct, salt: b.salt || cur.salt };
      await env.INBOX.put("state", JSON.stringify(rec)); return json({ ok: true, v: rec.v });
    }
    if (u.pathname === "/brain" && req.method === "POST") { if (!env.ANTHROPIC_API_KEY) return json({ error: "no Claude key on the relay" }, 400); const job = await req.json(); try { const out = await think(env, job); await env.INBOX.put("brain:" + job.role, JSON.stringify(out)); return json(out); } catch (e) { return json({ error: e.message }, 502); } }
    if (u.pathname === "/brains") { const roles = JSON.parse((await env.INBOX.get("roles")) || "[]"), out = {}; for (const r of roles) { const v = await env.INBOX.get("brain:" + r); if (v) out[r] = JSON.parse(v); } return json(out); }
    if (u.pathname === "/digest" && req.method === "POST") { const d = await req.json(); await env.INBOX.put("digest", JSON.stringify(d)); await env.INBOX.put("roles", JSON.stringify(d.jobs.map(j => j.role))); return json({ ok: true }); }
    if (u.pathname === "/ig") {
      if (!env.IG_TOKEN || !env.IG_USER_ID) return json({ error: "Instagram not connected on the relay" }, 400);
      const f = "caption,media_type,like_count,comments_count,timestamp,permalink,thumbnail_url,media_url";
      const [me, media] = await Promise.all([fetch(`${GRAPH}/${env.IG_USER_ID}?fields=username,followers_count,media_count&access_token=${env.IG_TOKEN}`).then(r => r.json()), fetch(`${GRAPH}/${env.IG_USER_ID}/media?fields=${f}&limit=30&access_token=${env.IG_TOKEN}`).then(r => r.json())]);
      return json({ me, media: media.data || [], error: (me.error || media.error || {}).message });
    }
    if (u.pathname === "/ping") return json({ ok: true, phone: !!env.WA_PHONE_ID, token: !!env.WA_TOKEN, kv: !!env.INBOX });
    return json({ error: "not found" }, 404);
  }
};
