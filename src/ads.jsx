// Ads (AdMob). TEST BUILD: Google's test ad units, so nothing here earns or can be clicked by mistake.
// At release only the ids below change (real NK Guessing / Malabar AdMob units, personal AdMob account).
//
// Where ads show (agreed Nov 30):
//  Full-screen (interstitial): tap any result card on Home (today's live card too), tap the 4D tab, tap any of the 6 NK tiles,
//                              tap Result Frequency. How often they really appear is set in AdMob (frequency capping).
//  Native (inside the page):   result page (between prize groups), each of the 6 NK tile pages (above the disclaimer),
//                              Voting page (under the full results), Box Creator, Community feed (one per few posts).
//  Rewarded (player chooses):  4D Lucky extra sets, Voting full results.
import { useState, useEffect, useRef } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { registerPlugin } from '@capacitor/core';
import { adsOn } from './data/remote.js';

// Test builds use Google's test ads; the Play Store build (npm run build:release) uses the real Malabar Results units.
export const RELEASE = import.meta.env.VITE_RELEASE === '1';
export const AD_TEST = !RELEASE;
const IDS = RELEASE ? {
  interstitial: 'ca-app-pub-1116963475189668/8264986798',
  rewarded: 'ca-app-pub-1116963475189668/6951905121',
  native: 'ca-app-pub-1116963475189668/9442337093',
} : {
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  native: 'ca-app-pub-3940256099942544/2247696110',
};
export const AD_FEED_EVERY = 4; // Community: one ad card after this many posts

const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
let admob = null; let ready = null;
function initAdMob() {
  if (!NATIVE) return Promise.resolve(false);
  if (!ready) ready = import('@capacitor-community/admob').then(async (m) => { admob = m; await m.AdMob.initialize({ initializeForTesting: AD_TEST }); return true; }).catch(() => false);
  return ready;
}

// ---------- full-screen ad: shown on the tap, then the page opens ----------
let listener = null;
export function withAd(next) { if (listener && adsOn()) listener(next); else next(); }
export function InterstitialHost() {
  const [cb, setCb] = useState(null); const [left, setLeft] = useState(3);
  useEffect(() => {
    if (NATIVE) {
      let loaded = false; let loading = false;
      const preload = () => {
        if (loading || loaded) return; loading = true;
        initAdMob().then(async (ok) => {
          if (ok) { try { await admob.AdMob.prepareInterstitial({ adId: IDS.interstitial, isTesting: AD_TEST }); loaded = true; } catch (e) { /* later */ } }
          loading = false;
        });
      };
      preload();
      listener = (done) => {
        if (!loaded) { done(); preload(); return; } // no ad ready (or capped): open the page at once
        loaded = false; let finished = false; const subs = [];
        const fin = () => { if (finished) return; finished = true; subs.forEach((h) => { try { h.remove(); } catch (e) { /* ignore */ } }); done(); setTimeout(preload, 1000); };
        (async () => {
          try {
            subs.push(await admob.AdMob.addListener(admob.InterstitialAdPluginEvents.Dismissed, fin));
            subs.push(await admob.AdMob.addListener(admob.InterstitialAdPluginEvents.FailedToShow, fin));
            await admob.AdMob.showInterstitial();
          } catch (e) { fin(); }
        })();
      };
      return () => { listener = null; };
    }
    // browser preview: a 3-second sample
    listener = (done) => { setLeft(3); setCb(() => done); };
    return () => { listener = null; };
  }, []);
  useEffect(() => { if (!cb || left <= 0) return undefined; const id = setTimeout(() => setLeft((x) => x - 1), 1000); return () => clearTimeout(id); }, [cb, left]);
  if (!cb) return null;
  const close = () => { const f = cb; setCb(null); f(); };
  return createPortal(
    <div class="ad-wrap" role="dialog" aria-modal="true"><div class="ad-box"><div class="ad-tag">Ad (test)</div><div class="ad-body">A short ad will play here.</div><button class="qbtn" disabled={left > 0} onClick={close}>{left > 0 ? `Wait ${left}s` : 'Continue'}</button></div></div>,
    document.body,
  );
}

// ---------- rewarded: the player chooses to watch; onReward runs after the ad (or at once if no ad loads) ----------
export function requestRewarded(onReward) {
  if (!adsOn()) { onReward(); return; } // ads switched off from config.json: unlock straight away
  if (!NATIVE) { withAd(onReward); return; }
  initAdMob().then(async (ok) => {
    if (!ok) { onReward(); return; }
    let rewarded = false; let finished = false; const subs = [];
    const fin = () => { if (finished) return; finished = true; subs.forEach((h) => { try { h.remove(); } catch (e) { /* ignore */ } }); if (rewarded) onReward(); };
    try {
      subs.push(await admob.AdMob.addListener(admob.RewardAdPluginEvents.Rewarded, () => { rewarded = true; }));
      subs.push(await admob.AdMob.addListener(admob.RewardAdPluginEvents.Dismissed, fin));
      subs.push(await admob.AdMob.addListener(admob.RewardAdPluginEvents.FailedToLoad, () => { rewarded = true; fin(); }));
      subs.push(await admob.AdMob.addListener(admob.RewardAdPluginEvents.FailedToShow, () => { rewarded = true; fin(); }));
      await admob.AdMob.prepareRewardVideoAd({ adId: IDS.rewarded, isTesting: AD_TEST });
      await admob.AdMob.showRewardVideoAd();
    } catch (e) { rewarded = true; fin(); }
  });
}

// ---------- native ad card: Google's NativeAdView drawn by the app over this space, following it while scrolling ----------
const NativeAds = NATIVE ? registerPlugin('NativeAds') : null;
const COVERS = '.qsheet-wrap, .qpop-wrap, .drawer, .ad-wrap, .exit-wrap, .qmenu, .ov';
const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function hex(c) {
  if (!c) return undefined;
  if (c.startsWith('#')) return c.length === 4 ? '#' + c.slice(1).split('').map((x) => x + x).join('') : c.slice(0, 7);
  const m = c.match(/\d+(\.\d+)?/g); if (!m) return undefined;
  return '#' + m.slice(0, 3).map((x) => Math.round(+x).toString(16).padStart(2, '0')).join('');
}
// Card heights (dp). Google's rule: the picture (MediaView) must be at least 120 x 120.
// medium (everywhere): padding 24 + header 44 + 1 text line 24 + picture 8+~128 + button 46  ->  ~275 (was ~380)
// small (4D page):     padding 20 + square picture 120  ->  140
const nativeH = (w, size) => (size === 'small' ? 140 : Math.round(146 + Math.max(122, (w - 24) / 2.6)));
// ads can be switched off from data/config.json
export const NativeAd = (p) => (adsOn() ? <NativeAdCard {...p} /> : null);
function NativeAdCard({ style, size = 'medium' }) {
  const ref = useRef(null);
  const [state, setState] = useState('loading'); const [h, setH] = useState(320);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    setH(nativeH(el.clientWidth || 340, size));
    if (!NATIVE) return undefined;
    let id = null; let dead = false; let raf = 0; let sub = null; let last = '';
    const loop = () => {
      if (dead) return;
      raf = requestAnimationFrame(loop);
      if (id == null || !ref.current) return;
      const r = ref.current.getBoundingClientRect();
      let bottom = window.innerHeight;
      const nav = document.querySelector('.nav-in'); if (nav) bottom = Math.min(bottom, nav.getBoundingClientRect().top - 6);
      const fab = document.querySelector('.qfab, .quickfab'); if (fab) bottom = Math.min(bottom, fab.getBoundingClientRect().top - 6);
      let top = 0; const bar = document.querySelector('.hdr, .bar'); if (bar) top = Math.max(0, bar.getBoundingClientRect().bottom);
      const visible = !document.querySelector(COVERS) && document.visibilityState === 'visible';
      const k = [r.left, r.top, r.width, r.height, top, bottom, visible].map((v) => (typeof v === 'number' ? Math.round(v) : v)).join(',');
      if (k === last) return; last = k;
      NativeAds.setBounds({ id, x: r.left, y: r.top, width: r.width, height: r.height, clipTop: top, clipBottom: bottom, visible }).catch(() => {});
    };
    initAdMob().then(async () => {
      if (dead) return;
      try {
        sub = await NativeAds.addListener('nativeAd', (e) => { if (e.id !== id) return; if (e.state === 'loaded') { setState('loaded'); last = ''; } if (e.state === 'failed') setState('failed'); });
        const th = { bg: hex(cssVar('--card')), text: hex(cssVar('--ink')), muted: hex(cssVar('--mute')), gold: hex(cssVar('--red2')), onGold: '#ffffff', border: hex(cssVar('--line')) };
        const r = await NativeAds.create({ adUnitId: IDS.native, theme: th, size });
        if (dead) { NativeAds.destroy({ id: r.id }); return; }
        id = r.id; loop();
      } catch (e) { setState('failed'); }
    });
    return () => { dead = true; cancelAnimationFrame(raf); if (sub) sub.remove(); if (id != null) NativeAds.destroy({ id }).catch(() => {}); };
  }, []);
  if (state === 'failed') return <div ref={ref} />;
  if (!NATIVE) {
    return (
      size === 'small'
        ? <div ref={ref} class="nad small" style={`height:${h}px;${style || ''}`}><div class="nad-media sq" /><div class="nad-col"><b>Sample ad</b><small><em>Ad</em> Your ad could be here</small><span /><div class="nad-cta">Open</div></div></div>
        : <div ref={ref} class="nad" style={`height:${h}px;${style || ''}`}>
          <div class="nad-head"><i class="nad-ic" /><div><b>Sample ad</b><small><em>Ad</em> Your ad could be here</small></div></div>
          <div class="nad-media" /><div class="nad-cta">Open</div>
        </div>
    );
  }
  return <div ref={ref} class={state === 'loaded' ? 'nad-slot on' : 'nad-slot'} style={state === 'loaded' ? `height:${h}px;${style || ''}` : 'height:0'} />;
}
