import { memeSrc } from './memes.js';

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load: ' + src.slice(0, 80)));
    img.src = src;
  });
}

// Load a meme in an export-safe way: proxy first, then the original URL (works if it sends CORS headers).
export async function loadMemeImage(url) {
  try {
    return await loadImage(memeSrc(url));
  } catch {
    return loadImage(url);
  }
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
