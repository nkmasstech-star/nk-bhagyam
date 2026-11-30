// Predictions (sample for now). 3 Digit card values will come from the admin page,
// 4 Digit (₹5,000 and below) values from the history formula (to be added).
import { readResult } from './results.js';
import { top6For, before, history } from './hist.js';

let seed = 1;
const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const d1 = () => String(Math.floor(rnd() * 10));
const pick = (n, len) => Array.from({ length: n }, () => Array.from({ length: len }, d1).join(''));
const seedOf = (date) => { seed = parseInt(date.replace(/\D/g, ''), 10) % 233280 + 11; };

// 4 Digit Predictions (Nehru's formula): top 6 digits from the last 30 draws' ₹5,000 + ₹2,000 (or ₹1,000) prizes,
// each of A, B, C, D picks one of those 6 digits (mixed) -> 12 different numbers
export function list4For(date) {
  const t6 = top6For(date); const sv = seed; seedOf(date + '4');
  const out = new Set(); let guard = 0;
  while (out.size < 12 && guard < 500) { guard += 1; out.add([0, 1, 2, 3].map(() => t6[Math.floor(rnd() * 6)]).join('')); }
  seed = sv; return [...out].sort();
}

// ---------- Nehru's NK formulas (all automatic, from past 1st prizes) ----------
const lastN = (d, n) => { const r = resultOrSample(d); return r && r.first ? r.first.ticket.replace(/\D/g, '').slice(-n) : null; };
// Top 4 / Mid 3 / Low 3 digits from a list of 4-digit tails
export function splitDigits(tails) {
  const cnt = Array(10).fill(0); tails.forEach((t) => t.split('').forEach((c) => { cnt[+c] += 1; }));
  const order = cnt.map((c, d) => ({ d, c })).sort((x, y) => y.c - x.c || x.d - y.d);
  return { cnt, order, top: order.slice(0, 4), mid: order.slice(4, 7), low: order.slice(7, 10), seven: order.slice(0, 7).map((x) => String(x.d)) };
}
// Monthly Analysis: last 30 draws before the given date
export function monthlyAnalysis(date) {
  const ds = before(date).slice(0, 30);
  const tails = ds.map((d) => lastN(d, 4)).filter(Boolean);
  return { ...splitDigits(tails), draws: tails.length };
}
const shuf = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function predFor(date) {
  const sv = seed; seedOf(date + 'nk');
  const { seven } = monthlyAnalysis(date);
  const last3 = before(date).slice(0, 3).map((d) => lastN(d, 3)).filter(Boolean);
  // Board: for each column remove digits seen there in the last 3 draws, then pick 3 at random from what is left of the 7
  const cols = [0, 1, 2].map((i) => {
    const seen = new Set(last3.map((t) => t[i]));
    let pool = seven.filter((x) => !seen.has(x));
    if (pool.length < 3) pool = [...pool, ...seven.filter((x) => seen.has(x))].slice(0, Math.max(3, pool.length));
    return shuf(pool).slice(0, 3).join('');
  });
  // 3 Digit: one digit from each column, every column digit used once, so the 3 sets never repeat a position
  const pa = shuf([0, 1, 2]); const pb = shuf([0, 1, 2]); const pc = shuf([0, 1, 2]);
  const p3 = [0, 1, 2].map((k) => cols[0][pa[k]] + cols[1][pb[k]] + cols[2][pc[k]]);
  const bc = p3.map((x) => x.slice(1));
  const p4 = p3.map((x) => x[Math.floor(rnd() * 3)] + x);
  // All Board: 2 digits repeated most among the 9 board digits; Box: most repeated digits as 3 digits (fill from the board)
  const all9 = cols.join('').split('');
  const c9 = {}; all9.forEach((x) => { c9[x] = (c9[x] || 0) + 1; });
  const ranked = shuf(Object.keys(c9)).sort((x, y) => c9[y] - c9[x]);
  const board = ranked.slice(0, 2);
  const rep = ranked.filter((x) => c9[x] > 1).slice(0, 3);
  const box = [...rep]; for (const x of shuf(all9)) { if (box.length >= 3) break; if (!box.includes(x)) box.push(x); }
  const out = { cols, board, box: box.join(''), p3, bc, p4, list4: list4For(date) };
  seed = sv; return out;
}

// Power Numbers for a month (key 'YYYY-MM'): previous calendar month's 1st prize last 4 digits -> Top 4 + Mid 3 -> 30 random 3-digit numbers
export function powerNK(key) {
  if (PC.has('pw' + key)) return PC.get('pw' + key);
  const v = powerCalc(key); PC.set('pw' + key, v); return v;
}
function powerCalc(key) {
  const [y, m] = key.split('-').map(Number);
  const pm = m === 1 ? 12 : m - 1; const py = m === 1 ? y - 1 : y;
  const suffix = `-${String(pm).padStart(2, '0')}-${py}`;
  const ds = history().filter((d) => d.date.endsWith(suffix));
  const tails = ds.map((d) => lastN(d, 4)).filter(Boolean);
  const sp = splitDigits(tails);
  const sv = seed; seedOf(key + 'pw');
  const nums = Array.from({ length: 30 }, () => [0, 1, 2].map(() => sp.seven[Math.floor(rnd() * 7)]).join('')).sort();
  seed = sv;
  return { nums, from: `${py}-${String(pm).padStart(2, '0')}`, draws: tails.length, ...sp };
}

// make some sample history days win so the marks can be seen
export function predForHistory(draw, res) {
  const p = predFor(draw.date);
  if (!res || !res.first || res.source !== 'sample') return p; // real results are never changed
  const last3 = res.first.ticket.slice(-3); const last4 = res.first.ticket.slice(-4);
  const k = parseInt(draw.date.slice(0, 2), 10) % 5;
  if (k === 1) p.cols = p.cols.map((c, i) => (c.includes(last3[i]) ? c : last3[i] + c.slice(1)));
  if (k === 2) { p.p3[1] = last3; p.box = last3[0] + last3[1] + p.box[2]; }
  if (k === 3) { p.p4[0] = last4; p.board[0] = last3[2]; }
  const low = (res.lower || []).flatMap((x) => x.list);
  if (k !== 0 && low.length) { p.list4[2] = low[3]; p.list4[7] = low[low.length - 5]; if (k === 4) p.list4[10] = low[1]; p.list4 = [...new Set(p.list4)].sort(); }
  return p;
}

const L = 'ABC';
// 3 digit card wins (position-free inside each column, as Nehru described)
export function check3(p, ticket) {
  const res = ticket.slice(-3); const tail4 = ticket.slice(-4);
  const chartHits = [0, 1, 2].filter((i) => p.cols[i].includes(res[i]));
  const chart = chartHits.length >= 2 ? chartHits : [];
  const boardPos = p.board.map((d) => ({ d, pos: [0, 1, 2].filter((j) => res[j] === d).map((j) => L[j]) }));
  const boardWin = boardPos.some((b) => b.pos.length);
  const boxPos = [0, 1, 2].filter((j) => p.box.includes(res[j]));
  const boxWin = boxPos.length >= 2;
  const p3 = p.p3.map((x) => { if (x === res) return { x, circ: [0, 1, 2], tag: '3 DIGIT' }; if (x.slice(-2) === res.slice(-2)) return { x, circ: [1, 2], tag: 'LAST 2' }; return { x, circ: [], tag: '' }; });
  const p4 = p.p4.map((x) => (x === tail4 ? { x, circ: [0, 1, 2, 3], tag: '4 DIGIT' } : { x, circ: [], tag: '' })); // 4 digit: straight only
  const tags = [];
  if (chart.length) tags.push('Chart ' + chart.map((i) => L[i]).join(''));
  if (boxWin) tags.push('Box ' + boxPos.map((j) => L[j]).join(''));
  if (boardWin) tags.push('Board');
  if (p3.some((x) => x.tag)) tags.push('3 Digit');
  if (p4.some((x) => x.tag)) tags.push('4 Digit');
  return { res, chart, boardPos, boardWin, boxPos, boxWin, p3, p4, tags, win: tags.length > 0 };
}
// 4 digit card (₹5,000 and below): straight exact match only
export function check4(list, result) {
  const hits = [];
  (result && result.lower ? result.lower : []).forEach((pr) => list.forEach((n) => { if (pr.list.includes(n)) hits.push({ n, label: pr.label, amt: pr.amt }); }));
  return hits;
}
// ---------- results used by every check and formula ----------
// Only the FINAL, VERIFIED result counts: live numbers are never used to check predictions, posts,
// saved numbers or lucky numbers. Today's draw waits until the result is verified (see results.js).
const RC = new Map();
const PC = new Map(); // worked-out predictions / power numbers
let rcDay = '';
export const clearResCache = () => { RC.clear(); PC.clear(); };
addEventListener('nk-res', clearResCache);
const istToday = () => { const n = new Date(Date.now() + (new Date().getTimezoneOffset() + 330) * 6e4); return `${String(n.getDate()).padStart(2, '0')}-${String(n.getMonth() + 1).padStart(2, '0')}-${n.getFullYear()}`; };
export function finalResult(draw) {
  const day = istToday();
  if (day !== rcDay) { rcDay = day; clearResCache(); }
  if (RC.has(draw.date)) return RC.get(draw.date);
  let r = null;
  try { r = readResult(draw.date); } catch (e) { r = null; }
  let out = null;
  if (r && r.first) {
    if (r.verified) out = r;
    else if (draw.date !== day && r.complete) out = r; // older days saved before verification existed
  }
  RC.set(draw.date, out);
  return out;
}
export const isFinal = (draw) => !!finalResult(draw);
// which draw the predictions are for: today's draw until 7:30 PM; from 7:30 PM the next day's draw
// (only once today's full result is in, so the new numbers use it; if there was no draw today, from 7:30 PM too)
export const PRED_SWITCH = 19 * 60 + 30;
export function predDay() {
  const n = new Date(Date.now() + (new Date().getTimezoneOffset() + 330) * 6e4);
  const today = istToday();
  if (n.getHours() * 60 + n.getMinutes() < PRED_SWITCH) return today;
  const r = readResult(today);
  if (r && r.first && !finalResult({ date: today })) return today; // result still coming in
  const t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
  return `${String(t.getDate()).padStart(2, '0')}-${String(t.getMonth() + 1).padStart(2, '0')}-${t.getFullYear()}`;
}
export function resultOrSample(draw) { return finalResult(draw) || {}; }

// predictions are the same all day, so work each one out once
const _predFor = predFor;
export function predForCached(date) { if (!PC.has(date)) PC.set(date, _predFor(date)); return PC.get(date); }
