import { NativeAd, AD_FEED_EVERY } from '../ads.jsx';
import { hasBadWord } from '../social/badwords.js';
import { drawOn } from '../data/results.js';
import { Tick } from '../social/Tick.jsx';
import { useState, useEffect } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { TopBar, BackBar, go, toast, useBackClose } from '../ui.jsx';
import { fmtShort, istNow, dmy, parseDmy, GAMES } from '../data/games.js';
import { history } from '../data/hist.js';
export const drawOf = (date) => drawOn(date, history()); // also works for the next draw
import { Avatar } from '../social/avatars.jsx';
import { Sheet } from '../social/Sheet.jsx';
import { me, allPosts, visible, groupMembers, shareCount, postedToday, postWindow, canEdit, canDelete, createPost, editPost, deletePost, addPick, validSets, MAX_SETS, liked, toggleLike, likeCount, savedIds, toggleSave, followingOf, toggleFollow, blockedOf, toggleBlock, hidePost, reportPost, REPORT_REASONS, winStats, evalPost, userInfo, hasNewFollowing, markFollowingSeen, commentsOf, commentCount, addComment, deleteComment, hideComment, checkComment, GROUPS, joinedGroups, toggleGroup, groupPosts, leaders, BOARD, createPostWithText, editPostWithText } from '../social/store.js';

export const useSocial = () => { const [, s] = useState(0); useEffect(() => { const f = () => s((n) => n + 1); addEventListener('nk-social', f); return () => removeEventListener('nk-social', f); }, []); };

const Heart = ({ on }) => <svg viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5c-2.2 4.6-9.2 9-9.2 9z" /></svg>;
const Share = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" /></svg>;
const Mark = ({ on }) => <svg viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z" /></svg>;

export function WinBadge({ stats }) { return stats.pct == null ? <span class="qwin new">New</span> : <span class="qwin">{stats.pct}% wins</span>; }

function ReportSheet({ p, onClose }) {
  return (
    <Sheet title="Report this post" onClose={onClose}>
      <div class="meta" style="margin-bottom:8px">Why are you reporting this post?</div>
      {REPORT_REASONS.map((r) => <button key={r} class="qrow" onClick={() => { reportPost(p.id, r); toast('Thanks. We will review this post.'); onClose(); }}>{r}</button>)}
    </Sheet>
  );
}
function PostMenu({ p, name, anchor, onClose, onReport }) {
  useBackClose(onClose);
  const blocked = blockedOf().includes(p.uid);
  const copy = async () => { try { await navigator.clipboard.writeText(p.sets.join(' ')); toast('Copied'); } catch (e) { /* ignore */ } onClose(); };
  return createPortal(
    <div><div class="qmenu-scrim" onClick={onClose} />
      <div class="qmenu" role="menu" style={`top:${Math.round(anchor.bottom + 6)}px;right:${Math.max(8, Math.round(window.innerWidth - anchor.right))}px`}>
        <button onClick={copy}>Copy numbers</button>
        <button onClick={() => { hidePost(p.id); toast('Post hidden'); onClose(); }}>Hide this post</button>
        <button onClick={() => { onClose(); onReport(); }}>Report post</button>
        <button class="danger" onClick={() => { const on = toggleBlock(p.uid); toast(on ? `${name} is blocked` : `${name} is unblocked`); onClose(); }}>{blocked ? `Unblock ${name}` : `Block ${name}`}</button>
      </div>
    </div>, document.body);
}

export function PostCard({ p, onEdit, hideOwn, hideFollow, openComments }) {
  const u = userInfo(p.uid);
  const own = p.uid === 'me';
  const lk = liked(p.id); const sv = savedIds().includes(p.id); const fl = followingOf().includes(p.uid);
  const ev = evalPost(p); const st = winStats(p.uid);
  const [menu, setMenu] = useState(null); const [rep, setRep] = useState(false); const [pop, setPop] = useState(0); const [cmt, setCmt] = useState(!!openComments);
  const share = async () => { const text = `${u.name}: ${p.sets.join(' ')} (${drawOf(p.day).name} ${drawOf(p.day).code} · ${fmtShort(p.day)})\nvia Malabar Results`; shareCount(p); try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Copied'); } } catch (e) { /* cancelled */ } };
  const hitSet = new Set(ev.hits.map((h) => h.set));
  return (
    <div class="qpost">
      <div class="qpost-top">
        <button class="plain" onClick={() => go(own ? '/profile' : `/user/${p.uid}`)} aria-label={u.name}><Avatar id={u.avatar} uid={p.uid} size={44} /></button>
        <span style="flex:1;min-width:0">
          <span class="qname-row"><button class="plain qname" onClick={() => go(own ? '/profile' : `/user/${p.uid}`)}>{u.name}</button><Tick uid={p.uid} size={15} /></span>
          <span class="meta qsub">{fmtShort(p.day)}{p.edited ? ' · Edited' : ''}</span>
        </span>
        {!own && <button class="plain qmore" aria-label="More options" onClick={(e) => setMenu(e.currentTarget.getBoundingClientRect())}>⋯</button>}
        {!own && !hideFollow && <button class={fl ? 'qchip on sm' : 'qchip sm'} onClick={() => toggleFollow(p.uid)}>{fl ? 'Following' : 'Follow'}</button>}
      </div>
      {p.text && <div class="qtext">{p.text}</div>}
      <div class="qpick">
        <div class="qpick-head"><b>{fmtShort(p.day)}</b><span class="meta" style="margin-left:auto">{drawOf(p.day).name} · {drawOf(p.day).code}</span></div>
        <div class="qnums">{p.sets.map((s) => <div key={s} class={hitSet.has(s) ? 'qn hit' : 'qn'}>{s}<small>{s.length} digit</small></div>)}</div>
      </div>
      {ev.resolved && (ev.won
        ? <div class="qres won">{ev.hits.map((h) => <div key={h.set + h.prize} class="qwl">🎉 <b>{h.set}</b> · {h.prize}</div>)}<small class="vchk">Please verify on the official website and in the official Gazette before claiming.</small></div>
        : null)}
      <div class="qfoot">
        <button class={lk ? 'qact on' : 'qact'} aria-pressed={lk} onClick={() => { if (!lk) setPop(Date.now()); toggleLike(p.id); }}><span key={pop} class={pop ? 'heart pop' : 'heart'}><Heart on={lk} />{pop > 0 && <span class="sparks">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={i} style={`--a:${i * 45}deg`} />)}</span>}</span><span>{likeCount(p)}</span></button>
        <button class="qact" onClick={() => setCmt(true)}><span class="cm-ic">💬</span><span>{commentCount(p.id)}</span></button>
        <button class="qact" onClick={share}><Share /><span>Share</span></button>
        <button class={sv ? 'qact on' : 'qact'} aria-pressed={sv} onClick={() => toggleSave(p.id)}><Mark on={sv} /><span>{sv ? 'Saved' : 'Save'}</span></button>
      </div>
      {!hideOwn && own && (canEdit(p) || canDelete(p)) && (
        <div class="qfoot own">
          <span class="meta" style="flex:1;font-size:12px">Edit or delete until 1:00 PM today</span>
          {canEdit(p) && <button class="qchip sm" onClick={() => onEdit(p)}>Edit</button>}
          {canDelete(p) && <button class="qchip sm danger" onClick={() => { if (confirm('Delete this post?')) { deletePost(p.id); toast('Post deleted'); } }}>Delete</button>}
        </div>
      )}
      {menu && <PostMenu p={p} name={u.name} anchor={menu} onClose={() => setMenu(null)} onReport={() => setRep(true)} />}
      {rep && <ReportSheet p={p} onClose={() => setRep(false)} />}
      {cmt && <Comments p={p} onClose={() => setCmt(false)} />}
    </div>
  );
}

function Comments({ p, onClose }) {
  useSocial();
  const [v, setV] = useState(''); const [err, setErr] = useState('');
  const list = commentsOf(p.id);
  const send = () => { const r = addComment(p.id, v); if (r.error) { setErr(r.error); return; } setV(''); setErr(''); };
  return (
    <Sheet title={`Comments · ${list.length}`} onClose={onClose}>
      {list.length ? list.map((c) => { const u = userInfo(c.uid); return (
        <div key={c.id} class="qcmt"><Avatar id={u.avatar} uid={c.uid} size={32} /><div><b>{u.name}</b><span>{c.text}</span></div>
          {c.uid === 'me' ? <button class="ib" aria-label="Delete" onClick={() => deleteComment(p.id, c.id)}>×</button> : <button class="ib" aria-label="Report" onClick={() => { hideComment(c.id, p.id); toast('Comment reported'); }}>⋯</button>}
        </div>); }) : <div class="empty">No comments yet.</div>}
      <div class="qcmt-in"><input class={hasBadWord(v) ? 'qinput bad' : 'qinput'} maxLength={200} placeholder="Write a comment" value={v} onInput={(e) => { setV(e.currentTarget.value); setErr(''); }} /><button class="qbtn" style="width:auto;padding:0 16px" disabled={!v.trim() || hasBadWord(v)} onClick={send}>Send</button></div>
      {err && <div class="qerr" style="margin-top:8px">{err}</div>}
      <div class="meta" style="font-size:11.5px;margin-top:8px">No phone numbers, links, payment requests or bad words.</div>
    </Sheet>
  );
}

export function Composer({ edit, onClose }) {
  const [sets, setSets] = useState(edit ? [...edit.sets] : ['']);
  const [text, setText] = useState(edit ? edit.text || '' : '');
  const [err, setErr] = useState('');
  const pday = edit ? edit.day : (postWindow().day || dmy(istNow()));
  const setNum = (i, v) => { const s = [...sets]; s[i] = v.replace(/\D/g, '').slice(0, 4); setSets(s); };
  const clean = () => sets.filter((s) => s !== '');
  const submit = () => { if (hasBadWord(text)) return; const c = clean(); const e = validSets(c) || (text.trim() ? checkComment(text) : ''); if (e) { setErr(e); return; } if (edit) { editPostWithText(edit.id, c, text.trim()); toast('Post updated'); } else { createPostWithText(c, text.trim()); toast('Prediction posted'); } onClose(); };
  const saveOnly = () => { const c = clean(); const e = validSets(c); if (e) { setErr(e); return; } addPick(c); toast('Saved to your profile'); onClose(); };
  return (
    <Sheet title={edit ? 'Edit your prediction' : 'Place your prediction'} onClose={onClose}>
      <div class="qpick-head" style="margin-bottom:10px"><b>{fmtShort(pday)}</b><span class="meta" style="margin-left:auto">{drawOf(pday).name} · {drawOf(pday).code}</span></div>
      <div class="meta" style="margin-bottom:6px">Your numbers (up to 4) · 3 digits = last 3 of 1st prize, 4 digits = any prize ₹5,000 to ₹100</div>
      <div class="qnumin">{sets.map((s, i) => (
        <div key={i} class="qnumin-row">
          <input class="qinput big" inputMode="numeric" maxLength={4} placeholder="000" aria-label={`Number ${i + 1}`} value={s} onInput={(e) => setNum(i, e.currentTarget.value)} />
          {sets.length > 1 && <button class="ib" aria-label="Remove" onClick={() => setSets(sets.filter((_, j) => j !== i))}>×</button>}
        </div>))}
      </div>
      {sets.length < MAX_SETS && <button class="qchip sm" style="margin-top:8px" onClick={() => setSets([...sets, ''])}>+ Add number</button>}
      <textarea class={hasBadWord(text) ? 'qinput bad' : 'qinput'} rows={2} maxLength={200} placeholder="Add a short caption (optional)" value={text} onInput={(e) => setText(e.currentTarget.value)} style="height:auto;padding:10px 12px;margin-top:12px" />
      <div class="meta" style="font-size:12px;line-height:1.5;margin:12px 0 10px">One post per draw. You can edit once, and edit or delete until 1:00 PM on the draw day. Posting closes at 2:00 PM and opens for the next draw after the full result (from 6:00 PM).</div>
      {err && <div class="qerr" role="alert">{err}</div>}
      <button class="qbtn" disabled={hasBadWord(text)} onClick={submit}>{edit ? 'Save changes' : 'Post prediction'}</button>
      {!edit && <button class="qbtn ghost" style="margin-top:8px" onClick={saveOnly}>Save only for me</button>}
    </Sheet>
  );
}

export const Fab = ({ onClick }) => createPortal(<button class="qfab" aria-label="Place your prediction" onClick={onClick}>＋</button>, document.body);

function GroupsTab() {
  useSocial();
  const [open, setOpen] = useState(null);
  const j = joinedGroups();
  if (open) { const g = GROUPS.find((x) => x.id === open); return (
    <div>
      <button class="qchip sm" style="margin-bottom:10px" onClick={() => setOpen(null)}>‹ All groups</button>
      <div class="qpanel"><b style="font-family:Poppins;font-size:17px">👥 {g.name}</b><div class="meta">{g.about} · {groupMembers(g.id).length} members</div><button class={j.includes(g.id) ? 'qbtn ghost' : 'qbtn'} style="margin-top:10px;height:42px" onClick={() => toggleGroup(g.id)}>{j.includes(g.id) ? 'Joined ✓' : 'Join group'}</button></div>
      {groupPosts(g.id).map((p) => <PostCard key={p.id} p={p} />)}
    </div>); }
  return (
    <div>
      {GROUPS.map((g) => <button key={g.id} class="qgrp" onClick={() => setOpen(g.id)}><span class="gi">👥</span><div><b>{g.name}</b><small>{g.about} · {groupMembers(g.id).length} members</small></div>{j.includes(g.id) ? <i class="pillj">Joined</i> : <i>›</i>}</button>)}
      <div class="meta ctr" style="font-size:12px;margin:8px 0">Creating your own group comes with the online community.</div>
    </div>
  );
}
const MEDAL = ['🥇', '🥈', '🥉', '4', '5', '6', '7', '8', '9', '10'];
function LeadersTab() {
  const [per, setPer] = useState('week');
  const list = leaders(per);
  return (
    <div>
      <div class="qchips">{Object.entries(BOARD).map(([k, b]) => <button key={k} class={per === k ? 'qchip on sm' : 'qchip sm'} onClick={() => setPer(k)}>{b.label}</button>)}</div>
      {list.length ? list.map((r, i) => { const u = userInfo(r.uid); return (
        <button key={r.uid} class="qlead" onClick={() => go(r.uid === 'me' ? '/profile' : `/user/${r.uid}`)}><span class="rk">{MEDAL[i]}</span><Avatar id={u.avatar} uid={r.uid} size={38} /><div><b>{u.name}</b><small>{r.won} win{r.won > 1 ? 's' : ''} · {r.resolved} checked</small></div>{i < 3 && <i>🏆</i>}</button>); })
        : <div class="qpanel"><div class="empty">No winners yet for this period.</div></div>}
    </div>
  );
}

export function Community() {
  useSocial();
  const [tab, setTab] = useState('all');
  const [comp, setComp] = useState(null);
  const fl = followingOf();
  const [newF] = useState(hasNewFollowing());
  const list = visible(allPosts()).filter((p) => tab === 'all' || fl.includes(p.uid));
  void me();
  return (
    <div>
      <TopBar />
      <div class="qhead"><h2>Community</h2><span class="meta">Share your predictions</span></div>
      <div class="qtabs" role="tablist">
        <button class={tab === 'all' ? 'qtab on' : 'qtab'} onClick={() => setTab('all')}>Feeds</button>
        <button class={tab === 'groups' ? 'qtab on' : 'qtab'} onClick={() => setTab('groups')}>Groups</button>
        <button class={tab === 'following' ? 'qtab on' : 'qtab'} onClick={() => { setTab('following'); markFollowingSeen(); }}>Following{tab !== 'following' && newF && <i class="tdot" />}</button>
        <button class={tab === 'leaders' ? 'qtab on' : 'qtab'} onClick={() => setTab('leaders')}>Leaders</button>
      </div>
      <div class="qwrap">
        {tab === 'groups' && <GroupsTab />}
        {tab === 'leaders' && <LeadersTab />}
        {(tab === 'all' || tab === 'following') && list.length === 0 && <div class="qpanel"><div class="empty">{tab === 'following' ? 'Follow players to see their posts here.' : 'No posts yet.'}</div></div>}
        {(tab === 'all' || tab === 'following') && list.slice(0, 40).map((p, i) => [<PostCard key={p.id} p={p} onEdit={(x) => setComp({ edit: x })} />, (i + 1) % AD_FEED_EVERY === 0 ? <NativeAd key={'ad' + i} style="margin:0 0 10px" /> : null])}
        <div class="meta ctr" style="font-size:12px;margin:6px 0 10px">Sample players for testing. Posts are shared online once the community goes live.</div>
      </div>
      <Fab onClick={() => { const w = postWindow(); if (!w.open) { toast(w.msg); return; } if (postedToday()) { toast('You have already posted for this draw. See your post in Profile.'); return; } setComp({}); }} />
      {comp && <Composer edit={comp.edit} onClose={() => setComp(null)} />}
    </div>
  );
}

// one post (opened from a notification); ?c=1 opens its comments
export function PostView({ id, comments }) {
  useSocial();
  const p = allPosts().find((x) => x.id === id);
  return (
    <div>
      <BackBar title="Post" />
      <div class="qwrap">{p ? <PostCard p={p} openComments={comments} hideOwn={false} /> : <div class="qpanel"><div class="empty">This post is not available any more.</div></div>}</div>
    </div>
  );
}
