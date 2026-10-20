// Copies MediaPipe's WebAssembly runtime and downloads the two face/pose models into public/,
// so the meme match score runs fully self-hosted (no third-party requests at runtime).
// Runs automatically after `npm install` (see package.json "postinstall").
import { copyFile, mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WASM_SRC = path.join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const WASM_DST = path.join(ROOT, 'public', 'mediapipe', 'wasm');
const MODEL_DST = path.join(ROOT, 'public', 'mediapipe', 'models');
const MODELS = {
  'face_landmarker.task': 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  'pose_landmarker_lite.task': 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
};

const exists = (p) => stat(p).then(() => true, () => false);

await mkdir(WASM_DST, { recursive: true });
for (const f of await readdir(WASM_SRC)) await copyFile(path.join(WASM_SRC, f), path.join(WASM_DST, f));
console.log('[vision] copied wasm runtime');

await mkdir(MODEL_DST, { recursive: true });
for (const [name, url] of Object.entries(MODELS)) {
  const dst = path.join(MODEL_DST, name);
  if (await exists(dst)) continue;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await writeFile(dst, Buffer.from(await res.arrayBuffer()));
    console.log(`[vision] downloaded ${name}`);
  } catch (err) {
    console.warn(`[vision] could not download ${name} (${err.message}). Match scores will be unavailable until it is present.`);
  }
}
