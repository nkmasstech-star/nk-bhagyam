import { withAd, InterstitialHost } from './ads.jsx';
import { useState, useEffect } from 'preact/hooks';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { loadDraws, cachedDraws, mergeToday, readResult, allDraws, ensureMonth, ensureAll } from './data/results.js';
import { TopBar, closeTopPopup, go, APP, IconHome, IconNK, Icon4D, IconUsers, IconUser, Logo, ls } from './ui.jsx';
import { Community, PostView } from './screens/Community.jsx';
import { Home } from './screens/Home.jsx';
import { Result } from './screens/Result.jsx';
import { Predictions } from './screens/Predictions.jsx';
import { ThreeDigit, FourDigit } from './screens/Digits.jsx';
import { A4Home, A4High, A4Repeated, A4Formats, A4Power } from './screens/A4.jsx';
import { setHistory } from './data/hist.js';
import { countOpen, shouldAskRating, rateLater, rateNow } from './data/rate.js';
import { checkSystemNotes } from './data/sysnotes.js';
import { predForCached, powerNK, predDay } from './data/predictions.js';
import { Spend } from './screens/Spend.jsx';
import { loadResult } from './data/results.js';
import { hasNewFollowing } from './social/store.js';
import { dmy, istNow, istMinutes } from './data/games.js';
import { Splash, NeedLogin, auth, isMember, asGuest, resumeSession } from './screens/Login.jsx';
import { startPosts } from './social/store.js';
import { History3, History3Day, History4, History4Day } from './screens/History.jsx';
import { Lucky } from './screens/Lucky.jsx';
import { Poll } from './screens/Poll.jsx';
import { Analytics } from './screens/Analytics.jsx';
import { Profile, Settings, Notifications } from './screens/Profile.jsx';
import { HowTo, Faq, Feedback, Legal, Agree } from './screens/Info.jsx';
import { Menu } from './screens/Menu.jsx';
import { startPush } from './data/push.js';
import { loadConfig, cfg } from './data/remote.js';
import { currentBuild } from './data/update.js';
import { openStore } from './data/rate.js';
import { RELEASE } from './ads.jsx';
import { NKHome, Frequency, Monthly, BoxCreator, PowerNK, Messages, MonthlyAnalysis } from './screens/NK.jsx';

function useRoute() {
  const read = () => location.hash.slice(1) || '/home';
  const [r, setR] = useState(read());
  useEffect(() => { const f = () => setR(read()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r;
}
const ALL_TABS = [['/home', 'Home', IconHome], ['/4d', '4D', Icon4D, '4d'], ['/nk', 'NK', IconNK, 'nk'], ['/community', 'Community', IconUsers, 'community'], ['/profile', 'Profile', IconUser]];
export const tabOn = () => ({ nk: true, '4d': true, community: true, ...ls.get('nk_tabs', {}) });

export function App() {
  const route = useRoute();
  const [splash, setSplash] = useState(!location.search.includes('nosplash'));
  // saved draw list shows at once; the fresh list replaces it when it arrives
  const [data, setData] = useState(() => { const c = cachedDraws(); if (c) { setHistory(c.draws); return { ...c, ready: true }; } return { draws: [], sample: true, ready: false }; });
  const [menu, setMenu] = useState(false);
  const [msg, setMsg] = useState('');
  const [, setTabsV] = useState(0);
  useEffect(() => { const f = () => setTabsV((n) => n + 1); addEventListener('nk-tabs', f); addEventListener('nk-final', f); addEventListener('nk-cfg', f); return () => { removeEventListener('nk-tabs', f); removeEventListener('nk-final', f); removeEventListener('nk-cfg', f); }; }, []);

  const refresh = () => loadDraws((r) => setData((d) => (d.ready ? d : (setHistory(r.draws), { ...r, ready: true })))).then((r) => {
    setHistory(r.draws); setData({ ...r, ready: true });
    // warm up the newest results in the background so opening a card is instant
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
    setTimeout(() => r.draws.slice(0, 6).forEach((d, i) => setTimeout(() => loadResult(d).catch(() => {}), i * 400)), 600);
    // work out today's predictions while the phone is idle, so NK / 4D pages open instantly
    // Power Numbers use last month's draws: fetch that one month file when the phone is idle
    idle(() => { const n = istNow(); const pm = new Date(n.getFullYear(), n.getMonth() - 1, 1); ensureMonth(`${pm.getFullYear()}-${String(pm.getMonth() + 1).padStart(2, '0')}`); });
    idle(() => { try { const td = predDay(); predForCached(td); powerNK(td.slice(6, 10) + '-' + td.slice(3, 5)); } catch (e) { /* ignore */ } });
  });
  useEffect(() => { loadConfig(); refresh(); resumeSession(); startPosts(); if (ls.get('nk_agreed', false)) setTimeout(startPush, 2500); }, []);
  // an older month was fetched from GitHub for a page: add its draws
  useEffect(() => { const f = () => { const list = allDraws(); setHistory(list); setData((d) => ({ ...d, draws: list, ready: true })); }; addEventListener('nk-hist', f); return () => removeEventListener('nk-hist', f); }, []);
  // 12:00 AM: the new day's draw card and its predictions appear straight away (checked every 20 s),
  // and from 3 PM today's result keeps being checked in the background until it is verified
  useEffect(() => {
    let day = dmy(istNow()); let lastV = 0; let pd = predDay();
    const id = setInterval(() => {
      const now = dmy(istNow());
      if (now !== day) {
        day = now;
        setData((d) => { const list = mergeToday(d.draws); setHistory(list); return { ...d, draws: list }; });
        refresh();
      }
      // 7:30 PM: next draw's predictions appear
      const p2 = predDay(); if (p2 !== pd) { pd = p2; dispatchEvent(new Event('nk-final')); }
      setData((d) => { try { checkSystemNotes(d.draws); } catch (e) { /* ignore */ } return d; });
      const m = istMinutes(); const r = readResult(now);
      if (m >= 15 * 60 && m <= 21 * 60 + 30 && !(r && r.verified) && Date.now() - lastV > 60000 && !location.hash.startsWith('#/result/' + now)) {
        lastV = Date.now();
        setData((d) => { const td = d.draws.find((x) => x.date === now); if (td) loadResult(td).catch(() => {}); return d; });
      }
    }, 20000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const sync = () => { try { const dark = document.documentElement.dataset.mode === 'dark'; const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {}); StatusBar.setBackgroundColor({ color: bg }).catch(() => {}); } catch (e) { /* web */ } };
    sync(); addEventListener('nk-theme', sync); return () => removeEventListener('nk-theme', sync);
  }, []);
  useEffect(() => {
    const m = () => setMenu(true); const t = (e) => { setMsg(e.detail); setTimeout(() => setMsg(''), Math.max(2400, String(e.detail).length * 55)); };
    addEventListener('nk-menu', m); addEventListener('nk-toast', t);
    return () => { removeEventListener('nk-menu', m); removeEventListener('nk-toast', t); };
  }, []);
  useEffect(() => {
    let h;
    CapApp.addListener('backButton', () => {
      if (closeTopPopup()) return;
      if (menu) { setMenu(false); return; }
      const top = ['#/home', '#/nk', '#/4d', '#/community', '#/profile', ''];
      if (!top.includes(location.hash)) history.back();
      else if (location.hash && location.hash !== '#/home') go('/home');
      else setExitStep((x) => (x ? null : 'ask')); // Exit or stay? (then rating, like Q Spot)
    }).then((x) => { h = x; }).catch(() => {});
    return () => h && h.remove();
  }, [menu]);
  // when the app comes back to the front, reload the draw list (new day card / new results)
  useEffect(() => { let h; CapApp.addListener('resume', () => { loadConfig(); refresh(); }).then((x) => { h = x; }).catch(() => {}); return () => h && h.remove(); }, []);

  // pages that need older days fetch them from GitHub (4D Analytics: every month; Monthly Chart: that month)
  useEffect(() => {
    if (route.startsWith('/a4') || route.startsWith('/freq')) ensureAll(); // all saved history
    if (route.startsWith('/monthly')) { const k = route.split('/')[2]; const n = istNow(); ensureMonth(k || `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`); }
  }, [route]);
  // "Update available" popup, switched on from data/config.json ({ update: { build, text } }); asked once a day
  const [build, setBuild] = useState(0);
  const [updSeen, setUpdSeen] = useState(() => ls.get('nk_upd_seen', ''));
  useEffect(() => { currentBuild().then(setBuild); }, []);
  const upd = cfg().update;
  const showUpd = RELEASE && upd && upd.build && build && build < upd.build && updSeen !== `${upd.build}|${dmy(istNow())}` && !splash;
  const closeUpd = () => { const k = `${upd.build}|${dmy(istNow())}`; ls.set('nk_upd_seen', k); setUpdSeen(k); };
  const [exitStep, setExitStep] = useState(null); // null | 'ask' | 'rate'
  useEffect(() => { countOpen(); }, []);
  const reallyExit = () => { setExitStep(null); try { CapApp.exitApp(); } catch (e) { /* web */ } };
  const onExit = () => { if (shouldAskRating()) setExitStep('rate'); else reallyExit(); };
  const [, setAuthV] = useState(0);
  useEffect(() => { const f = () => setAuthV((n) => n + 1); addEventListener('nk-auth', f); return () => removeEventListener('nk-auth', f); }, []);
  if (splash) return <Splash onDone={() => setSplash(false)} hide={() => { try { SplashScreen.hide({ fadeOutDuration: 0 }); } catch (e) { /* web */ } }} />;
  // first launch: agree to the terms once, then straight into the app (no login page; sign-in only where needed)
  if (!ls.get('nk_agreed', false) && !location.hash.startsWith('#/legal')) return <Agree onAccept={() => { ls.set('nk_agreed', true); setTimeout(startPush, 1500); if (!auth()) asGuest(); setAuthV((n) => n + 1); }} />;
  const member = isMember();

  const [path] = route.split('?');
  const seg = path.split('/').filter(Boolean);
  const draws = data.draws;
  let screen; let nav = false;
  switch (seg[0]) {
    case 'result': screen = <Result key={seg[1]} draws={draws} date={seg[1]} />; break;
    case 'predictions': screen = <Predictions draws={draws} />; nav = true; break;
    case 'nk': screen = <NKHome draws={draws} />; nav = true; break;
    case 'freq': screen = <Frequency draws={draws} />; break;
    case 'monthly': screen = <Monthly draws={draws} month={seg[1]} />; break;
    case 'box': screen = <BoxCreator />; break;
    case '4d': screen = <FourDigit draws={draws} tab />; nav = true; break;
    case 'p3': screen = <ThreeDigit draws={draws} sec={seg[1]} />; break;
    case 'nkpower': screen = <PowerNK draws={draws} />; break;
    case 'nkmsg': screen = <Messages draws={draws} />; break;
    case 'manalysis': screen = <MonthlyAnalysis draws={draws} />; break;
    case 'p4': screen = <FourDigit draws={draws} />; break;
    case 'h3': screen = seg[1] ? <History3Day draws={draws} date={seg[1]} /> : <History3 draws={draws} />; break;
    case 'h4': screen = seg[1] ? <History4Day draws={draws} date={seg[1]} /> : <History4 draws={draws} />; break;
    case 'lucky': screen = <Lucky draws={draws} n4={route.includes('n=4')} />; break;
    case 'a4': screen = seg[1] === 'hf' ? <A4High /> : seg[1] === 'rep' ? <A4Repeated /> : seg[1] === 'fmt' ? <A4Formats /> : seg[1] === 'power' ? <A4Power month={seg[2]} /> : <A4Home />; break;
    case 'poll': screen = <Poll draws={draws} />; break;
    case 'analytics': screen = <Analytics draws={draws} sample={data.sample} />; break;
    case 'profile': screen = <Profile guest={!member} />; nav = true; break;
    case 'community': screen = member ? <Community /> : <><TopBar /><NeedLogin what="Community" /></>; nav = true; break;
    case 'settings': screen = <Settings />; break;
    case 'notifications': screen = <Notifications />; break;
    case 'post': screen = member ? <PostView id={seg[1]} comments={location.hash.includes('c=1')} /> : <NeedLogin what="Community" />; break;
    case 'legal': screen = <Legal kind={seg[1]} />; break;
    case 'user': screen = member ? <Profile uid={seg[1]} /> : <NeedLogin what="Community" />; break;
    case 'spend': screen = <Spend />; break;
    case 'howto': screen = <HowTo />; break;
    case 'faq': screen = <Faq />; break;
    case 'feedback': screen = <Feedback />; break;
    default: screen = <Home draws={draws} ready={data.ready} sample={data.sample} onRefresh={refresh} />; nav = true;
  }
  const active = '/' + (seg[0] || 'home');
  const on = tabOn();
  const TABS = ALL_TABS.filter((t) => !t[3] || on[t[3]]);
  // red dots: new prediction not opened yet (4D / NK), new post from someone you follow (Community)
  const today = predDay(); // red dot comes back when the next draw's predictions appear (7:30 PM)
  if (active === '/4d') ls.set('nk_seen_4d', today);
  if (active === '/nk') ls.set('nk_seen_nk', today);
  const dot = { '/4d': ls.get('nk_seen_4d', '') !== today, '/nk': ls.get('nk_seen_nk', '') !== today, '/community': member && active !== '/community' && hasNewFollowing() };
  void ls;
  return (
    <div class="app">
      <div class="sbshield" />
      <main class={nav ? 'screen' : 'screen no-nav'}><div key={path} class={nav ? 'page' : 'page push'}>{screen}</div></main>
      {nav && (
        <nav class="nav"><div class="nav-in">
          {TABS.map(([p, l, Ic]) => <button key={p} class={active === p ? (l === 'NK' ? 'nv on nklogo' : 'nv on') : 'nv'} onClick={() => (p === '/4d' && active !== '/4d' ? withAd(() => go(p)) : go(p))} aria-label={l}>{l === 'NK' && active === p ? <img class="nvlogo" src="./nk-logo.png" alt="NK" /> : <Ic />}{l !== 'NK' && l !== '4D' && <span>{l}</span>}{dot[p] && <i class="ndot" />}</button>)}
        </div></nav>
      )}
      {menu && <Menu onClose={() => setMenu(false)} />}
      {showUpd && (
        <div class="exit-wrap" role="dialog" aria-modal="true">
          <div class="exit-scrim" onClick={closeUpd} />
          <div class="exit-box">
            <img src="./logo.png" alt="" width="54" height="54" style="border-radius:14px" />
            <div class="exit-title">Update available</div>
            <div class="meta" style="text-align:center;line-height:1.5">{upd.text || 'A new version of Malabar Results is ready with fixes and improvements.'}</div>
            <div class="exit-btns"><button class="qbtn ghost" onClick={closeUpd}>Later</button><button class="qbtn" onClick={() => { closeUpd(); openStore(); }}>Update</button></div>
          </div>
        </div>
      )}
      {exitStep && (
        <div class="exit-wrap" role="dialog" aria-modal="true">
          <div class="exit-scrim" onClick={() => setExitStep(null)} />
          {exitStep === 'ask' ? (
            <div class="exit-box">
              <img src="./logo.png" alt="" width="54" height="54" style="border-radius:14px" />
              <div class="exit-title">Exit or stay?</div>
              <div class="meta" style="text-align:center">Do you want to close Malabar Results?</div>
              <div class="exit-btns"><button class="qbtn ghost" onClick={() => setExitStep(null)}>Stay</button><button class="qbtn" onClick={onExit}>Exit</button></div>
            </div>
          ) : (
            <div class="exit-box">
              <div class="exit-stars">★★★★★</div>
              <div class="exit-title">Enjoying Malabar Results?</div>
              <div class="meta" style="text-align:center;line-height:1.5">A quick rating on Play Store helps us a lot. It takes only a few seconds.</div>
              <button class="qbtn" style="margin-top:6px" onClick={async () => { await rateNow(); reallyExit(); }}>Rate now</button>
              <button class="qbtn ghost" onClick={() => { rateLater(); reallyExit(); }}>Later, just exit</button>
            </div>
          )}
        </div>
      )}
      <InterstitialHost />
      {msg && <div class="toast">{msg}</div>}
    </div>
  );
}
