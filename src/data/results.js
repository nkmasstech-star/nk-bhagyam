// Live Kerala results.
// Main source: keralalotteriesresults.in (live Blogger post, typed in during the draw).
// Backup: keralalotteryresultstoday.in (used only when the main source fails).
// If both fail we show nothing extra – users simply refresh later.
import { NAME_BY_CODE, GAMES, istNow, dmy } from './games.js';
import { dummyResult, dummyDraws } from './dummy.js';

const MAIN = 'https://www.keralalotteriesresults.in/';
const BACKUP = 'https://www.keralalotteryresultstoday.in/';
const LOWER = [['4th', 5000], ['5th', 2000], ['6th', 1000], ['7th', 500], ['8th', 200], ['9th', 100], ['10th', 50]];

const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } },
};

async function getHtml(url) {
  const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}
const docOf = (html) => new DOMParser().parseFromString(html, 'text/html');
const clean = (s) => s.replace(/ /g, ' ').replace(/\s+/g, ' ');

// ---------- draw list (home page table of the main source) ----------
export function parseDrawList(html) {
  const doc = docOf(html); const seen = new Map();
  doc.querySelectorAll('a[href]').forEach((a) => {
    const m = a.getAttribute('href').match(/\/(\d{4})\/(\d{2})\/([a-z]{2})-?(\d+)[^/]*?(\d{2}-\d{2}-\d{4})\.html/i);
    if (!m) return;
    const date = m[5]; if (seen.has(date)) return;
    const code = `${m[3].toUpperCase()}-${m[4]}`;
    const row = a.closest('tr');
    let name = NAME_BY_CODE[m[3].toUpperCase()];
    if (!name && row) name = clean(row.textContent).replace(/\d{2}-\d{2}-\d{4}|[A-Z]{2}-\d+|Lottery/gi, '').trim();
    seen.set(date, { date, name: name || code, code, link: new URL(a.getAttribute('href'), MAIN).href });
  });
  return [...seen.values()].sort((x, y) => (x.date.split('-').reverse().join('') < y.date.split('-').reverse().join('') ? 1 : -1));
}

// draw list saved on the phone: shown at once while the fresh list loads
export function cachedDraws() {
  const cached = store.get('nk_draws');
  if (!isNative()) return { draws: mergeToday(dummyDraws(90)), sample: true };
  if (cached && cached.length) return { draws: mergeToday(cached), sample: false };
  return null;
}
export async function loadDraws() {
  const cached = store.get('nk_draws');
  if (!isNative()) return { draws: mergeToday(dummyDraws(90)), sample: true };
  try {
    const list = parseDrawList(await getHtml(MAIN));
    if (list.length) { store.set('nk_draws', list); return { draws: mergeToday(list), sample: false }; }
  } catch (e) { /* fall through */ }
  if (cached) return { draws: mergeToday(cached), sample: false };
  return { draws: mergeToday(dummyDraws(90)), sample: true };
}

// today's draw card exists from 12:00 AM, before the site posts it:
// game by weekday, draw number = that game's last draw number + 1 per week
export function mergeToday(list) {
  const now = istNow(); const today = dmy(now);
  if (list.length && list[0].date === today) return list;
  const g = GAMES[now.getDay()];
  const tms = (s) => { const [d, m, y] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  const last = list.find((x) => x.code.startsWith(g.code + '-'));
  let code = dummyDraws(1)[0].code;
  if (last) { const n = +last.code.split('-')[1]; const wk = Math.max(1, Math.round((tms(today) - tms(last.date)) / 6048e5)); code = `${g.code}-${n + wk}`; }
  return [{ date: today, name: g.name, code, link: null }, ...list.filter((x) => x.date !== today)];
}

// ---------- result page parsing (main source) ----------
// prize amount after "Rs :5000", "Rs. 5,000/-", "₹ 5 000", "Rs 1 lakh" etc.
const amtAfter = (txt) => {
  const m = txt.match(/(?:Rs\.?|₹)\s*[:.\-]?\s*(\d[\d,]*)\s*(lakh|lac|crore|cr|thousand)?/i);
  if (!m) return null;
  let n = parseInt(m[1].replace(/,/g, ''), 10);
  const u = (m[2] || '').toLowerCase();
  if (u.startsWith('la')) n *= 1e5; else if (u.startsWith('cr')) n *= 1e7; else if (u === 'thousand') n *= 1e3;
  return n || null;
};
const okAmt = (n, def) => (n && n >= 50 ? n : def);
const TICKET = /[A-Z]{2}\s?\d{6}/g;

export function parseMain(html) {
  const t = clean(docOf(html).body.textContent);
  const cut = (from, toList) => {
    const i = t.search(from); if (i < 0) return '';
    let end = t.length; const rest = t.slice(i + 1);
    toList.forEach((re) => { const j = rest.search(re); if (j >= 0 && i + 1 + j < end) end = i + 1 + j; });
    return t.slice(i, end);
  };
  const stops = [/Consolation Prize/, /2nd Prize/, /3rd Prize/, /4th Prize/, /Results Loading/, /The prize winners/, /Repeated Draw/];
  const s1 = cut(/1st Prize/, stops.slice(0));
  const sc = cut(/Consolation Prize/, stops.slice(1));
  const s2 = cut(/2nd Prize/, stops.slice(2));
  const s3 = cut(/3rd Prize/, stops.slice(3));
  const tk = (s) => { const m = s.match(TICKET); return m ? m[0].replace(/^([A-Z]{2})\s?/, '$1 ') : null; };
  const place = (s) => { const m = s.match(/[A-Z]{2}\s?\d{6}\s*\(([A-Z .]+)\)/); return m ? m[1].trim() : ''; };
  const agent = (s) => { const m = s.match(/Agent Name:\s*(.+?)\s*Agency No\.?:\s*([A-Z]\s?\d+)/); return m ? { agent: m[1].trim(), agency: m[2] } : {}; };
  const out = { source: 'main', complete: false };
  if (tk(s1)) out.first = { amt: okAmt(amtAfter(s1), 10000000), ticket: tk(s1), place: place(s1), ...agent(s1) };
  const cons = (sc.match(TICKET) || []).map((x) => x.replace(/^([A-Z]{2})\s?/, '$1 '));
  if (cons.length) out.cons = { amt: okAmt(amtAfter(sc), 5000), list: cons };
  if (tk(s2)) out.second = { amt: amtAfter(s2), ticket: tk(s2), place: place(s2) };
  if (tk(s3)) out.third = { amt: amtAfter(s3), ticket: tk(s3), place: place(s3) };
  out.lower = [];
  LOWER.forEach(([lab], k) => {
    const next = LOWER.slice(k + 1).map(([l]) => new RegExp(l + ' Prize'));
    const sec = cut(new RegExp(lab + ' Prize'), [...next, /Results Loading/, /The prize winners/, /Repeated Draw/, /Kerala Lottery Result Yesterday/]);
    if (!sec) return;
    const want = (sec.match(/drawn\s+(\d+)\s+times/i) || [])[1];
    const body = sec.replace(/^.*?times\)/i, '').replace(/(?:Rs\.?|₹)\s*[:.\-]?\s*[\d,]+(?:\/-)?/gi, ' ');
    const list = [...new Set(body.match(/(?<!\d)\d{4}(?!\d)/g) || [])].sort(); // only real 4-digit numbers (typos like 334 or 60333 are dropped)
    out.lower.push({ label: lab, amt: okAmt(amtAfter(sec), LOWER[k][1]), want: want ? +want : null, list });
  });
  // the site sometimes drops a typo'd number, so allow 2 missing; final only when 'Results Loading' is gone
  out.complete = !!out.first && out.lower.length >= 6 && out.lower.every((p) => !p.want || p.list.length >= p.want - 2) && !/Results Loading/.test(t);
  return out;
}

// ---------- backup source parsing ----------
export function parseBackup(html, code) {
  const u = html.replace(/\\"/g, '"');
  const i = u.indexOf(`"draw_code":"${code}"`); if (i < 0) return null;
  const seg = u.slice(i, i + 30000);
  const arr = (k) => { const m = seg.match(new RegExp('"' + k + '":\\[(.*?)\\]')); return m ? (m[1].match(/"([^"]*)"/g) || []).map((x) => x.slice(1, -1)) : []; };
  const f = seg.match(/"first":\{"agent":"([^"]*)","ticket":"([^"]*)","location":"([^"]*)","agency_no":"([^"]*)"/);
  const out = { source: 'backup', complete: false, lower: [] };
  if (f) out.first = { amt: 10000000, ticket: f[2], place: f[3], agent: f[1], agency: f[4] };
  const two = arr('2nd'); if (two[0]) out.second = { amt: null, ticket: two[0] };
  const three = arr('3rd'); if (three[0]) out.third = { amt: null, ticket: three[0] };
  LOWER.forEach(([lab, amt]) => { const l = arr(lab).filter((x) => /^\d{4}$/.test(x)); if (l.length) out.lower.push({ label: lab, amt, want: null, list: [...new Set(l)].sort() }); });
  out.complete = false; // backup only fills gaps; never treated as final
  return out.first ? out : null;
}

// old saved results may hold a wrong prize amount (e.g. ₹5 for ₹5,000): put the normal amount back
const DEF = Object.fromEntries(LOWER);
export function fixAmts(r) {
  if (!r) return r;
  (r.lower || []).forEach((p) => { if (!p.amt || p.amt < 50) p.amt = DEF[p.label] || p.amt; });
  if (r.cons && (!r.cons.amt || r.cons.amt < 50)) r.cons.amt = 5000;
  if (r.first && (!r.first.amt || r.first.amt < 1000)) r.first.amt = 10000000;
  return r;
}
// a result that may be used for checks: verified, sample data, or an older finished day
export const finalRes = (r, date) => !!r && !!r.first && (r.verified || r.source === 'sample' || (r.complete && date !== dmy(istNow())));
export const readResult = (date) => fixAmts(store.get('nk_res_' + date));
const saveRes = (key, r) => { store.set(key, r); dispatchEvent(new Event('nk-res')); if (r.verified) dispatchEvent(new Event('nk-final')); };

// two copies of a result agree on the 1st prize and every lower prize number
const same = (a, b) => !!a && !!b && !!a.first && !!b.first && a.first.ticket === b.first.ticket
  && (a.lower || []).every((p) => { const q = (b.lower || []).find((x) => x.label === p.label); return !q || !q.list.length || q.list.join() === p.list.join(); });

// ---------- public: get one draw's result ----------
// Order: live numbers -> complete on the main site -> VERIFIED.
// Verified = the backup site shows the same result (2 sites), or the main site shows the same complete
// result on two checks in a row when the backup has no copy (1 site). Only a verified result is used to
// check predictions, community posts, saved numbers and lucky numbers.
export async function loadResult(draw) {
  const key = 'nk_res_' + draw.date;
  const cached = readResult(draw.date);
  if (cached && cached.verified) return cached;
  const today = draw.date === dmy(istNow());
  if (cached && cached.complete && !today) return cached; // older days are final
  if (!isNative()) return today ? null : dummyResult(draw);
  let main = null;
  try {
    let link = draw.link;
    if (!link) { const list = parseDrawList(await getHtml(MAIN)); const hit = list.find((x) => x.date === draw.date); link = hit && hit.link; }
    if (link) { const r = parseMain(await getHtml(link)); if (r.first || r.lower.some((p) => p.list.length)) main = r; }
  } catch (e) { /* main failed – try backup */ }
  if (main && main.complete) {
    let back = null;
    try { back = parseBackup(await getHtml(BACKUP), draw.code); } catch (e) { back = null; }
    if (back && back.first && same(main, back)) { main.verified = true; main.sites = 2; }
    else if (!back || !back.first || back.first.ticket === main.first.ticket) {
      // backup has no full copy yet: the same complete result twice in a row on the main site
      if (cached && cached.complete && same(main, cached) && same(cached, main)) { main.verified = true; main.sites = 1; }
    }
    if (main.verified) main.verifiedAt = Date.now();
    saveRes(key, main); return main;
  }
  if (main) { saveRes(key, main); return main; }
  try {
    const r = parseBackup(await getHtml(BACKUP), draw.code);
    if (r) { if (!(cached && cached.first && cached.lower && cached.lower.length > r.lower.length)) saveRes(key, r); return r; }
  } catch (e) { /* both failed */ }
  return cached || null; // nothing new: show what we had (or the empty template)
}

// compare two results → set of numbers that are new in `next`
export function newNumbers(prev, next) {
  const had = new Set(); const add = new Set();
  const all = (r) => (r ? [...(r.lower || []).flatMap((p) => p.list), r.first && r.first.ticket, r.second && r.second.ticket, r.third && r.third.ticket].filter(Boolean) : []);
  all(prev).forEach((x) => had.add(x));
  all(next).forEach((x) => { if (!had.has(x)) add.add(x); });
  return prev ? add : new Set();
}

// last N draws' 1st-prize last 4 digits (for charts / Lucky boxes); sample data when not available
export function firstPrizeTail(draws, n = 30) {
  return draws.slice(0, n).map((d) => {
    const r = readResult(d.date) || dummyResult(d);
    return r.first ? { date: d.date, code: d.code, name: d.name, ticket: r.first.ticket, tail: r.first.ticket.slice(-4) } : null;
  }).filter(Boolean);
}
