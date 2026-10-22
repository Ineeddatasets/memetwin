import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useAnimate, useReducedMotion } from 'motion/react';
import { isMemeLed, useStore } from '../state/store.jsx';
import { ArrowCounterClockwise, ArrowRight, ArrowsClockwise, ArrowsOutCardinal, Camera as CameraIcon, CameraRotate, Check, Images, Minus, Play, Plus, Question, Stack, Stop, UploadSimple, VideoCameraSlash, X } from '@phosphor-icons/react';
import { Button, IconButton, FitBadge, Item, MemeImg, Notice, PersonIcon, Screen, Segmented } from '../components/ui.jsx';
import { BURST, CLIP, FILTERS, GENERIC_ROLES, GROUP_SIZES, MATCH_GOALS, MATCH_TIMEOUT_MS, TAKE_COUNTDOWN, TAKE_COUNTS, TIMER_OPTIONS, groupTip, photoDims } from '../config.js';
import { buzz, cameraSupported, captureBurstFrame, captureFrame, capturePhoto, fileToOriginal, framePhoto, startCamera, stopStream } from '../lib/camera.js';
import PhotoAdjust from '../components/PhotoAdjust.jsx';
import { isAnimated } from '../lib/anim.js';
import { MatchMeter, useMatchMeter } from '../components/MatchMeter.jsx';
import FilterLayers from '../components/FilterLayers.jsx';
import { composeSplit, onRemote, sendRemote, shrinkForSend } from '../lib/remote.js';
import { pickMeme } from '../lib/memes.js';
import { packById } from '../lib/packs.js';
import { gifFor } from '../lib/gifs.js';
import { sfx } from '../lib/sound.js';
import { duration, easing, scale, shakeKeyframes, spring, timing } from '../motion/tokens.js';

let shotSeq = 0;
const newShotId = () => `s${Date.now().toString(36)}${shotSeq++}`;

export default function Camera() {
  const { state, actions } = useStore();
  const { shots, poses, timer, groupSize, filterId, takesPerPose, photoShape } = state;
  const total = shots.length; // photos on this strip (1-5)
  const reduced = useReducedMotion();
  const filterCss = FILTERS.find((f) => f.id === filterId)?.css || 'none';

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const runRef = useRef({ cancelled: true });
  const [stageScope, animateStage] = useAnimate();

  const [facing, setFacing] = useState('user');
  const [camState, setCamState] = useState(cameraSupported() ? 'starting' : 'unsupported');
  const [phase, setPhase] = useState('idle'); // idle | ready | countdown
  const [active, setActive] = useState(() => Math.max(0, shots.findIndex((s) => !s)));
  const [count, setCount] = useState(timer);
  const [countLen, setCountLen] = useState(timer); // seconds in the current countdown (ring speed)
  const [takeNo, setTakeNo] = useState(0);          // which try of this pose (0 = single take)
  const [review, setReview] = useState(null);       // slot index whose takes are being reviewed
  const [matchLeft, setMatchLeft] = useState(null);  // seconds left before auto-snap gives up
  const [recLeft, setRecLeft] = useState(0);         // seconds left in a video remake
  const snapNowRef = useRef(false);
  const galleryRef = useRef(null);
  const [adjust, setAdjust] = useState(null);   // index of a phone photo being adjusted
  const [pickNote, setPickNote] = useState(''); // message after picking phone photos

  // Remote friends mode: both phones shoot together; the host drives the countdown.
  const remote = state.remote;
  const friend = remote?.peers.find((p) => p.id !== remote.selfId);
  const remoteOn = !!remote && !!friend?.online;
  const isHost = remote?.role === 'host';
  const pendingRef = useRef({});   // slot -> { self, other } photos waiting to be combined
  const shotsRef = useRef(shots);
  shotsRef.current = shots;
  const [flying, setFlying] = useState(null); // { index, id, src }
  const [flashKey, setFlashKey] = useState(0);

  const busy = phase !== 'idle';
  const filled = shots.filter(Boolean).length;
  const allDone = filled === total;

  // ── Camera lifecycle ─────────────────────────────────────
  const aliveRef = useRef(true);
  const openCamera = useCallback(async (mode) => {
    if (!cameraSupported()) { setCamState('unsupported'); return; }
    setCamState('starting');
    try {
      const stream = await startCamera(mode);
      if (!aliveRef.current) { stopStream(stream); return; } // left the screen while starting
      stopStream(streamRef.current);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCamState('live');
    } catch (err) {
      setCamState(err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'denied' : 'error');
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    openCamera(facing);
    return () => {
      aliveRef.current = false;
      runRef.current.cancelled = true;
      stopStream(streamRef.current);
      streamRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const switchCamera = async () => {
    if (busy) return;
    const next = facing === 'user' ? 'environment' : 'user';
    const el = stageScope.current;
    if (el && !reduced) await animateStage(el, { rotateY: 90, opacity: 0.4 }, { duration: duration.micro, ease: easing.inOut });
    setFacing(next);
    await openCamera(next);
    if (el) await animateStage(el, { rotateY: 0, opacity: 1 }, { duration: duration.short, ease: easing.out });
  };

  // ── Shooting sequence ────────────────────────────────────
  const sleep = (ms, run) => new Promise((resolve, reject) => {
    setTimeout(() => (run.cancelled ? reject(new Error('cancelled')) : resolve()), ms);
  });

  // Snap one photo in the chosen shape. Every take is kept so the best one can be picked later.
  // `score` is the live match % at that moment (match meter on), saved with the take.
  const capture = (index, score = null) => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const src = capturePhoto(video, { mirrored: facing === 'user' && state.mirrorSelfies, shapeId: photoShape });
    if (!reduced) setFlashKey((k) => k + 1);
    sfx.shutter();
    buzz(35);
    const id = newShotId();
    actions.addTake(index, { id, src, score });
    setFlying({ index, id, src, score });
    return id;
  };

  // Video remake: ~3 s of small frames while the crew copies the move, then the still photo.
  const recordClip = async (index, run, score) => {
    const video = videoRef.current;
    const dims = photoDims(photoShape, CLIP.longSide);
    const total = CLIP.seconds * CLIP.fps;
    const frames = [];
    setPhase('recording');
    sfx.ready();
    const start = performance.now();
    for (let k = 0; k < total; k++) {
      if (video?.videoWidth) frames.push(captureFrame(video, { mirrored: facing === 'user' && state.mirrorSelfies, ...dims, quality: 0.72 }));
      setRecLeft(Math.ceil((total - k) / CLIP.fps));
      const wait = start + ((k + 1) * 1000) / CLIP.fps - performance.now();
      await sleep(Math.max(0, wait), run);
    }
    setRecLeft(0);
    const id = capture(index, score);
    const clip = frames.length > 1 ? { frames, fps: CLIP.fps, w: dims.width, h: dims.height } : null;
    if (clip) {
      actions.setClip(index, clip);
      if (id) actions.updateTake(index, id, { clip });
    }
    return id;
  };

  // Auto-snap: wait until the live match holds above the goal, the user taps "Snap now", or time runs out.
  const waitForMatch = (run) => new Promise((resolve, reject) => {
    setPhase('matching');
    snapNowRef.current = false;
    const start = Date.now();
    let heldSince = null;
    const iv = setInterval(() => {
      if (run.cancelled) { clearInterval(iv); setMatchLeft(null); reject(new Error('cancelled')); return; }
      const done = (how) => { clearInterval(iv); setMatchLeft(null); resolve(how); };
      if (['cartoon', 'error', 'off'].includes(meterStatus.current)) return done('fallback');
      if (snapNowRef.current) return done('now');
      const s = meterScore.current;
      if (s.live && s.score >= state.matchGoal) {
        heldSince ??= Date.now();
        if (Date.now() - heldSince >= 400) return done('hit');
      } else heldSince = null;
      const left = MATCH_TIMEOUT_MS - (Date.now() - start);
      if (left <= 0) return done('timeout');
      setMatchLeft(Math.ceil(left / 1000));
    }, 100);
  });

  const countdown = async (secs, run) => {
    setCountLen(secs);
    setPhase('countdown');
    for (let n = secs; n >= 1; n--) {
      setCount(n);
      n <= 3 ? sfx.finalTick() : sfx.tick();
      if (n === 1) startBurst();
      await sleep(1000, run);
    }
  };

  // Boomerang burst: small frames from the last second of the countdown through just after the shot.
  const burstRef = useRef({ frames: [], timer: null });
  const grabBurstFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const b = burstRef.current;
    b.frames.push(captureBurstFrame(video, { mirrored: facing === 'user' && state.mirrorSelfies, shapeId: photoShape }));
    if (b.frames.length > BURST.frames * 2) b.frames.shift();
  };
  const startBurst = () => {
    stopBurst();
    burstRef.current.frames = [];
    burstRef.current.timer = setInterval(grabBurstFrame, BURST.intervalMs);
  };
  const stopBurst = () => clearInterval(burstRef.current.timer);
  useEffect(() => stopBurst, []);

  // For each pose: "Get ready", full countdown, then (with tries > 1) quick extra takes in a row.
  const runSequence = async (indexes) => {
    const run = { cancelled: false };
    runRef.current = run;
    const tries = takesPerPose;
    let finished = false;
    try {
      for (const index of indexes) {
        setActive(index);
        actions.clearTakes(index);
        for (let t = 1; t <= tries; t++) {
          setTakeNo(tries > 1 ? t : 0);
          if (t === 1) {
            setPhase('ready');
            sfx.ready();
            await sleep(timing.getReadyMs, run);
          }
          const secs = t === 1 ? timer : Math.min(TAKE_COUNTDOWN, timer);
          // Auto-snap waits for the match; cartoons (nothing to measure) and timeouts get a short countdown.
          let how = 'countdown';
          if (autoSnap) {
            startBurst();
            how = await waitForMatch(run);
            if (how === 'hit') { sfx.success(); buzz(20); }
          }
          if (how === 'countdown') await countdown(secs, run);
          else if (how === 'timeout' || how === 'fallback') await countdown(Math.min(3, secs), run);
          const liveScoreNow = meterScore.current.live ? meterScore.current.score : null;
          const id = shouldRecord(index) ? await recordClip(index, run, liveScoreNow) : capture(index, liveScoreNow);
          // A few frames after the shutter, then keep the most recent burst for the boomerang.
          await sleep(BURST.intervalMs * 3, run);
          stopBurst();
          const frames = burstRef.current.frames.slice(-BURST.frames);
          if (frames.length > 1) {
            actions.setBurst(index, frames);
            if (id) actions.updateTake(index, id, { burst: frames });
          }
          await sleep(Math.max(0, timing.flyToTrayDelayMs - BURST.intervalMs * 3), run);
          if (t < tries) {
            setPhase('between-takes');
            await sleep(700, run);
          }
        }
        setTakeNo(0);
        setPhase('idle-between');
        await sleep(timing.betweenShotsMs, run);
      }
      finished = true;
    } catch { /* cancelled */ }
    stopBurst();
    setTakeNo(0);
    setPhase('idle');
    run.cancelled = true; // finished: lets a remote "shoot" start a new run
    // Several tries per pose: open the picker so everyone can keep their favourite take.
    if (finished && tries > 1) setTimeout(() => setReview(indexes[0]), timing.flyToTrayDelayMs + 200);
  };

  // When the big captured photo is ready to fly, swap it into the tray in the same render
  // so the shared layoutId animates it down into its thumbnail slot.
  useEffect(() => {
    if (!flying) return;
    const t = setTimeout(() => {
      actions.setShot(flying.index, { id: flying.id, src: flying.src });
      if (flying.score != null) actions.setScore(flying.index, { score: flying.score });
      setFlying(null);
    }, timing.flyToTrayDelayMs);
    return () => clearTimeout(t);
  }, [flying]); // eslint-disable-line react-hooks/exhaustive-deps

  const startShooting = () => {
    const empty = shots.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
    if (empty.length) runSequence(empty);
  };

  const retake = (index) => {
    if (busy) return;
    setReview(null);
    actions.setShot(index, null, null); // old thumbnail shakes + pops out (exit animation)
    actions.clearTakes(index);
    actions.setClip(index, null);
    setTimeout(() => runSequence([index]), 350);
  };

  // Tapping a tray photo: adjust a phone photo, pick among takes, or retake when there is only one.
  const openSlot = (index) => {
    if (busy) return;
    if (shots[index]?.uploaded && !remoteOn) { setAdjust(index); return; }
    if (remoteOn) { if (isHost) remoteStart(index); return; } // retakes are shared, and only the host starts them
    if ((state.takes[index]?.length || 0) > 1) setReview(index);
    else retake(index);
  };
  const nextReview = (from) => {
    const next = state.takes.findIndex((t, i) => i > from && t?.length > 1);
    setReview(next >= 0 ? next : null);
  };

  const stop = () => {
    runRef.current.cancelled = true;
    setPhase('idle');
    if (remoteOn && isHost) sendRemote('stop').catch(() => {});
  };

  // ── Remote shooting ──────────────────────────────────────
  // Both phones get the same "shoot" message, count down, snap, swap photos, then build the split-screen.
  const remoteShoot = async (index) => {
    if (!runRef.current.cancelled) return; // already shooting
    const run = { cancelled: false };
    runRef.current = run;
    try {
      setReview(null);
      if (shotsRef.current[index]) actions.setShot(index, null, null);
      setActive(index);
      setPhase('ready');
      sfx.ready();
      await sleep(timing.getReadyMs, run);
      await countdown(timer, run);
      stopBurst();
      const video = videoRef.current;
      const own = video?.videoWidth ? capturePhoto(video, { mirrored: facing === 'user' && state.mirrorSelfies, shapeId: photoShape }) : null;
      if (!reduced) setFlashKey((k) => k + 1);
      sfx.shutter();
      buzz(35);
      const p = (pendingRef.current[index] ||= {});
      p.self = own;
      if (own) shrinkForSend(own).then((src) => sendRemote('photo', { index, src })).catch(() => {});
      setPhase('remote-wait');
      const t0 = Date.now();
      while (!p.other && Date.now() - t0 < 15000) await sleep(150, run);
      const me = remote?.name || 'You', them = friend?.name || 'Friend';
      const src = await composeSplit({
        left: isHost ? p.self : p.other, right: isHost ? p.other : p.self,
        leftName: isHost ? me : them, rightName: isHost ? them : me, shapeId: photoShape,
      });
      delete pendingRef.current[index];
      setFlying({ index, id: newShotId(), src });
      await sleep(timing.flyToTrayDelayMs + 300, run);
      setPhase('idle');
      runRef.current = { cancelled: true };
      // The host starts the next empty pose.
      if (isHost) {
        const next = shotsRef.current.findIndex((s, i) => !s && i !== index);
        if (next >= 0) setTimeout(() => sendRemote('shoot', { index: next }, { echo: true }).catch(() => {}), timing.betweenShotsMs);
      }
    } catch {
      setPhase('idle');
      runRef.current = { cancelled: true };
    }
  };
  const remoteShootRef = useRef(remoteShoot);
  remoteShootRef.current = remoteShoot;

  useEffect(() => onRemote((e) => {
    if (e.kind !== 'msg') return;
    if (e.type === 'shoot') remoteShootRef.current(e.data.index);
    if (e.type === 'photo') (pendingRef.current[e.data.index] ||= {}).other = e.data.src;
    if (e.type === 'stop') { runRef.current.cancelled = true; setPhase('idle'); }
  }), []);

  // Host opening the camera brings the guest's phone to the camera too.
  useEffect(() => { if (remote?.role === 'host') sendRemote('camera').catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const remoteStart = (index) => sendRemote('shoot', { index }, { echo: true }).catch(() => {});

  const { mode } = state;
  const memeLed = isMemeLed(mode);
  const battle = mode === 'battle';
  const canSwap = mode !== 'daily'; // the daily challenge is the same for everyone

  const swapPose = (index) => {
    const used = new Set(poses.map((p) => p.category));
    const pool = packById(state.packId)?.poses || state.library.poses;
    const options = pool.filter((p) => !used.has(p.category));
    if (!options.length) return;
    const next = options[Math.floor(Math.random() * options.length)];
    const usedUrls = state.memes.filter(Boolean).map((m) => m.url);
    // Meme-led modes: the meme IS the prompt, so swap in a new one to recreate. Classic: re-match later.
    const meme = memeLed ? pickMeme(state.library.memes, next.category, usedUrls, { curatedOnly: true, groupSize }) : null;
    // Battle: both teams in a round share the same meme.
    const slots = battle ? [index - (index % 2), index - (index % 2) + 1] : [index];
    for (const i of slots) {
      actions.setPose(i, next);
      actions.setMeme(i, meme);
    }
    // Mimicking GIFs: swap in an animated reference once it arrives.
    if (memeLed && state.refStyle === 'gif' && mode !== 'daily') {
      gifFor(next.category, state.library.categories[next.category]?.label, usedUrls, groupSize)
        .then((g) => { if (g) slots.forEach((i) => actions.setMeme(i, g)); })
        .catch(() => {});
    }
  };

  // Photos from the phone's gallery: fill the empty slots in order. Each keeps its original so it can be
  // re-framed (Adjust) or re-cut if the photo shape changes.
  const phonePhoto = async (file) => {
    const { original } = await fileToOriginal(file);
    const crop = { x: 0.5, y: 0.5, zoom: 1 };
    return { id: newShotId(), src: await framePhoto(original, photoShape, crop), original, crop, uploaded: true };
  };
  const addFromPhone = async (fileList) => {
    setPickNote('');
    const files = [...(fileList || [])];
    if (!files.length) return;
    const slots = shots.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
    if (!slots.length) { setPickNote('All the photo spots are filled. Tap a photo to replace or adjust it.'); return; }
    const errors = [];
    let k = 0;
    for (const file of files) {
      if (k >= slots.length) break;
      try {
        const shot = await phonePhoto(file);
        actions.clearTakes(slots[k]);
        actions.setClip(slots[k], null);
        actions.setShot(slots[k], shot, null);
        k++;
      } catch (err) {
        errors.push(err.message);
      }
    }
    if (k) sfx.pop();
    if (errors.length) setPickNote(errors[0]);
    else if (files.length > slots.length) setPickNote(`Only ${slots.length} ${slots.length === 1 ? 'spot was' : 'spots were'} left, so we used the first ${slots.length}.`);
    else if (k) setPickNote('Tap a photo to adjust how it fits.');
  };
  const onUpload = (e) => { addFromPhone(e.target.files); e.target.value = ''; };

  const promptIndex = busy ? active : Math.max(0, shots.findIndex((s) => !s));
  const pose = poses[allDone && !busy ? total - 1 : promptIndex];
  const showingDone = allDone && !busy;
  // Surprise mode: keep the pose (and meme) hidden until "Get ready!".
  const hidden = state.surprise && !showingDone && (phase === 'idle' || phase === 'idle-between');
  const refMeme = memeLed && !showingDone && !hidden ? state.memes[promptIndex] : null;
  const stepLabel = battle
    ? `${state.teams[promptIndex % 2]}, round ${Math.floor(promptIndex / 2) + 1} of 2`
    : mode === 'daily' ? `Meme of the Day ${promptIndex + 1} of ${total}`
      : memeLed ? `Recreate ${promptIndex + 1} of ${total}` : mode === 'photobooth' ? `Photo ${promptIndex + 1} of ${total} · pose idea` : `Pose ${promptIndex + 1} of ${total}`;

  // Role cards: who plays who in this shot (2+ people).
  const roles = useMemo(() => {
    if (!state.roleCards || groupSize < 2 || showingDone || hidden || !pose) return null;
    const meme = memeLed ? state.memes[promptIndex] : null;
    const names = state.names.split(',').map((n) => n.trim()).filter(Boolean);
    const people = Array.from({ length: groupSize }, (_, i) => names[i] || `Pal ${i + 1}`);
    const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((p) => p[1]);
    const generic = shuffle(GENERIC_ROLES);
    const specific = meme?.roles ? [...meme.roles] : [];
    return shuffle(people).map((person, i) => ({ person, role: specific[i] || generic[(i - specific.length + generic.length) % generic.length] }));
  }, [promptIndex, groupSize, state.roleCards, state.names, memeLed, state.memes[promptIndex]?.url, pose?.text, hidden, showingDone]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live match meter: scores the camera against the meme being copied (meme-led modes only).
  const meterOn = memeLed && state.matchMode !== 'off' && camState === 'live' && review == null;
  const { meter, scoreRef: meterScore, statusRef: meterStatus } = useMatchMeter({ videoRef, meme: refMeme, enabled: meterOn && !!refMeme, crowd: groupSize });
  const autoSnap = meterOn && state.matchMode === 'auto' && !remote;
  // Video remakes: record a clip for animated memes.
  const shouldRecord = (i) => !remote && state.videoRemakes && memeLed && isAnimated(state.memes[i]);

  const nextScreen = battle ? 'vote' : memeLed || mode === 'photobooth' ? 'customize' : 'memes';
  const guideWidth = 34 + (groupSize - 1) * 10; // % of the frame width
  const mirrored = facing === 'user';
  const canUseCamera = camState === 'live' || camState === 'starting';

  return (
    <Screen direction={state.direction} className="camera">
      <Item className="prompt-area">
        <AnimatePresence mode="wait" initial={false}>
          {pose && (
            <motion.div
              key={(showingDone ? 'done' : promptIndex) + pose.text + (refMeme?.url || '') + (hidden ? 'hidden' : '')}
              className={`prompt-card ${refMeme ? 'has-ref' : ''} ${hidden ? 'is-mystery' : ''}`}
              initial={{ rotateX: -90, opacity: 0, y: -10 }}
              animate={{ rotateX: 0, opacity: 1, y: 0 }}
              exit={{ rotateX: 90, opacity: 0, transition: { duration: duration.micro } }}
              transition={spring.bouncy}
            >
              {showingDone ? (
                <span className="prompt-text">{total === 1 ? 'Shot done!' : `All ${total} shots done!`}</span>
              ) : hidden ? (
                <>
                  <span className="prompt-ref mystery-ref"><Question size={34} weight="bold" /></span>
                  <span className="prompt-body">
                    <span className="prompt-step">{stepLabel}</span>
                    <span className="prompt-text">Mystery {memeLed ? 'meme' : 'pose'}</span>
                    <span className="prompt-hint">Revealed when the countdown starts. No peeking.</span>
                  </span>
                </>
              ) : (
                <>
                  {refMeme ? (
                    <>
                      <span className="prompt-ref"><MemeImg url={refMeme.url} alt={refMeme.name} /></span>
                      <span className="prompt-body">
                        <span className="prompt-step">{stepLabel} <FitBadge meme={refMeme} groupSize={groupSize} /></span>
                        <span className="prompt-text">{refMeme.name}</span>
                        <span className="prompt-hint">Hint: {pose.text.toLowerCase()}</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="prompt-step">{stepLabel}</span>
                      <span className="prompt-text"><span className="prompt-emoji">{pose.emoji}</span> {pose.text}</span>
                    </>
                  )}
                  {!busy && canSwap && (
                    <motion.button className="prompt-swap" onClick={() => swapPose(promptIndex)} whileTap={{ scale: scale.press, rotate: -90 }}
                      aria-label={memeLed ? 'Swap this meme' : 'Swap this pose'} title={memeLed ? 'Swap this meme' : 'Swap this pose'}><ArrowsClockwise size={18} /></motion.button>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Item>

      <AnimatePresence initial={false}>
        {roles && (
          <motion.ul
            key={`roles${promptIndex}${refMeme?.url || pose?.text}`}
            className="role-cards"
            aria-label="Who plays who"
            initial="hidden"
            animate="show"
            exit={{ opacity: 0, transition: { duration: duration.micro } }}
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
          >
            {roles.map((r) => (
              <motion.li key={r.person} className="role-card" variants={{ hidden: { opacity: 0, y: 8, rotate: -4 }, show: { opacity: 1, y: 0, rotate: 0, transition: spring.pop } }}>
                <span className="role-person">{r.person}</span>
                <span className="role-role">{r.role}</span>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      {remote && (
        <Item className="remote-bar">
          <span className="remote-pill"><span className={`peer-dot ${remoteOn ? 'is-on' : ''}`} /> {remoteOn ? `Live with ${friend.name}` : friend ? `${friend.name} is offline` : 'Waiting for your friend to join'}</span>
          {isHost && <span className="remote-pill">Code {remote.code}</span>}
        </Item>
      )}

      <LayoutGroup>
        <Item className="viewfinder-wrap">
          <div ref={stageScope} className={`viewfinder ${canUseCamera ? '' : 'has-problem'}`}>
            {canUseCamera && (
              <video
                ref={videoRef}
                className="video"
                playsInline
                muted
                autoPlay
                style={{ transform: mirrored ? 'scaleX(-1)' : 'none', filter: filterCss }}
              />
            )}
            {canUseCamera && <FilterLayers filterId={filterId} />}

            {camState === 'starting' && <div className="shimmer viewfinder-loading" aria-label="Starting camera" />}

            {canUseCamera && (
              <div className="guide" aria-hidden="true">
                <motion.div className="guide-box" animate={{ width: `${guideWidth}%` }} transition={spring.soft}>
                  <div className="guide-people">
                    <AnimatePresence initial={false}>
                      {Array.from({ length: groupSize }, (_, i) => (
                        <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={spring.pop}>
                          <PersonIcon color="rgba(255,255,255,0.55)" size={groupSize > 5 ? 20 : 24} />
                        </motion.span>
                      ))}
                    </AnimatePresence>
                  </div>
                </motion.div>
              </div>
            )}

            {groupSize >= 6 && canUseCamera && phase === 'idle' && (
              <motion.div className="big-group-tip" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
                {groupTip(groupSize)}
              </motion.div>
            )}

            {/* Get ready + countdown */}
            <AnimatePresence>
              {phase === 'ready' && (
                <motion.div key="ready" className="overlay-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <motion.span className="get-ready" animate={{ scale: [1, 1.08, 1], opacity: [0.85, 1, 0.85] }} transition={{ duration: 0.8, repeat: Infinity, ease: 'easeInOut' }}>
                    Get ready!
                  </motion.span>
                </motion.div>
              )}
              {takeNo > 0 && (phase === 'countdown' || phase === 'between-takes') && (
                <motion.div key={`take${takeNo}`} className="take-chip" initial={{ opacity: 0, y: -8, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={spring.pop}>
                  <Stack size={14} weight="bold" /> Take {takeNo} of {takesPerPose}
                </motion.div>
              )}
              {phase === 'matching' && (
                <motion.div key="matching" className="overlay-top" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <span className="matching-chip">Copy the meme! Auto-snap at {state.matchGoal}%</span>
                </motion.div>
              )}
              {phase === 'recording' && (
                <motion.div key="rec" className="rec-chip" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={spring.pop}>
                  <span className="rec-dot" /> REC {recLeft}
                </motion.div>
              )}
              {phase === 'remote-wait' && (
                <motion.div key="rwait" className="overlay-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <span className="get-ready remote-wait">Waiting for {friend?.name || 'your friend'}'s photo…</span>
                </motion.div>
              )}
              {phase === 'between-takes' && (
                <motion.div key="again" className="overlay-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <motion.span className="get-ready" initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={spring.pop}>Again!</motion.span>
                </motion.div>
              )}
              {phase === 'countdown' && (
                <motion.div key={`cd${active}-${takeNo}`} className="overlay-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: duration.micro } }}>
                  <svg className="ring" viewBox="0 0 120 120" aria-hidden="true">
                    <circle cx="60" cy="60" r="52" className="ring-track" />
                    <motion.circle
                      key={`ring${takeNo}`}
                      cx="60" cy="60" r="52" className="ring-progress"
                      initial={{ pathLength: 1 }} animate={{ pathLength: 0 }}
                      transition={{ duration: countLen, ease: 'linear' }}
                    />
                  </svg>
                  <AnimatePresence mode="popLayout">
                    <motion.span
                      key={count}
                      className={`count ${count <= 3 ? 'is-final' : ''}`}
                      initial={{ scale: 0.3, opacity: 0 }}
                      animate={count <= 3 ? { scale: [scale.heartbeat, 1], opacity: 1 } : { scale: 1, opacity: 1 }}
                      exit={{ scale: 1.6, opacity: 0 }}
                      transition={count <= 3 ? { duration: duration.short * 1.5, ease: easing.overshoot } : spring.pop}
                      aria-live="assertive"
                    >
                      {count}
                    </motion.span>
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Shutter blades */}
            <AnimatePresence>
              {flashKey > 0 && !reduced && (
                <motion.div key={`sh${flashKey}`} className="shutter" aria-hidden="true"
                  initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: duration.shutter * 2, duration: 0.01 }}>
                  <motion.span className="blade top" initial={{ scaleY: 0 }} animate={{ scaleY: [0, 1, 0] }} transition={{ duration: duration.shutter * 2, ease: easing.inOut }} />
                  <motion.span className="blade bottom" initial={{ scaleY: 0 }} animate={{ scaleY: [0, 1, 0] }} transition={{ duration: duration.shutter * 2, ease: easing.inOut }} />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Freshly captured photo (flies into the tray via shared layoutId) */}
            {/* Meme-first: keep the original in view so the crew can copy it from across the room. */}
            <AnimatePresence>
              {refMeme && canUseCamera && (
                <motion.div
                  key={refMeme.url}
                  className="ref-pip"
                  initial={{ opacity: 0, scale: 0.6, rotate: -6 }}
                  animate={{ opacity: 1, scale: 1, rotate: -3 }}
                  exit={{ opacity: 0, scale: 0.6, transition: { duration: duration.micro } }}
                  transition={spring.pop}
                >
                  <MemeImg url={refMeme.url} alt="" />
                </motion.div>
              )}
            </AnimatePresence>

            {flying && (
              <motion.img
                layoutId={`shot-${flying.id}`}
                className="flying-shot"
                src={flying.src}
                alt=""
                style={{ filter: filterCss }}
                transition={spring.fly}
              />
            )}

            <AnimatePresence>
              {meterOn && refMeme && (
                <MatchMeter key="meter" meter={meter} name={refMeme.name} goal={state.matchGoal} auto={autoSnap}
                  secondsLeft={phase === 'matching' ? matchLeft : null} />
              )}
            </AnimatePresence>

            {canUseCamera && (
              <motion.button className="switch-cam" onClick={switchCamera} disabled={busy} whileTap={{ scale: scale.press }} aria-label="Switch between front and back camera" title="Switch camera">
                <CameraRotate size={22} />
              </motion.button>
            )}

            <AnimatePresence>
              {!canUseCamera && <CameraProblem key={camState} camState={camState} onRetry={() => openCamera(facing)} onUpload={onUpload} />}
            </AnimatePresence>
          </div>
        </Item>

        <Item className="tray" aria-label={`Your ${total} ${total === 1 ? 'shot' : 'shots'}`}
          style={{ gridTemplateColumns: total >= 4 ? `repeat(${total}, minmax(0, 1fr))` : `repeat(${total}, minmax(0, calc((100% - 24px) / 4)))` }}>
          {shots.map((shot, i) => (
            <div key={i} className={`tray-slot ${busy && active === i ? 'is-active' : ''}`}>
              <span className="tray-num">{i + 1}</span>
              <AnimatePresence>
                {shot && (
                  <motion.button
                    key={shot.id}
                    className="tray-shot"
                    onClick={() => openSlot(i)}
                    disabled={busy}
                    aria-label={shot.uploaded ? `Adjust photo ${i + 1}` : (state.takes[i]?.length || 0) > 1 ? `Pick the best take for photo ${i + 1}` : `Retake photo ${i + 1}`}
                    exit={reduced ? { opacity: 0 } : { ...shakeKeyframes, scale: [1, 1, 1, 1, 1.1, 0], opacity: [1, 1, 1, 1, 1, 0], transition: { duration: 0.45 } }}
                  >
                    <motion.img layoutId={`shot-${shot.id}`} src={shot.src} alt={`Shot ${i + 1}`} style={{ filter: filterCss }} transition={spring.fly} />
                    {!busy && (shot.uploaded && !remoteOn
                      ? <span className="retake-badge"><ArrowsOutCardinal size={11} /> Adjust</span>
                      : (state.takes[i]?.length || 0) > 1
                      ? <span className="retake-badge"><Stack size={11} /> {state.takes[i].length} takes</span>
                      : <span className="retake-badge"><ArrowCounterClockwise size={11} /> Retake</span>)}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          ))}
        </Item>
      </LayoutGroup>

      <Item className="camera-controls">
        <div className="control-row">
          <span className="label">Timer</span>
          <Segmented id="timer" label="Countdown seconds" value={timer} disabled={busy} onChange={(t) => actions.set({ timer: t })}
            options={TIMER_OPTIONS.map((t) => ({ value: t, label: `${t}s` }))} />
        </div>
        {memeLed && (
          <div className="control-row">
            <span className="label">Match</span>
            <Segmented id="match-mode" label="Live match meter" value={state.matchMode} disabled={busy} onChange={(v) => actions.set({ matchMode: v })}
              options={[{ value: 'off', label: 'Off' }, { value: 'meter', label: 'Meter' }, ...(remote ? [] : [{ value: 'auto', label: 'Auto-snap' }])]} />
          </div>
        )}
        {memeLed && state.matchMode === 'auto' && (
          <div className="control-row">
            <span className="label">Goal</span>
            <Segmented id="match-goal" label="Auto-snap goal" value={state.matchGoal} disabled={busy} onChange={(v) => actions.set({ matchGoal: v })}
              options={MATCH_GOALS.map((g) => ({ value: g.value, label: g.label, ariaLabel: `${g.label}, snap at ${g.value}%` }))} />
          </div>
        )}
        {!remote && <div className="control-row">
          <span className="label">Tries</span>
          <Segmented id="tries" label="Tries per pose" value={takesPerPose} disabled={busy} onChange={(t) => actions.set({ takesPerPose: t })}
            options={TAKE_COUNTS.map((t) => ({ value: t, label: t, ariaLabel: `${t} ${t === 1 ? 'try' : 'tries'} per pose` }))} />
        </div>}
        <div className="control-row">
          <span className="label">Pals</span>
          <div className="stepper">
            <IconButton label="Fewer people" className="icon-btn-sm" onClick={() => actions.set({ groupSize: Math.max(GROUP_SIZES[0], groupSize - 1) })}><Minus /></IconButton>
            <span className="stepper-val">{groupSize}</span>
            <IconButton label="More people" className="icon-btn-sm" onClick={() => actions.set({ groupSize: Math.min(GROUP_SIZES.at(-1), groupSize + 1) })}><Plus /></IconButton>
          </div>
        </div>

        <div className="actions">
          {busy ? (
            <div className="btn-row">
              {phase === 'matching' && <Button size="lg" onClick={() => { snapNowRef.current = true; }}><CameraIcon weight="fill" /> Snap now</Button>}
              <Button variant="secondary" size="lg" onClick={stop}><Stop weight="fill" /> Stop</Button>
            </div>
          ) : allDone ? (
            <Button size="lg" onClick={() => actions.go(nextScreen, 1)}>
              {{ vote: 'Time to vote', customize: 'Style the strip', memes: 'Find our meme twins' }[nextScreen]} <ArrowRight />
            </Button>
          ) : (
            remote && !isHost ? (
              <Button size="lg" disabled><Play weight="fill" /> {remoteOn ? `Waiting for ${friend.name} to start` : 'Waiting for your friend'}</Button>
            ) : (
              <Button size="lg" onClick={remoteOn ? () => remoteStart(shots.findIndex((s) => !s)) : startShooting} disabled={camState !== 'live' || (!!remote && !remoteOn)}>
                <Play weight="fill" /> {filled ? `Shoot the last ${total - filled}` : remoteOn ? 'Start together' : 'Start the countdown'}
              </Button>
            )
          )}
          {!busy && !allDone && !remote && (
            <Button variant="secondary" onClick={() => galleryRef.current?.click()} icon={<Images />}>
              {filled ? `Fill the last ${total - filled} from your phone` : 'Use photos from your phone'}
            </Button>
          )}
          <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={onUpload} />
          <AnimatePresence>{pickNote && <motion.span key={pickNote} className="hint pick-note" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{pickNote}</motion.span>}</AnimatePresence>
          {!busy && !allDone && filled === 0 && camState === 'live' && <span className="hint">Prop your phone up and hit start, or use photos you already took.</span>}
          {!busy && allDone && <span className="hint">{shots.some((s) => s?.uploaded) ? 'Tap a photo to adjust, replace or retake it.' : state.takes.some((t) => t?.length > 1) ? 'Tap a shot to pick a different take or retake it.' : 'Tap any shot to retake it.'}</span>}
          {!busy && !allDone && takesPerPose > 1 && <span className="hint">{takesPerPose} quick takes per pose. You'll pick the best one after.</span>}
          {!busy && !allDone && memeLed && state.matchMode !== 'off' && <span className="hint">{state.matchMode === 'auto' ? `The camera snaps by itself once you hit ${state.matchGoal}%.` : 'Watch the meter while you pose.'} First use downloads about 20 MB of face tracking.</span>}
          {!busy && !allDone && state.videoRemakes && state.memes.some(isAnimated) && <span className="hint">Animated memes record a 3-second video remake.</span>}
        </div>
      </Item>

      <AnimatePresence>
        {adjust != null && shots[adjust]?.uploaded && (
          <PhotoAdjust
            key="adjust"
            index={adjust}
            total={total}
            shot={shots[adjust]}
            shapeId={photoShape}
            filterCss={filterCss}
            canUseCamera={camState === 'live'}
            onSave={async (crop) => {
              const s = shots[adjust];
              actions.setShot(adjust, { ...s, id: newShotId(), src: await framePhoto(s.original, photoShape, crop), crop }, null);
              setAdjust(null);
            }}
            onReplace={async (file) => {
              try { actions.setShot(adjust, await phonePhoto(file), null); } catch (err) { setPickNote(err.message); setAdjust(null); }
            }}
            onRetake={() => { const i = adjust; setAdjust(null); retake(i); }}
            onClose={() => setAdjust(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {review != null && state.takes[review]?.length > 1 && (
          <TakePicker
            key="takes"
            index={review}
            total={total}
            takes={state.takes[review]}
            chosenId={shots[review]?.id}
            label={memeLed && state.memes[review] ? state.memes[review].name : poses[review]?.text}
            filterCss={filterCss}
            hasNext={state.takes.some((t, i) => i > review && t?.length > 1)}
            onChoose={(id) => { actions.chooseTake(review, id); sfx.pop(); }}
            onRetake={() => retake(review)}
            onNext={() => nextReview(review)}
            onClose={() => setReview(null)}
          />
        )}
      </AnimatePresence>

      {/* Single quick white flash per photo (skipped for reduced motion). */}
      <AnimatePresence>
        {flashKey > 0 && !reduced && (
          <motion.div key={`f${flashKey}`} className="flash" initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: duration.flash, ease: 'easeOut' }} aria-hidden="true" />
        )}
      </AnimatePresence>
    </Screen>
  );
}

function CameraProblem({ camState, onRetry, onUpload }) {
  const msg = {
    denied: { title: 'Camera access needed', body: 'Camera access was blocked. Allow it in your browser’s site settings (the icon next to the address bar), then try again.' },
    unsupported: { title: 'No camera here', body: 'This browser can’t open a camera (it may need HTTPS). You can still use photos from your phone instead.' },
    error: { title: 'Camera hiccup', body: 'We couldn’t start the camera. It might be in use by another app.' },
  }[camState] || { title: 'Camera hiccup', body: 'Something went wrong starting the camera.' };

  return (
    <motion.div className="cam-problem" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring.soft}>
      <span className="cam-problem-icon"><VideoCameraSlash size={26} /></span>
      <h3>{msg.title}</h3>
      <Notice tone="error">{msg.body}</Notice>
      <div className="cam-problem-actions">
        {camState !== 'unsupported' && <Button onClick={onRetry}>Try again</Button>}
        <label className="btn btn-secondary file-btn">
          <input type="file" accept="image/*" multiple onChange={onUpload} />
          <span className="btn-inner"><UploadSimple /> Use photos from your phone</span>
        </label>
      </div>
    </motion.div>
  );
}

// "Pick your best take": every try for one pose, side by side. Choosing one updates the strip right away.
function TakePicker({ index, total, takes, chosenId, label, filterCss, hasNext, onChoose, onRetake, onNext, onClose }) {
  const chosen = takes.find((t) => t.id === chosenId) || takes.at(-1);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      const n = Number(e.key);
      if (n >= 1 && n <= takes.length) onChoose(takes[n - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [takes, onClose, onChoose]);

  return (
    <motion.div className="take-picker-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        className="take-picker card"
        role="dialog"
        aria-modal="true"
        aria-label={`Pick the best take for photo ${index + 1}`}
        initial={{ y: 40, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 30, opacity: 0, transition: { duration: duration.micro } }}
        transition={spring.soft}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="take-head">
          <div>
            <span className="prompt-step">Photo {index + 1} of {total}</span>
            <h3 className="take-title">Pick your best take</h3>
            {label && <p className="field-hint">{label}</p>}
          </div>
          <IconButton label="Close" className="icon-btn-sm" onClick={onClose}><X /></IconButton>
        </div>

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.img key={chosen.id} className="take-main" src={chosen.src} alt={`Chosen take for photo ${index + 1}`} style={{ filter: filterCss }}
            initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: duration.short }} />
        </AnimatePresence>

        <div className="take-grid" role="radiogroup" aria-label="Takes">
          {takes.map((t, k) => {
            const on = t.id === chosen.id;
            return (
              <motion.button key={t.id} type="button" role="radio" aria-checked={on} className={`take-thumb ${on ? 'is-chosen' : ''}`}
                onClick={() => onChoose(t.id)} whileTap={{ scale: scale.press }} transition={spring.bouncy} aria-label={`Take ${k + 1}`}>
                <img src={t.src} alt="" style={{ filter: filterCss }} />
                <span className="take-num">{on ? <Check size={12} weight="bold" /> : null} {k + 1}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="take-actions">
          <Button variant="ghost" onClick={onRetake} icon={<ArrowCounterClockwise />}>Retake</Button>
          {hasNext
            ? <Button onClick={onNext}>Next photo <ArrowRight /></Button>
            : <Button onClick={onClose}><Check weight="bold" /> Done</Button>}
        </div>
      </motion.div>
    </motion.div>
  );
}
