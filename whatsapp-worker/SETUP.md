# WhatsApp for Designer Stitch Planner – official Meta Cloud API, free relay

What you get once this is done:
- Every new WhatsApp message to the business number lands in the app (Sales → WhatsApp inbox); new numbers become leads automatically, with a phone notification.
- Jordan / Trisha reply from inside the app (free within 24 h of the client's last message).
- Order updates go to clients automatically at every stage and dispatch.
- A welcome auto-reply goes to every new contact.

Cost: Meta charges nothing for replies within 24 h of a client's message. Order updates outside that window use the approved "order_update" template, charged by Meta per message (a few paise each in India – see Meta's current pricing). Cloudflare free plan: ₹0.

Safety: official Meta API only (no WhatsApp Web bots, no ban risk). Your Meta token stays inside Cloudflare as a secret – never in the app or on GitHub. Webhooks are checked against your Meta app secret; the app needs its own key to read or send.

## Which number?
WhatsApp normally lets one number work in either the WhatsApp Business app or the API. Simplest: a new SIM / number just for the API ("Designer Stitch Orders"), keep the current number in the app. If Meta offers "use your existing WhatsApp Business app number" during setup, you can choose that instead.

## A. Meta (about 20 minutes, on a computer)
Open these in Chrome on a laptop (or Chrome on the phone with ⋮ → Desktop site), logged in to the Facebook account that runs your business page. Links opened inside WhatsApp / Instagram often fail – copy them into Chrome instead.

1. [business.facebook.com](https://business.facebook.com/overview) → create a Business portfolio "Designer Stitch" (if you don't have one).
2. [developers.facebook.com/apps](https://developers.facebook.com/apps) → My Apps → Create app → choose the WhatsApp / "Connect with customers through WhatsApp" use case → link the Designer Stitch portfolio.
3. In the app: WhatsApp → API Setup → Add phone number → verify it by SMS/call. Note the **Phone number ID**.
4. Business settings → Security center → Start verification (GST certificate). Needed for your display name and higher limits.
5. [Business settings → Users → System users](https://business.facebook.com/settings/system-users) → Add (Admin) → Assign assets: your app (full control) and your WhatsApp account (full control) → Generate new token → expiry "Never" → permissions `whatsapp_business_messaging` and `whatsapp_business_management`. Copy the **token** (keep it private).
6. App settings → Basic → **App secret** → Show → copy.
7. [WhatsApp Manager](https://business.facebook.com/wa/manage/home/) → Message templates → Create: category **Utility**, name `order_update`, language English, body:
   `Hi {{1}}, update on your order {{2}}: {{3}} – Team Designer Stitch`

## B. Cloudflare (5 minutes) – Jarvis deploys the relay for you
1. Sign up free at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. My Profile → API Tokens → Create token → template **Edit Cloudflare Workers** → Continue → Create token. Give it to Jarvis through the secure form he opens (never paste it in chat).
3. Jarvis then creates the storage, deploys the relay (it needs a build step, so it can't be pasted in the dashboard) and sets the daily 7:30 schedule.
4. You paste these **secrets** yourself (Workers & Pages → ds-whatsapp → Settings → Variables and Secrets → Add → type Secret), so Jarvis never sees them:
   - `WA_TOKEN` = Meta token (A5) · `WA_PHONE_ID` = phone number ID (A3) · `APP_SECRET` = Meta app secret (A6)
   - `VERIFY_TOKEN` = any word you make up · `APP_KEY` = a long random password (you'll type it once in the app)
   - `ANTHROPIC_API_KEY` = Claude API key for the agent brains – create at platform.claude.com → API keys (add some prepaid credit; the whole team costs roughly ₹50–80 a day)
   - optional: `IG_TOKEN` + `IG_USER_ID` (Instagram for David – the same Meta token works if the Instagram account is added to the system user), `OWNER_PHONE` (your WhatsApp number for the 7:30 morning plan), `GREETING` (welcome auto-reply)

## C. Connect Meta to the relay
App dashboard → WhatsApp → Configuration → Webhook → Edit:
- Callback URL: `https://ds-whatsapp.<your-subdomain>.workers.dev/webhook`
- Verify token: the same word as `VERIFY_TOKEN` → Verify and save → under Webhook fields, **Subscribe** to `messages`.

## D. In the Planner app (each phone)
Settings → WhatsApp – automatic → Relay address `https://ds-whatsapp.<your-subdomain>.workers.dev`, App key = `APP_KEY` → Test connection → Allow lead notifications.
