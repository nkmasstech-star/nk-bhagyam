// Push messages to a closed phone (Firebase Cloud Messaging).
// Daily messages go to topics, one per kind (morning, live, results, next); the switches in Settings > Notifications
// subscribe or unsubscribe this phone. Player activity (likes, comments, follows, shares) goes to this phone's token,
// saved in tokens/{uid} with the player's choices, and is sent by the GitHub sender (tools/push.mjs).
import { FirebaseMessaging } from '@capacitor-firebase/messaging';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../firebase.js';
import { prefs, pushOn } from './notify.js';
import { ls, go } from '../ui.jsx';

const DAILY = ['morning', 'live', 'results', 'next'];
const ACT = ['likes', 'comments', 'follows', 'shares'];
const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
let token = null; let started = false;

async function syncTopics() {
  const p = prefs(); const on = pushOn(); const was = ls.get('nk_topics', {});
  const now = {};
  for (const k of DAILY) {
    const want = on && p[k];
    try {
      if (want && !was[k]) await FirebaseMessaging.subscribeToTopic({ topic: k });
      if (!want && was[k]) await FirebaseMessaging.unsubscribeFromTopic({ topic: k });
      now[k] = want;
    } catch (e) { now[k] = was[k]; }
  }
  ls.set('nk_topics', now);
}
export async function saveToken() {
  if (!native() || !token) return;
  const u = auth.currentUser; if (!u) return;
  const p = prefs(); const on = pushOn();
  const want = Object.fromEntries(ACT.map((k) => [k, on && !!p[k]]));
  try { await setDoc(doc(db, 'tokens', u.uid), { token, prefs: want, at: Date.now() }); } catch (e) { /* try next time */ }
}
export async function dropToken(uid) { try { if (uid) await deleteDoc(doc(db, 'tokens', uid)); } catch (e) { /* ignore */ } }

export async function startPush() {
  if (!native() || started) return; started = true;
  try {
    let perm = await FirebaseMessaging.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') perm = await FirebaseMessaging.requestPermissions();
    if (perm.receive !== 'granted') return;
    await FirebaseMessaging.createChannel({ id: 'main', name: 'Results and predictions', importance: 4, visibility: 1 }).catch(() => {});
    const t = await FirebaseMessaging.getToken(); token = t.token;
    FirebaseMessaging.addListener('tokenReceived', (e) => { token = e.token; saveToken(); });
    FirebaseMessaging.addListener('notificationActionPerformed', (e) => {
      const to = e && e.notification && e.notification.data && e.notification.data.to;
      if (to) setTimeout(() => go(to), 300);
    });
    await syncTopics(); await saveToken();
    addEventListener('nk-notif', () => { syncTopics(); saveToken(); });
  } catch (e) { started = false; }
}
