// Rating + exit (same as Q Spot 4D). Rating is asked only when the player chooses to EXIT the app (never while using it):
// - after the app has been opened at least 3 times
// - never again once they tapped "Rate now"
// - "Later" waits 7 days before asking again
// APP_ID must be the Play Store id the app is published under (changes when we move to the NK Guessing listing).
export const APP_ID = 'com.malabar.results';
const PLAY_URL = `https://play.google.com/store/apps/details?id=${APP_ID}`;
const K = { opens: 'nk_opens', rated: 'nk_rated', later: 'nk_rate_later' };
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* ignore */ } };
const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

export function countOpen() { set(K.opens, (Number(get(K.opens)) || 0) + 1); }
export function shouldAskRating() {
  if (get(K.rated) === '1') return false;
  if ((Number(get(K.opens)) || 0) < 3) return false;
  return Date.now() - (Number(get(K.later)) || 0) > 7 * 864e5;
}
export const rateLater = () => set(K.later, Date.now());
export function openStore() {
  const url = native() ? `market://details?id=${APP_ID}` : PLAY_URL;
  try { window.open(url, '_system'); } catch (e) { location.href = PLAY_URL; }
}
// Google's in-app review sheet; if Google does not show it, open the Play Store page instead
export async function rateNow() {
  set(K.rated, '1');
  if (!native()) { openStore(); return; }
  try { const { InAppReview } = await import('@capacitor-community/in-app-review'); await InAppReview.requestReview(); } catch (e) { openStore(); }
}
