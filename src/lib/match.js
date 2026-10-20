// Meme match score: compares each photo with its original meme using on-device face and
// pose landmarks (MediaPipe, self-hosted in /public/mediapipe). Photos never leave the device.
// The score estimates how similar the facial expression and arm/head pose are.
import { FaceLandmarker, FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { loadImage, loadMemeImage } from './images.js';
import { isAnimated, stillFrame } from './anim.js';

let models = null;

export function loadMatchModels() {
  if (!models) {
    models = (async () => {
      const fileset = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      const [face, pose] = await Promise.all([
        FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: '/mediapipe/models/face_landmarker.task', delegate: 'CPU' },
          runningMode: 'IMAGE', numFaces: 7, outputFaceBlendshapes: true,
        }),
        PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: '/mediapipe/models/pose_landmarker_lite.task', delegate: 'CPU' },
          runningMode: 'IMAGE', numPoses: 4,
        }),
      ]);
      return { face, pose };
    })().catch((err) => { models = null; throw err; });
  }
  return models;
}

// Expressive blendshapes that matter for meme faces (shock, side-eye, smiles, squints, pouts).
const EXPRESSION = [
  'jawOpen', 'mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthPucker',
  'mouthFunnel', 'mouthStretchLeft', 'mouthStretchRight', 'browInnerUp', 'browDownLeft', 'browDownRight',
  'browOuterUpLeft', 'browOuterUpRight', 'eyeWideLeft', 'eyeWideRight', 'eyeSquintLeft', 'eyeSquintRight',
  'eyeBlinkLeft', 'eyeBlinkRight', 'eyeLookOutLeft', 'eyeLookOutRight', 'eyeLookInLeft', 'eyeLookInRight', 'cheekPuff',
];

function expressions(result) {
  return (result.faceBlendshapes || []).map((b) => {
    const m = Object.fromEntries(b.categories.map((c) => [c.categoryName, c.score]));
    return EXPRESSION.map((k) => m[k] ?? 0);
  });
}

// Index of each blendshape's left/right twin, so a mirrored copy (side-eye the other way) still counts.
const MIRROR = EXPRESSION.map((k) => {
  const twin = k.endsWith('Left') ? k.replace(/Left$/, 'Right') : k.endsWith('Right') ? k.replace(/Right$/, 'Left') : k;
  return EXPRESSION.indexOf(twin);
});

function faceSimilarity(a, b) {
  const sim = (y) => Math.max(0, Math.min(1, 1 - (a.reduce((s, v, i) => s + Math.abs(v - y[i]), 0) / a.length) * 3));
  return Math.max(sim(b), sim(MIRROR.map((j) => b[j])));
}

function angle(a, b, c) {
  const ab = Math.atan2(a.y - b.y, a.x - b.x);
  const cb = Math.atan2(c.y - b.y, c.x - b.x);
  const d = Math.abs(((ab - cb) * 180) / Math.PI);
  return d > 180 ? 360 - d : d;
}

// Upper-body pose features: elbow + shoulder angles and wrist height (hands up / on head / down).
function poseFeatures(lm) {
  const ok = (...ids) => ids.every((i) => (lm[i]?.visibility ?? 0) > 0.5);
  const shoulderW = Math.hypot(lm[11].x - lm[12].x, lm[11].y - lm[12].y) || 1;
  const f = {};
  if (ok(11, 13, 15)) f.lElbow = angle(lm[11], lm[13], lm[15]);
  if (ok(12, 14, 16)) f.rElbow = angle(lm[12], lm[14], lm[16]);
  if (ok(23, 11, 13)) f.lShoulder = angle(lm[23], lm[11], lm[13]);
  if (ok(24, 12, 14)) f.rShoulder = angle(lm[24], lm[12], lm[14]);
  if (ok(11, 15)) f.lWrist = ((lm[11].y - lm[15].y) / shoulderW) * 45;
  if (ok(12, 16)) f.rWrist = ((lm[12].y - lm[16].y) / shoulderW) * 45;
  return f;
}

function poseSimilarity(a, b) {
  // Mirror-tolerant: compare as-is and with left/right swapped, keep the better one.
  const swap = (f) => ({ lElbow: f.rElbow, rElbow: f.lElbow, lShoulder: f.rShoulder, rShoulder: f.lShoulder, lWrist: f.rWrist, rWrist: f.lWrist });
  const score = (x, y) => {
    const keys = Object.keys(x).filter((k) => x[k] != null && y[k] != null);
    if (keys.length < 2) return null;
    const avg = keys.reduce((s, k) => s + Math.min(90, Math.abs(x[k] - y[k])), 0) / keys.length;
    return 1 - avg / 90;
  };
  const s = [score(a, b), score(a, swap(b))].filter((v) => v != null);
  return s.length ? Math.max(...s) : null;
}

function analyze(img, m) {
  const face = expressions(m.face.detect(img));
  const pose = (m.pose.detect(img).landmarks || []).map(poseFeatures);
  return { face, pose };
}

// Raw similarity -> a friendlier 0-100 score. Unrelated meme faces measure about 0.5 (and rarely
// above 0.72), so 0.5 maps to 0% and 0.95 to 100%: a random face shows low, a real copy climbs fast.
export const calibrate = (sim) => Math.round(Math.max(0, Math.min(1, (sim - 0.5) / 0.45)) * 100);

// Combine face + pose similarity into 0..1. With several people in the photo, the faces of the
// best `crowd` matches are averaged, so the whole group has to commit, not just one person.
function combine(M, P, crowd = 1) {
  const faceSims = M.face.length && P.face.length ? P.face.map((p) => faceSimilarity(M.face[0], p)).sort((a, b) => b - a) : [];
  const top = faceSims.slice(0, Math.max(1, Math.min(crowd, faceSims.length)));
  const faceSim = top.length ? top.reduce((a, b) => a + b, 0) / top.length : null;
  const poseSims = M.pose.length && P.pose.length ? P.pose.map((p) => poseSimilarity(M.pose[0], p)).filter((v) => v != null) : [];
  const poseSim = poseSims.length ? Math.max(...poseSims) : null;
  const parts = [faceSim, poseSim].filter((v) => v != null);
  return parts.length ? { sim: parts.reduce((a, b) => a + b, 0) / parts.length, faceSim, poseSim } : null;
}

// ── Live match meter ──────────────────────────────────────
// The original meme is analyzed once (cached); then camera frames are scored a few times a second.
const targets = new Map();

/** Face/pose features of a meme, or { error } for cartoons and objects. Cached per URL. */
export function memeTarget(meme) {
  if (!meme?.url) return Promise.resolve({ error: 'No meme to copy.' });
  if (!targets.has(meme.url)) {
    targets.set(meme.url, (async () => {
      const m = await loadMatchModels();
      const img = isAnimated(meme) ? await stillFrame(meme) : await loadMemeImage(meme.url);
      const M = analyze(img, m);
      if (!M.face.length && !M.pose.length) return { error: 'cartoon' };
      return M;
    })().catch((err) => { targets.delete(meme.url); throw err; }));
  }
  return targets.get(meme.url);
}

/** Score the current camera frame against a target from memeTarget(). Returns { score } or { empty }. */
export async function liveScore(video, target, { crowd = 1 } = {}) {
  const m = await loadMatchModels();
  const ready = video && (video.videoWidth || video.naturalWidth || video.width); // camera <video>, or any image
  if (!ready || target?.error) return { empty: true };
  const P = analyze(video, m);
  if (!P.face.length && !P.pose.length) return { empty: true };
  const c = combine(target, P, crowd);
  return c ? { score: calibrate(c.sim), face: c.faceSim, pose: c.poseSim } : { empty: true };
}

// ── AI meme matcher (Classic mode) ────────────────────────
/** Face/pose features of a photo: { face: [vector...], pose: [features...] } (one entry per person). */
export async function photoFeatures(src) {
  const m = await loadMatchModels();
  return analyze(await loadImage(src), m);
}

/** 0-100 similarity between meme features and photo features, or null when nothing comparable. */
export function similarity(target, photo, crowd = 1) {
  const c = combine(target, photo, crowd);
  return c ? calibrate(c.sim) : null;
}

/** Score one photo against one meme (url or meme object). Returns { score, usedFace, usedPose } or { error }. */
export async function scorePair(photoSrc, memeOrUrl) {
  const m = await loadMatchModels();
  const item = typeof memeOrUrl === 'string' ? { url: memeOrUrl } : memeOrUrl;
  // Animated references are compared on their middle frame.
  const [photo, meme] = await Promise.all([loadImage(photoSrc), isAnimated(item) ? stillFrame(item) : loadMemeImage(item.url)]);
  const P = analyze(photo, m);
  const M = analyze(meme, m);
  if (!M.face.length && !M.pose.length) return { error: 'The original has no human face or body to compare (cartoon or object).' };
  if (!P.face.length && !P.pose.length) return { error: 'No one was detected in this photo.' };

  const faceSim = M.face.length && P.face.length ? Math.max(...P.face.map((p) => faceSimilarity(M.face[0], p))) : null;
  const poseSims = M.pose.length && P.pose.length ? P.pose.map((p) => poseSimilarity(M.pose[0], p)).filter((v) => v != null) : [];
  const poseSim = poseSims.length ? Math.max(...poseSims) : null;
  const parts = [faceSim, poseSim].filter((v) => v != null);
  if (!parts.length) return { error: 'Not enough of a face or pose to compare.' };
  const sim = parts.reduce((a, b) => a + b, 0) / parts.length;
  return { score: calibrate(sim), usedFace: faceSim != null, usedPose: poseSim != null };
}
