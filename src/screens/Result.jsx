import { NativeAd } from '../ads.jsx';
import { useState, useEffect, useRef } from 'preact/hooks';
import { BackBar, Hero, Disclaimer, IconClock, ls } from '../ui.jsx';
import { sayNumber, stopVoice } from '../data/voice.js';
import { loadResult, newNumbers, readResult, finalRes, ensureDate } from '../data/results.js';
import { QuickFab, QuickCheck } from './Quick.jsx';
import { fmtLong, inr, istNow, dmy, istMinutes, LIVE_START, LIVE_END, RESULT_AT } from '../data/games.js';

const pad4 = (l) => { const r = l.slice(); while (r.length % 4) r.push(''); return r; };
const Ad = () => <NativeAd />;

function Wait() { return <div class="res"><IconClock />Result live at {RESULT_AT}</div>; }

function Top({ title, p, wait }) {
  return (
    <div class="card"><div class="band">{title}</div>
      {p ? <><div class="amt">{p.amt ? inr(p.amt) : ''}</div><div class="big">{p.ticket}</div>{p.place && <div class="place">{p.place}</div>}</> : wait}
    </div>
  );
}
function Lower({ p, fresh, wait }) {
  return (
    <div class="card"><div class="band">{p.label} Prize</div>
      <div class="amt">{p.amt ? inr(p.amt) : ''}</div>
      {p.list.length ? <div class="grid">{pad4(p.list).map((n, i) => <span key={i} class={fresh.has(n) ? 'new' : ''}>{n || ' '}</span>)}</div> : wait}
      {p.want && p.list.length < p.want && <div class="cnt">Updating… <b>{p.list.length}/{p.want}</b></div>}
    </div>
  );
}
const TEMPLATE = [['4th', 5000], ['5th', 2000], ['6th', 1000], ['7th', 500], ['8th', 200], ['9th', 100]].map(([label, amt]) => ({ label, amt, list: [] }));

export function Result({ draws, date }) {
  const found = draws.find((d) => d.date === date);
  // a day older than 30 days: fetch that month from GitHub first
  useEffect(() => { if (!found && date) ensureDate(date); }, [date, !!found]);
  if (!found && date) return <div><BackBar title="Result" /><div class="empty" style="padding:40px 20px">Loading older result…</div></div>;
  return <ResultView draws={draws} draw={found || draws[0]} />;
}
function ResultView({ draw }) {
  // show the saved copy at once (no waiting); fresh numbers load in the background
  const [res, setRes] = useState(() => (draw ? readResult(draw.date) || undefined : undefined));
  const [fresh, setFresh] = useState(new Set());
  const [quick, setQuick] = useState(false);
  const [voice, setVoice] = useState(ls.get('nk_voice', true));
  const voiceRef = useRef(voice); voiceRef.current = voice;
  const prev = useRef(null);
  if (prev.current === null && res) prev.current = res;
  const today = draw && draw.date === dmy(istNow());

  useEffect(() => {
    if (!draw) return undefined;
    let alive = true;
    const tick = () => loadResult(draw).then((r) => {
      if (!alive) return;
      const nw = newNumbers(prev.current, r);
      // live draw only: read each newly added number aloud (female voice), in prize order
      const m = istMinutes();
      if (prev.current && today && m >= LIVE_START && m <= LIVE_END && voiceRef.current && nw.size) {
        [['1st prize', r.first], ['2nd prize', r.second], ['3rd prize', r.third]].forEach(([l, p]) => { if (p && p.ticket && nw.has(p.ticket)) sayNumber(l, p.ticket); });
        (r.lower || []).forEach((p) => { let first = true; p.list.forEach((x) => { if (nw.has(x)) { sayNumber(first ? `${p.label} prize` : '', x); first = false; } }); });
      }
      setFresh(nw);
      if (r) { prev.current = r; setRes(r); } else setRes((x) => (x === undefined ? null : x));
    });
    tick();
    // live: refresh every 30 s during the draw window; each refresh replaces the whole list,
    // so numbers the site corrected are fixed and new ones are added
    // after the last number: keep checking (every 60 s) until the final result is verified
    const id = setInterval(() => {
      const m = istMinutes(); const c = prev.current;
      if (!today || m < LIVE_START || (c && c.verified)) return;
      if (c && c.complete) { if (Date.now() - (c._t || 0) > 55000) { c._t = Date.now(); tick(); } return; }
      if (m <= LIVE_END + 150) tick();
    }, 30000);
    return () => { alive = false; clearInterval(id); stopVoice(); };
  }, [draw && draw.date]);

  if (!draw) return <div><BackBar title="Result" /></div>;
  const live = today && res && !res.complete && istMinutes() >= LIVE_START;
  const tgVoice = () => { const v = !voice; setVoice(v); ls.set('nk_voice', v); if (!v) stopVoice(); };
  const lower = res && res.lower && res.lower.length ? res.lower : TEMPLATE;
  const wait = res === undefined && !today ? <div class="res">Loading…</div> : <Wait />;
  return (
    <div class="resultpage">
      <BackBar title={`${draw.name} ${draw.code}`} right={live ? <span class="live">LIVE</span> : <span style="width:42px" />} />
      {live && <button class={voice ? 'vtog on' : 'vtog'} onClick={tgVoice}>{voice ? '🔊 Voice on · new numbers are read aloud' : '🔇 Voice off · tap to hear new numbers'}</button>}
      <Hero draw={draw} fmt={fmtLong} />
      <Top title="1st Prize" p={res && res.first} wait={wait} />
      <div class="card"><div class="band">Consolation Prize</div>
        {res && res.cons ? <><div class="amt">{inr(res.cons.amt)}</div><div class="grid g2">{res.cons.list.concat(res.cons.list.length % 2 ? [''] : []).map((t, i) => <span key={i}>{t || ' '}</span>)}</div></> : res && res.first ? <div class="place" style="padding-top:12px">Same number in all other series</div> : wait}
      </div>
      <Top title="2nd Prize" p={res && res.second} wait={wait} />
      <Top title="3rd Prize" p={res && res.third} wait={wait} />
      <Ad />
      {lower.map((p, k) => <div key={p.label}>{k === 4 && <Ad />}<Lower p={p} fresh={fresh} wait={wait} /></div>)}
      <Disclaimer />
      {finalRes(res, draw.date) && <QuickFab low onClick={() => setQuick(true)} />}
      {quick && <QuickCheck draw={draw} res={res} onClose={() => setQuick(false)} />}
    </div>
  );
}
