import { useState, useEffect, useRef } from 'preact/hooks';
import { THEMES, DEFAULT_THEME, applyTheme } from '../data/themes.js';
import { RELEASE } from '../ads.jsx';
import { Updater, APK_URL, currentBuild, latestBuild } from '../data/update.js';
import { BackBar, go, ls, toast, APP } from '../ui.jsx';
import { isMember, signOut, signInGoogle, G } from './Login.jsx';
import { fmtShort, dmy } from '../data/games.js';
import { Avatar, AVATAR_THEMES } from '../social/avatars.jsx';
import { Sheet } from '../social/Sheet.jsx';
import { Tick } from '../social/Tick.jsx';
import { KINDS, prefs, setPref, notes, markRead, removeNote } from '../data/notify.js';
import { deleteMyPosts, deleteAccountCloud } from '../social/store.js';
import { photoOf, setPhoto, removePhoto, photoChangesLeft, PHOTO_MAX_CHANGES } from '../social/photo.js';
import { PostCard, WinBadge, Composer, useSocial, Fab } from './Community.jsx';
import { me, userInfo, winStats, followingOf, followersOf, toggleFollow, userPosts, visible, savedPosts, myLucky, myPicks, matchSets, postedToday, postWindow, renameMe, setAvatar, validName, NAME_EDITS, NAME_MAX, AVATAR_EDITS } from '../social/store.js';

function AvatarPicker({ current, onClose, left }) {
  const [th, setTh] = useState(Math.floor(current / 100) % 10);
  return (
    <Sheet title="Choose your sticker" onClose={onClose}>
      <div class="meta" style="margin-bottom:8px">Avatar changes left: {left}</div>
      <div class="qchips scroll">{AVATAR_THEMES.map((a, i) => <button key={a.name} class={th === i ? 'qchip on sm' : 'qchip sm'} onClick={() => setTh(i)}>{a.name}</button>)}</div>
      <div class="qav-grid">{Array.from({ length: 100 }, (_, k) => th * 100 + k).map((id) => (
        <button key={id} class={id === current ? 'qav-pick on' : 'qav-pick'} aria-label={`Avatar ${id + 1}`} onClick={() => { const r = setAvatar(id); if (r.error) { toast(r.error); return; } if (photoOf('me')) removePhoto(); onClose(); }}><Avatar id={id} size={50} /></button>
      ))}</div>
    </Sheet>
  );
}
function NameSheet({ user, onClose }) {
  const [v, setV] = useState(user.name); const [err, setErr] = useState('');
  const left = NAME_EDITS - (user.nameEdits || 0);
  const save = () => { const r = renameMe(v); if (r.error) { setErr(r.error); return; } toast('Name updated'); onClose(); };
  return (
    <Sheet title="Edit name" onClose={onClose}>
      <div class="meta" style="margin-bottom:8px;line-height:1.5">Letters only, up to {NAME_MAX} characters. No numbers, emoji or symbols. Changes left: {left}</div>
      <input class="qinput" value={v} maxLength={NAME_MAX} autocomplete="off" onInput={(e) => { const c = e.currentTarget.value.replace(/[^\p{L}\p{M} ]/gu, '').slice(0, NAME_MAX); e.currentTarget.value = c; setV(c); }} />
      <div class="meta" style="text-align:right;font-size:12px;margin:4px 2px 10px">{v.length}/{NAME_MAX}</div>
      {err && <div class="qerr">{err}</div>}
      <button class="qbtn" disabled={left <= 0 || !validName(v.trim()) || v.trim() === user.name} onClick={save}>Save name</button>
    </Sheet>
  );
}
const Gear = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>;
function Entry({ n, sub, sets, day }) {
  const h = matchSets(sets || [n], day);
  return <div class="qhit"><span class="n">{n}</span><span style="flex:1;min-width:0"><b>{sub}</b>{h && h.length > 0 && <span class="meta" style="display:block;color:#1E7A3A;font-weight:700">🎉 {h.map((x) => `${x.set} · ${x.prize}`).join(', ')}</span>}</span></div>;
}

// this month's spending (Spend Tracker), short: ₹850, ₹1.2K, ₹1.5L
function spendShort() {
  const now = new Date(Date.now() + (new Date().getTimezoneOffset() + 330) * 6e4);
  const tail = `-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
  const n = (ls.get('nk_spend', []) || []).filter((e) => e.date && e.date.endsWith(tail)).reduce((a, e) => a + (+e.spent || 0), 0);
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(n >= 1e6 ? 0 : 1)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`;
  return `₹${n}`;
}

// Own profile (/profile) or another player's page (/user/:id) — social-media style, same as Q Spot 4D
export function Profile({ uid, guest }) {
  useSocial();
  const user = me();
  const id = uid || 'me'; const own = id === 'me';
  const u = userInfo(id); const st = winStats(id); const fl = followingOf().includes(id);
  const [picker, setPicker] = useState(false); const [nameOpen, setNameOpen] = useState(false); const [comp, setComp] = useState(null);
  const [tab, setTab] = useState(guest ? 'lucky' : 'posts'); const [ask, setAsk] = useState(false);
  const tabs = guest ? [['lucky', 'Lucky'], ['picks', 'My picks']] : own ? [['posts', 'Posts'], ['saved', 'Saved'], ['lucky', 'Lucky'], ['picks', 'My picks']] : [['posts', 'Posts']];
  let body;
  if (tab === 'posts') { const l = visible(userPosts(id)); body = l.length ? l.slice(0, 30).map((p) => <PostCard key={p.id} p={p} hideFollow onEdit={(x) => setComp({ edit: x })} />) : <div class="qpanel"><div class="empty">No posts yet.</div></div>; }
  else if (tab === 'saved') { const l = savedPosts(); body = l.length ? l.map((p) => <PostCard key={p.id} p={p} hideOwn />) : <div class="qpanel"><div class="empty">Posts you save appear here. We check them when the result is out.</div></div>; }
  else if (tab === 'lucky') { const l = myLucky(); body = l.length ? l.map((x) => <Entry key={x.at} n={x.n} sub={`${x.g || 'Lucky Game'} · ${x.n.length} digit`} day={x.at ? dmy(new Date(x.at + (new Date().getTimezoneOffset() + 330) * 6e4)) : ''} />) : <div class="qpanel"><div class="empty">Lucky numbers you save from the Lucky Game appear here.</div></div>; }
  else { const l = myPicks(); body = l.length ? l.map((x) => <Entry key={x.id} n={x.sets[0]} sets={x.sets} day={x.day} sub={`Draw ${fmtShort(x.day)} · ${x.sets.join(' ')}`} />) : <div class="qpanel"><div class="empty">Predictions you save only for yourself appear here.</div></div>; }
  return (
    <div>
      {own
        ? <div class="bar"><div class="ttl" style="margin-left:8px;font-size:20px">Profile</div><button class="ib" aria-label="Settings" onClick={() => go('/settings')}><Gear /></button></div>
        : <BackBar title="Player" />}
      <div class="qwrap">
        <div class="pfc">
          <button class="plain pfc-av" disabled={!own} onClick={() => own && go('/settings')} aria-label="Profile"><Avatar id={u.avatar} uid={id} size={60} ring /></button>
          <div class="pfc-info">
            <div class="pfc-name"><span>{guest ? 'Guest' : u.name}</span>{!guest && <Tick uid={id} own={own} />}</div>
            {guest ? <div class="pfc-stats"><div><span>Posts</span><b>0</b></div><button class="plain pfc-spend" onClick={() => go('/spend')}><span>Spending</span><b>{spendShort()}</b></button></div> : <div class={own ? 'pfc-stats four' : 'pfc-stats'}>
              <div><span>Posts</span><b>{st.posts}</b></div>
              <div><span>Followers</span><b>{followersOf(id)}</b></div>
              {own && <div><span>Following</span><b>{followingOf().length}</b></div>}
              {own && <button class="plain pfc-spend" onClick={() => go('/spend')}><span>Spending</span><b>{spendShort()}</b></button>}
            </div>}
          </div>
          {!own && <button class={fl ? 'qbtn ghost pfc-follow' : 'qbtn pfc-follow'} onClick={() => toggleFollow(id)}>{fl ? 'Following' : 'Follow'}</button>}
        </div>
        {guest && <div class="gcard"><b>Sign in to post your numbers</b><span>Posting, followers, likes and the Community need a Google sign-in. Results, 4D, NK, Lucky numbers and Spending work without it.</span><button class="gbtn" onClick={signInGoogle}><G /> Continue with Google</button></div>}
        <div class="qtabs" style="margin:14px 0 8px">{tabs.map(([k, l]) => <button key={k} class={tab === k ? 'qtab on' : 'qtab'} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'posts' && <div class="qsec"><h3>Posts</h3></div>}
        {body}
      </div>
      {picker && <AvatarPicker current={user.avatar} left={AVATAR_EDITS - (user.avatarEdits || 0)} onClose={() => setPicker(false)} />}
      {nameOpen && <NameSheet user={user} onClose={() => setNameOpen(false)} />}
      {own && <Fab onClick={() => { if (guest) { setAsk(true); return; } const w = postWindow(); if (!w.open) { toast(w.msg); return; } if (postedToday()) { toast('You have already posted for this draw. See your post below.'); return; } setComp({}); }} />}
      {comp && <Composer edit={comp.edit} onClose={() => setComp(null)} />}
      {ask && <Sheet title="Sign in to post" onClose={() => setAsk(false)}><div class="meta" style="line-height:1.5;margin-bottom:12px">Posting your numbers needs a Google sign-in, so other players know who posted.</div><button class="gbtn" onClick={() => { setAsk(false); signInGoogle(); }}><G /> Continue with Google</button></Sheet>}
    </div>
  );
}

function UpdateCard() {
  const [cur, setCur] = useState(0); const [info, setInfo] = useState(null); const [st, setSt] = useState('check'); const [pct, setPct] = useState(0); const [err, setErr] = useState('');
  const check = async () => {
    setSt('check'); setErr('');
    const c = await currentBuild(); setCur(c);
    try { const l = await latestBuild(); setInfo(l); setSt(l.build > c ? 'new' : 'ok'); } catch (e) { setSt('fail'); setErr('Could not check. Check internet.'); }
  };
  useEffect(() => { check(); }, []);
  const update = async () => {
    try {
      const p = await Updater.canInstall();
      if (!p.allowed) { toast('Allow "Install unknown apps" for Malabar, then tap Update again'); await Updater.openInstallSettings(); return; }
      setSt('dl'); setPct(0);
      const h = await Updater.addListener('progress', (e) => setPct(e.percent));
      await Updater.downloadAndInstall({ url: APK_URL });
      h.remove(); setSt('installing');
    } catch (e) { setSt('new'); setErr(String(e.message || e)); }
  };
  if (st !== 'new' && st !== 'dl' && st !== 'installing') return null; // only shows when a new build is ready
  const title = { check: 'Checking for update…', new: 'New update ready', ok: 'App is up to date', fail: 'Update check failed', dl: 'Downloading update…', installing: 'Tap "Update" on the next screen' }[st];
  return (
    <div class="upd">
      <b>🔄 {title}</b>
      <small>Your build: {cur || '-'}{info ? ` · Latest: ${info.build}` : ''}</small>
      {info && st === 'new' && info.note && <small>What's new: {info.note}</small>}
      {err && <small style="color:#FFD0D0">{err}</small>}
      {st === 'dl' && <div class="bar2"><i style={`width:${pct}%`} /></div>}
      {st === 'new' && <button onClick={update}>Update app</button>}
      {(st === 'ok' || st === 'fail') && <button onClick={check}>Check again</button>}
    </div>
  );
}

const LANG_LIST = [['en', 'English'], ['ml', 'മലയാളം'], ['ta', 'தமிழ்'], ['hi', 'हिन्दी']];
const clearKeys = (keys) => keys.forEach((k) => localStorage.removeItem(k));
export function Settings() {
  const [theme, setTheme] = useState(THEMES[ls.get('nk_theme', DEFAULT_THEME)] ? ls.get('nk_theme', DEFAULT_THEME) : DEFAULT_THEME);
  const pick = (id) => { setTheme(id); ls.set('nk_theme', id); applyTheme(id); window.dispatchEvent(new Event('nk-theme')); };
  const [push, setPush] = useState(ls.get('nk_push', true));
  const [sound, setSound] = useState(ls.get('nk_sound', true));
  const lang = ls.get('nk_lang', 'en');
  const tg = (k, v, set) => { set(v); ls.set(k, v); if (k === 'nk_push') dispatchEvent(new Event('nk-notif')); };
  const [tabs, setTabs] = useState({ nk: true, '4d': true, community: true, ...ls.get('nk_tabs', {}) });
  const tgTab = (k) => { const n = { ...tabs, [k]: !tabs[k] }; setTabs(n); ls.set('nk_tabs', n); window.dispatchEvent(new Event('nk-tabs')); };
  const [picker, setPicker] = useState(false); const [nameOpen, setNameOpen] = useState(false); const [confirmDel, setConfirmDel] = useState(false);
  const [, tick] = useState(0);
  const [np, setNp] = useState(prefs());
  const [picSheet, setPicSheet] = useState(false); const [busy, setBusy] = useState(false);
  const pickFile = async (e) => {
    const f = e.currentTarget.files && e.currentTarget.files[0]; e.currentTarget.value = '';
    if (!f) return;
    setBusy(true); const r = await setPhoto(f); setBusy(false);
    if (r.error) { toast(r.error); return; }
    setPicSheet(false); tick((x) => x + 1); toast('Profile photo updated');
  };
  const member = isMember(); const user = me();
  const setLanguage = (k) => { if (k === lang) return; ls.set('nk_lang', k); location.reload(); };
  const del = (label, keys) => { if (confirm(`${label}? This cannot be undone.`)) { clearKeys(keys); if (keys.includes('nk_posts')) deleteMyPosts(); window.dispatchEvent(new Event('nk-social')); tick((x) => x + 1); toast('Deleted'); } };
  return (
    <div>
      <BackBar title="Settings" />
      {!RELEASE && <UpdateCard />}
      {member && <div class="list">
        <div class="lr tcol"><b>Edit profile</b></div>
        <button class="lr" onClick={() => setNameOpen(true)}><span class="li2">✎</span><b>Name<br /><small>{user.name} · {NAME_EDITS - (user.nameEdits || 0)} changes left</small></b><span>›</span></button>
        <button class="lr" onClick={() => setPicSheet(true)}><span class="li2"><Avatar id={user.avatar} uid="me" size={30} /></span><b>Change profile picture<br /><small>Photo from gallery or a sticker</small></b><span>›</span></button>
      </div>}
      <div class="list">
        <div class="lr tcol"><b>Theme · {THEMES[theme] ? THEMES[theme].name : ''}</b><div class="themes">{Object.entries(THEMES).map(([id, t]) => <button key={id} class={theme === id ? 'on' : ''} aria-label={t.name} onClick={() => pick(id)}><i style={`background:${t.sw[0]}`} /><i style={`background:${t.sw[1]}`} /></button>)}</div></div>
      </div>
      <div class="list">
        <div class="lr tcol"><b>Language</b><div class="langs">{LANG_LIST.map(([k, l]) => <button key={k} class={lang === k ? 'on notr' : 'notr'} onClick={() => setLanguage(k)}>{l}</button>)}</div></div>
      </div>
      <div class="list">
        <div class="lr tcol"><b>Customize app<br /><small>Show or hide tabs in the bottom menu</small></b></div>
        {[['4d', '4D', '4 digit predictions'], ['nk', 'NK', '3 digit guessing, charts and tools'], ['community', 'Community', 'Player posts']].map(([k, l, d]) => <div key={k} class="lr"><span class="li2 tx">{l === 'Community' ? '👥' : l}</span><b>{l}<br /><small>{d}</small></b><button class={tabs[k] ? 'sw on' : 'sw'} aria-label={`Show ${l} tab`} onClick={() => tgTab(k)} /></div>)}
      </div>
      <div class="list">
        <div class="lr"><span class="li2">🔔</span><b>Notifications<br /><small>All app and player notifications</small></b><button class={push ? 'sw on' : 'sw'} onClick={() => tg('nk_push', !push, setPush)} /></div>
        {push && <div class="lr tcol"><b>Choose notifications<br /><small>Keep only the ones you want</small></b></div>}
        {push && KINDS.map(([k, ic, l, d]) => <div key={k} class="lr"><span class="li2">{ic}</span><b>{l}<br /><small>{d}</small></b><button class={np[k] ? 'sw on' : 'sw'} aria-label={l} onClick={() => { setPref(k, !np[k]); setNp(prefs()); }} /></div>)}
      </div>
      <div class="list">
        <div class="lr"><span class="li2">🔊</span><b>Game sounds</b><button class={sound ? 'sw on' : 'sw'} onClick={() => tg('nk_sound', !sound, setSound)} /></div>
      </div>
      <div class="list">
        <button class="lr" onClick={() => go('/legal/privacy')}><span class="li2">🔒</span><b>Privacy Policy</b><span>›</span></button>
        <button class="lr" onClick={() => go('/legal/terms')}><span class="li2">📄</span><b>Terms &amp; Conditions</b><span>›</span></button>
        <button class="lr" onClick={() => go('/legal/disclaimer')}><span class="li2">ⓘ</span><b>Disclaimer</b><span>›</span></button>
      </div>
      <div class="list">
        <div class="lr tcol"><b>Delete my data</b></div>
        {[['Delete my posts', ['nk_posts']], ['Delete my saved posts', ['nk_saved']], ['Delete my saved lucky numbers', ['nk_lucky']], ['Delete my saved predictions', ['nk_picks']], ['Delete my spend tracker', ['nk_spend', 'nk_spend_budget']]].map(([l, k]) => <button key={l} class="lr" onClick={() => del(l, k)}><span class="li2">🗑</span><b>{l}</b><span>›</span></button>)}
        <button class="lr" onClick={() => { Object.keys(localStorage).filter((k) => k.startsWith('nk_res_')).forEach((k) => localStorage.removeItem(k)); toast('Saved results cleared'); }}><span class="li2">🧹</span><b>Clear saved results</b><span>›</span></button>
      </div>
      <div class="list">
        <div class="lr tcol"><b>Account</b></div>
        <div class="lr"><span class="li2">👤</span><b>{member ? 'Signed in' : 'Guest mode'}<br /><small>{member ? 'Google account' : 'Sign in to post and use the Community'}</small></b>{member ? <button class="sbtn" onClick={() => { signOut(); go('/home'); }}>Sign out</button> : <button class="sbtn" onClick={() => { signInGoogle(); }}>Sign in</button>}</div>
        {member && !confirmDel && <button class="lr" onClick={() => setConfirmDel(true)}><span class="li2">⚠</span><b style="color:#E5484D">Delete my account</b><span>›</span></button>}
        {member && confirmDel && <div class="lr tcol"><b>This permanently deletes your profile, posts and saved items. It cannot be undone.</b><div style="display:flex;gap:8px;margin-top:8px;width:100%"><button class="qbtn ghost" style="height:42px" onClick={() => setConfirmDel(false)}>Cancel</button><button class="qbtn" style="height:42px;background:#E5484D" onClick={async () => { await deleteAccountCloud(); clearKeys(['nk_me', 'nk_posts', 'nk_saved', 'nk_likes', 'nk_follow', 'nk_picks', 'nk_lucky', 'nk_spend', 'nk_spend_budget', 'nk_blocks', 'nk_hide', 'nk_reports', 'nk_photo']); signOut(); toast('Account deleted'); go('/home'); }}>Delete</button></div></div>}
      </div>
      <div class="disc">{APP.full} · version {APP.version}</div>
      {picSheet && (
        <Sheet title="Change profile picture" onClose={() => !busy && setPicSheet(false)}>
          <label class={photoChangesLeft() > 0 && !busy ? 'gtype' : 'gtype off'}>
            <span class="gt-ic">🖼️</span>
            <span><b>{busy ? 'Uploading…' : 'Upload from gallery'}</b><small>Any size. We crop and shrink it for you. Changes left: {Math.max(0, photoChangesLeft())} of {PHOTO_MAX_CHANGES}</small></span>
            <input type="file" accept="image/*" style="display:none" disabled={busy || photoChangesLeft() <= 0} onChange={pickFile} />
          </label>
          <button class="gtype" disabled={busy} onClick={() => { setPicSheet(false); setPicker(true); }}>
            <span class="gt-ic">😀</span>
            <span><b>Choose a sticker</b><small>Avatar changes left: {AVATAR_EDITS - (user.avatarEdits || 0)}</small></span>
          </button>
          {photoOf('me') && <button class="qbtn ghost" style="margin-top:4px;color:#E5484D" disabled={busy} onClick={() => { removePhoto(); setPicSheet(false); tick((x) => x + 1); toast('Photo removed'); }}>Remove photo, use my sticker</button>}
          <div class="meta" style="font-size:12px;line-height:1.45;margin-top:10px">Use a photo you are allowed to share. Photos reported by players are hidden.</div>
        </Sheet>
      )}
      {picker && <AvatarPicker current={user.avatar} left={AVATAR_EDITS - (user.avatarEdits || 0)} onClose={() => { setPicker(false); tick((x) => x + 1); }} />}
      {nameOpen && <NameSheet user={user} onClose={() => { setNameOpen(false); tick((x) => x + 1); }} />}
    </div>
  );
}

const ICON = Object.fromEntries(KINDS.map(([k, ic]) => [k, ic]));
const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); if (m < 1) return 'now'; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} h ago`; return `${Math.round(h / 24)} d ago`; };
// swipe a row sideways past ~35% of its width to remove it; a short drag snaps back (and a tap still opens it)
function SwipeAway({ children, onGone }) {
  const ref = useRef(null); const st = useRef(null);
  const set = (x, anim) => { const el = ref.current; if (!el) return; el.style.transition = anim ? 'transform .22s ease, opacity .22s ease' : 'none'; el.style.transform = `translateX(${x}px)`; el.style.opacity = String(Math.max(0.2, 1 - Math.abs(x) / (el.offsetWidth || 300))); };
  const down = (e) => { const t = e.touches[0]; st.current = { x: t.clientX, y: t.clientY, dx: 0, dir: null }; };
  const move = (e) => {
    const s0 = st.current; if (!s0) return; const t = e.touches[0]; const dx = t.clientX - s0.x; const dy = t.clientY - s0.y;
    if (!s0.dir) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; s0.dir = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; }
    if (s0.dir !== 'x') return; s0.dx = dx; set(dx, false);
  };
  const up = () => {
    const s0 = st.current; st.current = null; if (!s0 || s0.dir !== 'x') return;
    const w = (ref.current && ref.current.offsetWidth) || 300;
    if (Math.abs(s0.dx) > w * 0.35) { set(s0.dx > 0 ? w : -w, true); setTimeout(onGone, 200); } else set(0, true);
  };
  // a swipe must not also open the notification
  const click = (e) => { if (ref.current && ref.current.style.transform && ref.current.style.transform !== 'translateX(0px)') { e.stopPropagation(); e.preventDefault(); } };
  return <div ref={ref} class="swipe" onTouchStart={down} onTouchMove={move} onTouchEnd={up} onTouchCancel={up} onClickCapture={click}>{children}</div>;
}
// the bell: app messages (results, wins, predictions) and player activity (likes, comments, follows) — tap to open
export function Notifications() {
  const [, tick] = useState(0);
  const l = notes();
  const open = (n) => { markRead(n.id); tick((x) => x + 1); if (n.to) go(n.to); };
  return (
    <div>
      <BackBar title="Notifications" />
      {l.length > 0 && <div style="display:flex;justify-content:flex-end;padding:0 16px 6px"><button class="plain meta" style="font-weight:700;font-size:12.5px" onClick={() => { markRead(null); tick((x) => x + 1); }}>Mark all as read</button></div>}
      {l.length ? <div class="list">{l.map((n) => (
        <SwipeAway key={n.id} onGone={() => { removeNote(n.id); tick((x) => x + 1); }}>
          <button class={n.read ? 'lr nt' : 'lr nt unread'} onClick={() => open(n)}>
            <span class="li2">{ICON[n.kind] || '🔔'}</span>
            <b>{n.title.replace(/^[^A-Za-z0-9]+\s/, '')}<br /><small>{n.body}</small><small class="nt-t">{ago(n.at)}</small></b>
            {!n.read && <i class="nt-dot" />}
          </button>
        </SwipeAway>
      ))}</div> : <div class="qpanel" style="margin:0 16px"><div class="empty">No notifications yet. Results, wins, new predictions, likes and comments show here.</div></div>}
      <div class="meta ctr" style="font-size:12px;margin:12px 16px">Swipe a notification left or right to remove it. Choose what you get in Settings → Notifications.</div>
    </div>
  );
}

