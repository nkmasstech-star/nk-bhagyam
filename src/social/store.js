// Community + profile layer — live on Firebase (project malabar-results).
// Screens read this cache synchronously; every change from the server fires "nk-social" so they redraw.
// Your own uid shows as 'me' inside the app (own posts, own profile); other players keep their real uid.
import { collection, doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, onSnapshot, query, orderBy, limit, where, increment, writeBatch } from 'firebase/firestore';
import { db, auth } from '../firebase.js';
import { istNow, dmy, parseDmy, GAMES, inr } from '../data/games.js';
import { finalResult } from '../data/predictions.js';
import { readResult } from '../data/results.js';
import { addNote } from '../data/notify.js';
import { checkComment } from './textguard.js';

const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
const bump = () => window.dispatchEvent(new Event('nk-social'));
const fail = () => window.dispatchEvent(new Event('nk-cloud-error'));

export const NAME_EDITS = 3;
export const AVATAR_EDITS = 3;
export const NAME_MAX = 25;
export const MAX_SETS = 4;
export const FOLLOW_MIN = 4;
export const CUTOFF_MIN = 13 * 60; // edit/delete until 1:00 PM IST on the draw day
export const REPORT_REASONS = ['Spam or advertising', 'Abuse or hate', 'Scam or false claim', 'Adult or inappropriate content', 'Other'];
const today = () => dmy(istNow());
const gameOf = (date) => GAMES[parseDmy(date).getDay()];
const nowMin = () => { const n = istNow(); return n.getHours() * 60 + n.getMinutes(); };

// ---------- cache ----------
const C = { posts: [], users: {}, likes: {}, following: {}, comments: {}, members: {}, ready: false };
let myUid = null;
const toMe = (u) => (u && u === myUid ? 'me' : u);
const realUid = (u) => (u === 'me' ? myUid : u);
const fix = (d) => { const x = { id: d.id, ...d.data() }; x.uid = toMe(x.uid); return x; };
export const cloudReady = () => C.ready;

// ---------- me ----------
export function me() {
  const a = read('nk_auth', null) || {};
  const u = read('nk_me', null) || { name: a.name || 'Malabar Player', avatar: 912, nameEdits: 0, avatarEdits: 0 };
  const cu = myUid && C.users[myUid];
  return { uid: 'me', ...u, ...(cu ? { name: cu.name || u.name, avatar: cu.avatar != null ? cu.avatar : u.avatar, followers: cu.followers || 0, photo: cu.photo || '' } : {}) };
}
const saveMe = (patch) => { const u = { ...read('nk_me', {}), ...patch }; write('nk_me', u); if (myUid) { C.users[myUid] = { ...(C.users[myUid] || {}), ...patch }; updateDoc(doc(db, 'users', myUid), patch).catch(fail); } bump(); };
export const validName = (s) => s.length >= 2 && s.length <= NAME_MAX && /^[\p{L}\p{M} ]+$/u.test(s);
export function renameMe(name) {
  const u = me(); const n = name.trim().replace(/\s+/g, ' ');
  if ((u.nameEdits || 0) >= NAME_EDITS) return { error: 'No name changes left.' };
  if (!validName(n)) return { error: 'Use letters only (2 to 25).' };
  saveMe({ name: n, nameEdits: (u.nameEdits || 0) + 1 }); return { user: me() };
}
export function setAvatar(a) {
  const u = me();
  if (a === u.avatar) return { user: u };
  if ((u.avatarEdits || 0) >= AVATAR_EDITS) return { error: 'No avatar changes left.' };
  saveMe({ avatar: a, avatarEdits: (u.avatarEdits || 0) + 1 }); return { user: me() };
}
export const setPhotoCloud = (photo) => saveMe({ photo: photo || '' });
export const photoOfUser = (uid) => { const u = C.users[realUid(uid)]; return (u && (u.photoReports || 0) < 3 && u.photo) || ''; };

// ---------- players ----------
const asked = new Set();
export async function fetchUsers(ids) {
  const need = [...new Set(ids.map(realUid))].filter((i) => i && !C.users[i] && !asked.has(i));
  need.forEach((i) => asked.add(i));
  await Promise.all(need.map(async (i) => { try { const s = await getDoc(doc(db, 'users', i)); if (s.exists()) C.users[i] = { uid: i, ...s.data() }; } catch (e) { asked.delete(i); } }));
  if (need.length) bump();
}
export const userInfo = (uid) => { if (uid === 'me') return me(); const u = C.users[uid]; return u ? { uid, ...u } : { uid, name: 'Player', avatar: 0, followers: 0 }; };

// ---------- sign-in: create / read my profile, start my live data ----------
let unsubs = []; let postsUnsub = null;
export function startPosts() {
  if (postsUnsub) return;
  postsUnsub = onSnapshot(query(collection(db, 'posts'), orderBy('at', 'desc'), limit(150)), (snap) => {
    const mine = C.posts.filter((p) => p.uid === 'me');
    const m = new Map(); [...mine, ...snap.docs.map(fix)].forEach((p) => m.set(p.id, p));
    C.posts = [...m.values()].sort((a, b) => b.at - a.at); C.ready = true; bump();
    fetchUsers(C.posts.map((p) => p.uid).filter((u) => u !== 'me'));
  }, () => { C.ready = true; bump(); });
}
export async function startUser(uid, profile) {
  if (myUid === uid) return;
  stopUser(); myUid = uid;
  try {
    const ref = doc(db, 'users', uid); const s = await getDoc(ref);
    if (s.exists()) { C.users[uid] = { uid, ...s.data() }; write('nk_me', { ...read('nk_me', {}), ...s.data() }); }
    else { const u = { name: (profile && profile.name || 'Malabar Player').replace(/[^\p{L}\p{M} ]/gu, '').trim().slice(0, NAME_MAX) || 'Malabar Player', avatar: Math.floor(Math.random() * 1000), nameEdits: 0, avatarEdits: 0, followers: 0, created: Date.now() }; await setDoc(ref, u); C.users[uid] = { uid, ...u }; write('nk_me', u); }
  } catch (e) { fail(); }
  unsubs.push(onSnapshot(query(collection(db, 'posts'), where('uid', '==', uid), limit(100)), (s) => {
    const others = C.posts.filter((p) => p.uid !== 'me');
    C.posts = [...others, ...s.docs.map(fix)].sort((a, b) => b.at - a.at); bump();
  }, () => {}));
  unsubs.push(onSnapshot(collection(db, 'users', uid, 'likes'), (s) => { C.likes = {}; s.forEach((d) => { C.likes[d.id] = 1; }); bump(); }, () => {}));
  unsubs.push(onSnapshot(collection(db, 'users', uid, 'following'), (s) => { C.following = {}; s.forEach((d) => { C.following[d.id] = 1; }); bump(); fetchUsers(Object.keys(C.following)); }, () => {}));
  // likes / comments / follows from other players -> the bell (each item once)
  unsubs.push(onSnapshot(query(collection(db, 'users', uid, 'inbox'), orderBy('at', 'desc'), limit(50)), (s) => {
    s.docs.forEach((d) => {
      const x = d.data(); const kind = x.type === 'like' ? 'likes' : x.type === 'comment' ? 'comments' : x.type === 'share' ? 'shares' : 'follows';
      const title = x.type === 'like' ? `${x.from} liked your post` : x.type === 'comment' ? `${x.from} commented on your post` : x.type === 'share' ? `${x.from} shared your post` : `${x.from} started following you`;
      const to = x.type === 'follow' ? `/user/${x.fromUid}` : `/post/${x.postId}${x.type === 'comment' ? '?c=1' : ''}`;
      addNote(kind, title, x.text ? `"${x.text}"` : 'Tap to open', to, 'in_' + d.id);
    });
  }, () => {}));
  bump();
}
export function stopUser() { unsubs.forEach((u) => u()); unsubs = []; myUid = null; C.likes = {}; C.following = {}; C.posts = C.posts.filter((p) => p.uid !== 'me'); bump(); }
const ok = () => !!(auth.currentUser && myUid);
function inbox(toUid, type, postId, text) {
  const to = realUid(toUid); if (!ok() || !to || to === myUid) return;
  const id = `${type}_${myUid}_${(postId || 'u').replace(/[^A-Za-z0-9]/g, '')}${type === 'comment' ? '_' + Date.now().toString(36) : ''}`;
  const item = { type, from: me().name, fromUid: myUid, postId: postId || null, text: text ? String(text).slice(0, 60) : null, at: Date.now() };
  setDoc(doc(db, 'users', to, 'inbox', id), item).catch(() => {});
  setDoc(doc(db, 'pushq', id + '_' + to), { ...item, to }).catch(() => {}); // sent to a closed phone by the GitHub sender
}

// ---------- posts ----------
export const allPosts = () => C.posts;
export const userPosts = (uid) => { if (uid !== 'me') loadUserPosts(uid); return C.posts.filter((p) => p.uid === uid); };
const loadedUsers = new Set();
async function loadUserPosts(uid) {
  if (loadedUsers.has(uid)) return; loadedUsers.add(uid);
  try { const s = await getDocs(query(collection(db, 'posts'), where('uid', '==', uid), limit(100))); const m = new Map(C.posts.map((p) => [p.id, p])); s.docs.map(fix).forEach((p) => m.set(p.id, p)); C.posts = [...m.values()].sort((a, b) => b.at - a.at); bump(); } catch (e) { loadedUsers.delete(uid); }
}
// Posting window (one post per draw):
// - today's draw: until 2:00 PM (1 hour before the 3 PM draw)
// - next draw: after today's full result is in and from 6:00 PM
// - in between: closed (likes, comments and reading still work)
const tomorrow = () => { const n = istNow(); return dmy(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1)); };
export function postWindow() {
  const m = nowMin(); const t = today();
  if (m < 14 * 60) return { open: true, day: t };
  const done = !!finalResult({ date: t, code: '' }); const noDraw = !readResult(t);
  if (m >= 18 * 60 && (done || noDraw)) return { open: true, day: tomorrow() };
  return { open: false, msg: m < 18 * 60 ? 'Posting for today\'s draw closed at 2:00 PM. Posts for the next draw open after the full result, from 6:00 PM.' : 'Posts for the next draw open as soon as today\'s full result is in.' };
}
export const postedToday = () => { const w = postWindow(); return w.open && C.posts.some((p) => p.uid === 'me' && p.day === w.day); };
export const cutoffPassed = (p) => { const t = today(); if (p.day === t) return nowMin() >= CUTOFF_MIN; return parseDmy(p.day) < parseDmy(t); };
export const canEdit = (p) => p.uid === 'me' && !p.edited && !cutoffPassed(p);
export const canDelete = (p) => p.uid === 'me' && !cutoffPassed(p);
export function validSets(sets) {
  if (!sets.length || sets.length > MAX_SETS) return 'Add 1 to 4 numbers.';
  if (sets.some((s) => !/^\d{3,4}$/.test(s))) return 'Every number needs 3 or 4 digits.';
  if (new Set(sets).size !== sets.length) return 'Remove repeated numbers.';
  return '';
}
export function createPostWithText(sets, text) {
  if (!ok()) { fail(); return; }
  const id = `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  const post = { uid: myUid, day: postWindow().day || today(), at: Date.now(), sets, text: text || '', edited: false, up: 0, cmt: 0, reports: 0 };
  C.posts = [{ id, ...post, uid: 'me' }, ...C.posts]; bump();
  setDoc(doc(db, 'posts', id), post).catch(fail);
}
export const createPost = (sets) => createPostWithText(sets, '');
export function editPostWithText(id, sets, text) {
  const p = C.posts.find((x) => x.id === id); if (p) { p.sets = sets; p.text = text || ''; p.edited = true; bump(); }
  updateDoc(doc(db, 'posts', id), { sets, text: text || '', edited: true }).catch(fail);
}
export const editPost = (id, sets) => editPostWithText(id, sets, (C.posts.find((x) => x.id === id) || {}).text || '');
export function deletePost(id) { C.posts = C.posts.filter((p) => p.id !== id); bump(); deleteDoc(doc(db, 'posts', id)).catch(fail); }

// ---------- likes, saves, follows, blocks ----------
export const liked = (id) => !!C.likes[id];
export function toggleLike(id) {
  if (!ok()) return;
  const on = !C.likes[id]; const p = C.posts.find((x) => x.id === id);
  if (on) C.likes[id] = 1; else delete C.likes[id];
  if (p) p.up = Math.max(0, (p.up || 0) + (on ? 1 : -1));
  bump();
  const b = writeBatch(db); const lr = doc(db, 'users', myUid, 'likes', id);
  if (on) b.set(lr, { at: Date.now() }); else b.delete(lr);
  b.update(doc(db, 'posts', id), { up: increment(on ? 1 : -1) });
  b.commit().catch(fail);
  if (on && p) inbox(p.uid, 'like', id);
}
export const likeCount = (p) => p.up || 0;
export const savedIds = () => read('nk_saved', []);
export function toggleSave(id) { const l = savedIds(); const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.unshift(id); write('nk_saved', l); bump(); }
export const savedPosts = () => savedIds().map((id) => C.posts.find((p) => p.id === id)).filter(Boolean);
export const followingOf = () => Object.keys(C.following);
export function toggleFollow(uid) {
  if (!ok() || uid === 'me') return;
  const on = !C.following[uid];
  if (on) C.following[uid] = 1; else delete C.following[uid];
  const u = C.users[uid]; if (u) u.followers = Math.max(0, (u.followers || 0) + (on ? 1 : -1));
  bump();
  const b = writeBatch(db); const fr = doc(db, 'users', myUid, 'following', uid);
  if (on) b.set(fr, { at: Date.now() }); else b.delete(fr);
  b.update(doc(db, 'users', uid), { followers: increment(on ? 1 : -1) });
  b.commit().catch(fail);
  if (on) inbox(uid, 'follow');
}
export const followersOf = (uid) => (uid === 'me' ? me().followers || 0 : (C.users[uid] || {}).followers || 0);
export const blockedOf = () => read('nk_blocks', []);
export function toggleBlock(uid) { const l = blockedOf(); const i = l.indexOf(uid); if (i >= 0) l.splice(i, 1); else l.push(uid); write('nk_blocks', l); bump(); return i < 0; }
export function hidePost(id) { const l = read('nk_hide', []); if (!l.includes(id)) l.push(id); write('nk_hide', l); bump(); }
export function reportPost(id, reason) {
  hidePost(id);
  if (!ok()) return;
  const b = writeBatch(db);
  b.set(doc(db, 'posts', id, 'reports', myUid), { reason, at: Date.now() });
  b.update(doc(db, 'posts', id), { reports: increment(1) });
  b.commit().catch(() => {});
}
// posts reported by 3 players are hidden for everyone
export const visible = (list) => { const b = blockedOf(); const h = read('nk_hide', []); return list.filter((p) => p.uid === 'me' || (!b.includes(p.uid) && !h.includes(p.id) && (p.reports || 0) < 3)); };
export const shareCount = (p) => { if (ok() && p.uid !== 'me') inbox(p.uid, 'share', p.id); };

// ---------- private saves (this phone only) ----------
export const myPicks = () => read('nk_picks', []);
export function addPick(sets) { const l = myPicks(); l.unshift({ id: `k${Date.now().toString(36)}`, day: postWindow().day || today(), sets }); write('nk_picks', l.slice(0, 100)); bump(); }
export const myLucky = () => read('nk_lucky', []);

// ---------- win checks (3 digits = last 3 of 1st prize; 4 digits = straight in any prize ₹5,000 to ₹100 or last 4 of top prizes) ----------
// checks start only after the FINAL VERIFIED result (never on live numbers)
const drawn = (date) => finalResult({ date, code: gameOf(date).code + '-1' });
export function matchSets(sets, date) {
  const r = drawn(date); if (!r) return null;
  const hits = [];
  const top = [['1st', r.first && r.first.ticket], ['2nd', r.second && r.second.ticket], ['3rd', r.third && r.third.ticket]].filter((x) => x[1]);
  sets.forEach((s) => {
    if (s.length === 3) { if (r.first && r.first.ticket.replace(/\D/g, '').endsWith(s)) hits.push({ set: s, prize: '1st prize · last 3 digits' }); return; }
    top.forEach(([l, tk]) => { if (tk.replace(/\D/g, '').endsWith(s)) hits.push({ set: s, prize: `${l} prize · last 4 digits` }); });
    (r.lower || []).forEach((pr) => { if (pr.list.includes(s)) hits.push({ set: s, prize: `${pr.label} prize${pr.amt ? ` · ${inr(pr.amt)}` : ''}` }); });
  });
  return hits;
}
// worked-out checks are kept until a result or a post changes (keeps the feed smooth)
const EV = new Map(); const WS = new Map();
const clearEv = () => { EV.clear(); WS.clear(); };
addEventListener('nk-res', clearEv); addEventListener('nk-social', clearEv);
export function evalPost(p) {
  const k = `${p.id}|${p.day}|${p.sets.join()}`;
  if (EV.has(k)) return EV.get(k);
  const h = matchSets(p.sets, p.day);
  const v = h == null ? { resolved: false, won: false, hits: [] } : { resolved: true, won: h.length > 0, hits: h };
  EV.set(k, v); return v;
}
export function winStats(uid) {
  if (WS.has(uid)) return WS.get(uid);
  const v = winStats0(uid); WS.set(uid, v); return v;
}
function winStats0(uid) {
  const posts = userPosts(uid); let resolved = 0; let won = 0;
  posts.forEach((p) => { const e = evalPost(p); if (e.resolved) { resolved += 1; if (e.won) won += 1; } });
  return { posts: posts.length, resolved, won, pct: resolved >= FOLLOW_MIN ? Math.round((won / resolved) * 100) : null };
}

// red dot: a player you follow posted after you last looked at the Following tab
export const hasNewFollowing = () => { const f = followingOf(); if (!f.length) return false; const seen = read('nk_seen_follow', 0); return C.posts.some((p) => f.includes(p.uid) && p.at > seen && p.at <= Date.now()); };
export const markFollowingSeen = () => { write('nk_seen_follow', Date.now()); };

// ---------- comments (safety filter, 30 a day, 3 reports hide) ----------
const watchingC = {};
function watchComments(id) {
  if (watchingC[id]) return;
  watchingC[id] = onSnapshot(query(collection(db, 'posts', id, 'comments'), orderBy('at', 'asc'), limit(200)), (s) => {
    C.comments[id] = s.docs.map(fix); bump(); fetchUsers(C.comments[id].map((c) => c.uid).filter((u) => u !== 'me'));
  }, () => {});
}
export const commentsOf = (id) => { watchComments(id); const h = read('nk_cmt_hidden', []); return (C.comments[id] || []).filter((c) => !h.includes(c.id) && (c.reports || 0) < 3); };
export const commentCount = (id) => { const p = C.posts.find((x) => x.id === id); return C.comments[id] ? commentsOf(id).length : (p && p.cmt) || 0; };
export function addComment(id, text) {
  if (!ok()) return { error: 'Please sign in to comment.' };
  const e = checkComment(text); if (e) return { error: e };
  const d = new Date().toDateString(); const cnt = read('nk_cmt_day', {}); if ((cnt[d] || 0) >= 30) return { error: 'You can comment 30 times a day.' };
  const cid = `c${Date.now().toString(36)}`;
  const c = { uid: myUid, text: text.trim(), at: Date.now(), reports: 0 };
  C.comments[id] = [...(C.comments[id] || []), { id: cid, ...c, uid: 'me' }];
  const b = writeBatch(db); b.set(doc(db, 'posts', id, 'comments', cid), c); b.update(doc(db, 'posts', id), { cmt: increment(1) }); b.commit().catch(fail);
  write('nk_cmt_day', { [d]: (cnt[d] || 0) + 1 }); bump();
  const p = C.posts.find((x) => x.id === id); if (p) inbox(p.uid, 'comment', id, text.trim());
  return {};
}
export function deleteComment(postId, cid) {
  C.comments[postId] = (C.comments[postId] || []).filter((c) => c.id !== cid); bump();
  const b = writeBatch(db); b.delete(doc(db, 'posts', postId, 'comments', cid)); b.update(doc(db, 'posts', postId), { cmt: increment(-1) }); b.commit().catch(fail);
}
export function hideComment(cid, postId) {
  const l = read('nk_cmt_hidden', []); l.push(cid); write('nk_cmt_hidden', l); bump();
  if (ok() && postId) updateDoc(doc(db, 'posts', postId, 'comments', cid), { reports: increment(1) }).catch(() => {});
}
export { checkComment };

// ---------- groups (public groups; members kept online) ----------
export const GROUPS = [
  { id: 'g1', name: 'Malabar Winners', about: 'Daily 3 digit and 4 digit picks' },
  { id: 'g2', name: 'Last 3 Digit Club', about: 'Only 1st prize last 3 digits' },
  { id: 'g3', name: '4 Digit Masters', about: 'Picks for the ₹5,000 to ₹100 prizes' },
];
const watchingG = {};
function watchGroup(gid) {
  if (watchingG[gid]) return;
  watchingG[gid] = onSnapshot(collection(db, 'groups', gid, 'members'), (s) => { C.members[gid] = s.docs.map((d) => toMe(d.id)); bump(); s.docs.forEach((d) => loadUserPosts(d.id)); }, () => {});
}
export const groupMembers = (gid) => { watchGroup(gid); return C.members[gid] || []; };
export const joinedGroups = () => GROUPS.filter((g) => groupMembers(g.id).includes('me')).map((g) => g.id);
export function toggleGroup(gid) {
  if (!ok()) return;
  const on = !groupMembers(gid).includes('me');
  C.members[gid] = on ? [...(C.members[gid] || []), 'me'] : (C.members[gid] || []).filter((u) => u !== 'me'); bump();
  const r = doc(db, 'groups', gid, 'members', myUid);
  (on ? setDoc(r, { at: Date.now() }) : deleteDoc(r)).catch(fail);
}
export const groupPosts = (gid) => { const m = groupMembers(gid); return C.posts.filter((p) => m.includes(p.uid)).slice(0, 40); };

// ---------- leaders (weekly / monthly / all time, by wins) ----------
export const BOARD = { week: { label: 'This week', days: 7 }, month: { label: 'This month', days: 30 }, all: { label: 'All time', days: 0 } };
export function leaders(period) {
  const cfg = BOARD[period] || BOARD.week; const from = cfg.days ? Date.now() - cfg.days * 864e5 : 0;
  const by = {};
  C.posts.forEach((p) => { if (p.at < from) return; const e = evalPost(p); if (!e.resolved) return; const s = by[p.uid] || (by[p.uid] = { uid: p.uid, resolved: 0, won: 0 }); s.resolved += 1; if (e.won) s.won += 1; });
  return Object.values(by).filter((s) => s.won > 0).sort((a, b) => b.won - a.won || a.resolved - b.resolved).slice(0, 10);
}

// ---------- delete my data / account ----------
export async function deleteMyPosts() {
  if (!ok()) return;
  try { const s = await getDocs(query(collection(db, 'posts'), where('uid', '==', myUid))); await Promise.all(s.docs.map((d) => deleteDoc(d.ref))); } catch (e) { fail(); }
  C.posts = C.posts.filter((p) => p.uid !== 'me'); bump();
}
export async function deleteAccountCloud() {
  if (!ok()) return;
  const uid = myUid;
  await deleteMyPosts();
  try {
    for (const sub of ['likes', 'following', 'inbox']) { const s = await getDocs(collection(db, 'users', uid, sub)); await Promise.all(s.docs.map((d) => deleteDoc(d.ref))); }
    await Promise.all(GROUPS.map((g) => deleteDoc(doc(db, 'groups', g.id, 'members', uid)).catch(() => {})));
    await deleteDoc(doc(db, 'tokens', uid)).catch(() => {});
    await deleteDoc(doc(db, 'users', uid));
    if (auth.currentUser) await auth.currentUser.delete().catch(() => {});
  } catch (e) { fail(); }
}

// ---------- Voting Numbers: polls/{date} holds counters c{place}_{digit} and n; votes/{uid} = one vote per player ----------
const watchedP = {};
export function pollOf(date) {
  if (!watchedP[date]) watchedP[date] = onSnapshot(doc(db, 'polls', date), (s) => { C['poll_' + date] = s.exists() ? s.data() : {}; bump(); }, () => {});
  return C['poll_' + date] || null;
}
export async function castVote(date, digits) {
  if (!ok()) return { error: 'Please sign in to vote.' };
  const b = writeBatch(db);
  b.set(doc(db, 'polls', date, 'votes', myUid), { d: digits.join(''), at: Date.now() });
  const inc = { n: increment(1) }; digits.forEach((d, i) => { inc[`c${i}_${d}`] = increment(1); });
  b.set(doc(db, 'polls', date), inc, { merge: true });
  try { await b.commit(); return {}; } catch (e) { return { error: 'You have already voted today.' }; }
}
