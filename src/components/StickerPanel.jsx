// Sticker picker shared by Customize (the strip) and the Meme Maker:
// Faces (glossy 3D emoticons), Fun (drawn meme gear), Words & bubbles (editable text), Emoji, Upload (your own PNG/photo/GIF), GIFs.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowClockwise, ArrowsOutSimple, UploadSimple } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { MemeImg, Notice, Segmented } from './ui.jsx';
import GifBrowser from './GifBrowser.jsx';
import { FACES } from '../lib/faces.js';
import { ART, EMOJI_SETS, TEXT_STYLES, WORDS, WORD_COLORS, fileToSticker, stickerFontsReady, stickerPreviewUrl } from '../lib/stickers.js';
import { stickersFor } from '../lib/packs.js';
import { spring } from '../motion/tokens.js';

// Uploaded stickers stay available for this visit, so the same PNG can be added again.
const uploads = [];

function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => { let on = true; stickerFontsReady().then(() => on && setReady(true)); return () => { on = false; }; }, []);
  return ready;
}

function Tile({ onClick, label, children, wide }) {
  return (
    <motion.button type="button" className={`sticker-tile ${wide ? 'is-wide' : ''}`} onClick={onClick} whileTap={{ scale: 0.86, rotate: -6 }} transition={spring.bouncy} aria-label={`Add ${label}`} title={label}>
      {children}
    </motion.button>
  );
}

export default function StickerPanel({ onAdd }) {
  const { state } = useStore();
  const [tab, setTab] = useState('faces');
  const [error, setError] = useState('');
  const [, bump] = useState(0);
  useFontsReady();
  const gifs = !!state.library.gifProvider;

  const upload = async (files) => {
    setError('');
    const file = files?.[0];
    if (!file) return;
    try {
      const look = await fileToSticker(file);
      uploads.unshift(look);
      if (uploads.length > 12) uploads.pop();
      bump((n) => n + 1);
      onAdd(look);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="sticker-panel">
      <Segmented id="sticker-tabs" label="Sticker type" value={tab} onChange={setTab}
        options={[
          { value: 'faces', label: 'Faces' },
          { value: 'fun', label: 'Fun' },
          { value: 'words', label: 'Words' },
          { value: 'emoji', label: 'Emoji' },
          { value: 'upload', label: 'Upload' },
          ...(gifs ? [{ value: 'gifs', label: 'GIFs' }] : []),
        ]} />

      {tab === 'faces' && (
        <div className="sticker-grid">
          {FACES.map((a) => (
            <Tile key={a.id} label={a.name} onClick={() => onAdd({ art: a.id })}>
              <img src={stickerPreviewUrl({ art: a.id }, 128)} alt="" draggable={false} />
            </Tile>
          ))}
        </div>
      )}

      {tab === 'fun' && (
        <div className="sticker-grid">
          {ART.map((a) => (
            <Tile key={a.id} label={a.name} onClick={() => onAdd({ art: a.id })}>
              <img src={stickerPreviewUrl({ art: a.id }, 120)} alt="" draggable={false} />
            </Tile>
          ))}
        </div>
      )}

      {tab === 'words' && (
        <>
          <span className="sticker-heading">Bubbles</span>
          <div className="sticker-grid">
            {Object.entries(TEXT_STYLES).filter(([id]) => id !== 'word').map(([id, t]) => (
              <Tile key={id} label={t.name} wide onClick={() => onAdd({ style: id, text: t.text })}>
                <img src={stickerPreviewUrl({ style: id, text: t.text }, 200)} alt="" draggable={false} />
              </Tile>
            ))}
          </div>
          <span className="sticker-heading">Words</span>
          <div className="sticker-grid">
            {WORDS.map((w, i) => {
              const look = { style: 'word', text: w, color: WORD_COLORS[i % WORD_COLORS.length] };
              return (
                <Tile key={w} label={w} wide={w.length > 5} onClick={() => onAdd(look)}>
                  <img src={stickerPreviewUrl(look, 200)} alt="" draggable={false} />
                </Tile>
              );
            })}
          </div>
          <p className="field-hint">Tap a bubble or word on the picture to change its text.</p>
        </>
      )}

      {tab === 'emoji' && (
        <>
          {[{ name: 'For this theme', list: stickersFor(state.packId) }, ...EMOJI_SETS].map((set) => (
            <div key={set.name} className="emoji-set">
              <span className="sticker-heading">{set.name}</span>
              <div className="sticker-tray" role="group" aria-label={`Add a ${set.name.toLowerCase()} emoji sticker`}>
                {set.list.map((emoji) => (
                  <motion.button key={emoji} type="button" className="sticker-btn" onClick={() => onAdd({ emoji })}
                    whileTap={{ scale: 0.8, rotate: -10 }} transition={spring.bouncy} aria-label={`Add ${emoji} sticker`}>{emoji}</motion.button>
                ))}
              </div>
            </div>
          ))}
        </>
      )}

      {tab === 'upload' && (
        <div className="sticker-upload">
          <label className="dropzone">
            <input type="file" accept="image/png,image/webp,image/gif,image/jpeg,image/svg+xml" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
            <span className="drop-icon"><UploadSimple size={22} /></span>
            <span><strong>Upload a PNG, photo or GIF</strong> to stick on top. Transparent PNGs work best.</span>
          </label>
          {uploads.length > 0 && (
            <div className="sticker-grid">
              {uploads.map((u, i) => (
                <Tile key={i} label={u.name || 'your image'} onClick={() => onAdd(u)}><img src={u.url} alt="" draggable={false} /></Tile>
              ))}
            </div>
          )}
          <p className="field-hint">Your images stay on this device.</p>
          {error && <Notice>{error}</Notice>}
        </div>
      )}

      {tab === 'gifs' && gifs && (
        <GifBrowser type="stickers" compact onPick={(g) => onAdd({ url: g.url, animated: true, format: 'gif' })} />
      )}
    </div>
  );
}

/** Edit a text sticker's words (and color for words/labels). */
export function StickerTextEditor({ sticker, onChange }) {
  if (!sticker?.style) return null;
  const colors = sticker.style === 'word' ? WORD_COLORS : sticker.style === 'label' ? ['#111111', '#d9381e', '#2f6bff', '#16a34a', '#7c3aed'] : null;
  return (
    <div className="sticker-text-edit">
      <label className="field">
        <span className="label">Sticker text</span>
        <input value={sticker.text || ''} maxLength={60} onChange={(e) => onChange({ text: e.target.value })} placeholder="Type something" />
      </label>
      {colors && (
        <div className="swatch-row" role="radiogroup" aria-label="Sticker color">
          {colors.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={(sticker.color || colors[0]) === c} aria-label={c}
              className={`color-dot ${(sticker.color || colors[0]) === c ? 'is-on' : ''}`} style={{ background: c }} onClick={() => onChange({ color: c })} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Handles on the selected sticker: drag the round one below to rotate (snaps to straight near 0/90/180),
 * drag the corner one to resize. They sit inside the sticker, so they turn with it.
 */
export function StickerHandles({ sticker, min, max, onChange }) {
  const frame = useRef(0);
  const send = (patch) => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => onChange(patch));
  };
  const start = (kind) => (e) => {
    e.stopPropagation();
    e.preventDefault();
    const handle = e.currentTarget;
    const r = handle.closest('[data-sticker]').getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const dist0 = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
    const size0 = sticker.size;
    try { handle.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const move = (ev) => {
      if (kind === 'rotate') {
        // The handle sits straight below the center, so pointing down means 0 degrees.
        let deg = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI - 90;
        deg = ((deg + 540) % 360) - 180;
        for (const snap of [-180, -90, 0, 90, 180]) if (Math.abs(deg - snap) < 5) deg = snap;
        send({ rot: Math.round(deg === -180 ? 180 : deg) });
      } else {
        const k = Math.hypot(ev.clientX - cx, ev.clientY - cy) / dist0;
        const size = Math.min(max, Math.max(min, size0 * k));
        send({ size: max <= 1 ? Math.round(size * 1000) / 1000 : Math.round(size) });
      }
    };
    const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  };
  return (
    <>
      <span className="sticker-handle is-rotate" onPointerDown={start('rotate')} aria-hidden="true" title="Drag to rotate"><ArrowClockwise weight="bold" /></span>
      <span className="sticker-handle is-resize" onPointerDown={start('resize')} aria-hidden="true" title="Drag to resize"><ArrowsOutSimple weight="bold" /></span>
    </>
  );
}

/** Keyboard rotation for a focused sticker: [ and ] turn it 5 degrees (15 with Shift). */
export function rotateKey(e, sticker, onChange) {
  if (e.key !== '[' && e.key !== ']') return false;
  e.preventDefault();
  const step = (e.shiftKey ? 15 : 5) * (e.key === ']' ? 1 : -1);
  onChange({ rot: ((((sticker.rot || 0) + step) + 540) % 360) - 180 });
  return true;
}

/** What a sticker looks like in a DOM preview (drawn ones use the same art as the export). */
export function StickerImage({ sticker }) {
  if (sticker.art || sticker.style) return <img src={stickerPreviewUrl(sticker, 320)} alt="" draggable={false} />;
  if (sticker.url) return <MemeImg url={sticker.url} alt="" draggable={false} />;
  return sticker.emoji;
}
