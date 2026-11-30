// Community + profile layer (same features as Q Spot 4D).
// For now everything is kept on this phone with sample players; it moves to Firebase (shared for all users) later.
import { istNow, dmy, parseDmy, GAMES, inr } from '../data/games.js';
import { resultOrSample, finalResult } from '../data/predictions.js';
import { readResult } from '../data/results.js';
import { addNote } from '../data/notify.js';

const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
const bump = () => window.dispatchEvent(new Event('nk-social'));
// TEST ONLY until Firebase: a few sample players react to your new post so the bell and push flow can be tried
function sampleActivity(id) {
  const P = PLAYERS;
  setTimeout(() => addNote('likes', `${P[0].name} liked your post`, 'Tap to open your post', `/post/${id}`), 12000);
  setTimeout(() => addNote('comments', `${P[1].name} commented on your post`, '"Nice numbers, all the best!"', `/post/${id}?c=1`), 25000);
  setTimeout(() => addNote('follows', `${P[2].name} started following you`, 'Tap to see their profile', `/user/${P[2].uid}`), 40000);
}

export const NAME_EDITS = 3;
export const AVATAR_EDITS = 3;
export const NAME_MAX = 25;
export const MAX_SETS = 4;
export const FOLLOW_MIN = 4; // winning % shows after this many checked posts
export const CUTOFF_MIN = 13 * 60; // edit/delete until 1:00 PM IST (2 hours before the 3:00 PM draw)
export const REPORT_REASONS = ['Spam or advertising', 'Abuse or hate', 'Scam or false claim', 'Adult or inappropriate content', 'Other'];

const today = () => dmy(istNow());
const addDays = (s, n) => { const d = parseDmy(s); d.setDate(d.getDate() + n); return dmy(d); };
const gameOf = (date) => GAMES[parseDmy(date).getDay()];
const nowMin = () => { const n = istNow(); return n.getHours() * 60 + n.getMinutes(); };

// ---------- me ----------
export function me() {
  let u = read('nk_me', null);
  if (!u) { u = { uid: 'me', name: 'Malabar Player', avatar: 912, nameEdits: 0, avatarEdits: 0, joined: today() }; write('nk_me', u); }
  return u;
}
export const validName = (s) => s.length >= 2 && s.length <= NAME_MAX && /^[\p{L}\p{M} ]+$/u.test(s);
export function renameMe(name) {
  const u = me(); const n = name.trim().replace(/\s+/g, ' ');
  if ((u.nameEdits || 0) >= NAME_EDITS) return { error: 'No name changes left.' };
  if (!validName(n)) return { error: 'Use letters only (2 to 25).' };
  const nu = { ...u, name: n, nameEdits: (u.nameEdits || 0) + 1 }; write('nk_me', nu); bump(); return { user: nu };
}
export function setAvatar(a) {
  const u = me();
  if (a === u.avatar) return { user: u };
  if ((u.avatarEdits || 0) >= AVATAR_EDITS) return { error: 'No avatar changes left.' };
  const nu = { ...u, avatar: a, avatarEdits: (u.avatarEdits || 0) + 1 }; write('nk_me', nu); bump(); return { user: nu };
}

// ---------- sample players & posts (until the online community is connected) ----------
const PLAYERS = [
  { uid: 'u1', name: 'Rajesh Kumar', avatar: 101, followers: 128 },
  { uid: 'u2', name: 'Anitha', avatar: 25, followers: 86 },
  { uid: 'u3', name: 'Suresh Babu', avatar: 437, followers: 241 },
  { uid: 'u4', name: 'Lakshmi', avatar: 662, followers: 54 },
  { uid: 'u5', name: 'Muthu', avatar: 318, followers: 173 },
  { uid: 'u6', name: 'Faisal', avatar: 944, followers: 97 },
];
let seed = 11;
const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const rn = (len) => String(Math.floor(rnd() * 10 ** len)).padStart(len, '0');
function samplePosts() {
  const out = []; const t = today();
  for (let k = 0; k < 12; k += 1) {
    const date = addDays(t, -k);
    PLAYERS.forEach((p, i) => {
      seed = (parseDmy(date).getTime() / 864e5 + i * 31) % 233280;
      if (rnd() < 0.3) return;
      const res = resultOrSample({ date, code: gameOf(date).code + '-1' });
      const sets = [];
      const n = 2 + Math.floor(rnd() * 3);
      for (let j = 0; j < n; j += 1) sets.push(rnd() < 0.5 ? rn(3) : rn(4));
      // some players hit now and then (taken from that day's sample result)
      if (k > 0 && rnd() < 0.12 && res.lower && res.lower[3]) { const pool = res.lower[3].list; sets[0] = pool[Math.floor(rnd() * pool.length)]; }
      if (k > 0 && rnd() < 0.04 && res.first) sets[1] = res.first.ticket.slice(-3);
      out.push({ id: `s${i}_${date}`, uid: p.uid, day: date, at: parseDmy(date).getTime() + (8 + i) * 36e5, sets: [...new Set(sets)], edited: false, up: 3 + Math.floor(rnd() * 60), sample: true });
    });
  }
  return out;
}
let cache = null;
const sample = () => { const t = today(); if (!cache || cache.t !== t) cache = { t, list: samplePosts() }; return cache.list; };

export const userInfo = (uid) => (uid === 'me' ? me() : PLAYERS.find((p) => p.uid === uid) || { uid, name: 'Player', avatar: 0, followers: 0 });

// ---------- posts ----------
const mine = () => read('nk_posts', []);
export const allPosts = () => [...mine(), ...sample()].sort((a, b) => b.at - a.at);
export const userPosts = (uid) => allPosts().filter((p) => p.uid === uid);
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
export const postedToday = () => { const w = postWindow(); return w.open && mine().some((p) => p.day === w.day); };
// edit / delete until 1:00 PM of the post's draw day
export const cutoffPassed = (p) => { const t = today(); if (p.day === t) return nowMin() >= CUTOFF_MIN; return parseDmy(p.day) < parseDmy(t); };
export const canEdit = (p) => p.uid === 'me' && !p.edited && !cutoffPassed(p);
export const canDelete = (p) => p.uid === 'me' && !cutoffPassed(p);
export function validSets(sets) {
  if (!sets.length || sets.length > MAX_SETS) return 'Add 1 to 4 numbers.';
  if (sets.some((s) => !/^\d{3,4}$/.test(s))) return 'Every number needs 3 or 4 digits.';
  if (new Set(sets).size !== sets.length) return 'Remove repeated numbers.';
  return '';
}
export function createPost(sets) { const l = mine(); const id = `p${Date.now().toString(36)}`; sampleActivity(id); l.unshift({ id, uid: 'me', day: postWindow().day || today(), at: Date.now(), sets, edited: false, up: 0 }); write('nk_posts', l); bump(); }
export function editPost(id, sets) { write('nk_posts', mine().map((p) => (p.id === id ? { ...p, sets, edited: true } : p))); bump(); }
export function deletePost(id) { write('nk_posts', mine().filter((p) => p.id !== id)); bump(); }

// ---------- likes, saves, follows, blocks ----------
export const liked = (id) => !!read('nk_likes', {})[id];
export function toggleLike(id) { const l = read('nk_likes', {}); if (l[id]) delete l[id]; else l[id] = 1; write('nk_likes', l); bump(); }
export const likeCount = (p) => (p.up || 0) + (liked(p.id) ? 1 : 0);
export const savedIds = () => read('nk_saved', []);
export function toggleSave(id) { const l = savedIds(); const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.unshift(id); write('nk_saved', l); bump(); }
export const savedPosts = () => { const all = allPosts(); return savedIds().map((id) => all.find((p) => p.id === id)).filter(Boolean); };
export const followingOf = () => read('nk_follow', []);
export function toggleFollow(uid) { const l = followingOf(); const i = l.indexOf(uid); if (i >= 0) l.splice(i, 1); else l.push(uid); write('nk_follow', l); bump(); }
export const followersOf = (uid) => (uid === 'me' ? 0 : userInfo(uid).followers + (followingOf().includes(uid) ? 1 : 0));
export const blockedOf = () => read('nk_blocks', []);
export function toggleBlock(uid) { const l = blockedOf(); const i = l.indexOf(uid); if (i >= 0) l.splice(i, 1); else l.push(uid); write('nk_blocks', l); bump(); return i < 0; }
export function hidePost(id) { const l = read('nk_hide', []); if (!l.includes(id)) l.push(id); write('nk_hide', l); bump(); }
export function reportPost(id, reason) { const l = read('nk_reports', []); if (!l.some((r) => r.id === id)) l.push({ id, reason, at: Date.now() }); write('nk_reports', l); hidePost(id); }
export const visible = (list) => { const b = blockedOf(); const h = read('nk_hide', []); return list.filter((p) => p.uid === 'me' || (!b.includes(p.uid) && !h.includes(p.id))); };

// ---------- private saves ----------
export const myPicks = () => read('nk_picks', []);
export function addPick(sets) { const l = myPicks(); l.unshift({ id: `k${Date.now().toString(36)}`, day: today(), sets }); write('nk_picks', l.slice(0, 100)); bump(); }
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
export const hasNewFollowing = () => { const f = followingOf(); if (!f.length) return false; const seen = read('nk_seen_follow', 0); return allPosts().some((p) => f.includes(p.uid) && p.at > seen && p.at <= Date.now()); };
export const markFollowingSeen = () => { write('nk_seen_follow', Date.now()); };

// ---------- comments (Q Spot v1.3 rules: safety filter, 30 a day, report hides at 3) ----------
import { checkComment } from './textguard.js';
const SAMPLE_CMT = ['Good luck all 👍', 'Nice pick', 'Same number I got', 'Hope this comes today', 'Superb'];
export const commentsOf = (id) => {
  const mineC = read('nk_comments', {})[id] || [];
  let s = parseInt(String(id).replace(/\D/g, '').slice(-4) || '1', 10);
  const n = s % 3; const base = Array.from({ length: n }, (_, i) => ({ id: `${id}_s${i}`, uid: PLAYERS[(s + i) % PLAYERS.length].uid, text: SAMPLE_CMT[(s + i) % SAMPLE_CMT.length], at: Date.now() - (i + 1) * 36e5, sample: true }));
  return [...base, ...mineC].filter((c) => !(read('nk_cmt_hidden', []).includes(c.id)));
};
export const commentCount = (id) => commentsOf(id).length;
export function addComment(id, text) {
  const e = checkComment(text); if (e) return { error: e };
  const today = new Date().toDateString(); const cnt = read('nk_cmt_day', {}); if ((cnt[today] || 0) >= 30) return { error: 'You can comment 30 times a day.' };
  const all = read('nk_comments', {}); const l = all[id] || []; l.push({ id: `c${Date.now().toString(36)}`, uid: 'me', text: text.trim(), at: Date.now() }); all[id] = l; write('nk_comments', all);
  write('nk_cmt_day', { [today]: (cnt[today] || 0) + 1 }); bump(); return {};
}
export function deleteComment(postId, cid) { const all = read('nk_comments', {}); all[postId] = (all[postId] || []).filter((c) => c.id !== cid); write('nk_comments', all); bump(); }
export function hideComment(cid) { const l = read('nk_cmt_hidden', []); l.push(cid); write('nk_cmt_hidden', l); bump(); }
export { checkComment };

// ---------- groups (sample public groups until online) ----------
export const GROUPS = [
  { id: 'g1', name: 'Malabar Winners', about: 'Daily 3 digit and 4 digit picks', members: 214 },
  { id: 'g2', name: 'Last 3 Digit Club', about: 'Only 1st prize last 3 digits', members: 128 },
  { id: 'g3', name: 'Kozhikode Friends', about: 'Friends sharing numbers', members: 61 },
];
export const joinedGroups = () => read('nk_groups', []);
export function toggleGroup(id) { const l = joinedGroups(); const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.push(id); write('nk_groups', l); bump(); }
export const groupPosts = (gid) => { const i = GROUPS.findIndex((g) => g.id === gid); return allPosts().filter((p, k) => p.uid !== 'me' && (k + i) % 3 === 0).slice(0, 20); };

// ---------- leaders (weekly / monthly / all time, by wins) ----------
export const BOARD = { week: { label: 'This week', days: 7 }, month: { label: 'This month', days: 30 }, all: { label: 'All time', days: 0 } };
export function leaders(period) {
  const cfg = BOARD[period] || BOARD.week; const from = cfg.days ? Date.now() - cfg.days * 864e5 : 0;
  const by = {};
  allPosts().forEach((p) => { if (p.at < from) return; const e = evalPost(p); if (!e.resolved) return; const s = by[p.uid] || (by[p.uid] = { uid: p.uid, resolved: 0, won: 0 }); s.resolved += 1; if (e.won) s.won += 1; });
  return Object.values(by).filter((s) => s.won > 0).sort((a, b) => b.won - a.won || a.resolved - b.resolved).slice(0, 10);
}
export function createPostWithText(sets, text) { const l = mine(); const id = `p${Date.now().toString(36)}`; sampleActivity(id); l.unshift({ id, uid: 'me', day: postWindow().day || today(), at: Date.now(), sets, text: text || '', edited: false, up: 0 }); write('nk_posts', l); bump(); }
export function editPostWithText(id, sets, text) { write('nk_posts', mine().map((p) => (p.id === id ? { ...p, sets, text: text || '', edited: true } : p))); bump(); }
