// Event mode "attract" screen: replaces Home on a self-serve tablet. Guests tap to start;
// hosts exit with a press-and-hold so guests can't leave event mode by accident.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, SignOut } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { Button, MemeImg, Screen } from '../components/ui.jsx';
import { MODE_COPY } from '../components/ModeSwitch.jsx';
import { KioskQr } from '../components/ShareApp.jsx';
import { spring } from '../motion/tokens.js';

export default function Kiosk() {
  const { state, actions } = useStore();
  const reduced = useReducedMotion();
  const curated = useMemo(() => state.library.memes.filter((m) => m.source === 'library'), [state.library.memes]);
  const [tick, setTick] = useState(0);
  const ready = state.library.status === 'ready' && state.poses.length > 0;

  // Cycle a few memes so the screen catches the eye from across the room.
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setTick((n) => n + 1), 2600);
    return () => clearInterval(t);
  }, [reduced]);
  const shown = curated.length ? [0, 1, 2].map((k) => curated[(tick * 3 + k * 7) % curated.length]) : [];

  const start = () => {
    actions.startBooth();
    actions.go('camera', 1);
  };

  const exit = () => {
    actions.setKiosk({ enabled: false });
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch { /* ignore */ }
  };

  return (
    <Screen direction={state.direction} className="kiosk">
      <div className="kiosk-stage">
        <div className="kiosk-memes" aria-hidden="true">
          <AnimatePresence mode="popLayout">
            {shown.map((m, i) => m && (
              <motion.div
                key={`${tick}-${i}`}
                className={`kiosk-meme kiosk-meme-${i}`}
                initial={{ scale: 0.4, opacity: 0, rotate: i === 1 ? 0 : (i ? 14 : -14) }}
                animate={{ scale: 1, opacity: 1, rotate: [-7, 3, 8][i] }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ ...spring.pop, delay: i * 0.12 }}
              >
                <MemeImg url={m.url} alt="" />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <h1 className="kiosk-title">{state.kiosk.eventName || 'MemeTwin photobooth'}</h1>
        {state.kiosk.hashtag && <p className="kiosk-tag">{state.kiosk.hashtag}</p>}
        <p className="kiosk-sub">{MODE_COPY[state.mode].blurb}</p>
        <motion.div animate={reduced ? {} : { scale: [1, 1.04, 1] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}>
          <Button size="xl" className="kiosk-cta" onClick={start} disabled={!ready}>Tap to start <ArrowRight weight="bold" /></Button>
        </motion.div>
      </div>

      <KioskQr />
      <HoldToExit onExit={exit} />
    </Screen>
  );
}

// Press and hold for 1.5s to exit event mode.
function HoldToExit({ onExit }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(null);
  const begin = () => {
    setHolding(true);
    timer.current = setTimeout(onExit, 1500);
  };
  const cancel = () => {
    setHolding(false);
    clearTimeout(timer.current);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      className={`hold-exit ${holding ? 'is-holding' : ''}`}
      onPointerDown={begin}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onKeyDown={(e) => { if (e.key === 'Enter' && !e.repeat) begin(); }}
      onKeyUp={(e) => { if (e.key === 'Enter') cancel(); }}
      aria-label="Hold to exit event mode (hosts only)"
    >
      <span className="hold-fill" />
      <SignOut size={16} /> <span>Hold to exit event mode</span>
    </button>
  );
}
