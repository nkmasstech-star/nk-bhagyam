import { NativeAd } from '../ads.jsx';
import { drawOn } from '../data/results.js';
import { BackBar, TopBar, Hero, Note, go, IconClock } from '../ui.jsx';
import { fmtLong, fmtShort, istNow, dmy } from '../data/games.js';
import { predForCached, predDay } from '../data/predictions.js';
import { HubTile, NkBanner } from './NK.jsx';
import { IcGift, IcPulse } from './icons2.jsx';

const todayDraw = (draws) => drawOn(predDay(), draws); // today's draw, or the next one from 7:30 PM

const Extra = () => (
  <div class="tiles" style="margin-top:14px">
    <HubTile to="/lucky?n=4" Ic={IcGift} h="Lucky Number Generator" />
    <HubTile to="/a4" Ic={IcPulse} h="4 Digit Analytics" />
  </div>
);
const Head = ({ tab, title }) => (tab ? <><TopBar /><div class="pghead">{title}</div></> : <BackBar title={title} />);

// 3 Digit Guessing: poster-style cards in the NK Guessing order (date + draw, title banner, numbers), app colours
function Poster({ d, children }) {
  const [dd, mm, yy] = d ? d.date.split('-') : ['', '', ''];
  return (
    <div class="nkp">
      <div class="nkd"><b>{dd}/{mm}/{yy}</b><span>{d ? `${d.name} ${d.code.replace('-', ' ')}` : ''}</span></div>
      {children}
    </div>
  );
}
const Ttl = ({ children }) => <div class="nkt">{children}</div>;
const Nums = ({ list, sep = '.' }) => <div class="nkn">{list.map((x, i) => <b key={i}>{x}{i < list.length - 1 ? sep : ''}</b>)}</div>;

const SECS = { '3d': '3 Digit Numbers', board: 'ABC Board', bc: 'BC Numbers', allbox: 'All Board Box Numbers', '4d': '4 Digit Numbers' };
export function ThreeDigit({ draws, sec }) {
  const d = todayDraw(draws); const p = predForCached(predDay());
  const show = (k) => !sec || sec === k;
  return (
    <div class={sec ? 'onesec' : ''}>
      <BackBar title={sec ? SECS[sec] || '3 Digit Guessing' : '3 Digit Guessing'} />
      <NkBanner />
      {show('board') && <Poster d={d}>
        <Ttl>ABC Board Guessing</Ttl>
        <div class="nkabc"><div class="hd">{['A', 'B', 'C'].map((x) => <b key={x}>{x}</b>)}</div>
          <div class="bd">{[0, 1, 2].map((r) => p.cols.map((c, i) => <b key={r + '-' + i}>{c[r]}</b>))}</div></div>
      </Poster>}
      {show('allbox') && <Poster d={d}>
        <Ttl>All Board</Ttl>
        <div class="nkn sm"><b>{p.board[0]}</b><i>--</i><b>{p.board[1]}</b></div>
        <Ttl>Box Number</Ttl>
        <div class="nkn"><b>{p.box}</b></div>
      </Poster>}
      {!sec && <NkBanner />}
      {show('3d') && <Poster d={d}><Ttl>3 Digit Guessing</Ttl><Nums list={p.p3} /></Poster>}
      {show('bc') && <Poster d={d}><Ttl>BC Board Guessing</Ttl><Nums list={p.bc} /></Poster>}
      {show('4d') && <Poster d={d}><Ttl>4 Digit Guessing</Ttl><div class="w4"><Nums list={p.p4} /></div></Poster>}
      {!sec && <button class="row-link" onClick={() => go('/h3')}><div><b>Winnings</b><small>Days our predictions matched the 1st prize</small></div><span>›</span></button>}
      <NativeAd />
      <Note><b>Disclaimer</b> · This is a history-based probability suggestion to help you pick the <b>last 3 or 4 digits of the 1st prize</b>. It is <b>not 100% sure</b> and is for <b>entertainment purposes only</b>. We do not promote any online 3 or 4 digit game, betting or gambling. Please do not misuse it.</Note>
    </div>
  );
}

export function FourDigit({ draws, tab }) {
  const d = todayDraw(draws); const p = predForCached(predDay());
  return (
    <div>
      <Head tab={tab} title="4 Digit Prediction" />
      {d && <div class="forchip"><span>Prediction for</span><b>{fmtShort(d.date)}</b><i>{d.name} · {d.code}</i></div>}
      <div class="card" style="margin-top:0"><div class="band">4 Digit Predictions</div>
        <div class="grid">{p.list4.map((n) => <span key={n}>{n}</span>)}</div></div>
      <button class="row-link" onClick={() => go('/h4')}><div><b>History Winning Predictions</b><small>Days our numbers matched · circled</small></div><span>›</span></button>
      {tab && <Extra />}
      <NativeAd size="small" />
      <Note><b>Disclaimer</b> · History-based probability suggestions for the <b>4 digit prizes (₹5,000 to ₹100)</b>. <b>Not 100% sure</b>, for <b>entertainment purposes only</b>. We do not promote any online game, betting or gambling.</Note>
    </div>
  );
}

