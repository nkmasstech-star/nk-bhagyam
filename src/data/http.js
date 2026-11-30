// Network reads for result pages, history files and the test-build check.
// On the phone they go through Capacitor's native HTTP (no CORS limits); Firebase keeps the normal browser network
// (the global CapacitorHttp patch is off, because it breaks Firestore's live connection).
import { CapacitorHttp } from '@capacitor/core';
const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
export async function getText(url) {
  if (native()) {
    const r = await CapacitorHttp.get({ url, responseType: 'text', headers: { 'Cache-Control': 'no-cache' } });
    if (r.status < 200 || r.status >= 300) throw new Error('HTTP ' + r.status);
    return typeof r.data === 'string' ? r.data : JSON.stringify(r.data);
  }
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}
export const getJsonUrl = async (url) => JSON.parse(await getText(url));
