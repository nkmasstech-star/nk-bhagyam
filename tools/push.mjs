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

async function sendTopic(kind, t, to) {
  const id = await fcm.send({
    topic: kind,
    notification: { title: t.title, body: t.body },
    data: { to: to || '/home', kind },
    android: { priority: 'high', notification: { channelId: 'main', icon: 'ic_stat_m', color: '#1A8CFF' }, ttl: 6 * 3600 * 1000 },
  });
  console.log('sent', kind, id, '|', t.title);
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
  if (want === 'morning') { await sendTopic('morning', A.PUSH_TEXT.morning(td), '/nk'); await mark('morning'); }
  if (want === 'live') { await sendTopic('live', A.PUSH_TEXT.live(td), '/result/' + today); await mark('live'); }
  if (want === 'results' || want === 'next') {
    // the result must be final (verified on two sites, or the same complete result on two checks in a row)
    let r = null;
    for (let i = 0; i < 3 && !A.finalResult(td); i += 1) { r = await A.loadResult(td); if (!A.finalResult(td)) await sleep(75000); }
    const fin = A.finalResult(td);
    if (want === 'results') {
      if (!fin) { console.log('result not final yet', r && r.complete); return; }
      const w = A.winsFor(td);
      await sendTopic('results', A.PUSH_TEXT.results(td, w), w.length ? '/h3' : '/result/' + today); await mark('results');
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

await (MODE === 'activity' ? activity() : daily());
process.exit(0);
