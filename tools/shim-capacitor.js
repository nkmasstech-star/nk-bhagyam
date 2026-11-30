// Node stand-in for @capacitor/core: the app's "native" HTTP becomes plain fetch (used by tools/push.mjs)
const UA = { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' };
export const CapacitorHttp = {
  async get({ url }) { const r = await fetch(url, { headers: UA }); return { status: r.status, data: await r.text() }; },
};
export const Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android' };
export const registerPlugin = () => new Proxy({}, { get: () => async () => ({}) });
