// Notifications
// 1) From the app (push, English only, exactly 4 a day — sent by the server once Firebase is connected):
//    9:00 AM today's predictions · 3:00 PM live result soon · ~10-15 min after the full result: result + wins · 7:30 PM next draw's predictions
// 2) Between players: likes, comments, new followers, shares -> push (when the app is closed) + the bell list (when it is open)
// Every kind can be switched off in Settings > Notifications. Text never says "entertainment" (that is in the legal pages).
import { ls } from '../ui.jsx';

export const KINDS = [
  ['morning', '🌅', "Today's predictions (9 AM)", 'Fresh NK and 4D numbers for the day'],
  ['live', '🔴', 'Live result alert (3 PM)', 'When the draw is about to start'],
  ['results', '🏆', 'Full result and wins', 'Result updated and which predictions won'],
  ['next', '🔮', "Next draw's predictions (7:30 PM)", 'New numbers for tomorrow'],
  ['likes', '❤️', 'Likes', 'Someone liked your post'],
  ['comments', '💬', 'Comments', 'Someone commented on your post'],
  ['follows', '➕', 'New followers', 'Someone followed you'],
  ['shares', '📤', 'Shares', 'Someone shared your post'],
];
export const prefs = () => ({ ...Object.fromEntries(KINDS.map(([k]) => [k, true])), ...ls.get('nk_notif', {}) });
export const setPref = (k, v) => { ls.set('nk_notif', { ...prefs(), [k]: v }); dispatchEvent(new Event('nk-notif')); };
export const pushOn = () => ls.get('nk_push', true);

// the 4 daily messages (server uses the same wording; {game} etc. filled in)
export const PUSH_TEXT = {
  // y = { name, code, wins } of the previous draw when it had wins (push sender); otherwise the normal message
  morning: (g, y) => (y && y.wins && y.wins.length
    ? { title: `🎯 ${g.name} ${g.code} · predictions are ready — yesterday we won!`, body: `Yesterday's ${y.name} ${y.code} matched: ${y.wins.join(', ')}. Today's ABC Board, 3 Digit, BC, 4 Digit and 4D numbers are waiting. Open and check before the 3 PM draw.` }
    : { title: `🎯 ${g.name} ${g.code} · predictions are ready`, body: `Today's ABC Board, 3 Digit, BC, 4 Digit and 4D numbers are waiting. Did yesterday's numbers hit? Open and check before the 3 PM draw.` }),
  live: (g) => ({ title: `🔴 ${g.name} ${g.code} goes live in a few minutes`, body: `The draw starts at 3:00 PM. Watch every prize come in live and check your numbers the moment they appear.` }),
  results: (g, wins) => (wins.length
    ? { title: `🏆 ${g.name} ${g.code} · full result is out — we have wins!`, body: `Matched today: ${wins.join(', ')}. Tap to see the winning numbers and the full result.` }
    : { title: `✅ ${g.name} ${g.code} · full result is updated`, body: `All prizes are in and every prediction has been checked. Tap to see the full result and today's numbers.` }),
  next: (g) => ({ title: `🔮 Predictions for ${g.name} ${g.code} are ready`, body: `New numbers for ${g.when} are up: ABC Board, 3 Digit, BC, 4 Digit, Box and 4D. Take a look before tomorrow's draw.` }),
};

// the bell list (kept on this phone, newest first)
export const notes = () => ls.get('nk_notes', []);
export function addNote(kind, title, body, to, key) {
  if (!pushOn() || !prefs()[kind]) return;
  const l = notes();
  if (key && (l.some((n) => n.key === key) || ls.get('nk_notes_gone', []).includes(key))) return; // once only (and never back after a swipe-away)
  l.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind, title, body, to, key, at: Date.now(), read: false });
  ls.set('nk_notes', l.slice(0, 60));
  ls.set('nk_unread', l.filter((n) => !n.read).length);
  dispatchEvent(new Event('nk-unread'));
}
export function markRead(id) {
  const l = notes().map((n) => (id == null || n.id === id ? { ...n, read: true } : n));
  ls.set('nk_notes', l); ls.set('nk_unread', l.filter((n) => !n.read).length); dispatchEvent(new Event('nk-unread'));
}
// swiped away: gone from the list, and its key is remembered so the same message isn't added again
export function removeNote(id) {
  const all = notes(); const n = all.find((x) => x.id === id); if (!n) return;
  if (n.key) ls.set('nk_notes_gone', [n.key, ...ls.get('nk_notes_gone', [])].slice(0, 120));
  const l = all.filter((x) => x.id !== id);
  ls.set('nk_notes', l); ls.set('nk_unread', l.filter((x) => !x.read).length); dispatchEvent(new Event('nk-unread'));
}
