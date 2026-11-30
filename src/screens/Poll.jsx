import { requestRewarded, NativeAd } from '../ads.jsx';
import { useState } from 'preact/hooks';
import { BackBar, Hero, ls, toast, Disclaimer } from '../ui.jsx';
import { fmtLong, istNow, dmy } from '../data/games.js';
import { pollOf, castVote, postWindow } from '../social/store.js';
import { drawOn } from '../data/results.js';
import { useSocial } from './Community.jsx';
import { isMember, signInGoogle } from './Login.jsx';

// Voting Numbers (nk-vote-poll idea): pick one digit for A, B, C · 1 vote a day · open from 12:00 AM to 2:00 PM IST
// (closes one hour before the result). Others' full results are shown after watching an ad.
// Vote totals are live for everyone (Firebase polls/{date}); signing in is needed to vote.
const L = ['A', 'B', 'C'];
function tally(p) {
  const total = (p && p.n) || 0;
  return { total, cols: [0, 1, 2].map((i) => Array.from({ length: 10 }, (_, d) => ({ d, x: (p && p['c' + i + '_' + d]) || 0 })).map((r) => ({ d: r.d, p: total ? Math.round((r.x / total) * 1000) / 10 : 0 })).sort((a, b) => b.p - a.p || a.d - b.d)) };
}

function Picker({ vals, setVals }) {
  return (
    <div class="vpick">{L.map((x, i) => (
      <div key={x} class="vcol"><div class="abh">{x}</div>
        {Array.from({ length: 10 }, (_, d) => <button key={d} class={vals[i] === d ? 'vd on' : 'vd'} onClick={() => { const v = vals.slice(); v[i] = d; setVals(v); }}>{d}</button>)}
      </div>
    ))}</div>
  );
}
function Full({ date, mine }) {
  const r = tally(pollOf(date));
  return (
    <div>
      <div class="meta" style="margin:0 2px 10px">{r.total} player{r.total === 1 ? '' : 's'} voted today</div>
      <div class="abc3" style="padding:0">{r.cols.map((col, i) => (
        <div key={i} class="abcol"><div class="abh">{L[i]}</div>
          {col.slice(0, 5).map((x, k) => <div key={x.d} class={'abr' + (k < 2 ? ' top' : '') + (mine && mine[i] === x.d ? ' me' : '')}><b>{x.d}</b><small>{x.p.toFixed(0)}%</small></div>)}
        </div>
      ))}</div>
      <div class="meta" style="font-size:12px;margin-top:8px">Top 5 digits most players picked for each place · top 2 highlighted.</div>
    </div>
  );
}

export function Poll({ draws }) {
  useSocial();
  // Same window as Community posts: today's draw until 2 PM, then the next draw once today's full result is in (from 6 PM).
  const w = postWindow(); const open = w.open; const today = open ? w.day : dmy(istNow());
  const d = drawOn(today, draws);
  const [mine, setMine] = useState(ls.get('nk_vote_' + today, null));
  const [vals, setVals] = useState([null, null, null]);
  const [showMine, setShowMine] = useState(!!mine);
  const [full, setFull] = useState(ls.get('nk_vote_ad_' + today, false));
  const ready = vals.every((v) => v != null);
  const vote = async () => {
    if (!ready || mine || !open) return;
    if (!isMember()) { signInGoogle(); return; }
    const r = await castVote(today, vals);
    if (r.error) { toast(r.error); return; }
    ls.set('nk_vote_' + today, vals); setMine(vals); setShowMine(true); toast('Your vote is saved');
  };
  const watchAd = () => requestRewarded(() => { toast('Full results unlocked'); ls.set('nk_vote_ad_' + today, true); setFull(true); });
  return (
    <div>
      <BackBar title="Voting Numbers" />
      <Hero draw={d} fmt={fmtLong} small />
      <div class="qwrap">
        <div class="qpollstate"><b>{open ? (mine ? 'Voted ✓' : `Voting is open · ${d.name} ${d.code}`) : 'Voting closed at 2:00 PM'}</b><span class="meta">{open ? '1 vote per draw · open until 2:00 PM on draw day' : 'Voting for the next draw opens after the full result, from 6:00 PM'}</span></div>

        {open && !mine && (
          <div class="qpanel">
            <div style="font-weight:700;margin-bottom:10px">Pick one number in each of A, B, C</div>
            <Picker vals={vals} setVals={setVals} />
            <div class="vsel">Your pick: {vals.map((v, i) => <b key={i}>{v == null ? '–' : v}</b>)}</div>
            <button class="qbtn" disabled={!ready} onClick={vote}>Submit my vote</button>
          </div>
        )}

        {mine && !showMine && <button class="qbtn ghost" style="margin-bottom:10px" onClick={() => setShowMine(true)}>Preview my numbers</button>}
        {mine && showMine && <div class="qpanel"><div class="meta ctr">Your chosen numbers</div><div class="qpollmine">{mine.map((x, i) => <span key={i}>{x}</span>)}</div></div>}

        {(mine || !open) && (
          <div class="qpanel">
            <div style="font-weight:700;margin-bottom:8px">{open ? 'What other players picked' : "Today's final votes"}</div>
            {full ? <Full date={today} mine={mine} /> : (
              <div class="vlock"><span>🔒</span><b>See everyone's top picks</b><small>Watch a short ad to see the full results for A, B and C.</small><button class="qbtn" onClick={watchAd}>▶ Watch ad to see full results</button></div>
            )}
          </div>
        )}
        {(mine || !open) && <NativeAd />}
      </div>
      <Disclaimer>Fun community poll only. It does not decide any result and no win is guaranteed. 18+</Disclaimer>
    </div>
  );
}
