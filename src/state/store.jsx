import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { CUSTOM_SIZE, DEFAULT_TIMER, SHOTS } from '../config.js';
import { designLayout, mapPoint } from '../lib/strip.js';
import { loadLibrary, drawPoses, pickMeme, categoryFit, fitTier } from '../lib/memes.js';
import { packById } from '../lib/packs.js';
import { dailyChallenge } from '../lib/daily.js';
import { isAnimated } from '../lib/anim.js';
import { gifFor } from '../lib/gifs.js';
import { designById } from '../lib/designs.js';
import { readThemePref } from '../lib/theme.js';
import { normalizeCode, onRemote, sendRemote } from '../lib/remote.js';
import { SESSION_KEYS, SETTING_KEYS, clearSession, loadSession, readSettings, saveSession, saveSettings } from '../lib/persist.js';

// ?join=CODE invite links open the booth with the code filled in.
function readJoinCode() {
  try { return normalizeCode(new URLSearchParams(location.search).get('join')) || null; } catch { return null; }
}

const SCREENS = ['home', 'setup', 'camera', 'memes', 'vote', 'customize', 'result', 'gallery', 'maker', 'privacy', 'terms'];

// Modes:
//   classic   = pose first, then we find meme twins.
//   memeFirst = we show a meme up front, the group recreates it.
//   daily     = Meme of the Day: the same 4 memes for everyone today.
//   battle     = two teams recreate the same 2 memes, then everyone votes.
//   photobooth = a classic photo strip: just your photos, no memes.
export const MODES = ['classic', 'memeFirst', 'daily', 'battle', 'photobooth'];
// Modes where the memes are chosen before shooting (no meme-matching screen).
export const isMemeLed = (mode) => mode === 'memeFirst' || mode === 'daily' || mode === 'battle';
// Every mode except Photobooth puts a meme beside each photo.
export const usesMemes = (mode) => mode !== 'photobooth';

const KIOSK_KEY = 'memetwin:kiosk';
const MUTE_KEY = 'memetwin:muted';

function readMuted() {
  try { return localStorage.getItem(MUTE_KEY) !== 'false'; } catch { return true; }
}
function readKiosk() {
  try { return { enabled: false, eventName: '', hashtag: '', ...JSON.parse(localStorage.getItem(KIOSK_KEY) || '{}') }; } catch { return { enabled: false, eventName: '', hashtag: '' }; }
}

// Fill empty meme slots with a curated meme matching each pose's category (no duplicates).
function fillMemes(state) {
  const used = state.memes.filter(Boolean).map((m) => m.url);
  const memes = state.memes.map((m, i) => {
    if (m) return m;
    const pick = pickMeme(state.library.memes, state.poses[i]?.category, used, { curatedOnly: true, groupSize: state.groupSize });
    if (pick) used.push(pick.url);
    return pick;
  });
  return { ...state, memes };
}

// Every per-photo array has one entry per photo on the strip (1 to 5).
const freshSession = (count = SHOTS) => ({
  shots: Array(count).fill(null),    // { id, src }
  bursts: Array(count).fill(null),   // [dataURL...] short frame bursts for the boomerang GIF
  takes: Array(count).fill(null),    // [{ id, src, burst, clip, score }] every try for that pose (pick the best)
  clips: Array(count).fill(null),    // video remakes: { frames: [dataURL], fps } (3 s) for the side-by-side MP4
  memes: Array(count).fill(null),    // { name, url, category, roles? }
  poses: [],
  captions: Array(count).fill(''),   // meme-style text drawn on each photo
  stickers: [],                      // { id, emoji, x, y, size, rot } in design-layout units
  scores: Array(count).fill(null),   // meme match score per shot { score } or { error }
  votes: [[0, 0], [0, 0]],           // battle mode: votes per round [teamA, teamB]
  dateStamp: true,
  counted: false,                    // this strip already counted toward challenges/badges
});

// Default header/footer: event name/hashtag in kiosk mode, else the theme pack, else MemeTwin.
function textDefaults(state) {
  const pack = packById(state.packId);
  if (state.kiosk.enabled) {
    return { header: (state.kiosk.eventName || pack?.header || 'MEMETWIN').toUpperCase(), footer: state.kiosk.hashtag || pack?.footer || 'the whole crew' };
  }
  return { header: pack?.header || 'MEMETWIN', footer: pack?.footer || 'the whole crew' };
}

// Battle (2 rounds x 2 teams) and Meme of the Day always have 4 photos; other modes use the user's pick.
export const fixedCount = (mode) => mode === 'battle' || mode === 'daily';
export const shotCountFor = (state) => (fixedCount(state.mode) ? SHOTS : state.shotCount);

function newSessionState(state, { keepText = false } = {}) {
  const text = keepText ? { header: state.header, footer: state.footer } : textDefaults(state);
  const count = shotCountFor(state);
  const next = { ...state, ...freshSession(count), ...text };
  const pool = packById(state.packId)?.poses || state.library.poses;

  const fit = { memes: state.library.memes, groupSize: state.groupSize };
  if (state.mode === 'daily' && state.library.memes.length) {
    const d = dailyChallenge(state.library, undefined, state.groupSize);
    return { ...next, poses: d.poses, memes: d.memes, dailyKey: d.key };
  }
  if (state.mode === 'battle') {
    // 2 rounds, each shot once by Team A then Team B: [r1A, r1B, r2A, r2B].
    const rounds = drawPoses(pool, 2, fit);
    const used = [];
    const memes = rounds.map((p) => {
      const m = pickMeme(state.library.memes, p.category, used, { curatedOnly: true, groupSize: state.groupSize });
      if (m) used.push(m.url);
      return m;
    });
    return { ...next, poses: [rounds[0], rounds[0], rounds[1], rounds[1]], memes: [memes[0], memes[0], memes[1], memes[1]] };
  }
  const withPoses = { ...next, poses: drawPoses(pool, count, fit) };
  return state.mode === 'memeFirst' ? fillMemes(withPoses) : withPoses;
}

const initialState = {
  screen: 'home',
  direction: 1,
  groupSize: 2,
  paletteId: 'cream',
  // Used when paletteId === 'custom': any RGB color or a 2-stop gradient (see lib/colors.js).
  customBg: { type: 'gradient', color: '#ff8fab', from: '#ff9a8b', to: '#8ec5fc', angle: 150, ink: 'auto' },
  frameId: 'film',
  filterId: 'color',
  timer: DEFAULT_TIMER,
  mode: 'classic',
  packId: null,          // theme pack id (data/packs.json) or null
  designId: null,        // strip design (lib/designs.js) or null; changing color or frame by hand clears it
  surprise: false,       // hide each pose until "Get ready"
  mirrorSelfies: true,   // save front-camera photos as the mirrored preview shows them (off = true orientation)
  refStyle: 'still',     // meme-first/battle: mimic still memes or animated GIFs
  roleCards: true,       // assign who plays who (2+ people)
  names: '',             // optional comma-separated names for role cards
  teams: ['Team A', 'Team B'],
  kiosk: readKiosk(),    // event mode settings (remembered on this device)
  dailyKey: null,
  pendingSection: null,  // landing section to scroll to after returning Home
  muted: readMuted(),
  shotCount: SHOTS,       // photos per strip (1-5) in Classic and Meme first
  takesPerPose: 1,        // tries per pose (1-5); keep the best one
  photoShape: 'landscape', // PHOTO_SHAPES id in config.js
  outputSize: 'strip',    // OUTPUT_SIZES id in config.js
  customSize: CUSTOM_SIZE.default, // { w, h } px, used when outputSize is 'custom'
  matchMode: 'off',       // live match meter on the camera: 'off' | 'meter' | 'auto' (auto-snap)
  matchGoal: 72,          // auto-snap when the match reaches this % (MATCH_GOALS in config.js)
  videoRemakes: false,    // record 3 s clips for animated memes (side-by-side MP4)
  remote: null,           // remote friends mode: { code, role: 'host'|'guest', selfId, name, peers: [{ id, name, role, online }], status }
  joinCode: readJoinCode(), // code from an invite link, shown in the remote panel
  feedbackOpen: null,     // where the "Send feedback" dialog was opened from, or null when closed
  shareOpen: false,       // the "Share MemeTwin" QR dialog
  themePref: readThemePref(), // 'system' | 'light' | 'dark'
  header: 'MEMETWIN',
  footer: 'the whole crew',
  library: { status: 'loading', categories: {}, poses: [], memes: [], live: false },
  restoredAt: null,       // set when a strip in progress was brought back after the tab closed
  ...readSettings(),      // remembered choices from last time (lib/persist.js)
  ...freshSession(),
};

function reducer(state, action) {
  switch (action.type) {
    case 'go': {
      const dir = action.direction ?? (SCREENS.indexOf(action.screen) >= SCREENS.indexOf(state.screen) ? 1 : -1);
      return { ...state, screen: action.screen, direction: dir };
    }
    case 'set': {
      let next = { ...state, ...action.patch };
      // A design is a look; picking a different color or frame by hand means it no longer applies.
      if (!('designId' in action.patch) && ['paletteId', 'customBg', 'frameId'].some((k) => k in action.patch)) next.designId = null;
      if (action.patch.groupSize != null && action.patch.groupSize !== state.groupSize) next = refitGroup(next);
      if (['photoShape', 'outputSize', 'customSize'].some((k) => k in action.patch)) next = remapStickers(state, next);
      return next;
    }
    case 'remoteStart':
      // One take per pose while shooting together (both phones fire at the same moment).
      return { ...state, remote: { ...action.remote, peers: [], status: 'open' }, takesPerPose: 1, joinCode: null };
    case 'remotePeers':
      return state.remote ? { ...state, remote: { ...state.remote, peers: action.peers } } : state;
    case 'remoteStatus':
      return state.remote ? { ...state, remote: { ...state.remote, status: action.status } } : state;
    case 'remoteEnd':
      return { ...state, remote: null };
    case 'applyRemoteConfig': {
      // Guest: take the host's poses, memes and shooting settings. Keep shots if the poses didn't change.
      const c = action.config;
      const same = state.shots.length === c.shotCount && state.poses.map((p) => p?.text).join('|') === c.poses.map((p) => p?.text).join('|');
      const next = {
        ...state,
        mode: c.mode, shotCount: c.shotCount, photoShape: c.photoShape, timer: c.timer, groupSize: c.groupSize, refStyle: c.refStyle,
        takesPerPose: 1,
        ...(same ? {} : freshSession(c.shotCount)),
        poses: c.poses,
        memes: c.memes,
      };
      return next;
    }
    case 'setShotCount':
      return resizeSession(state, action.count);
    case 'addTake': {
      const list = [...(state.takes[action.index] || []), action.take].slice(-5);
      return { ...state, takes: replaceAt(state.takes, action.index, list) };
    }
    case 'updateTake': {
      const list = (state.takes[action.index] || []).map((t) => (t.id === action.id ? { ...t, ...action.patch } : t));
      return { ...state, takes: replaceAt(state.takes, action.index, list) };
    }
    case 'setClip':
      return { ...state, clips: replaceAt(state.clips, action.index, action.clip) };
    case 'chooseTake': {
      const take = state.takes[action.index]?.find((t) => t.id === action.id);
      if (!take) return state;
      return {
        ...state,
        shots: replaceAt(state.shots, action.index, { id: take.id, src: take.src }),
        bursts: replaceAt(state.bursts, action.index, take.burst || null),
        clips: replaceAt(state.clips, action.index, take.clip || null),
        scores: replaceAt(state.scores, action.index, take.score != null ? { score: take.score } : null),
      };
    }
    case 'clearTakes':
      return { ...state, takes: replaceAt(state.takes, action.index, null) };
    case 'library':
      return { ...state, library: action.library };
    case 'newSession':
      return { ...newSessionState(state), restoredAt: null };
    case 'restoreSession': {
      // Bring back the strip in progress saved before the tab closed (lib/persist.js).
      const { screen, ...data } = action.data;
      const count = data.shots?.length || state.shots.length;
      return {
        ...state,
        ...data,
        shotCount: fixedCount(data.mode) ? state.shotCount : count,
        // Don't jump away if the visit started somewhere specific (invite link, app shortcut).
        screen: state.screen === 'home' && !state.joinCode ? screen : state.screen,
        direction: 1,
        restoredAt: Date.now(),
      };
    }
    case 'startBooth': {
      // Keep the poses shown on Home; only reset if a previous strip is in progress.
      const base = state.shots.some(Boolean) ? newSessionState(state) : state;
      return { ...base, screen: 'setup', direction: 1 };
    }
    case 'setMode': {
      const next = { ...state, mode: action.mode };
      // Daily and battle use a different pose/meme structure, so rebuild the session.
      if (['daily', 'battle'].includes(action.mode) || ['daily', 'battle'].includes(state.mode)) return newSessionState(next, { keepText: true });
      if (action.mode === 'photobooth') return { ...next, memes: next.memes.map(() => null) };
      return action.mode === 'memeFirst' ? fillMemes(next) : next;
    }
    case 'setPack': {
      const pack = packById(action.packId);
      const next = {
        ...state,
        packId: action.packId,
        designId: null,
        paletteId: pack?.paletteId || (state.packId ? 'cream' : state.paletteId),
        frameId: pack?.frameId || (state.packId ? 'film' : state.frameId),
      };
      return next.shots.some(Boolean) ? { ...next, ...textDefaults(next) } : newSessionState(next);
    }
    case 'setKiosk': {
      const kiosk = { ...state.kiosk, ...action.patch };
      try { localStorage.setItem(KIOSK_KEY, JSON.stringify(kiosk)); } catch { /* storage unavailable */ }
      return { ...state, kiosk, ...textDefaults({ ...state, kiosk }) };
    }
    case 'setPose':
      return { ...state, poses: replaceAt(state.poses, action.index, action.pose) };
    case 'setShot': {
      const shots = replaceAt(state.shots, action.index, action.shot);
      // Pass burst explicitly (null clears it, e.g. on retake); undefined keeps the existing one.
      const bursts = action.burst !== undefined ? replaceAt(state.bursts, action.index, action.burst) : state.bursts;
      const scores = replaceAt(state.scores, action.index, null);
      return { ...state, shots, bursts, scores };
    }
    case 'setBurst':
      return { ...state, bursts: replaceAt(state.bursts, action.index, action.burst) };
    case 'setMeme':
      return { ...state, memes: replaceAt(state.memes, action.index, action.meme), scores: replaceAt(state.scores, action.index, null) };
    case 'setCaption':
      return { ...state, captions: replaceAt(state.captions, action.index, action.text) };
    case 'setScore':
      return { ...state, scores: replaceAt(state.scores, action.index, action.score) };
    case 'vote': {
      const votes = state.votes.map((r) => r.slice());
      votes[action.round][action.team] = Math.max(0, votes[action.round][action.team] + action.delta);
      return { ...state, votes };
    }
    case 'addSticker':
      return { ...state, stickers: [...state.stickers, action.sticker] };
    case 'updateSticker':
      return { ...state, stickers: state.stickers.map((s) => (s.id === action.id ? { ...s, ...action.patch } : s)) };
    case 'removeSticker':
      return { ...state, stickers: state.stickers.filter((s) => s.id !== action.id) };
    case 'autoPickMemes':
      return fillMemes(state);
    case 'useStillMemesAndSet':
      return reducer({ ...state, refStyle: 'still' }, { type: 'useStillMemes' });
    case 'useStillMemes': {
      // Swap animated references back to curated still memes.
      const cleared = { ...state, memes: state.memes.map((m) => (isAnimated(m) ? null : m)) };
      if (state.mode !== 'battle') return fillMemes(cleared);
      const memes = cleared.memes.slice();
      for (const i of [0, 2]) {
        if (!memes[i]) memes[i] = memes[i + 1] = pickMeme(state.library.memes, state.poses[i]?.category, [], { curatedOnly: true, groupSize: state.groupSize });
      }
      return { ...cleared, memes };
    }
    default:
      return state;
  }
}

// Size, shape or photo count changed: keep stickers on the same photo/meme in the new layout.
function remapStickers(prev, next) {
  if (!prev.stickers.length) return next;
  const a = designLayout(prev), b = designLayout(next);
  if (a === b) return next;
  return {
    ...next,
    stickers: prev.stickers.map((s) => { const p = mapPoint(s.x, s.y, a, b); return { ...s, x: p.x, y: p.y, size: s.size * p.k }; }),
  };
}

// Photos per strip changed (Classic / Meme first): grow or shrink every per-photo list.
function resizeSession(state, count) {
  if (fixedCount(state.mode) || count === state.shots.length) return { ...state, shotCount: count };
  const fit = (arr, fill) => Array.from({ length: count }, (_, i) => (i < arr.length ? arr[i] : fill));
  let poses = state.poses.slice(0, count);
  if (poses.length && poses.length < count) {
    const pool = packById(state.packId)?.poses || state.library.poses;
    const used = new Set(poses.map((p) => p?.category));
    poses = [...poses, ...drawPoses(pool.filter((p) => !used.has(p.category)), count - poses.length, { memes: state.library.memes, groupSize: state.groupSize })];
    while (poses.length < count && pool.length) poses.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  const next = remapStickers(state, {
    ...state,
    shotCount: count,
    poses,
    shots: fit(state.shots, null),
    bursts: fit(state.bursts, null),
    takes: fit(state.takes, null),
    clips: fit(state.clips, null),
    memes: fit(state.memes, null),
    captions: fit(state.captions, ''),
    scores: fit(state.scores, null),
  });
  return isMemeLed(state.mode) ? fillMemes(next) : next;
}

// Group size changed: swap poses/memes that no longer suit the number of people.
// Only touches slots that haven't been shot yet, and keeps anything that still fits.
function refitGroup(state) {
  const { library, groupSize, mode } = state;
  if (!library.memes.length || !state.poses.length) return state;
  if (mode === 'daily') return state.shots.some(Boolean) ? state : newSessionState(state, { keepText: true });

  const memeLed = isMemeLed(mode);
  const poolPoses = packById(state.packId)?.poses || library.poses;
  const poses = state.poses.slice();
  const memes = state.memes.slice();
  // Battle shares one pose + meme per round: slots [0,1] and [2,3].
  const groups = mode === 'battle' ? [[0, 1], [2, 3]] : poses.map((_, i) => [i]);
  for (const slots of groups) {
    if (slots.some((i) => state.shots[i])) continue;
    const i = slots[0];
    const usedCats = new Set(poses.map((p) => p?.category));
    const catFit = categoryFit(library.memes, poses[i]?.category, groupSize);
    // Pose category has nothing for this group size: move to a category that does.
    if (catFit > 1) {
      const better = drawPoses(poolPoses.filter((p) => !usedCats.has(p.category)), 1, { memes: library.memes, groupSize })[0];
      if (better && categoryFit(library.memes, better.category, groupSize) < catFit) {
        slots.forEach((k) => { poses[k] = better; memes[k] = null; });
      }
    }
    const meme = memes[i];
    // Custom uploads and animated picks stay; curated memes are re-picked if a better fit exists.
    if (memeLed && (!meme || (meme.source === 'library' && fitTier(meme, groupSize) > categoryFit(library.memes, poses[i].category, groupSize)))) {
      const used = memes.filter((m, k) => m && !slots.includes(k)).map((m) => m.url);
      const pick = pickMeme(library.memes, poses[i].category, used, { curatedOnly: true, groupSize });
      slots.forEach((k) => { memes[k] = pick; });
    }
  }
  return { ...state, poses, memes };
}

function replaceAt(arr, i, v) {
  const next = arr.slice();
  next[i] = v;
  return next;
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    // Load the meme library and any strip in progress together, then restore it on top of a fresh session.
    const kioskOn = readKiosk().enabled;
    Promise.all([loadLibrary(), kioskOn ? clearSession().then(() => null) : loadSession()]).then(([library, saved]) => {
      dispatch({ type: 'library', library });
      dispatch({ type: 'newSession' });
      if (saved) dispatch({ type: 'restoreSession', data: saved });
      restoreDone.current = true;
    });
  }, []);

  // Phone photos keep their original: when the photo shape changes, re-frame them with the same framing.
  const shapeSeen = useRef(state.photoShape);
  useEffect(() => {
    if (shapeSeen.current === state.photoShape) return;
    shapeSeen.current = state.photoShape;
    latest.current.shots.forEach((s, i) => {
      if (!s?.original) return;
      import('../lib/camera.js')
        .then(({ framePhoto }) => framePhoto(s.original, state.photoShape, s.crop))
        .then((src) => dispatch({ type: 'setShot', index: i, shot: { ...s, src }, burst: null }))
        .catch(() => {});
    });
  }, [state.photoShape]);

  // Remember settings.
  const settingsKey = JSON.stringify(SETTING_KEYS.map((k) => state[k]));
  useEffect(() => {
    const t = setTimeout(() => saveSettings(state), 300);
    return () => clearTimeout(t);
  }, [settingsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Save the strip in progress (debounced; flushed right away when the tab is hidden or closed).
  const restoreDone = useRef(false);
  const latest = useRef(state);
  latest.current = state;
  const pending = useRef(null);
  const flush = () => {
    if (!pending.current) return;
    clearTimeout(pending.current);
    pending.current = null;
    const s = latest.current;
    if (s.kiosk.enabled) return; // event mode: the next guest starts clean
    saveSession(s).catch((err) => console.warn('Could not save the strip in progress:', err));
  };
  useEffect(() => {
    if (!restoreDone.current) return undefined; // never overwrite a saved strip before it's restored
    clearTimeout(pending.current);
    pending.current = setTimeout(flush, 700);
    return undefined;
  }, SESSION_KEYS.map((k) => state[k])); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', flush); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try { localStorage.setItem(MUTE_KEY, String(state.muted)); } catch { /* storage unavailable */ }
  }, [state.muted]);

  // Remote friends mode: connection events + messages that change the shared session.
  useEffect(() => onRemote((e) => {
    if (e.kind === 'peers') dispatch({ type: 'remotePeers', peers: e.peers });
    else if (e.kind === 'status') dispatch({ type: 'remoteStatus', status: e.status });
    else if (e.kind === 'left') dispatch({ type: 'remoteEnd' });
    else if (e.kind === 'msg' && e.type === 'config') dispatch({ type: 'applyRemoteConfig', config: e.data });
    else if (e.kind === 'msg' && e.type === 'camera') dispatch({ type: 'go', screen: 'camera', direction: 1 });
  }), []);

  // Host: keep the guest's poses, memes and settings in sync.
  const guestOnline = state.remote?.role === 'host' && state.remote.peers.some((p) => p.role === 'guest' && p.online);
  const configKey = state.remote?.role === 'host'
    ? JSON.stringify([state.mode, state.poses.map((p) => p?.text), state.memes.map((m) => m?.url), state.shotCount, state.photoShape, state.timer, state.groupSize, state.refStyle])
    : '';
  useEffect(() => {
    if (!guestOnline) return undefined;
    const t = setTimeout(() => {
      sendRemote('config', {
        mode: state.mode, poses: state.poses, memes: state.memes, shotCount: state.shots.length, photoShape: state.photoShape,
        timer: state.timer, groupSize: state.groupSize, refStyle: state.refStyle,
      }).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [guestOnline, configKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Mimic GIFs": fetch an animated reference for each pose (meme-first and battle; Daily stays curated).
  const poseKey = state.poses.map((p) => p?.text).join('|');
  useEffect(() => {
    if (state.refStyle !== 'gif' || !['memeFirst', 'battle'].includes(state.mode) || !state.poses.length) return;
    let alive = true;
    (async () => {
      const used = state.memes.filter(isAnimated).map((m) => m.url);
      const battle = state.mode === 'battle';
      for (const i of battle ? [0, 2] : [0, 1, 2, 3]) {
        const pose = state.poses[i];
        if (!pose || isAnimated(state.memes[i])) continue;
        try {
          const g = await gifFor(pose.category, state.library.categories[pose.category]?.label, used, state.groupSize);
          if (!alive) return;
          if (g) {
            used.push(g.url);
            dispatch({ type: 'setMeme', index: i, meme: g });
            if (battle) dispatch({ type: 'setMeme', index: i + 1, meme: g });
          }
        } catch { /* keep the still meme for this pose */ }
      }
    })();
    return () => { alive = false; };
  }, [state.refStyle, state.mode, poseKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const actions = useMemo(() => ({
    go: (screen, direction) => dispatch({ type: 'go', screen, direction }),
    set: (patch) => dispatch({ type: 'set', patch }),
    newSession: () => dispatch({ type: 'newSession' }),
    startBooth: () => dispatch({ type: 'startBooth' }),
    setPose: (index, pose) => dispatch({ type: 'setPose', index, pose }),
    setShot: (index, shot, burst) => dispatch({ type: 'setShot', index, shot, burst }),
    setMeme: (index, meme) => dispatch({ type: 'setMeme', index, meme }),
    setBurst: (index, burst) => dispatch({ type: 'setBurst', index, burst }),
    setShotCount: (count) => dispatch({ type: 'setShotCount', count }),
    remoteStart: (remote) => dispatch({ type: 'remoteStart', remote }),
    addTake: (index, take) => dispatch({ type: 'addTake', index, take }),
    updateTake: (index, id, patch) => dispatch({ type: 'updateTake', index, id, patch }),
    setClip: (index, clip) => dispatch({ type: 'setClip', index, clip }),
    chooseTake: (index, id) => dispatch({ type: 'chooseTake', index, id }),
    clearTakes: (index) => dispatch({ type: 'clearTakes', index }),
    setCaption: (index, text) => dispatch({ type: 'setCaption', index, text }),
    setScore: (index, score) => dispatch({ type: 'setScore', index, score }),
    vote: (round, team, delta = 1) => dispatch({ type: 'vote', round, team, delta }),
    addSticker: (sticker) => dispatch({ type: 'addSticker', sticker }),
    updateSticker: (id, patch) => dispatch({ type: 'updateSticker', id, patch }),
    removeSticker: (id) => dispatch({ type: 'removeSticker', id }),
    autoPickMemes: () => dispatch({ type: 'autoPickMemes' }),
    setMode: (mode) => dispatch({ type: 'setMode', mode }),
    setPack: (packId) => dispatch({ type: 'setPack', packId }),
    setDesign: (id) => {
      const d = designById(id);
      dispatch({ type: 'set', patch: d ? { ...d.look, designId: d.id } : { designId: null } });
    },
    setKiosk: (patch) => dispatch({ type: 'setKiosk', patch }),
    setRefStyle: (style) => dispatch(style === 'gif' ? { type: 'set', patch: { refStyle: 'gif' } } : { type: 'useStillMemesAndSet' }),
  }), []);

  return <StoreContext.Provider value={{ state, actions }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
