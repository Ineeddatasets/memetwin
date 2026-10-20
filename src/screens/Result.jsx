import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowCounterClockwise, DownloadSimple, Fire, Images, ShareNetwork, Sparkle, Users } from '@phosphor-icons/react';
import { isMemeLed, useStore } from '../state/store.jsx';
import { Button, Item, MemeImg, Notice, Screen, Segmented, Shimmer, Toggle, useSuccessFlash } from '../components/ui.jsx';
import Confetti from '../components/Confetti.jsx';
import { FILTERS, KIOSK_RESET_SECONDS } from '../config.js';
import { canvasToBlob, designLayout, paletteById, renderStrip, sizeById, storyLayout } from '../lib/strip.js';
import { REMAKE_LAYOUTS, hasRemakes } from '../lib/remake.js';
import { recordStrip, stripEvent } from '../lib/challenges.js';
import { StripRewards } from '../components/Challenges.jsx';
import { InstallCard } from '../components/AppInstall.jsx';
import { RatingPrompt } from '../components/Feedback.jsx';
import { countStripAndShouldAsk } from '../lib/feedback.js';

import { gallerySupported, saveStrip } from '../lib/gallery.js';
import { recordDailyDone } from '../lib/daily.js';
import { isAnimated } from '../lib/anim.js';
import { sfx } from '../lib/sound.js';
import { duration, easing } from '../motion/tokens.js';

// Export formats: the size chosen in Setup/Customize ("design"), the same strip as a 9:16 Story,
// and the boomerang GIF (in the chosen size).
function formatsFor(state) {
  const size = sizeById(state.outputSize);
  const design = designLayout(state);
  const slug = size.id === 'custom' ? `${design.W}x${design.H}` : size.id;
  const out = {
    design: { label: size.id === 'custom' ? `${design.W}×${design.H}` : size.name, file: `memetwin-${slug}.png`, type: 'image/png', layout: design },
  };
  if (size.id !== 'story') out.story = { label: 'Story', file: 'memetwin-story.png', type: 'image/png', layout: storyLayout(state) };
  out.gif = { label: 'Boomerang', file: 'memetwin-boomerang.gif', type: 'image/gif', layout: design };
  // Side-by-side MP4 of the video remakes (only when clips were recorded).
  if (hasRemakes(state)) out.video = { label: 'Video', file: 'memetwin-remake', type: 'video/mp4', layout: REMAKE_LAYOUTS[state.remakeLayout || 'vertical'], video: true };
  return out;
}

export default function Result() {
  const { state, actions } = useStore();
  const reduced = useReducedMotion();
  const [remakeLayout, setRemakeLayout] = useState('vertical');
  const FORMATS = useMemo(() => formatsFor({ ...state, remakeLayout }), [state.outputSize, state.photoShape, state.customSize, state.shots.length, state.clips, remakeLayout]); // eslint-disable-line react-hooks/exhaustive-deps
  const [format, setFormat] = useState('design');
  const [showScores, setShowScores] = useState(false);
  const [outputs, setOutputs] = useState({}); // key -> { url, blob } | { error } | { progress }
  const [printed, setPrinted] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [confetti, setConfetti] = useState(0);
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState(false);
  const [streak, setStreak] = useState(null);
  const [rewards, setRewards] = useState(null); // weekly challenge progress + new badges from this strip
  const [askRating, setAskRating] = useState(false);
  const [downloaded, flashDownloaded] = useSuccessFlash();
  const [shared, flashShared] = useSuccessFlash();
  const urls = useRef([]);
  const firstRender = useRef(true);
  const kiosk = state.kiosk.enabled;
  const canGif = state.bursts.some((b) => b && b.length > 1) || state.memes.some(isAnimated) || state.stickers.some((s) => s.url && s.animated);
  const scored = state.scores.some((s) => s && typeof s.score === 'number');
  const key = format === 'video' ? `video:${remakeLayout}` : `${format}:${showScores && scored ? 'scores' : 'plain'}`;
  const current = outputs[key];

  // Render the selected format on demand (and cache it).
  useEffect(() => {
    if (outputs[key]) return;
    let alive = true;
    const data = { ...state, scores: showScores ? state.scores : null };
    const done = (blob, ext) => {
      if (!alive) return;
      const url = URL.createObjectURL(blob);
      urls.current.push(url);
      setOutputs((o) => ({ ...o, [key]: { url, blob, ext } }));
      if (firstRender.current) {
        firstRender.current = false;
        sfx.whir(duration.print);
        if (state.mode === 'daily') setStreak(recordDailyDone());
        if (!state.counted) {
          const r = recordStrip(stripEvent(state));
          actions.set({ counted: true });
          if (!kiosk && countStripAndShouldAsk()) setAskRating(true);
          setRewards(r);
          if (r.badges.length) setTimeout(() => sfx.success(), 900);
        }
        if (kiosk && gallerySupported()) saveStrip({ blob, header: state.header, mode: state.mode }).then(() => setSaved(true)).catch(() => {});
      }
    };
    const fail = (err) => alive && setOutputs((o) => ({ ...o, [key]: { error: err.message } }));
    if (format === 'video') {
      setOutputs((o) => ({ ...o, [key]: { progress: 0 } }));
      import('../lib/remake.js')
        .then(({ renderRemakeVideo }) => renderRemakeVideo(data, { layout: remakeLayout, onProgress: (p) => alive && setOutputs((o) => ({ ...o, [key]: { progress: p } })) }))
        .then(({ blob, ext }) => done(blob, ext), fail);
    } else if (format === 'gif') {
      setOutputs((o) => ({ ...o, [key]: { progress: 0 } }));
      import('../lib/gif.js')
        .then(({ renderBoomerangGif }) => renderBoomerangGif(data, { onProgress: (p) => alive && setOutputs((o) => ({ ...o, [key]: { progress: p } })) }))
        .then(done, fail);
    } else {
      renderStrip(data, format).then((c) => canvasToBlob(c)).then(done, fail);
    }
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const finishPrint = () => {
    if (printed) return;
    setPrinted(true);
    sfx.success();
    if (!reduced) setConfetti((c) => c + 1);
  };
  const skip = () => {
    if (!current?.url || printed) return;
    setSkipped(true);
    finishPrint();
  };

  const fileName = () => (format === 'video' ? `${FORMATS.video.file}.${current?.ext || 'mp4'}` : FORMATS[format].file);
  const download = () => {
    const a = document.createElement('a');
    a.href = current.url;
    a.download = fileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    flashDownloaded();
  };

  const share = async () => {
    setNotice('');
    const file = new File([current.blob], fileName(), { type: current.blob.type || FORMATS[format].type });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Our MemeTwin strip', text: 'We found our meme twins 📸' });
        flashShared();
      } catch (err) {
        if (err.name !== 'AbortError') setNotice('Sharing failed. Try downloading instead.');
      }
    } else {
      download();
      setNotice('Sharing isn’t supported in this browser, so we saved the file instead.');
    }
  };

  const saveToGallery = async () => {
    const strip = outputs['design:' + (showScores && scored ? 'scores' : 'plain')] || outputs['design:plain'];
    if (!strip?.blob) return;
    try {
      await saveStrip({ blob: strip.blob, header: state.header, mode: state.mode });
      setSaved(true);
      sfx.pop();
    } catch {
      setNotice('Could not save to the gallery on this browser.');
    }
  };

  const again = () => {
    actions.newSession();
    actions.go('home', -1);
  };

  // Each row develops as it emerges from the printer (the bottom of the strip comes out first).
  const D = FORMATS.design.layout;
  const developCells = useMemo(() => D.cells.flatMap((cell, row) => D.kinds.map((kind, k) => {
    const r = cell[kind];
    const emergeAt = (D.H - (r.y + r.h)) / D.H;
    return { key: `${row}${kind}`, r, delay: emergeAt * duration.print + k * 0.12 };
  })), [D]);

  const pal = paletteById(state.paletteId, state.customBg);
  const L = (FORMATS[format] || FORMATS.design).layout;
  const isFirstPrint = format === 'design' && key === 'design:plain' && !printed;
  const instant = skipped || reduced || !isFirstPrint;

  return (
    <Screen direction={state.direction} className="result-screen">
      <header className="screen-head">
        <Item as="h2" className="screen-title">{printed ? 'Fresh off the press' : 'Printing your strip'}</Item>
      </header>

      <AnimatePresence>
        {streak && (
          <motion.div className="streak-chip" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}>
            <Fire size={18} weight="fill" /> {streak.count}-day Meme of the Day streak
          </motion.div>
        )}
      </AnimatePresence>

      <Item className="format-row">
        <Segmented
          id="format"
          label="Export format"
          value={format}
          onChange={setFormat}
          options={Object.entries(FORMATS)
            .filter(([k]) => k !== 'gif' || canGif)
            .map(([value, f]) => ({ value, label: f.label }))}
        />
        {!canGif && <span className="field-hint">Boomerang needs photos taken with the camera, or a GIF on the strip.</span>}
        {format === 'video' && (
          <Segmented id="remake-layout" label="Video shape" value={remakeLayout} onChange={setRemakeLayout}
            options={Object.entries(REMAKE_LAYOUTS).map(([value, l]) => ({ value, label: `${l.label} ${value === 'vertical' ? 'stacked' : 'side by side'}` }))} />
        )}
        {format === 'video' && <span className="field-hint">{REMAKE_LAYOUTS[remakeLayout].hint}. Each remake plays next to the original.</span>}
      </Item>

      <Item className="printer">
        <div className="printer-body" aria-hidden="true">
          <span className="printer-light" data-on={!printed} />
          <span className="printer-slot" />
        </div>
        <div className={`printer-out printer-out-${format} ${L.W > L.H ? 'is-landscape' : ''}`} onClick={skip} role="button" tabIndex={0}
          aria-label={printed ? 'Your finished strip' : 'Tap to skip the printing animation'}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && skip()}>
          {(!current || current.progress != null) && (
            <div className="render-wait" style={{ aspectRatio: `${L.W} / ${L.H}` }}>
              <Shimmer className="print-shimmer" />
              {current?.progress != null && <span className="render-progress">{format === 'video' ? 'Making your video' : 'Making your boomerang'}… {Math.round(current.progress * 100)}%</span>}
            </div>
          )}
          {current?.error && <Notice>Could not build this: {current.error}</Notice>}
          {current?.url && (
            <motion.div
              key={key + (skipped ? ':skipped' : '')}
              className="printed"
              style={{ aspectRatio: `${L.W} / ${L.H}`, background: pal.css }}
              initial={instant ? { opacity: 0 } : { y: '-100%', opacity: 1 }}
              animate={{ y: 0, opacity: 1 }}
              transition={instant ? { duration: skipped ? 0 : duration.short } : { duration: duration.print, ease: easing.printer }}
              onAnimationComplete={finishPrint}
            >
              {format === 'video'
                ? <video src={current.url} controls autoPlay loop muted playsInline aria-label="Your video remake" />
                : <img src={current.url} alt={`Your finished MemeTwin ${FORMATS[format].label.toLowerCase()}`} />}
              {!instant && developCells.map(({ key: k, r, delay }) => (
                <motion.span
                  key={k}
                  className="develop"
                  style={{ left: `${(r.x / D.W) * 100}%`, top: `${(r.y / D.H) * 100}%`, width: `${(r.w / D.W) * 100}%`, height: `${(r.h / D.H) * 100}%` }}
                  initial={{ opacity: 0.92 }}
                  animate={{ opacity: 0 }}
                  transition={{ delay, duration: duration.develop, ease: 'easeOut' }}
                />
              ))}
            </motion.div>
          )}
          {isFirstPrint && current?.url && <span className="skip-hint">Tap to skip</span>}
        </div>
        <AnimatePresence>{confetti > 0 && <Confetti key={confetti} />}</AnimatePresence>
      </Item>

      <Item className="actions result-actions">
        <div className="btn-row">
          <Button onClick={download} disabled={!current?.url} success={downloaded} icon={<DownloadSimple />}>Download</Button>
          <Button variant="secondary" onClick={share} disabled={!current?.url} success={shared} icon={<ShareNetwork />}>Share</Button>
          {gallerySupported() && !kiosk && (
            <Button variant="secondary" onClick={saveToGallery} disabled={saved || !outputs['design:plain']?.blob} success={saved} icon={<Images />}>
              Save to gallery
            </Button>
          )}
        </div>
        <AnimatePresence>{notice && <Notice key={notice} tone="info">{notice}</Notice>}</AnimatePresence>
        {saved && !kiosk && (
          <button type="button" className="link-btn" onClick={() => actions.go('gallery', 1)}>Saved on this device. Open your gallery</button>
        )}
      </Item>

      {rewards && !kiosk && (
        <Item className="card rewards-card">
          <StripRewards result={rewards} onBadges={() => actions.go('gallery', 1)} />
        </Item>
      )}

      <AnimatePresence>
        {askRating && printed && (
          <motion.div key="rate" className="card rating-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ delay: 0.4 }}>
            <RatingPrompt onClose={() => setAskRating(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      {printed && !kiosk && (
        <Item className="card install-wrap">
          <InstallCard />
        </Item>
      )}

      {isMemeLed(state.mode) && (
        <Item className="card match-card">
          <MatchScores showScores={showScores} setShowScores={setShowScores} />
        </Item>
      )}

      <Item className="actions">
        {kiosk ? <KioskReset onReset={again} /> : (
          <div className="btn-row">
            <Button variant="secondary" onClick={() => actions.go('maker', 1)} icon={<Sparkle />}>Turn a photo into a meme</Button>
            <Button variant="ghost" onClick={again} icon={<ArrowCounterClockwise />}>Make another strip</Button>
          </div>
        )}
      </Item>
    </Screen>
  );
}

// "How close did you get?" Runs face + pose landmark models on this device.
function MatchScores({ showScores, setShowScores }) {
  const { state, actions } = useStore();
  const [status, setStatus] = useState('idle'); // idle | loading | scoring | done | error
  const [error, setError] = useState('');
  const filterCss = FILTERS.find((f) => f.id === state.filterId)?.css || 'none';

  const run = async () => {
    setError('');
    setStatus('loading');
    try {
      const { loadMatchModels, scorePair } = await import('../lib/match.js');
      await loadMatchModels();
      setStatus('scoring');
      for (let i = 0; i < state.shots.length; i++) {
        if (!state.shots[i] || !state.memes[i]) continue;
        try {
          actions.setScore(i, await scorePair(state.shots[i].src, state.memes[i]));
        } catch (err) {
          actions.setScore(i, { error: err.message });
        }
      }
      setStatus('done');
      sfx.success();
    } catch (err) {
      setStatus('error');
      setError('The scoring model could not load. Check your connection and try again.');
      console.warn(err);
    }
  };

  const scores = state.scores;
  const valid = scores.filter((s) => s && typeof s.score === 'number');
  const best = valid.length ? Math.max(...valid.map((s) => s.score)) : null;

  return (
    <div className="match">
      <div className="match-head">
        <span className="match-icon"><Sparkle size={22} weight="fill" /></span>
        <div>
          <h3>How close did you get?</h3>
          <p className="field-hint">Compares faces and poses with each original, right on this device.</p>
        </div>
      </div>

      {status === 'idle' || status === 'error' ? (
        <>
          <Button variant="secondary" onClick={run} icon={<Users />}>Score our remakes</Button>
          <span className="field-hint">First time downloads about 20 MB of models from this site.</span>
          {error && <Notice>{error}</Notice>}
        </>
      ) : status !== 'done' ? (
        <div className="match-loading">
          <Shimmer className="match-shimmer" />
          <span className="field-hint">{status === 'loading' ? 'Loading the scoring model…' : 'Comparing your faces and poses…'}</span>
        </div>
      ) : (
        <>
          <ul className="match-list">
            {scores.map((s, i) => state.shots[i] && (
              <motion.li key={i} className="match-row" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.12 }}>
                <img src={state.shots[i].src} alt={`Shot ${i + 1}`} style={{ filter: filterCss }} />
                <span className="match-vs">vs</span>
                <MemeImg url={state.memes[i]?.url} alt={state.memes[i]?.name || ''} />
                {s && typeof s.score === 'number' ? (
                  <span className={`match-score ${s.score === best ? 'is-best' : ''}`}>{s.score}%</span>
                ) : (
                  <span className="match-na" title={s?.error}>Can't score</span>
                )}
              </motion.li>
            ))}
          </ul>
          {scores.some((s) => s?.error) && <p className="field-hint">Some originals are cartoons or objects, so there is no face or body to compare.</p>}
          {valid.length > 0 && <Toggle checked={showScores} onChange={setShowScores} label="Show scores on the strip" />}
          <p className="field-hint">Scores are an estimate from on-device face and pose tracking, just for fun.</p>
        </>
      )}
    </div>
  );
}

// Event mode: count down and reset for the next group automatically.
function KioskReset({ onReset }) {
  const [left, setLeft] = useState(KIOSK_RESET_SECONDS);
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (left <= 0) onReset(); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="kiosk-reset">
      <Button size="lg" onClick={onReset} icon={<ArrowCounterClockwise />}>Next group</Button>
      <span className="hint">Resetting in {Math.max(0, left)}s. Download or share before then.</span>
    </div>
  );
}
