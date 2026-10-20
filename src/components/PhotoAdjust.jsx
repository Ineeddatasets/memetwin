// Adjust a photo picked from the phone: drag to move it in the frame, zoom in, or replace it.
// The frame has the strip's photo shape, so what you see here is exactly what lands on the strip.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowsOutCardinal, Camera as CameraIcon, Check, ImageSquare, X } from '@phosphor-icons/react';
import { Button, IconButton, Notice } from './ui.jsx';
import { clampCrop } from '../lib/camera.js';
import { shapeById } from '../config.js';
import { duration, spring } from '../motion/tokens.js';

export default function PhotoAdjust({ index, total, shot, shapeId, filterCss, canUseCamera, onSave, onReplace, onRetake, onClose }) {
  const ratio = shapeById(shapeId).ratio;
  const boxRef = useRef(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [size, setSize] = useState(null); // natural size of the original
  const [crop, setCrop] = useState(shot.crop || { x: 0.5, y: 0.5, zoom: 1 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => setSize({ w: i.naturalWidth, h: i.naturalHeight });
    i.src = shot.original;
  }, [shot.original]);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const c = size ? clampCrop(size.w, size.h, ratio, crop) : null;
  // Displayed image: scaled so the visible window fills the frame.
  const scale = c && box.w ? box.w / (c.visW * size.w) : 0;
  const imgStyle = c && scale ? {
    width: size.w * scale, height: size.h * scale,
    left: box.w / 2 - c.x * size.w * scale, top: box.h / 2 - c.y * size.h * scale,
    filter: filterCss,
  } : { opacity: 0 };

  const drag = (e) => {
    if (!c) return;
    e.preventDefault();
    const el = e.currentTarget;
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const start = { px: e.clientX, py: e.clientY, x: c.x, y: c.y };
    const move = (ev) => {
      setCrop((cr) => ({ ...cr, x: start.x - (ev.clientX - start.px) / (size.w * scale), y: start.y - (ev.clientY - start.py) / (size.h * scale) }));
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const wheel = (e) => setCrop((cr) => ({ ...cr, zoom: Math.min(4, Math.max(1, (cr.zoom || 1) * (e.deltaY < 0 ? 1.08 : 0.92))) }));
  const nudge = (e) => {
    const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
    if (d && c) { e.preventDefault(); setCrop((cr) => ({ ...cr, x: c.x + d[0], y: c.y + d[1] })); }
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await onSave({ x: c.x, y: c.y, zoom: c.zoom });
    } catch {
      setError('Couldn’t save this framing. Try again.');
      setSaving(false);
    }
  };

  return (
    <motion.div className="take-picker-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="take-picker card" role="dialog" aria-modal="true" aria-label={`Adjust photo ${index + 1}`}
        initial={{ y: 40, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 30, opacity: 0, transition: { duration: duration.micro } }}
        transition={spring.soft} onClick={(e) => e.stopPropagation()}>
        <div className="take-head">
          <div>
            <span className="prompt-step">Photo {index + 1} of {total}</span>
            <h3 className="take-title">Adjust your photo</h3>
            <p className="field-hint"><ArrowsOutCardinal size={13} /> Drag to move it. Zoom to get closer.</p>
          </div>
          <IconButton label="Close" className="icon-btn-sm" onClick={onClose}><X /></IconButton>
        </div>

        <div ref={boxRef} className="adjust-frame" style={{ aspectRatio: ratio }} onPointerDown={drag} onWheel={wheel}
          tabIndex={0} onKeyDown={nudge} role="application" aria-label="Photo framing. Drag or use arrow keys to move it.">
          <img src={shot.original} alt="" draggable={false} style={imgStyle} />
          <span className="adjust-grid" aria-hidden="true" />
        </div>

        <label className="field">
          <span className="label">Zoom</span>
          <input type="range" min="1" max="4" step="0.01" value={c?.zoom || 1} onChange={(e) => setCrop((cr) => ({ ...cr, zoom: Number(e.target.value) }))} />
        </label>
        {error && <Notice>{error}</Notice>}

        <div className="take-actions">
          <div className="btn-row">
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()} icon={<ImageSquare />}>Replace photo</Button>
            {canUseCamera && <Button variant="ghost" size="sm" onClick={onRetake} icon={<CameraIcon />}>Use the camera</Button>}
          </div>
          <Button onClick={save} disabled={!c || saving}><Check weight="bold" /> {saving ? 'Saving…' : 'Done'}</Button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onReplace(f); }} />
      </motion.div>
    </motion.div>
  );
}
