// Draws the win picture (1024 x 512 JPG) for a notification, with headless Chromium (Playwright).
import { readFileSync } from 'node:fs';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function cardHtml(w) {
  const logo = 'data:image/png;base64,' + readFileSync(new URL('./win-logo.png', import.meta.url)).toString('base64');
  const t = w.ticket || '';
  const head = t.slice(0, -4).replace(/^([A-Z]{2})/, '$1 ');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@600;700;800&family=Inter:wght@500;600;700&display=swap');
*{box-sizing:border-box;margin:0}body{width:1024px;height:512px;font-family:Inter,'DejaVu Sans',sans-serif}
.c{width:1024px;height:512px;background:linear-gradient(135deg,#0E3A7A,#1A8CFF);color:#fff;padding:34px 44px;position:relative;overflow:hidden}
.c:before{content:'';position:absolute;right:-120px;top:-120px;width:420px;height:420px;border-radius:50%;background:rgba(255,255,255,.07)}
.top{display:flex;align-items:center;gap:14px}.top img{width:58px;height:58px;border-radius:14px}
.br b{font-family:Poppins;font-size:30px;letter-spacing:1px}.br small{display:block;font-size:13px;opacity:.85;letter-spacing:2px}
.win{position:absolute;right:44px;top:36px;background:#FFC83D;color:#1b1b1b;font-family:Poppins;font-weight:800;font-size:26px;padding:10px 22px;border-radius:40px}
.g{margin-top:30px;font-family:Poppins;font-size:30px;font-weight:700}.g span{color:#FFD86B}.d{opacity:.85;font-size:17px;margin-top:2px}
.fp{margin-top:24px;display:flex;align-items:center;gap:18px}.fp small{font-size:15px;opacity:.85;text-transform:uppercase;letter-spacing:1.5px}
.fp strong{font-family:Poppins;font-size:58px;letter-spacing:3px}.fp em{font-style:normal;background:#fff;color:#0E3A7A;border-radius:12px;padding:0 10px;margin-left:6px}
.hits{margin-top:26px;display:flex;gap:12px;flex-wrap:wrap}
.h{background:rgba(255,255,255,.14);border:2px solid rgba(255,255,255,.35);border-radius:16px;padding:11px 16px;font-size:21px;font-weight:600}
.h b{display:inline-block;min-width:52px;text-align:center;border:3px solid #FFC83D;border-radius:30px;padding:0 8px;margin-left:8px;font-family:Poppins}
.ft{position:absolute;left:44px;bottom:20px;font-size:13px;opacity:.75}
</style></head><body><div class="c">
<div class="top"><img src="${logo}"><div class="br"><b>MALABAR</b><small>RESULTS · ANALYSIS · PREDICTIONS</small></div></div>
<div class="win">🎉 WIN</div>
<div class="g">${esc(w.name)} <span>${esc(w.code)}</span></div><div class="d">${esc(w.when)} · predictions checked with the full result</div>
<div class="fp"><small>1st Prize</small><strong>${esc(head)}<em>${esc(t.slice(-4))}</em></strong></div>
<div class="hits">${w.chips.map(([l, v]) => `<div class="h">${esc(l)}<b>${esc(v)}</b></div>`).join('')}</div>
<div class="ft">For entertainment only · verify with the official result</div>
</div></body></html>`;
}
export async function renderCard(w, out) {
  const { chromium } = await import('playwright');
  const b = await chromium.launch();
  try {
    const pg = await b.newPage({ viewport: { width: 1024, height: 512 } });
    await pg.setContent(cardHtml(w), { waitUntil: 'networkidle' }).catch(() => {});
    await pg.waitForTimeout(500);
    await pg.screenshot({ path: out, type: 'jpeg', quality: 88 });
  } finally { await b.close(); }
  return out;
}
