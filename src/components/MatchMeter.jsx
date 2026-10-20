// Live "how close are you?" meter for the camera. Scores camera frames against the meme being copied
// a few times a second, using the same on-device face + pose models as the match scores.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkle, Target } from '@phosphor-icons/react';
import { spring } from '../motion/tokens.js';

/**
 * @returns {{ meter: { status: 'off'|'loading'|'cartoon'|'error'|'empty'|'live', score?: number }, scoreRef, statusRef }}
 * scoreRef/statusRef always hold the latest values (for the shooting loop, which can't wait for renders).
 */
export function useMatchMeter({ videoRef, meme, enabled, crowd = 1 }) {
  const [meter, setMeter] = useState({ status: 'off' });
  const scoreRef = useRef({ score: 0, live: false });
  const statusRef = useRef('off');
  const set = (m) => { statusRef.current = m.status; setMeter(m); };

  useEffect(() => {
    scoreRef.current = { score: 0, live: false };
    if (!enabled || !meme?.url) { set({ status: 'off' }); return undefined; }
    let alive = true;
    let timer;
    set({ status: 'loading' });
    (async () => {
      let mod, target;
      try {
        mod = await import('../lib/match.js');
        target = await mod.memeTarget(meme);
      } catch (err) {
        console.warn('Match meter unavailable:', err);
        if (alive) set({ status: 'error' });
        return;
      }
      if (!alive) return;
      if (target.error) { set({ status: 'cartoon' }); return; }
      let ema = null; // smoothed score, so the number doesn't jitter
      const tick = async () => {
        if (!alive) return;
        const t0 = performance.now();
        try {
          const r = await mod.liveScore(videoRef.current, target, { crowd });
          if (!alive) return;
          if (r.empty) {
            ema = ema == null ? null : ema * 0.8;
            scoreRef.current = { score: Math.round(ema ?? 0), live: false };
            set({ status: 'empty', score: ema == null ? null : Math.round(ema) });
          } else {
            ema = ema == null ? r.score : ema * 0.5 + r.score * 0.5;
            scoreRef.current = { score: Math.round(ema), live: true };
            set({ status: 'live', score: Math.round(ema) });
          }
        } catch { /* skip this frame */ }
        // Detection runs on the main thread: leave room for the UI between frames.
        timer = setTimeout(tick, Math.max(140, (performance.now() - t0) * 1.6));
      };
      tick();
    })();
    return () => { alive = false; clearTimeout(timer); };
  }, [enabled, meme?.url, crowd]); // eslint-disable-line react-hooks/exhaustive-deps

  return { meter, scoreRef, statusRef };
}

const tone = (s, goal) => (s >= goal ? 'is-hit' : s >= goal - 15 ? 'is-close' : '');

export function MatchMeter({ meter, name, goal, auto, secondsLeft }) {
  if (meter.status === 'off') return null;
  const score = meter.score ?? 0;
  const hit = meter.status === 'live' && score >= goal;
  return (
    <motion.div className={`match-meter ${tone(score, goal)} ${meter.status === 'live' ? '' : 'is-quiet'}`}
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={spring.soft}>
      {meter.status === 'loading' && <span className="meter-msg"><Target size={16} weight="bold" /> Warming up the match meter…</span>}
      {meter.status === 'error' && <span className="meter-msg">Match meter couldn't load. The countdown still works.</span>}
      {meter.status === 'cartoon' && <span className="meter-msg">No human face in this one to measure. Countdown it is.</span>}
      {(meter.status === 'live' || meter.status === 'empty') && (
        <>
          <div className="meter-top">
            <span className="meter-score" aria-hidden="true">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={hit ? 'hit' : 'n'} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={spring.pop}>
                  {meter.status === 'empty' ? '…' : `${score}%`}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="meter-label">
              {meter.status === 'empty' ? 'Get in frame' : hit ? <><Sparkle size={14} weight="fill" /> Nailed it!</> : name}
            </span>
            {auto && secondsLeft != null && <span className="meter-left">{secondsLeft}s</span>}
          </div>
          <div className="meter-bar">
            <motion.span className="meter-fill" animate={{ width: `${Math.max(3, score)}%` }} transition={{ type: 'spring', stiffness: 220, damping: 26 }} />
            {auto && <span className="meter-goal" style={{ left: `${goal}%` }} title={`Auto-snap at ${goal}%`} />}
          </div>
          <span className="sr-only" aria-live="polite">{hit ? `Match ${score} percent. Nailed it.` : ''}</span>
        </>
      )}
    </motion.div>
  );
}
