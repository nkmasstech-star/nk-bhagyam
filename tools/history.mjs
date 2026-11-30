// Downloads past results into data/history.json (runs on GitHub Actions; the sites can't be reached from elsewhere).
// Source: keralalotteriesresults.in (the same site the app reads live). Uses the app's own parser, so data looks the same.
// Usage: node tools/history.mjs [days=183] [mode=full|daily]
import { parseHTML } from 'linkedom';
import fs from 'node:fs';

globalThis.window = globalThis;
globalThis.DOMParser = class { parseFromString(html) { return parseHTML(html).document; } };
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.dispatchEvent = () => {}; globalThis.addEventListener = () => {};
const { parseMain, parseDrawList } = await import('../src/data/results.js');

const DAYS = +(process.argv[2] || 183);
const MODE = process.argv[3] || 'full';
const BASE = 'https://www.keralalotteriesresults.in';
const OUT = 'data/history.json';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' };
async function get(url, tries = 3) {
  if (tries === 1) { try { const r = await fetch(url, { headers: UA }); return r.ok ? await r.text() : null; } catch (e) { return null; } }
  for (let i = 0; i < tries + 1; i += 1) {
    let wait = 1500 * (i + 1);
    try { const r = await fetch(url, { headers: UA }); if (r.ok) return await r.text(); console.log('HTTP', r.status, url); if (r.status === 429) wait = 30000 * (i + 1); } catch (e) { console.log('ERR', e.message, url); }
    await sleep(wait);
  }
  return null;
}
const iso = (dmy) => dmy.split('-').reverse().join('');
const ist = new Date(Date.now() + 330 * 6e4);
const from = new Date(ist.getTime() - DAYS * 864e5);
const fromKey = `${from.getUTCFullYear()}${String(from.getUTCMonth() + 1).padStart(2, '0')}${String(from.getUTCDate()).padStart(2, '0')}`;

// 1) collect result post links: home page + month archive pages + blogger feed
const links = new Map();
const add = (list) => list.forEach((d) => { if (iso(d.date) >= fromKey && !links.has(d.date)) links.set(d.date, d); });
const home = await get(BASE + '/'); if (home) add(parseDrawList(home));
console.log('home links:', links.size);
if (MODE !== 'full') {
  // daily: this month's archive page + newest feed entries
  const ym = `${ist.getUTCFullYear()}/${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
  const html = await get(`${BASE}/${ym}/`); if (html) add(parseDrawList(html));
  const j = await get(`${BASE}/feeds/posts/summary?alt=json&max-results=40`);
  try { const entries = JSON.parse(j).feed.entry || []; add(parseDrawList(`<table>${entries.map((e) => (e.link || []).filter((l) => l.rel === 'alternate').map((l) => `<a href="${l.href}">${(e.title && e.title.$t) || ''}</a>`).join('')).join('')}</table>`)); } catch (e) { /* ignore */ }
  console.log('daily links:', links.size);
}
if (MODE === 'full') {
  for (let m = 0; m <= Math.ceil(DAYS / 30) + 1; m += 1) {
    const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - m, 1));
    const ym = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const html = await get(`${BASE}/${ym}/`); if (html) add(parseDrawList(html));
    // blogger month archive may page: follow "older posts" links a few times
    let next = html && (html.match(/href=['"]([^'"]*updated-max=[^'"]+)['"]/) || [])[1];
    for (let k = 0; next && k < 6; k += 1) { const h2 = await get(next.replace(/&amp;/g, '&')); if (!h2) break; add(parseDrawList(h2)); next = (h2.match(/href=['"]([^'"]*updated-max=[^'"]+)['"]/) || [])[1]; }
    console.log('after', ym, 'links:', links.size);
    await sleep(400);
  }
  for (let start = 1; start < 2000; start += 150) {
    const j = await get(`${BASE}/feeds/posts/summary?alt=json&max-results=150&start-index=${start}`);
    if (!j) break;
    let feed; try { feed = JSON.parse(j).feed; } catch (e) { break; }
    const entries = feed.entry || []; if (!entries.length) break;
    const html = entries.map((e) => (e.link || []).filter((l) => l.rel === 'alternate').map((l) => `<a href="${l.href}">${(e.title && e.title.$t) || ''}</a>`).join('')).join('');
    add(parseDrawList(`<table>${html}</table>`));
    const oldest = entries[entries.length - 1].published && entries[entries.length - 1].published.$t;
    console.log('feed', start, 'links:', links.size, 'oldest', oldest);
    if (oldest && oldest.slice(0, 10).replace(/-/g, '') < fromKey) break;
  }
}

// 2) fetch each post and parse it (skip days already complete in the saved file)
let old = []; try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) { old = []; }
const byDate = new Map(old.map((x) => [x.date, x]));
const todayDmy = `${String(ist.getUTCDate()).padStart(2, '0')}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${ist.getUTCFullYear()}`;
let got = 0; let bad = 0;
for (const d of [...links.values()].sort((a, b) => (iso(a.date) < iso(b.date) ? 1 : -1))) {
  const have = byDate.get(d.date);
  if (have && have.complete && d.date !== todayDmy) continue;
  const html = await get(d.link); if (!html) { bad += 1; continue; }
  const r = parseMain(html);
  if (!r.first || !r.complete) { console.log('not complete yet', d.date, d.code); bad += 1; continue; }
  delete r.source;
  byDate.set(d.date, { date: d.date, name: d.name, code: d.code, ...r });
  got += 1; await sleep(1200);
}
// 3) days the main site does not have: fill from a news site that prints the full list (onmanorama.com)
const SLUG = { SM: 'samrudhi', BT: 'bhagyathara', SS: 'sthree-sakthi', DL: ['dhanalekshmi', 'dhanalakshmi'], KN: 'karunya-plus', SK: 'suvarna-keralam', KR: 'karunya' };
const GW = ['SM', 'BT', 'SS', 'DL', 'KN', 'SK', 'KR'];
const NAMES = { SM: 'Samrudhi', BT: 'Bhagyathara', SS: 'Sthree Sakthi', DL: 'Dhanalekshmi', KN: 'Karunya Plus', SK: 'Suvarna Keralam', KR: 'Karunya' };
const WORDS = [['First', '1st'], ['Second', '2nd'], ['Third', '3rd'], ['Fourth', '4th'], ['Fifth', '5th'], ['Sixth', '6th'], ['Seventh', '7th'], ['Eighth', '8th'], ['Ninth', '9th'], ['Tenth', '10th']];
const DEF = { '4th': 5000, '5th': 2000, '6th': 1000, '7th': 500, '8th': 200, '9th': 100, '10th': 50 };
function parseNews(html) {
  let t = parseHTML(html).document.body.textContent.replace(/\s+/g, ' ');
  let i0 = t.search(/First prize\s*[:\-–]/i); if (i0 < 0) i0 = t.search(/First prize/i); if (i0 < 0) return null;
  t = t.slice(i0); const end = t.search(/result yesterday|Winners in the Kerala state lottery must/i); if (end > 0) t = t.slice(0, end);
  const rx = (k) => new RegExp(`(?:${WORDS[k][0]}|${WORDS[k][1]}) prize`, 'i');
  const sec = (k) => { const a = t.search(rx(k)); if (a < 0) return ''; const rest = t.slice(a + 5); let b = rest.length; for (let j = k + 1; j < WORDS.length; j += 1) { const x = rest.search(rx(j)); if (x >= 0) { b = x; break; } } return t.slice(a, a + 5 + b); };
  const tk = (x) => { const m = x.match(/[A-Z]{2}\s?\d{6}/); return m ? m[0].replace(/^([A-Z]{2})\s?/, '$1 ') : null; };
  const out = { complete: true, lower: [] };
  const f = tk(sec(0)); if (!f) return null;
  out.first = { amt: 10000000, ticket: f, place: '' };
  const big = (x) => { const m = x.match(/(?:₹|Rs\.?)\s*([\d.,]+)\s*(lakh|crore|cr)?/i); if (!m) return null; let n = parseFloat(m[1].replace(/,/g, '')); if (/^la/i.test(m[2] || '')) n *= 1e5; else if (/^cr/i.test(m[2] || '')) n *= 1e7; return Math.round(n) || null; };
  const s2t = sec(1); const s2 = tk(s2t.slice(5)); if (s2 && s2 !== f) out.second = { amt: big(s2t), ticket: s2 };
  const s3t = sec(2); const s3 = tk(s3t.slice(5)); if (s3 && s3 !== f && s3 !== s2) out.third = { amt: big(s3t), ticket: s3 };
  if (!out.second || !out.third) out.complete = false;
  for (let k = 3; k < WORDS.length; k += 1) {
    const x = sec(k); if (!x) continue;
    const want = +((x.match(/\((\d+)\)/) || [])[1] || 0);
    const body = x.replace(/^[^(]*?(?:₹|Rs\.?)\s*[\d,]+(?:\s*(?:lakh|crore))?\s*(?:\(\d+\))?/i, ' ');
    let list = [...new Set(body.match(/(?<!\d[,.]?)\d{4}(?![,.]?\d)/g) || [])];
    if (want) list = list.slice(0, want);
    const am = x.match(/(?:₹|Rs\.?)\s*([\d,]+)/i); const amt = am ? +am[1].replace(/,/g, '') : DEF[WORDS[k][1]];
    if (list.length) out.lower.push({ label: WORDS[k][1], amt: amt >= 50 ? amt : DEF[WORDS[k][1]], want: want || null, list: list.sort() });
  }
  if (out.lower.length < 6) out.complete = false;
  // fixed counts for the 4th to 7th prizes: if a page repeats or mixes numbers, do not use it
  const STD = { '4th': 19, '5th': 6, '6th': 25, '7th': 76 };
  out.lower.forEach((p) => { if (STD[p.label] && p.list.length !== STD[p.label]) out.complete = false; });
  return out;
}
{
  const saved = [...byDate.values()];
  let filled = 0;
  for (let t = from.getTime(); t <= ist.getTime() - 864e5; t += 864e5) {
    const dt = new Date(t); const dd = String(dt.getUTCDate()).padStart(2, '0'); const mm = String(dt.getUTCMonth() + 1).padStart(2, '0'); const yy = dt.getUTCFullYear();
    const key = `${dd}-${mm}-${yy}`; const hv = byDate.get(key); if (hv && !(hv.from === 'news' && !hv.v2)) continue;
    const g = GW[dt.getUTCDay()];
    // draw number from the nearest saved draw of the same game (one number per week)
    const near = saved.filter((x) => x.code.startsWith(g + '-')).map((x) => ({ x, diff: (Date.UTC(+x.date.slice(6), +x.date.slice(3, 5) - 1, +x.date.slice(0, 2)) - t) / 6048e5 })).sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff))[0];
    if (!near) continue;
    const base = +near.x.code.split('-')[1];
    let got1 = null; let code = '';
    const EXTRA = {
      '15-07-2026': ['DL-61', 'https://www.onmanorama.com/news/kerala/2026/07/15/kerala-lottery-dhanalekshmi-dl-61-result-today-15-07-2026-1-cr-first-prize-for-dh-259202-check-complete-list.html'],
      '22-07-2026': ['DL-62', 'https://www.onmanorama.com/news/kerala/2026/07/22/kerala-lottery-results-dhnanaleksmi-dl-62-1-crore-prize-complete-list-22-07-2026-check-live.html'],
      '12-08-2026': ['DL-65', 'https://www.onmanorama.com/news/kerala/2026/08/12/kerala-lottery-results-dhanalekshmi-dl-65-1-crore-prize-complete-list-12-08-2026-check-live.html'],
      '19-08-2026': ['DL-66', 'https://www.onmanorama.com/news/kerala/2026/08/19/kerala-lottery-results-dhanalekshmi-dl-66-1-crore-prize-complete-list-19-08-2026-check-live.html'],
    };
    if (EXTRA[key]) { const html = await get(EXTRA[key][1], 1); const r = html && parseNews(html); if (r && r.complete) { got1 = r; code = EXTRA[key][0]; } else console.log('extra page not usable', key, r ? r.lower.map((p) => p.list.length).join('/') : 'none'); }
    for (const off of got1 ? [] : [0, -1, 1]) {
      const n = base - Math.round(near.diff) + off; code = `${g}-${n}`;
      for (const [sl, suf] of [].concat(SLUG[g]).flatMap((x) => [[x, ''], [x, '0']])) {
        const url = `https://www.onmanorama.com/news/kerala/${yy}/${mm}/${dd}/${sl}-${g.toLowerCase()}-${n}-lottery-results-kerala-1-crore-first-prize-list-winners-live${suf}.html`;
        const html = await get(url, 1); if (!html) continue;
        const r = parseNews(html); if (r && r.complete) { got1 = r; break; }
      }
      if (got1) break;
    }
    if (got1) { byDate.set(key, { date: key, name: NAMES[g], code, ...got1, from: 'news', v2: 1 }); filled += 1; console.log('filled', key, code, got1.first.ticket, got1.lower.map((p) => p.list.length).join('/')); } else console.log('no news page', key, g);
    await sleep(800);
  }
  console.log('filled from news:', filled);
}
const all = [...byDate.values()].sort((a, b) => (iso(a.date) < iso(b.date) ? 1 : -1));
fs.writeFileSync(OUT, JSON.stringify(all)); // master copy (kept in the repo, the app never downloads this whole file)
// the app downloads only data/recent.json (last 30 days); older months come one file each (data/m/YYYY-MM.json) when needed
const cut = new Date(ist.getTime() - 30 * 864e5); const cutKey = `${cut.getUTCFullYear()}${String(cut.getUTCMonth() + 1).padStart(2, '0')}${String(cut.getUTCDate()).padStart(2, '0')}`;
fs.writeFileSync('data/recent.json', JSON.stringify(all.filter((x) => iso(x.date) >= cutKey)));
fs.mkdirSync('data/m', { recursive: true });
const months = {}; all.forEach((x) => { const k = `${x.date.slice(6)}-${x.date.slice(3, 5)}`; (months[k] = months[k] || []).push(x); });
Object.entries(months).forEach(([k, l]) => fs.writeFileSync(`data/m/${k}.json`, JSON.stringify(l)));
fs.writeFileSync('data/latest.json', JSON.stringify({ updated: new Date().toISOString(), months: Object.keys(months).sort().reverse(), count: all.length, newest: all[0] && all[0].date, oldest: all.length ? all[all.length - 1].date : null }));
// days with no saved result (holidays have no draw)
const have = new Set(all.map((x) => x.date)); const miss = [];
for (let t = from.getTime(); t <= ist.getTime() - 864e5; t += 864e5) { const d = new Date(t); const k = `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`; if (!have.has(k)) miss.push(k + (links.has(k) ? '*' : '')); }
console.log('missing days (* = link found but not saved):', miss.join(' '));
console.log(`links ${links.size} · new ${got} · failed ${bad} · saved ${all.length} draws (${all.length ? all[all.length - 1].date : '-'} to ${all[0] ? all[0].date : '-'})`);
