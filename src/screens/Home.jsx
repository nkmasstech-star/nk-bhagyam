import { withAd } from '../ads.jsx';
import { useState } from 'preact/hooks';
import { TopBar, go, IconSearch, ls } from '../ui.jsx';
import { fmtLong, istNow, dmy, RESULT_AT, istMinutes, LIVE_START, LIVE_END, parseDmy } from '../data/games.js';
import { Sheet } from '../social/Sheet.jsx';
import { QuickFab, QuickScan, Pop } from './Quick.jsx';
import { cfg } from '../data/remote.js';

const IconList = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>;
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// accepts 21, 21-11, 21/11/2026, 21 nov, nov 21, 2026-11-21, game name or code (SM-82)
function matches(d, q) {
  const s = q.trim().toLowerCase(); if (!s) return false;
  if (d.name.toLowerCase().includes(s) || d.code.toLowerCase().replace('-', '').includes(s.replace(/[\s-]/g, ''))) return true;
  const dt = parseDmy(d.date); const dd = dt.getDate(); const mm = dt.getMonth() + 1; const yy = dt.getFullYear();
  const mon = MON.findIndex((m) => s.includes(m));
  const nums = (s.match(/\d+/g) || []).map(Number);
  if (s.match(/^\d{4}-\d{1,2}-\d{1,2}$/)) return nums[0] === yy && nums[1] === mm && nums[2] === dd;
  if (mon >= 0) return mon + 1 === mm && (nums.length === 0 || nums.includes(dd)) && (!nums.some((n) => n > 31) || nums.includes(yy));
  if (nums.length === 1) return nums[0] === dd;
  if (nums.length === 2) return nums[0] === dd && nums[1] === mm;
  if (nums.length >= 3) return nums[0] === dd && nums[1] === mm && (nums[2] === yy || nums[2] === yy % 100);
  return false;
}

function Card({ d, k, today }) {
  const isToday = d.date === today; const m = istMinutes();
  let tag = null;
  // today's card only appears from 3:00 PM: TODAY until the draw starts (3:07), LIVE while numbers come in, NEW once complete
  const done = (ls.get('nk_res_' + d.date, null) || {}).complete;
  if (isToday) tag = done ? <span class="tag nw">NEW</span> : m < 15 * 60 + 7 ? <span class="tag td">TODAY</span> : <span class="tag lv">LIVE</span>;
  else if (k === 0) tag = <span class="tag nw">NEW</span>;
  return (
    <button class="rcard" onClick={() => withAd(() => go('/result/' + d.date))}>
      <div class="top"><span class="dchip">{fmtLong(d.date).replace(/^(\w{3})\w*,/, '$1,')}</span>{tag}</div>
      <div class="nm">{d.name}</div>
      <div class="meta"><span class="code">{d.code}</span>{isToday && m < LIVE_START && <span>Live {RESULT_AT}</span>}</div>
    </button>
  );
}

function Search({ draws, onClose }) {
  const [q, setQ] = useState(''); const [pick, setPick] = useState('');
  const list = pick ? draws.filter((d) => d.date === pick) : q ? draws.filter((d) => matches(d, q)) : [];
  const onDate = (v) => { if (!v) { setPick(''); return; } const [y, m, dd] = v.split('-'); setPick(`${dd}-${m}-${y}`); setQ(''); };
  return (
    <Pop title="Find a result" onClose={onClose}>
      <input class="qinput" autofocus placeholder="Type a date, e.g. 21-11-2026 or 21 Nov" value={q} onInput={(e) => { setQ(e.currentTarget.value); setPick(''); }} />
      <div class="meta" style="margin:10px 2px 6px">or pick from the calendar</div>
      <input class="qinput" type="date" onInput={(e) => onDate(e.currentTarget.value)} />
      <div class="rc" style="margin:16px 0 4px;padding:0">
        {list.slice(0, 20).map((d) => <Card key={d.date} d={d} k={-1} today="" />)}
      </div>
      {pick && list.length === 0 && pick !== dmy(istNow()) && <button class="qbtn" style="margin-top:12px" onClick={() => { onClose(); go('/result/' + pick); }}>Open the result of {pick.replace(/-/g, '/')}</button>}
      {q && list.length === 0 && <div class="meta ctr" style="padding:14px">Pick the date from the calendar to open an older result.</div>}
    </Pop>
  );
}

export function Home({ draws: all, ready, onRefresh }) {
  const today = dmy(istNow());
  // only the last 30 draws as cards (older days: Search date)
  const draws = (istMinutes() < 15 * 60 ? all.filter((d) => d.date !== today) : all).slice(0, 30);
  const [spin, setSpin] = useState(0);
  const reload = () => { const sc = document.scrollingElement; if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' }); setSpin((x) => x + 1); if (onRefresh) onRefresh(); };
  const [find, setFind] = useState(false);
  const [quick, setQuick] = useState(false);
  // one message card from data/config.json ({ notice: { id, text, link? } }); closed per id
  const nt = cfg().notice; const [shut, setShut] = useState(() => ls.get('nk_notice_shut', ''));
  const showNote = nt && nt.text && shut !== String(nt.id || nt.text);
  const openNote = () => { if (!nt.link) return; if (nt.link.startsWith('/')) go(nt.link); else { try { window.open(nt.link, '_system'); } catch (e) { /* ignore */ } } };
  return (
    <div>
      <div class="sticky-top"><TopBar />
      <div class="hcards"><button class="hcard" onClick={reload}><span key={spin} class={spin ? 'spin1' : ''}><IconList /></span><span>Latest Results</span></button><button class="hcard" aria-label="Search results by date" onClick={() => setFind(true)}><IconSearch /><span>Search date</span></button></div></div>
      {showNote && <div class="hnote" onClick={openNote}><span>📢</span><p>{nt.text}</p><button class="ib" aria-label="Close" onClick={(e) => { e.stopPropagation(); const k = String(nt.id || nt.text); ls.set('nk_notice_shut', k); setShut(k); }}>×</button></div>}
      {/* first open: card shapes while the list downloads, so the page is never blank */}
      {!ready && !draws.length ? <div class="rc">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} class="rcard skel"><div class="top"><span class="sk" style="width:58%" /></div><div class="sk" style="width:80%;height:16px;margin-top:10px" /><div class="sk" style="width:40%;margin-top:8px" /></div>)}</div>
        : <div class="rc" key={'rc' + spin}>{draws.map((d, k) => <Card key={d.date} d={d} k={k} today={today} />)}</div>}
      {find && <Search draws={all} onClose={() => setFind(false)} />}
      {ready && <QuickFab onClick={() => setQuick(true)} />}
      {quick && <QuickScan draws={draws} onClose={() => setQuick(false)} />}
    </div>
  );
}
