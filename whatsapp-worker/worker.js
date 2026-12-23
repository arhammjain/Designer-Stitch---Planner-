// Designer Stitch – WhatsApp Cloud API relay (Cloudflare Worker, free plan).
// Official Meta API only. Secrets live in Cloudflare (never in the app or on GitHub):
//   WA_TOKEN      permanent system-user token (whatsapp_business_messaging)
//   WA_PHONE_ID   phone number ID from Meta → WhatsApp → API setup
//   APP_SECRET    Meta app secret (to check that webhooks really come from Meta)
//   VERIFY_TOKEN  any word you choose; typed again in Meta's webhook setup
//   APP_KEY       long random password; typed once in the Planner app (Settings → WhatsApp)
// Optional variable: GREETING – auto-reply sent once to every new contact.
// KV namespace binding: INBOX
const GRAPH = "https://graph.facebook.com/v21.0";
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
export default {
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
    if (u.pathname === "/ping") return json({ ok: true, phone: !!env.WA_PHONE_ID, token: !!env.WA_TOKEN, kv: !!env.INBOX });
    return json({ error: "not found" }, 404);
  }
};
