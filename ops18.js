// Round 19: always-visible sync status at the top (synced X min ago / not synced – tap to retry).
function syncBadge() {
  const c = syncCfg(), el = document.getElementById("today"); if (!el || !c.on) return;
  const ago = c.at ? Math.round((Date.now() - c.at) / 60000) : null, bad = !!syncMsg || ago === null || ago > 10;
  const txt = syncMsg ? `⚠️ Not synced: ${esc(syncMsg)} – tap to retry` : ago === null ? "⚠️ Not synced yet – tap to sync" : ago > 10 ? `⚠️ Last synced ${ago < 120 ? ago + " min" : Math.round(ago / 60) + " h"} ago – tap to sync` : `🔄 Synced ${ago < 1 ? "just now" : ago + " min ago"}`;
  el.insertAdjacentHTML("beforeend", ` · <a href="#" style="color:${bad ? "var(--rd)" : "var(--gn)"};font-weight:600;text-decoration:none" onclick="syncMsg='';syncNow().then(render);this.textContent='🔄 Syncing…';return false">${txt}</a>`);
}
const _r18 = render;
render = function () { _r18(); try { syncBadge(); } catch (e) { } };
setInterval(() => { if (!document.hidden) { const el = document.getElementById("today"); if (el && syncCfg().on) { render(); } } }, 120000);
render();
