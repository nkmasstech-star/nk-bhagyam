import { withAd, NativeAd } from '../ads.jsx';
import { useState } from 'preact/hooks';
import { TopBar, BackBar, Disclaimer, go, ls, Pen } from '../ui.jsx';
import { Pop } from './Quick.jsx';
import { fmtShort, istNow, dmy, parseDmy, GAMES } from '../data/games.js';
import { firstPrizeTail, monthsAvailable, drawOn } from '../data/results.js';
import { monthlyAnalysis, powerNK, isFinal, predDay } from '../data/predictions.js';
import { cfg } from '../data/remote.js';
import { IcGrid3, IcBars, IcCal, IcBox, IcVote, IcGift, IcFilter } from './icons2.jsx';

const CARDS = [
  ['/p3', IcGrid3, '3 Digit Guessing'],
  ['/freq', IcBars, 'Result Frequency'],
  ['/monthly', IcCal, 'Monthly Chart'],
  ['/box', IcBox, 'Box Creator'],
  ['/poll', IcVote, 'Voting Numbers'],
  ['/lucky', IcGift, 'Lucky Number Generator'],
];
export const NkBanner = () => <div class="nkban"><img src="./nk-logo.png" alt="NK Guessing" /><div><b>NK Guessing</b><span>Analysis &amp; Predictions</span></div></div>;
export const HubTile = ({ to, Ic, h }) => <button class="htile" onClick={() => go(to)}><span class="hti"><Ic /></span><h3>{h}</h3></button>;

// NK tab: hub of cards
const TODAY = [['board', 'ABC', 'BOARD'], ['3d', '3 DIGIT', 'NUMBERS'], ['bc', 'BC', 'NUMBERS'], ['power', 'POWER', 'NUMBERS'], ['allbox', 'ALL BOARD BOX', 'NUMBERS'], ['4d', '4 DIGIT', 'NUMBERS']];
const IcProof = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10v4l11 5V5L3 10z" /><path d="M14 8a4 4 0 0 1 0 8M6 14l1.5 5h3l-1-4.3" /></svg>;
const IcMsg = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></svg>;
const IcWave = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8c2.5-2 5.5 2 8 0s5.5 2 8 0M4 13c2.5-2 5.5 2 8 0s5.5 2 8 0M4 18c2.5-2 5.5 2 8 0s5.5 2 8 0" /></svg>;
const IcList = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 6h10M10 12h10M10 18h10M4 6h1M4 12h1M4 18h1" /></svg>;
const IcSlot = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="14" height="14" rx="2" /><path d="M6 10h8v4H6zM20 5v8M17 13h3" /><circle cx="20" cy="4" r="1.5" /></svg>;
const IcBar = () => <svg viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="10" width="4" height="10" rx="1" /><rect x="10" y="4" width="4" height="16" rx="1" /><rect x="16" y="14" width="4" height="6" rx="1" /></svg>;
// NK tab — same layout as the NK Guessing app: Today Numbers (diamond tiles), quick cards, tools
export function NKHome({ draws }) {
  const d = drawOn(predDay(), draws); // next draw from 7:30 PM
  const go2 = (k) => withAd(() => go(k === 'power' ? '/nkpower' : '/p3/' + k)); // full-screen ad on the 6 tiles
  return (
    <div>
      <TopBar />
      <NkBanner />
      <div class="tnwrap">
        <div class="tnhead"><b>{d ? d.date.replace(/-/g, '/') : ''}</b><span>Predictions for {d ? `${d.name} ${d.code}` : 'the next draw'}</span></div>
        <div class="tncard">{TODAY.map(([k, a, b]) => (
          <button key={k} class={k === 'allbox' ? 'dtile long' : 'dtile'} onClick={() => go2(k)}><span class="dia"><i><b>{a}</b><b>{b}</b></i></span></button>
        ))}</div>
      </div>
      <div class="qcards">
        <button class="qcard" onClick={() => go('/poll')}><b>Voting<br />Numbers</b><IcBar /></button>
        <button class="qcard" onClick={() => go('/lucky')}><b>Lucky Number<br />Generator</b><IcSlot /></button>
        {cfg().winnings !== false && <button class="qcard" onClick={() => go('/h3')}><b>Winnings</b><IcProof /></button>}
        <button class="qcard" onClick={() => go('/nkmsg')}><b>Message &amp;<br />Points</b><IcMsg /></button>
      </div>
      <div class="tncard tools">
        <button class="tool" onClick={() => withAd(() => go('/freq'))}><b>RESULT<br />FREQUENCY</b><IcWave /></button>
        <button class="tool" onClick={() => go('/monthly')}><b>MONTHLY<br />CHART</b><IcBars /></button>
        <button class="tool" onClick={() => go('/box')}><b>BOX<br />CREATOR</b><IcList /></button>
      </div>
    </div>
  );
}

export function Soon({ title, text }) {
  return <div><BackBar title={title} /><div class="needlg"><div class="nl-ic">⏳</div><b>{title}</b><span>{text}</span></div></div>;
}

// 1st prize of a draw (skips today's draw until its result is complete)
const firstOf = (d) => {
  if (!isFinal(d)) return null; // today's draw only after the verified final result
  const r = firstPrizeTail([d], 1)[0];
  return r || null;
};
const MS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Result Frequency: last 3 digits (A B C) of every 1st prize we have
function FilterPop({ order, setOrder, onClose }) {
  return (
    <Pop title="Sort numbers" onClose={onClose}>
      {[['num', '0 to 9'], ['high', 'High to low'], ['low', 'Low to high']].map(([k, l]) => <button key={k} class={order === k ? 'srow on' : 'srow'} onClick={() => { setOrder(k); onClose(); }}>{l}{order === k && <b>✓</b>}</button>)}
    </Pop>
  );
}
export function Frequency({ draws }) {
  const [order, setOrder] = useState(ls.get('nk_fq_order2', 'high')); // default High to Low
  const [pop, setPop] = useState(false);
  const rows = draws.map(firstOf).filter(Boolean);
  const cols = [0, 1, 2].map((i) => { const c = Array(10).fill(0); rows.forEach((x) => { const t = x.ticket.replace(/\D/g, '').slice(-3); c[+t[i]] += 1; }); return c; });
  const sorted = (c) => { const l = c.map((v, d) => ({ d, v })); if (order === 'high') l.sort((a, b) => b.v - a.v || a.d - b.d); if (order === 'low') l.sort((a, b) => a.v - b.v || a.d - b.d); return l; };
  const setO = (k) => { setOrder(k); ls.set('nk_fq_order2', k); };
  // top 3 digits in each column (ties: smaller digit first)
  const top3 = cols.map((c) => c.map((v, d) => ({ d, v })).sort((a, b) => b.v - a.v || a.d - b.d).slice(0, 3).map((x) => x.d));
  return (
    <div>
      <BackBar title="Result Frequency" />
      <NkBanner />
      <div class="card fqcard">
        <div class="fqhead"><div><b>Result Frequency</b><small>1st prize analysis · last 3 digits · all {rows.length} draws</small></div><button class="fbtn" onClick={() => setPop(true)}><IcFilter />{order === 'num' ? '0–9' : order === 'high' ? 'High' : 'Low'}</button></div>
        <div class="fqtop">{[0, 1, 2].map((i) => <div key={i}><span>{'ABC'[i]} Top 3</span><b>{top3[i].join(' ')}</b></div>)}</div>
        <div class="abc3">{cols.map((c, i) => (
          <div key={i} class="abcol"><div class="abh">{'ABC'[i]}</div>{sorted(c).map((x) => <div key={x.d} class={top3[i].includes(x.d) ? 'abr top' : 'abr'}><b>{x.d}</b><small>{x.v}</small></div>)}</div>
        ))}</div>
      </div>
      <div class="sec"><b>1st Prize Results</b><span>Last 10</span></div>
      <div class="card"><div class="fplist">{rows.slice(0, 10).map((r) => <button key={r.date} onClick={() => go('/result/' + r.date)}><span>{fmtShort(r.date)}<small>{r.name} · {r.code}</small></span><b>{r.ticket.slice(0, -3)}<em>{r.ticket.slice(-3)}</em></b></button>)}</div></div>
      <Disclaimer>Counts from past results only. They do not predict the next draw.</Disclaimer>
      {pop && <FilterPop order={order} setOrder={setO} onClose={() => setPop(false)} />}
    </div>
  );
}

// Monthly Chart: this month from the 1st to the last day (future draws shown empty), past 12 months as cards
const mk = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
function monthRows(draws, key) {
  const [y, m] = key.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const out = [];
  for (let day = 1; day <= days; day += 1) {
    const dt = new Date(y, m - 1, day); const date = dmy(dt);
    const d = draws.find((x) => x.date === date);
    if (d) { out.push({ date, name: d.name, code: d.code, f: firstOf(d) }); continue; }
    // a draw that has not happened yet: game by weekday, number counted on from that game's last draw
    const g = GAMES[dt.getDay()]; const last = draws.find((x) => x.code.startsWith(g.code + '-') && parseDmy(x.date) < dt);
    const code = last ? `${g.code}-${+last.code.split('-')[1] + Math.round((dt - parseDmy(last.date)) / 6048e5)}` : g.code;
    const future = dt > istNow();
    out.push({ date, name: future ? g.name : 'No draw', code: future ? code : '', f: null, future, none: !future });
  }
  return out;
}
const REG = new Set(GAMES.map((g) => g.code));
const isBumper = (r) => !r.none && (/bumper/i.test(r.name || '') || !REG.has((r.code || '').split('-')[0]));
export function Monthly({ draws, month }) {
  const now = istNow(); const cur = mk(now); const key = month || cur;
  const rows = monthRows(draws, key);
  const [y, m] = key.split('-').map(Number);
  const avail = monthsAvailable();
  const past = []; for (let i = 1; i <= 12; i += 1) { const dt = new Date(now.getFullYear(), now.getMonth() - i, 1); const k = mk(dt); if (avail.includes(k) || draws.some((d) => d.date.endsWith(`-${k.slice(5)}-${k.slice(0, 4)}`))) past.push(k); }
  const loadingMonth = key !== cur && avail.includes(key) && !draws.some((d) => d.date.endsWith(`-${key.slice(5)}-${key.slice(0, 4)}`));
  const ana = monthlyAnalysis(dmy(addDay(now)));
  const bumpers = rows.filter((r) => isBumper(r));
  return (
    <div>
      <BackBar title={month ? `${MS[m - 1]} ${y}` : 'Monthly Chart'} />
      {!month && <button class="mana" onClick={() => go('/manalysis')}><div><b>Monthly Analysis</b><small>Last {ana.draws} draws · 1st prize last 4 digits</small></div><span class="mtl">{ana.top.map((x) => <i key={x.d}>{x.d}</i>)}</span><em>›</em></button>}
      <div class="card mcard2"><div class="band up">{MS[m - 1]} {y} · 1st Prize</div>
        {loadingMonth ? <div class="empty" style="padding:30px">Loading {MS[m - 1]} {y}…</div> : <div class="mgrid">{rows.map((r) => (
          <button key={r.date} class={'mrow' + (r.f ? '' : ' emp') + (isBumper(r) ? ' bmp' : '')} onClick={() => r.f && go('/result/' + r.date)}>
            <span class="md">{r.date.slice(0, 2)}</span><span class="mg">{isBumper(r) ? '🎉 ' : ''}{r.none ? 'No draw' : r.code}</span>
            <span class="mt">{r.f ? <>{r.f.ticket.replace(/\s/g, '').slice(0, -4)}<em>{r.f.tail}</em></> : '—'}</span>
          </button>
        ))}</div>}
        {bumpers.length > 0 && <div class="mbump">🎉 Bumper this month: {bumpers.map((b) => `${b.name} (${b.date.slice(0, 5).replace('-', '/')})`).join(', ')}</div>}
      </div>
      {!month && <>
        <div class="sec"><b>Previous Months</b></div>
        {past.length ? past.map((k) => <button key={k} class="row-link slim" onClick={() => go('/monthly/' + k)}><div><b>{MS[+k.slice(5) - 1]} {k.slice(0, 4)}</b><small>1st prize chart</small></div><span>›</span></button>) : <div class="empty">Previous months appear here.</div>}
      </>}
      <Disclaimer />
    </div>
  );
}
const addDay = (d) => { const x = new Date(d); x.setDate(x.getDate() + 1); return x; };

// Monthly Analysis: last 30 draws' 1st prize last 4 digits -> Top 4 / Mid 3 / Low 3
export function MonthlyAnalysis({ draws }) {
  void draws;
  const a = monthlyAnalysis(dmy(addDay(istNow())));
  const Col = ({ t, list, cls }) => <div class={'macol ' + cls}><div class="mah">{t}</div>{list.map((x) => <div key={x.d} class="mad"><b>{x.d}</b><small>{x.c}×</small></div>)}</div>;
  return (
    <div>
      <BackBar title="Monthly Analysis" />
      <div class="card"><div class="band up">Last {a.draws} draws · 1st prize last 4</div>
        <div class="ma3"><Col t="TOP" list={a.top} cls="t" /><Col t="MID" list={a.mid} cls="m" /><Col t="LOW" list={a.low} cls="l" /></div>
      </div>
      <Disclaimer>Updates after every result. Counts from past results only.</Disclaimer>
    </div>
  );
}

// Power Numbers (NK): this month's 30 numbers from last month's 1st prizes
export function PowerNK({ draws }) {
  const now = istNow(); const key = mk(now); const pw = powerNK(key);
  const hits = new Map(); draws.filter((d) => d.date.endsWith(`-${key.slice(5)}-${key.slice(0, 4)}`)).forEach((d) => { const f = firstOf(d); if (f) { const t = f.ticket.replace(/\D/g, '').slice(-3); if (pw.nums.includes(t) && !hits.has(t)) hits.set(t, d.date); } });
  const [py, pm] = pw.from.split('-').map(Number);
  return (
    <div>
      <BackBar title="Power Numbers" />
      <NkBanner />
      <div class="card"><div class="band up">{MS[now.getMonth()]} {now.getFullYear()} · Power Numbers</div>
        <div class="a4pw">{pw.nums.map((n, i) => <span key={i} class={hits.has(n) ? 'hit' : ''}>{n}{hits.has(n) && <Pen k={i % 3} />}</span>)}</div>
        <div class="meta" style="padding:0 14px 12px;font-size:12px">From {MS[pm - 1]} {py} 1st prizes ({pw.draws} draws) · Top 4: {pw.top.map((x) => x.d).join(' ')} · Mid 3: {pw.mid.map((x) => x.d).join(' ')}. New numbers on the 1st of every month.</div>
      </div>
      <NativeAd />
      <Disclaimer>Last 3 digits of the 1st prize. Circled numbers already came this month. For entertainment only.</Disclaimer>
    </div>
  );
}

// Message & Points: bumper draws of this month (from the monthly chart)
export function Messages({ draws }) {
  const now = istNow(); const key = mk(now);
  const rows = monthRows(draws, key).filter((r) => isBumper(r));
  return (
    <div>
      <BackBar title="Message & Points" />
      <div class="card"><div class="band up">{MS[now.getMonth()]} {now.getFullYear()} · Bumper draws</div>
        {rows.length ? rows.map((r) => <div key={r.date} class="msgrow"><span class="qdd"><b>{r.date.slice(0, 2)}</b><small>{MS[+r.date.slice(3, 5) - 1].slice(0, 3)}</small></span><div><b>{r.name}</b><small>{r.code} · {r.f ? `1st prize ${r.f.ticket}` : 'Draw at 2:00 PM'}</small></div></div>)
          : <div class="empty">No bumper draw this month. Regular draws every day at 3:00 PM.</div>}
      </div>
      <Disclaimer>Bumper details are shown from published draw lists. Always check the official notice.</Disclaimer>
    </div>
  );
}

function perms(digits, len) {
  const out = new Set();
  const go2 = (cur, used) => { if (cur.length === len) { out.add(cur); return; } digits.forEach((d, i) => { if (!used[i]) { used[i] = true; go2(cur + d, used); used[i] = false; } }); };
  go2('', []);
  return [...out].sort();
}
export function BoxCreator() {
  const [v, setV] = useState(''); const [len, setLen] = useState(3); const [out, setOut] = useState(null);
  const gen = () => { const d = v.split(''); setOut(d.length >= len ? perms(d, len) : []); };
  return (
    <div>
      <BackBar title="Box Creator" />
      <div class="qwrap" style="margin-top:6px">
        <div class="qpanel">
          <div class="meta" style="margin-bottom:8px;font-weight:700">Your digits (3 to 6)</div>
          <input class="qinput big" inputMode="numeric" maxLength={6} placeholder="Enter your digits" value={v} onInput={(e) => { const c = e.currentTarget.value.replace(/\D/g, '').slice(0, 6); e.currentTarget.value = c; setV(c); setOut(null); }} />
          <div class="qseg" style="margin-top:12px">{[3, 4].map((k) => <button key={k} class={len === k ? 'on' : ''} onClick={() => { setLen(k); setOut(null); }}>{k} Digit box</button>)}</div>
          <button class="qbtn" disabled={v.length < len} onClick={gen}>Generate</button>
        </div>
        {out && out.length > 0 && <div class="card" style="margin:0 0 14px"><div class="band up">{out.length} numbers</div><div class="grid">{out.map((n) => <span key={n}>{n}</span>)}</div></div>}
      </div>
      <NativeAd />
      <Disclaimer>A box lists every order of your digits. For fun only.</Disclaimer>
    </div>
  );
}
