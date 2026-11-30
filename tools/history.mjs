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
const all = [...byDate.values()].sort((a, b) => (iso(a.date) < iso(b.date) ? 1 : -1));
fs.writeFileSync(OUT, JSON.stringify(all));
fs.writeFileSync('data/latest.json', JSON.stringify({ updated: new Date().toISOString(), count: all.length, newest: all[0] && all[0].date, oldest: all.length ? all[all.length - 1].date : null }));
// days with no saved result (holidays have no draw)
const have = new Set(all.map((x) => x.date)); const miss = [];
for (let t = from.getTime(); t <= ist.getTime() - 864e5; t += 864e5) { const d = new Date(t); const k = `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`; if (!have.has(k)) miss.push(k + (links.has(k) ? '*' : '')); }
console.log('missing days (* = link found but not saved):', miss.join(' '));
console.log(`links ${links.size} · new ${got} · failed ${bad} · saved ${all.length} draws (${all.length ? all[all.length - 1].date : '-'} to ${all[0] ? all[0].date : '-'})`);
