import { BURST, photoDims } from '../config.js';

export function cameraSupported() {
  return !!navigator.mediaDevices?.getUserMedia;
}

// Ask for a wide 4:3 stream; each photo is then center-cropped to the chosen shape.
export async function startCamera(facingMode = 'user') {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode, width: { ideal: 1280 }, height: { ideal: 960 }, aspectRatio: { ideal: 4 / 3 } },
  });
}

export function stopStream(stream) {
  stream?.getTracks().forEach((t) => t.stop());
}

// Center-crop the current video frame to width:height and return a JPEG data URL.
// mirrored: flip it left-to-right (selfies saved exactly as the mirrored preview shows them).
export function captureFrame(video, { mirrored, width, height, quality = 0.9 } = {}) {
  const vw = video.videoWidth, vh = video.videoHeight;
  const target = width / height;
  let sw = vw, sh = vh;
  if (vw / vh > target) sw = vh * target; else sh = vw / target;
  const sx = (vw - sw) / 2, sy = (vh - sh) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (mirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

// Full-size photo in the chosen shape (see PHOTO_SHAPES in config.js).
export function capturePhoto(video, { mirrored, shapeId }) {
  return captureFrame(video, { mirrored, ...photoDims(shapeId) });
}

// Small, quick frame for the boomerang burst.
export function captureBurstFrame(video, { mirrored, shapeId }) {
  return captureFrame(video, { mirrored, ...photoDims(shapeId, BURST.longSide), quality: 0.72 });
}

// Turn an uploaded image into a photo in the chosen shape (for devices without a camera).
export async function fileToPhoto(dataUrl, shapeId) {
  const img = await new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = dataUrl;
  });
  const { width: W, height: H } = photoDims(shapeId);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const s = Math.max(W / img.width, H / img.height);
  const w = img.width * s, h = img.height * s;
  canvas.getContext('2d').drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  return canvas.toDataURL('image/jpeg', 0.9);
}

// ── Photos from the phone's gallery ──────────────────────
// Keep a resized copy of the original so the photo can be re-framed later (drag + zoom in Adjust).
const ORIGINAL_LONG_SIDE = 1800;

function openImage(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('unreadable'));
    i.src = src;
  });
}

/** A picked photo file -> { original: JPEG data URL (max 1800 px), w, h }. Browsers apply the photo's rotation. */
export async function fileToOriginal(file) {
  const url = URL.createObjectURL(file);
  try {
    let img;
    try {
      img = await openImage(url);
    } catch {
      const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
      throw new Error(heic
        ? 'This browser can’t open HEIC photos. On iPhone use Safari (it converts them), or save the photo as JPG first.'
        : `“${file.name}” couldn’t be opened. Try a JPG or PNG.`);
    }
    const s = Math.min(1, ORIGINAL_LONG_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return { original: c.toDataURL('image/jpeg', 0.9), w: c.width, h: c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Where to frame a photo: crop = { x, y } is the image point (0-1) at the center of the frame, zoom >= 1.
 * Clamped so the photo always fills the frame.
 */
export function clampCrop(iw, ih, frameRatio, crop = {}) {
  const zoom = Math.min(4, Math.max(1, crop.zoom || 1));
  // Size of the visible window, as a share of the image.
  const visW = Math.min(1, (frameRatio * ih) / iw) / zoom;
  const visH = Math.min(1, iw / frameRatio / ih) / zoom;
  const x = Math.min(1 - visW / 2, Math.max(visW / 2, crop.x ?? 0.5));
  const y = Math.min(1 - visH / 2, Math.max(visH / 2, crop.y ?? 0.5));
  return { x, y, zoom, visW, visH };
}

/** Render a gallery photo into the strip's photo shape with the chosen framing. Returns a JPEG data URL. */
export async function framePhoto(original, shapeId, crop) {
  const img = await openImage(original);
  const { width: W, height: H } = photoDims(shapeId);
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const c = clampCrop(iw, ih, W / H, crop);
  const sw = c.visW * iw, sh = c.visH * ih;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.getContext('2d').drawImage(img, c.x * iw - sw / 2, c.y * ih - sh / 2, sw, sh, 0, 0, W, H);
  return canvas.toDataURL('image/jpeg', 0.9);
}

export function buzz(ms = 30) {
  try { navigator.vibrate?.(ms); } catch { /* unsupported */ }
}
