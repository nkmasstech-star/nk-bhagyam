// What the win picture shows for one finished draw: the 1st prize and one chip per thing that matched.
// Uses the same checks as the app's Winnings / History pages (src/screens/History.jsx).
import { c3, c4 } from '../src/screens/History.jsx';
import { inr, fmtLong } from '../src/data/games.js';

const DOT = (s) => s.split('').join('·');
export function winCard(d) {
  const chips = [];
  let ticket = '';
  try {
    const { r, c, p } = c3(d);
    if (r && r.first) ticket = r.first.ticket;
    if (c) {
      const res = c.res;
      if (c.p3.some((x) => x.tag === '3 DIGIT')) chips.push(['NK 3 Digit', res]);
      else if (c.p3.some((x) => x.tag === 'LAST 2')) chips.push(['NK Last 2', res.slice(-2)]);
      if (c.p4.some((x) => x.tag)) chips.push(['NK 4 Digit', res.length ? ticket.slice(-4) : '']);
      if (c.boardWin) chips.push(['ABC Board', DOT(c.boardPos.filter((b) => b.pos.length).map((b) => b.d).join(''))]);
      if (c.chart.length) chips.push(['Chart ' + c.chart.map((i) => 'ABC'[i]).join(''), DOT(c.chart.map((i) => res[i]).join(''))]);
      if (c.boxWin) chips.push(['Box', DOT(c.boxPos.map((j) => res[j]).join(''))]);
      if (c.bc && c.bc.some((x) => x.hit)) chips.push(['BC', res.slice(-2)]);
      if (c.power) chips.push(['Power', c.power]);
      void p;
    }
  } catch (e) { /* no NK data */ }
  try {
    const { r, hits } = c4(d);
    if (!ticket && r && r.first) ticket = r.first.ticket;
    const seen = new Set();
    hits.forEach((h) => { const k = h.n + h.amt; if (seen.has(k)) return; seen.add(k); chips.push(['4D ' + inr(h.amt), h.n]); });
  } catch (e) { /* no 4D data */ }
  return { name: d.name, code: d.code, date: d.date, when: fmtLong(d.date), ticket, chips: chips.slice(0, 7) };
}
