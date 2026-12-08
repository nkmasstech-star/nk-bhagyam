// Remote switches, read from data/config.json in the GitHub repo. Changing that file changes every phone within a few
// minutes, without an app update. If the file can't be read, the last saved copy (or the defaults below) is used.
//
// data/config.json:
//   winnings  true/false            show the Winnings list (NK) and History Winning Predictions (4D)
//   winsFrom  "DD-MM-YYYY"          only wins on or after this date are listed (the day the app went live)
//   ads       true/false            false = no ads anywhere (rewarded features unlock directly)
//   notice    null or { id, text, link? }   one message card on Home; a new id shows again for players who closed the old one
//   update    null or { build, text }       players on a lower build number see an "Update available" popup
import { getJsonUrl } from './http.js';

const URL = 'https://raw.githubusercontent.com/nkmasstech-star/nk-bhagyam/main/data/config.json';
const KEY = 'nk_cfg';
export const DEFAULTS = { winnings: true, winsFrom: '08-12-2026', ads: true, notice: null, update: null };

let CFG = (() => { try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; } catch (e) { return { ...DEFAULTS }; } })();
export const cfg = () => CFG;

export async function loadConfig() {
  try {
    const c = await getJsonUrl(URL + '?t=' + Date.now());
    if (!c || typeof c !== 'object') return;
    CFG = { ...DEFAULTS, ...c };
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* full */ }
    dispatchEvent(new Event('nk-cfg'));
  } catch (e) { /* offline: keep the saved copy */ }
}

const iso = (dmy) => (dmy ? dmy.split('-').reverse().join('') : '');
// a finished draw's wins may be listed only from the go-live date on
export const winAllowed = (date) => CFG.winnings !== false && iso(date) >= iso(CFG.winsFrom || DEFAULTS.winsFrom);
export const adsOn = () => CFG.ads !== false;
