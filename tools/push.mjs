// Push sender (runs on GitHub Actions, signs in to Firebase with keyless Workload Identity).
// Modes:
//   daily    - picks the message for the current IST time: 9 AM morning, ~2:50 PM live, 3:30-6:30 PM full result + wins
//              (once, as soon as the result is final), 7:30 PM next draw's predictions. Each message goes out once a day.
//   activity - likes / comments / follows / shares waiting in pushq -> the player's phone (if they allow that kind)
// Usage: node tools/push.mjs daily|activity [kind]   (kind forces one daily message, for testing)
import { parseHTML } from 'linkedom';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

const mem = new Map();
globalThis.window = globalThis;
globalThis.Capacitor = { isNativePlatform: () => true };
globalThis.DOMParser = class { parseFromString(html) { return parseHTML(html).document; } };
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: () => null, get length() { return 0; } };
Object.defineProperty(globalThis, 'localStorage', { value: new Proxy(globalThis.localStorage, { ownKeys: () => [...mem.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }) });
globalThis.dispatchEvent = () => true; globalThis.addEventListener = () => {};
globalThis.Event = class { constructor(t) { this.type = t; } }; globalThis.CustomEvent = globalThis.Event;
globalThis.document = parseHTML('<html><body></body></html>').document;

let A = null; // the app's code, loaded only for daily messages
const MODE = process.argv[2] || 'daily';
const FORCE = process.argv[3] || '';
initializeApp({ credential: applicationDefault(), projectId: 'malabar-results' });
const db = getFirestore(); const fcm = getMessaging();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// image: an https picture shown when the notification is pulled down (win days)
const msgFor = (kind, t, to, image) => ({
  notification: { title: t.title, body: t.body, ...(image ? { imageUrl: image } : {}) },
  data: { to: to || '/home', kind },
  android: { priority: 'high', notification: { channelId: 'main', icon: 'ic_stat_m', color: '#1A8CFF', ...(image ? { imageUrl: image } : {}) }, ttl: 6 * 3600 * 1000 },
});
async function sendTopic(kind, t, to, image) {
  const id = await fcm.send({ topic: kind, ...msgFor(kind, t, to, image) });
  console.log('sent', kind, id, '|', t.title, image ? '| with picture' : '');
}

// ---------- win picture: drawn here, saved in the repo's "win-cards" branch, linked in the notification ----------
const REPO = process.env.GITHUB_REPOSITORY || 'nkmasstech-star/nk-bhagyam';
const BR = 'win-cards';
async function gh(path, opts = {}) {
  const r = await fetch('https://api.github.com/repos/' + REPO + path, { ...opts, headers: { Authorization: 'Bearer ' + process.env.GITHUB_TOKEN, Accept: 'application/vnd.github+json', ...(opts.headers || {}) } });
  if (!r.ok && r.status !== 404) throw new Error('GitHub ' + r.status + ' ' + (await r.text()).slice(0, 200));
  return r.status === 404 ? null : r.json();
}
async function publishPicture(file, name) {
  if (!(await gh('/git/ref/heads/' + BR))) { // first time: make the branch from main
    const main = await gh('/git/ref/heads/main');
    await gh('/git/refs', { method: 'POST', body: JSON.stringify({ ref: 'refs/heads/' + BR, sha: main.object.sha }) });
  }
  const { readFileSync } = await import('node:fs');
  const path = 'win/' + name;
  const old = await gh('/contents/' + path + '?ref=' + BR);
  await gh('/contents/' + path, { method: 'PUT', body: JSON.stringify({ message: 'Win picture ' + name + ' [skip ci]', branch: BR, content: readFileSync(file).toString('base64'), ...(old ? { sha: old.sha } : {}) }) });
  return `https://raw.githubusercontent.com/${REPO}/${BR}/${path}`;
}
async function winPicture(d) {
  try {
    const w = A.winCard(d);
    if (!w.ticket || !w.chips.length) return null;
    const { renderCard } = await import('./win-card.mjs');
    const file = `/tmp/win-${d.date}.jpg`;
    await renderCard(w, file);
    const url = await publishPicture(file, `win-${d.date}.jpg`);
    console.log('win picture', url, JSON.stringify(w.chips));
    return url;
  } catch (e) { console.log('win picture failed, sending text only:', e.message); return null; }
}

// test: the newest registered phone gets the win notification of the most recent draw that had a win
async function winTest() {
  A = await import('./.push-app.mjs');
  const { draws } = await A.loadDraws(); A.setHistory(draws);
  let d = null;
  for (const x of draws.slice(0, 40)) { if (!A.finalResult(x)) await A.loadResult(x).catch(() => {}); if (A.finalResult(x) && A.winsFor(x).length) { d = x; break; } }
  if (!d) { console.log('no win in recent draws'); return; }
  const pic = await winPicture(d);
  const snap = await db.collection('tokens').orderBy('at', 'desc').limit(6).get();
  const t = A.PUSH_TEXT.results(d, A.winsFor(d));
  for (const doc of snap.docs) { // newest phone that is still registered
    const x = doc.data(); console.log('token doc', doc.id, 'saved', new Date(x.at).toISOString(), String(x.token).slice(0, 12) + '…');
    try {
      const id = await fcm.send({ token: x.token, ...msgFor('results', { title: '[TEST] ' + t.title, body: t.body }, '/h3', pic) }); console.log('test sent', id, d.date, pic);
      const id2 = await fcm.send({ token: x.token, ...msgFor('results', { title: '[TEST 2] Plain text check', body: 'If you see this, push works. Picture test is the other message.' }, '/home') }); console.log('plain sent', id2);
      return;
    } catch (e) { console.log('skip old token', doc.id, e.code || e.message); }
  }
  console.log('no registered phone');
}

async function daily() {
  A = await import('./.push-app.mjs');
  const today = A.dmy(A.istNow()); const m = A.istMinutes();
  const stRef = db.doc('meta/push'); const st = (await stRef.get()).data() || {};
  const done = (k) => st[k] === today; const mark = async (k) => { st[k] = today; await stRef.set(st); };
  const { draws } = await A.loadDraws(); A.setHistory(draws);
  const td = A.drawOn(today, draws);
  const want = FORCE || (m >= 8 * 60 + 40 && m < 11 * 60 ? 'morning' : m >= 14 * 60 + 30 && m < 15 * 60 + 15 ? 'live' : m >= 15 * 60 + 15 && m < 19 * 60 ? 'results' : m >= 19 * 60 + 20 && m < 22 * 60 ? 'next' : '');
  console.log('IST', today, Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'), 'draw', td.name, td.code, '->', want || 'nothing now');
  if (!want || (done(want) && !FORCE)) return;
  if (want === 'morning') {
    // the previous finished draw: if our numbers won there, say so (with its win picture)
    let y = null; let pic = null;
    const prev = draws.find((x) => x.date !== today && /\d/.test(x.date) && x.date.split('-').reverse().join('') < today.split('-').reverse().join(''));
    if (prev) {
      if (!A.finalResult(prev)) await A.loadResult(prev).catch(() => {});
      const w = A.finalResult(prev) ? A.winsFor(prev) : [];
      if (w.length) { y = { name: prev.name, code: prev.code, wins: w }; pic = await winPicture(prev); }
      console.log('previous draw', prev.date, prev.code, 'wins:', w.join(' | ') || 'none');
    }
    await sendTopic('morning', A.PUSH_TEXT.morning(td, y), '/nk', pic); await mark('morning');
  }
  if (want === 'live') { await sendTopic('live', A.PUSH_TEXT.live(td), '/result/' + today); await mark('live'); }
  if (want === 'results' || want === 'next') {
    // the result must be final (verified on two sites, or the same complete result on two checks in a row)
    let r = null;
    for (let i = 0; i < 3 && !A.finalResult(td); i += 1) { r = await A.loadResult(td); if (!A.finalResult(td)) await sleep(75000); }
    const fin = A.finalResult(td);
    if (want === 'results') {
      if (!fin) { console.log('result not final yet', r && r.complete); return; }
      const w = A.winsFor(td);
      const pic = w.length ? await winPicture(td) : null;
      await sendTopic('results', A.PUSH_TEXT.results(td, w), w.length ? '/h3' : '/result/' + today, pic); await mark('results');
    } else {
      const any = A.readResult(td.date);
      if (!fin && !FORCE && any && any.first) { console.log('no final result yet, next predictions wait'); return; } // no draw today: send anyway
      const t = new Date(A.istNow().getTime() + 864e5); const nd = A.dmy(t);
      const next = A.drawOn(nd, draws);
      await sendTopic('next', A.PUSH_TEXT.next({ ...next, when: A.fmtShort(nd) }), '/nk'); await mark('next');
    }
  }
}

const TXT = {
  like: ['likes', (x) => `❤️ ${x.from} liked your post`, () => 'Your numbers are getting noticed. Tap to see your post.'],
  comment: ['comments', (x) => `💬 ${x.from} commented on your post`, (x) => (x.text ? `"${x.text}"` : 'Tap to read and reply.')],
  follow: ['follows', (x) => `➕ ${x.from} started following you`, () => 'They will see your next numbers. Tap to see their profile.'],
  share: ['shares', (x) => `📤 ${x.from} shared your post`, () => 'Your numbers are going around. Tap to see your post.'],
};
async function activity() {
  const q = await db.collection('pushq').orderBy('at').limit(300).get();
  console.log('waiting', q.size);
  const tok = new Map();
  for (const d of q.docs) {
    const x = d.data(); const t = TXT[x.type];
    try {
      if (t && Date.now() - (x.at || 0) < 6 * 3600e3) {
        if (!tok.has(x.to)) tok.set(x.to, (await db.doc('tokens/' + x.to).get()).data() || null);
        const k = tok.get(x.to);
        if (k && k.token && k.prefs && k.prefs[t[0]]) {
          const to = x.type === 'follow' ? `/user/${x.fromUid}` : `/post/${x.postId}${x.type === 'comment' ? '?c=1' : ''}`;
          await fcm.send({ token: k.token, notification: { title: t[1](x), body: t[2](x) }, data: { to, kind: t[0] }, android: { priority: 'high', notification: { channelId: 'main', icon: 'ic_stat_m', color: '#1A8CFF', tag: d.id } } })
            .catch(async (e) => { console.log('token failed', x.to, e.code); if (String(e.code).includes('registration-token-not-registered')) await db.doc('tokens/' + x.to).delete(); });
        }
      }
    } finally { await d.ref.delete(); }
  }
}

// ---------- admin panel (masstech-apps.web.app/admin) ----------
// pub/push { queue: [{ id, title, body, to, at }], sent: [ids] } -> every phone (all daily topics); pub/config -> data/config.json
const ALL = "'morning' in topics || 'live' in topics || 'results' in topics || 'next' in topics";
async function adminTasks() {
  try {
    const ref = db.doc('pub/push'); const s = await ref.get(); const x = s.exists ? s.data() : {};
    const sent = new Set(x.sent || []);
    for (const m of (x.queue || [])) {
      if (sent.has(m.id) || Date.now() - (m.at || 0) > 24 * 3600e3) continue;
      const id = await fcm.send({ condition: ALL, notification: { title: String(m.title).slice(0, 65), body: String(m.body || '').slice(0, 240) }, data: { to: m.to || '/home', kind: 'admin' }, android: { priority: 'high', notification: { channelId: 'main', icon: 'ic_stat_m', color: '#1A8CFF' }, ttl: 12 * 3600 * 1000 } });
      console.log('admin push', m.id, id); sent.add(m.id);
      await ref.set({ sent: [...sent].slice(-60) }, { merge: true });
    }
  } catch (e) { console.log('admin push failed', e.message); }
  try {
    const c = await db.doc('pub/config').get();
    if (!c.exists || !process.env.GITHUB_TOKEN) return;
    const want = c.data(); const keep = ['winnings', 'winsFrom', 'ads', 'notice', 'update'];
    const cur = await gh('/contents/data/config.json?ref=main');
    const old = JSON.parse(Buffer.from(cur.content, 'base64').toString());
    const next = { ...old }; for (const k of keep) if (k in want) next[k] = want[k];
    if (JSON.stringify(next) === JSON.stringify(old)) return;
    await gh('/contents/data/config.json', { method: 'PUT', body: JSON.stringify({ message: 'App switches changed on the admin page [skip ci]', branch: 'main', sha: cur.sha, content: Buffer.from(JSON.stringify(next, null, 2) + '\n').toString('base64') }) });
    console.log('config.json updated', JSON.stringify(next));
  } catch (e) { console.log('config sync failed', e.message); }
}

await (MODE === 'activity' ? Promise.all([activity(), adminTasks()]) : MODE === 'wintest' ? winTest() : daily());
process.exit(0);
