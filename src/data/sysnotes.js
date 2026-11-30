// App messages in the bell list, made on this phone from the same rules as the 4 daily push messages.
// (Push to a closed phone comes from the server once Firebase is connected.)
import { istNow, dmy, istMinutes, fmtShort } from './games.js';
import { drawOn } from './results.js';
import { finalResult, predDay } from './predictions.js';
import { c3, c4 } from '../screens/History.jsx';
import { addNote, PUSH_TEXT } from './notify.js';
import { inr } from './games.js';

export function winsFor(d) {
  const w = [];
  try { const { c } = c3(d); if (c && c.win) w.push(`NK ${c.tags.join(', ')}`); } catch (e) { /* no data */ }
  try { const { hits } = c4(d); if (hits.length) w.push(`4D ${[...new Set(hits.map((h) => inr(h.amt)))].join(', ')} prize`); } catch (e) { /* no data */ }
  return w;
}
export function checkSystemNotes(draws) {
  if (!draws || !draws.length) return;
  const today = dmy(istNow()); const m = istMinutes(); const td = drawOn(today, draws);
  const put = (kind, t, to, key) => addNote(kind, t.title, t.body, to, key);
  if (m >= 9 * 60 && m < 15 * 60) put('morning', PUSH_TEXT.morning(td), '/nk', 'm' + today);
  if (m >= 15 * 60 && m < 15 * 60 + 40 && !finalResult(td)) put('live', PUSH_TEXT.live(td), '/result/' + today, 'l' + today);
  if (finalResult(td)) put('results', PUSH_TEXT.results(td, winsFor(td)), winsFor(td).length ? '/h3' : '/result/' + today, 'r' + today);
  const pd = predDay();
  if (pd !== today) { const nd = drawOn(pd, draws); put('next', PUSH_TEXT.next({ ...nd, when: fmtShort(pd) }), '/nk', 'n' + pd); }
}
