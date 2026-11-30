// Badges next to a player's name — same rules as Q Spot 4D (one shown, medal first):
// 1) Leaders medal with a trophy: Silver = last week's top 5, Gold = last month's top 5, Diamond = all-time top 5.
// 2) Invite tick: Blue-grey = 3 friends joined from your invite link, Blue = 10 friends.
// Your own profile shows a faint outline tick until you earn one; tapping it explains both.
// (Invite counts come with the online community; until then everyone starts at 0.)
import { useState } from 'preact/hooks';
import { Sheet } from './Sheet.jsx';
import { leaders, me } from './store.js';
import { toast } from '../ui.jsx';

const MED = {
  silver: { hi: '#FFFFFF', a: '#E3E7EC', b: '#A9B1BB', c: '#6E7782', e1: '#FFFFFF', e2: '#8C949E', e3: '#E9ECEF', r1: '#5B6B85', r2: '#2F3A4F', name: 'Silver medal', how: 'Weekly top 5' },
  gold: { hi: '#FFF6CC', a: '#FFD54A', b: '#E09A10', c: '#9A5F00', e1: '#FFF3B0', e2: '#B07400', e3: '#FFE07A', r1: '#D23A2A', r2: '#8E1E12', name: 'Gold medal', how: 'Monthly top 5' },
  diamond: { hi: '#D6F3FF', a: '#3FA9F5', b: '#0D4FB8', c: '#062A6E', e1: '#CFEFFF', e2: '#0A3C94', e3: '#8FD3FF', r1: '#2A3F9E', r2: '#141F5C', name: 'Diamond medal', how: 'All-time top 5' },
};
let gid = 0;
export function MedalIcon({ kind, size = 18 }) {
  const m = MED[kind]; const id = `md${kind}${(gid += 1)}`;
  return (
    <svg width={size * 0.84} height={size} viewBox="0 0 40 48" aria-hidden="true" style="flex:none;vertical-align:-4px">
      <defs>
        <radialGradient id={`${id}f`} cx=".35" cy=".3" r=".8"><stop offset="0" stop-color={m.hi} /><stop offset=".33" stop-color={m.a} /><stop offset=".7" stop-color={m.b} /><stop offset="1" stop-color={m.c} /></radialGradient>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color={m.e1} /><stop offset=".5" stop-color={m.e2} /><stop offset="1" stop-color={m.e3} /></linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={m.r1} /><stop offset="1" stop-color={m.r2} /></linearGradient>
      </defs>
      <path d="M10 24L4.5 44l6.5-3.2 4 5.6L19 31z" fill={`url(#${id}r)`} />
      <path d="M30 24l5.5 20-6.5-3.2-4 5.6L21 31z" fill={`url(#${id}r)`} />
      <circle cx="20" cy="18" r="16.5" fill={`url(#${id}e)`} />
      <circle cx="20" cy="18" r="14" fill={`url(#${id}f)`} />
      <circle cx="20" cy="18" r="11.3" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".9" stroke-dasharray="1.6 1.4" />
      <path d="M8.5 12.5A13 13 0 0 1 25 5.6" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2" stroke-linecap="round" />
      <path fill="#fff" d="M14.2 10h11.6v4.2a5.8 5.8 0 0 1-4.3 5.6v2.6h2.6v2.4h-8.2v-2.4h2.6v-2.6a5.8 5.8 0 0 1-4.3-5.6z" />
      <path fill="none" stroke="#fff" stroke-width="1.5" d="M14.3 11.6h-2.1v1.4a3.2 3.2 0 0 0 3 3.2M25.7 11.6h2.1v1.4a3.2 3.2 0 0 1-3 3.2" />
      <path d="M33 4.5l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z" fill="#fff" />
      <path d="M6 27l.6 1.5 1.5.6-1.5.6L6 31.2l-.6-1.5-1.5-.6 1.5-.6z" fill="#fff" opacity=".9" />
    </svg>
  );
}
const TFILL = { bluegrey: '#9DB4C8', blue: '#1565D8' };
export function TickIcon({ kind = 'none', size = 16 }) {
  const none = kind === 'none';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style="flex:none;vertical-align:-3px">
      <circle cx="12" cy="12" r="10.5" fill={none ? 'none' : TFILL[kind]} stroke={none ? '#B4B2A9' : 'none'} stroke-width="1.4" />
      <path d="M7.4 12.3l3.1 3.1 6.1-6.3" fill="none" stroke={none ? '#B4B2A9' : '#fff'} stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

const TICKS = [{ min: 10, kind: 'blue', name: 'Blue tick' }, { min: 3, kind: 'bluegrey', name: 'Blue-grey tick' }];
const refsOf = (uid) => (uid === 'me' ? +(localStorage.getItem('nk_refs') || 0) : 0);
const tickOf = (n) => TICKS.find((x) => n >= x.min) || null;
const nextTick = (n) => [...TICKS].reverse().find((x) => n < x.min) || null;
let MM = null; let mmAt = 0;
const clearMM = () => { MM = null; };
addEventListener('nk-social', clearMM); addEventListener('nk-res', clearMM);
function medalMap() {
  if (MM && Date.now() - mmAt < 60000) return MM;
  MM = {}; mmAt = Date.now();
  [['silver', 'week'], ['gold', 'month'], ['diamond', 'all']].forEach(([k, per]) => leaders(per).slice(0, 5).forEach((r) => { MM[r.uid] = k; }));
  return MM;
}
export const medalOf = (uid) => medalMap()[uid] || null;
const invite = async () => {
  const text = `I use Malabar Results for Kerala lottery results, analysis and daily predictions. Try it free! (invite from ${me().name})`;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Copied'); } } catch (e) { /* cancelled */ }
};

function BadgeInfo({ uid, own, onClose }) {
  const medal = medalOf(uid); const n = refsOf(uid); const tk = tickOf(n); const nt = nextTick(n);
  return (
    <Sheet title="Badges" onClose={onClose}>
      <div class="bi-h">🏆 Leaders medal</div>
      <div class="meta bi-p">Be in the top 5 on the Leaders board. Kept until the next week or month is finished.</div>
      <div class="bi-grid">
        {['silver', 'gold', 'diamond'].map((k) => <div key={k} class={medal === k ? 'bi-cell on' : 'bi-cell'}><MedalIcon kind={k} size={46} /><b>{MED[k].name.replace(' medal', '')}</b><small>{MED[k].how}</small></div>)}
      </div>
      <div class="bi-h" style="margin-top:14px">✔️ Invite tick</div>
      <div class="meta bi-p">Share your invite link. When friends install Malabar Results from it and log in, you get a tick next to your name.</div>
      <div class="bi-grid two">
        <div class={tk && tk.kind === 'bluegrey' ? 'bi-cell on' : 'bi-cell'}><TickIcon kind="bluegrey" size={34} /><b>Blue-grey tick</b><small>3 friends join</small></div>
        <div class={tk && tk.kind === 'blue' ? 'bi-cell on' : 'bi-cell'}><TickIcon kind="blue" size={34} /><b>Blue tick</b><small>10 friends join</small></div>
      </div>
      {own && <div class="meta" style="margin:10px 2px 0;font-size:12.5px">{nt ? `${n} joined so far · ${nt.min - n} more for ${nt.name}` : `${n} joined so far. Top tick reached!`}</div>}
      {own && <button class="qbtn" style="margin-top:12px" onClick={invite}>Share my invite link</button>}
    </Sheet>
  );
}

// medal wins over tick; own profile shows the outline tick when there is nothing yet
export function Tick({ uid, size = 18, own }) {
  const [open, setOpen] = useState(false);
  const medal = medalOf(uid); const tk = tickOf(refsOf(uid));
  if (!medal && !tk && !own) return null;
  const icon = medal ? <MedalIcon kind={medal} size={size + 6} /> : <TickIcon kind={tk ? tk.kind : 'none'} size={size} />;
  const label = medal ? MED[medal].name : tk ? tk.name : 'Badges';
  return (
    <span class="vtick">
      <button class="plain" style="padding:2px;line-height:0" aria-label={label} onClick={(e) => { e.stopPropagation(); setOpen(true); }}>{icon}</button>
      {open && <BadgeInfo uid={uid} own={own} onClose={() => setOpen(false)} />}
    </span>
  );
}
