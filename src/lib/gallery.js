// Private gallery: finished strips saved in this browser's IndexedDB. Nothing is uploaded.
const DB = 'memetwin';
const STORE = 'strips';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
}

export async function makeThumb(blob, width = 240) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round((bmp.height / bmp.width) * width);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
}

/** item: { blob, header, mode } */
export async function saveStrip(item) {
  const record = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    thumb: await makeThumb(item.blob),
    ...item,
  };
  await run('readwrite', (s) => s.put(record));
  return record;
}

export async function listStrips() {
  const all = await run('readonly', (s) => s.getAll());
  return (all || []).sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteStrip(id) {
  await run('readwrite', (s) => s.delete(id));
}

export function gallerySupported() {
  return typeof indexedDB !== 'undefined';
}
