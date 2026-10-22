import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ArrowLeft, Images, Moon, SpeakerHigh, SpeakerSlash, Sticker, Sun } from '@phosphor-icons/react';
import { useStore } from './state/store.jsx';
import { setMuted } from './lib/sound.js';
import { applyTheme, onSystemThemeChange, resolveTheme, saveThemePref } from './lib/theme.js';
import { spring } from './motion/tokens.js';
import { KIOSK_IDLE_SECONDS, shapeById } from './config.js';
import { IconButton } from './components/ui.jsx';
import { Logo, SiteFooter, SiteNav } from './components/landing/SiteChrome.jsx';
import { AppUpdates, InstallButton, RestoredToast } from './components/AppInstall.jsx';
import { FeedbackDialog } from './components/Feedback.jsx';
import { ShareDialog } from './components/ShareApp.jsx';
import Home from './screens/Home.jsx';

// Only the landing page ships in the first download. Every other screen is its own chunk,
// fetched in the background once the page is idle (or right away if you jump straight to it).
const legal = () => import('./screens/Legal.jsx');
const LOADERS = {
  setup: () => import('./screens/Setup.jsx'),
  camera: () => import('./screens/Camera.jsx'),
  memes: () => import('./screens/Memes.jsx'),
  vote: () => import('./screens/Vote.jsx'),
  customize: () => import('./screens/Customize.jsx'),
  result: () => import('./screens/Result.jsx'),
  gallery: () => import('./screens/Gallery.jsx'),
  maker: () => import('./screens/Maker.jsx'),
  privacy: () => legal().then((m) => ({ default: m.Privacy })),
  terms: () => legal().then((m) => ({ default: m.Terms })),
};
const SCREENS = { home: Home, ...Object.fromEntries(Object.entries(LOADERS).map(([id, load]) => [id, lazy(load)])) };
function preloadScreens() {
  const run = () => Object.values(LOADERS).forEach((load) => load().catch(() => {}));
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 2000);
}
// Marketing-style pages get the site nav + full footer; the photobooth flow gets back/steps.
const SITE_PAGES = ['home', 'privacy', 'terms', 'gallery', 'maker'];
const STEP = {
  setup: 'Setup', camera: 'Shoot', memes: 'Memes', vote: 'Vote', customize: 'Style', result: 'Print',
};
// Steps and back targets per mode: classic matches memes after shooting, battle votes,
// the other meme-led modes go straight to styling.
function flowFor(mode) {
  const middle = mode === 'classic' ? ['memes'] : mode === 'battle' ? ['vote'] : []; // photobooth: straight to styling
  const ids = ['setup', 'camera', ...middle, 'customize', 'result'];
  const back = { setup: 'home' };
  ids.forEach((id, i) => { if (i > 0) back[id] = ids[i - 1]; });
  return { steps: ids.map((id) => ({ id, label: STEP[id] })), back };
}

export default function App() {
  const { state, actions } = useStore();
  const Current = SCREENS[state.screen];
  const kiosk = state.kiosk.enabled;
  const sitePage = SITE_PAGES.includes(state.screen);
  const { steps, back } = flowFor(state.mode);
  const stepIndex = steps.findIndex((s) => s.id === state.screen);

  useEffect(() => { const t = setTimeout(preloadScreens, 1200); return () => clearTimeout(t); }, []);

  // Event mode: if guests walk away mid-flow, reset for the next group after a while.
  useEffect(() => {
    if (!kiosk || !['setup', 'memes', 'vote', 'customize'].includes(state.screen)) return;
    let t;
    const arm = () => {
      clearTimeout(t);
      t = setTimeout(() => { actions.newSession(); actions.go('home', -1); }, KIOSK_IDLE_SECONDS * 2000);
    };
    arm();
    window.addEventListener('pointerdown', arm);
    window.addEventListener('keydown', arm);
    return () => { clearTimeout(t); window.removeEventListener('pointerdown', arm); window.removeEventListener('keydown', arm); };
  }, [kiosk, state.screen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setMuted(state.muted), [state.muted]);
  // Home screen shortcuts (manifest "shortcuts"): /?go=booth | daily | gallery.
  useEffect(() => {
    let go = null;
    try { go = new URLSearchParams(location.search).get('go'); } catch { /* ignore */ }
    if (!go) return;
    try { history.replaceState(null, '', location.pathname); } catch { /* ignore */ }
    if (go === 'gallery') actions.go('gallery', 1);
    else if (go === 'daily') { actions.setMode('daily'); actions.startBooth(); }
    else if (go === 'booth') actions.startBooth();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Invite link: go straight to Setup, where the remote panel has the code filled in.
  useEffect(() => { if (state.joinCode && state.screen === 'home' && !kiosk) actions.startBooth(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Theme: follow the device until the user picks light or dark.
  const [theme, setTheme] = useState(() => resolveTheme(state.themePref));
  const first = useState({ v: true })[0];
  useEffect(() => {
    setTheme(applyTheme(state.themePref, { animate: !first.v }));
    first.v = false;
    if (state.themePref !== 'system') return undefined;
    return onSystemThemeChange(() => setTheme(applyTheme('system', { animate: true })));
  }, [state.themePref]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    // Picking the same theme the device already uses goes back to following the device.
    const pref = next === resolveTheme('system') ? 'system' : next;
    saveThemePref(pref);
    actions.set({ themePref: pref });
  };
  useEffect(() => { if (!state.pendingSection) window.scrollTo({ top: 0 }); }, [state.screen]); // eslint-disable-line react-hooks/exhaustive-deps

  const themeToggle = (
    <IconButton
      label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="theme-toggle"
      onClick={toggleTheme}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={theme} style={{ display: 'grid' }}
          initial={{ opacity: 0, rotate: -90, scale: 0.5 }} animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 90, scale: 0.5 }} transition={spring.pop}>
          {theme === 'dark' ? <Sun /> : <Moon />}
        </motion.span>
      </AnimatePresence>
    </IconButton>
  );

  const soundToggle = (
    <IconButton
      label={state.muted ? 'Turn sound on' : 'Turn sound off'}
      aria-pressed={!state.muted}
      onClick={() => actions.set({ muted: !state.muted })}
    >
      {state.muted ? <SpeakerSlash /> : <SpeakerHigh />}
    </IconButton>
  );

  return (
    // reducedMotion="user": with prefers-reduced-motion, transform animations become instant, leaving simple fades.
    <MotionConfig reducedMotion="user">
      <div className={`app ${sitePage && !kiosk ? 'is-site' : 'is-flow'} ${kiosk ? 'is-kiosk' : ''}`} style={{ '--shot-ar': shapeById(state.photoShape).ratio }}>
        <header className={`topbar ${sitePage && !kiosk ? 'topbar-site' : 'topbar-flow'}`}>
          <div className="topbar-inner">
            <div className="topbar-left">
              <AnimatePresence initial={false}>
                {back[state.screen] && (
                  <motion.span key="back" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={spring.pop}>
                    <IconButton label="Back" onClick={() => actions.go(back[state.screen], -1)}><ArrowLeft /></IconButton>
                  </motion.span>
                )}
              </AnimatePresence>
              <Logo />
            </div>

            {sitePage && !kiosk ? (
              <SiteNav />
            ) : (
              stepIndex >= 0 && (
                <ol className="steps" aria-label={`Step ${stepIndex + 1} of ${steps.length}: ${steps[stepIndex].label}`}>
                  {steps.map((s, i) => (
                    <li key={s.id} className={i < stepIndex ? 'is-done' : i === stepIndex ? 'is-current' : ''}>
                      <span className="step-bar">
                        {i === stepIndex && <motion.span layoutId="step-fill" className="step-fill" transition={spring.soft} />}
                      </span>
                      <span className="step-label">{s.label}</span>
                    </li>
                  ))}
                </ol>
              )
            )}

            <div className="topbar-right">
              {!kiosk && <InstallButton />}
              {!kiosk && state.screen !== 'maker' && (
                <IconButton label="Meme Maker" className={`maker-btn ${sitePage ? 'on-site' : ''}`} onClick={() => { actions.go('maker', 1); window.scrollTo({ top: 0 }); }}><Sticker /></IconButton>
              )}
              {sitePage && !kiosk && state.screen !== 'gallery' && (
                <IconButton label="Your gallery" className="gallery-btn" onClick={() => actions.go('gallery', 1)}><Images /></IconButton>
              )}
              {themeToggle}
              {soundToggle}
            </div>
          </div>
        </header>

        <div className="stage-wrap">
          <Suspense fallback={<div className="stage-loading" role="status" aria-label="Loading" />}>
            <AnimatePresence mode="wait" custom={state.direction} initial={false}>
              <Current key={state.screen} />
            </AnimatePresence>
          </Suspense>
        </div>

        {sitePage && !kiosk ? (
          <SiteFooter />
        ) : (
          <footer className="credit">
            Memes belong to their original creators. Your photos stay on your device (remote mode passes them to your friend's phone).{' '}
            {!kiosk && <button type="button" className="link-btn" onClick={() => actions.set({ feedbackOpen: state.screen })}>Send feedback</button>}
          </footer>
        )}
      </div>
      <AppUpdates />
      <RestoredToast />
      <FeedbackDialog />
      <ShareDialog />
    </MotionConfig>
  );
}
