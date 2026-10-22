// Style pickers shared by Setup and Customize: theme packs, frames, strip colors
// (preset solids/gradients + a custom RGB color or gradient), photo count, tries, shape and size.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowsLeftRight, Palette } from '@phosphor-icons/react';
import { fixedCount, useStore } from '../state/store.jsx';
import { Chip, IconButton, Segmented } from './ui.jsx';
import { CUSTOM_SIZE, FILTERS, FRAMES, OUTPUT_SIZES, PALETTE, PHOTO_SHAPES, SHOTS, SHOT_COUNTS, TAKE_COUNTS } from '../config.js';
import FilterLayers from './FilterLayers.jsx';
import { samplePhoto } from './StripView.jsx';
import { clampCustom, designLayout, sizeById } from '../lib/strip.js';
import { PACKS } from '../lib/packs.js';
import { hexToRgb, isHex, resolvePalette, rgbToHex } from '../lib/colors.js';
import { spring } from '../motion/tokens.js';
import { DESIGNS } from '../lib/designs.js';
import { designThumbUrl } from '../lib/strip.js';

/* ── Theme packs ─────────────────────────────────────────── */
export function PackPicker() {
  const { state, actions } = useStore();
  return (
    <div className="pack-grid" role="radiogroup" aria-label="Theme pack">
      <PackTile selected={!state.packId} onClick={() => actions.setPack(null)} name="None" emoji="✦" css="var(--surface-2)" ink="var(--ink)" />
      {PACKS.map((p) => {
        const pal = resolvePalette(p.paletteId);
        return (
          <PackTile key={p.id} selected={state.packId === p.id} onClick={() => actions.setPack(p.id)}
            name={p.name} emoji={p.stickers[0]} css={pal.css} ink={pal.ink} />
        );
      })}
    </div>
  );
}

function PackTile({ selected, onClick, name, emoji, css, ink }) {
  return (
    <motion.button type="button" role="radio" aria-checked={selected} className={`pack-tile ${selected ? 'is-selected' : ''}`}
      style={{ background: css, color: ink }} onClick={onClick} whileTap={{ scale: 0.94 }} transition={spring.bouncy}>
      <span className="pack-emoji" aria-hidden="true">{emoji}</span>
      <span className="pack-name">{name}</span>
    </motion.button>
  );
}

/* ── Strip designs ───────────────────────────────────────── */
export function DesignPicker() {
  const { state, actions } = useStore();
  return (
    <div className="design-grid" role="radiogroup" aria-label="Strip design">
      {DESIGNS.map((d) => {
        const active = state.designId === d.id;
        return (
          <motion.button key={d.id} type="button" role="radio" aria-checked={active} title={d.desc}
            className={`design-tile ${active ? 'is-selected' : ''}`} onClick={() => actions.setDesign(active ? null : d.id)}
            whileTap={{ scale: 0.95 }} transition={spring.bouncy}>
            <img src={designThumbUrl(d)} alt="" draggable={false} />
            <span className="design-name">{d.name}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/* ── Frames ──────────────────────────────────────────────── */
export function FramePicker() {
  const { state, actions } = useStore();
  return (
    <div className="frame-grid" role="radiogroup" aria-label="Frame style">
      {FRAMES.map((f) => {
        const active = state.frameId === f.id;
        return (
          <motion.button key={f.id} type="button" role="radio" aria-checked={active} title={f.desc}
            className={`frame-tile ${active ? 'is-selected' : ''}`} onClick={() => actions.set({ frameId: f.id })}
            whileTap={{ scale: 0.94 }} transition={spring.bouncy}>
            <span className={`frame-sample fs-${f.id}`} aria-hidden="true"><span /></span>
            <span className="frame-name">{f.name}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/* ── Strip colors ────────────────────────────────────────── */
export function StripColorPicker() {
  const { state, actions } = useStore();
  const solids = PALETTE.filter((p) => !p.gradient);
  const gradients = PALETTE.filter((p) => p.gradient);
  const custom = state.paletteId === 'custom';
  const customPal = resolvePalette('custom', state.customBg);

  const swatch = (p) => {
    const pal = resolvePalette(p.id);
    return (
      <Chip key={p.id} selected={state.paletteId === p.id} onClick={() => actions.set({ paletteId: p.id })}
        className="swatch-chip swatch-only" title={p.name} ariaLabel={p.name}>
        <span className="swatch" style={{ background: pal.css }} />
      </Chip>
    );
  };

  return (
    <div className="color-picker">
      <div className="swatch-group">
        <span className="swatch-heading">Solid</span>
        <div className="swatch-row">{solids.map(swatch)}</div>
      </div>
      <div className="swatch-group">
        <span className="swatch-heading">Gradient</span>
        <div className="swatch-row">
          {gradients.map(swatch)}
          <Chip selected={custom} onClick={() => actions.set({ paletteId: 'custom' })} className="swatch-chip custom-chip" ariaLabel="Custom color">
            <span className="swatch swatch-custom" style={custom ? { background: customPal.css } : undefined} />
            <span className="swatch-label"><Palette size={14} /> Custom</span>
          </Chip>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {custom && (
          <motion.div key="custom" className="custom-editor" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }}>
            <CustomEditor />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CustomEditor() {
  const { state, actions } = useStore();
  const bg = state.customBg;
  const [stop, setStop] = useState('from');
  const update = (patch) => actions.set({ customBg: { ...bg, ...patch }, paletteId: 'custom' });
  const pal = resolvePalette('custom', bg);
  const gradient = bg.type === 'gradient';

  return (
    <div className="custom-inner">
      <div className="custom-preview" style={{ background: pal.css, color: pal.ink }}>
        <span>Aa</span>
        <span className="custom-preview-hex">{gradient ? `${bg.from} → ${bg.to}` : bg.color}</span>
      </div>

      <Segmented id="bg-type" label="Background type" value={bg.type} onChange={(type) => update({ type })}
        options={[{ value: 'solid', label: 'Solid' }, { value: 'gradient', label: 'Gradient' }]} />

      {gradient ? (
        <>
          <div className="stop-row">
            <Segmented id="bg-stop" label="Gradient color to edit" value={stop} onChange={setStop}
              options={[
                { value: 'from', label: <span className="stop-opt"><i style={{ background: bg.from }} /> Start</span>, ariaLabel: 'Start color' },
                { value: 'to', label: <span className="stop-opt"><i style={{ background: bg.to }} /> End</span>, ariaLabel: 'End color' },
              ]} />
            <IconButton label="Swap colors" className="icon-btn-sm" onClick={() => update({ from: bg.to, to: bg.from })}><ArrowsLeftRight /></IconButton>
          </div>
          <ColorField key={stop} value={bg[stop]} onChange={(c) => update({ [stop]: c })} label={stop === 'from' ? 'Start color' : 'End color'} />
          <label className="field">
            <span className="label-row"><span className="label">Angle</span><span className="value-pill">{bg.angle}°</span></span>
            <input type="range" min="0" max="360" step="5" value={bg.angle} onChange={(e) => update({ angle: Number(e.target.value) })} aria-label="Gradient angle" />
          </label>
        </>
      ) : (
        <ColorField value={bg.color} onChange={(color) => update({ color })} label="Color" />
      )}

      <div className="field">
        <span className="label">Text color</span>
        <Segmented id="bg-ink" label="Text color" value={bg.ink || 'auto'} onChange={(ink) => update({ ink })}
          options={[{ value: 'auto', label: 'Auto' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} />
      </div>
    </div>
  );
}

const CHANNELS = [
  { key: 'r', name: 'Red' },
  { key: 'g', name: 'Green' },
  { key: 'b', name: 'Blue' },
];

// Native color picker + hex field + R/G/B sliders (each slider track shows its own range).
function ColorField({ value, onChange, label }) {
  const rgb = hexToRgb(value) || { r: 0, g: 0, b: 0 };
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);

  const setChannel = (key, v) => onChange(rgbToHex({ ...rgb, [key]: Math.max(0, Math.min(255, Number(v) || 0)) }));
  const commitHex = (v) => {
    const next = v.startsWith('#') ? v : `#${v}`;
    if (isHex(next)) onChange(rgbToHex(hexToRgb(next)));
    else setHex(value);
  };

  return (
    <div className="color-field" role="group" aria-label={label}>
      <div className="color-top">
        <label className="color-well" style={{ background: value }}>
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label}: open color picker`} />
        </label>
        <label className="hex-field">
          <span className="label">Hex</span>
          <input
            value={hex}
            maxLength={7}
            spellCheck={false}
            onChange={(e) => { setHex(e.target.value); if (isHex(e.target.value) && e.target.value.length >= 7) onChange(e.target.value.toLowerCase()); }}
            onBlur={(e) => commitHex(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && commitHex(e.currentTarget.value)}
            aria-label={`${label} hex value`}
          />
        </label>
      </div>
      {CHANNELS.map(({ key, name }) => {
        const lo = rgbToHex({ ...rgb, [key]: 0 });
        const hi = rgbToHex({ ...rgb, [key]: 255 });
        return (
          <div key={key} className="rgb-row">
            <span className="rgb-key">{key.toUpperCase()}</span>
            <input
              type="range" min="0" max="255" value={rgb[key]}
              className="rgb-slider"
              style={{ '--track': `linear-gradient(90deg, ${lo}, ${hi})` }}
              onChange={(e) => setChannel(key, e.target.value)}
              aria-label={`${label} ${name}`}
            />
            <input
              type="number" min="0" max="255" value={rgb[key]}
              className="rgb-num"
              onChange={(e) => setChannel(key, e.target.value)}
              aria-label={`${label} ${name} value`}
            />
          </div>
        );
      })}
    </div>
  );
}

/* ── Photos per strip + tries per pose ───────────────────── */
export function ShotCountPicker() {
  const { state, actions } = useStore();
  const fixed = fixedCount(state.mode);
  const n = fixed ? SHOTS : state.shotCount;
  return (
    <div className="field">
      <span className="label">Photos on the strip</span>
      <Segmented id="shot-count" label="Photos on the strip" value={n} className={fixed ? 'is-locked' : ''}
        disabled={fixed} onChange={(v) => actions.setShotCount(v)}
        options={SHOT_COUNTS.map((v) => ({ value: v, label: v, ariaLabel: `${v} ${v === 1 ? 'photo' : 'photos'}` }))} />
      <span className="field-hint">
        {state.mode === 'battle' ? 'Battle always uses 4: two rounds for each team.'
          : state.mode === 'daily' ? 'Meme of the Day is always 4, the same for everyone.'
            : state.mode === 'photobooth' ? `${n} ${n === 1 ? 'photo' : 'photos'} on one strip.`
              : `${n} ${n === 1 ? 'pose and its meme twin' : 'poses, each next to its meme twin'}.`}
      </span>
    </div>
  );
}

export function TakesPicker() {
  const { state, actions } = useStore();
  const t = state.takesPerPose;
  return (
    <div className="field">
      <span className="label">Tries per pose</span>
      <Segmented id="takes" label="Tries per pose" value={t} onChange={(v) => actions.set({ takesPerPose: v })}
        options={TAKE_COUNTS.map((v) => ({ value: v, label: v, ariaLabel: `${v} ${v === 1 ? 'try' : 'tries'} per pose` }))} />
      <span className="field-hint">{t === 1 ? 'One shot per pose.' : `The camera snaps ${t} takes in a row, then you keep the best one.`}</span>
    </div>
  );
}

/* ── Photo shape + output size ───────────────────────────── */
export function SizePicker() {
  const { state, actions } = useStore();
  const size = sizeById(state.outputSize);
  const L = designLayout(state);
  const custom = state.customSize;
  return (
    <div className="size-picker">
      <h3 className="label">Photo shape</h3>
      <div className="shape-grid" role="radiogroup" aria-label="Photo shape">
        {PHOTO_SHAPES.map((s) => {
          const on = state.photoShape === s.id;
          return (
            <motion.button key={s.id} type="button" role="radio" aria-checked={on} className={`shape-tile ${on ? 'is-selected' : ''}`}
              onClick={() => actions.set({ photoShape: s.id })} whileTap={{ scale: 0.94 }} transition={spring.bouncy}>
              <span className="shape-box" aria-hidden="true"><span style={{ aspectRatio: s.ratio }} /></span>
              <span className="shape-name">{s.name}</span>
              <span className="shape-ratio">{s.label}</span>
            </motion.button>
          );
        })}
      </div>

      <h3 className="label">Size</h3>
      <div className="size-grid" role="radiogroup" aria-label="Output size">
        {OUTPUT_SIZES.map((o) => {
          const on = state.outputSize === o.id;
          const ar = o.id === 'strip' ? '1 / 2.6' : o.id === 'custom' ? `${custom.w} / ${custom.h}` : `${o.W} / ${o.H}`;
          return (
            <motion.button key={o.id} type="button" role="radio" aria-checked={on} className={`size-tile ${on ? 'is-selected' : ''}`}
              onClick={() => actions.set({ outputSize: o.id })} whileTap={{ scale: 0.94 }} transition={spring.bouncy} title={o.hint}>
              <span className="size-box" aria-hidden="true"><span style={{ aspectRatio: ar }} /></span>
              <span className="size-name">{o.name}</span>
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {size.id === 'custom' && (
          <motion.div key="custom-size" className="custom-size" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <CustomSizeFields />
          </motion.div>
        )}
      </AnimatePresence>
      <p className="field-hint size-hint">
        {size.id === 'custom' ? `${L.W} × ${L.H} px, about ${(L.W / 300).toFixed(1)} × ${(L.H / 300).toFixed(1)} in at 300 dpi.`
          : size.id === 'strip' ? `Classic tall strip, ${L.W} × ${L.H} px. It grows with the number of photos.`
            : size.hint + '.'}
      </p>
    </div>
  );
}

// Width x height in pixels. Typing is free; values are clamped when you leave the field.
function CustomSizeFields() {
  const { state, actions } = useStore();
  const [draft, setDraft] = useState({ w: String(state.customSize.w), h: String(state.customSize.h) });
  useEffect(() => { setDraft({ w: String(state.customSize.w), h: String(state.customSize.h) }); }, [state.customSize]);
  const commit = () => {
    const next = { w: clampCustom(draft.w), h: clampCustom(draft.h) };
    setDraft({ w: String(next.w), h: String(next.h) });
    if (next.w !== state.customSize.w || next.h !== state.customSize.h) actions.set({ customSize: next });
  };
  const swap = () => actions.set({ customSize: { w: state.customSize.h, h: state.customSize.w } });
  const field = (key, label) => (
    <label className="field size-field">
      <span className="label">{label}</span>
      <span className="size-input">
        <input type="number" inputMode="numeric" min={CUSTOM_SIZE.min} max={CUSTOM_SIZE.max} value={draft[key]}
          onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
          onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} aria-label={`${label} in pixels`} />
        <span className="size-unit">px</span>
      </span>
    </label>
  );
  return (
    <div className="size-fields">
      {field('w', 'Width')}
      <IconButton label="Swap width and height" className="icon-btn-sm swap-btn" onClick={swap}><ArrowsLeftRight /></IconButton>
      {field('h', 'Height')}
      <span className="field-hint">From {CUSTOM_SIZE.min} to {CUSTOM_SIZE.max} px. Multiply inches by 300 for a sharp print.</span>
    </div>
  );
}

/* ── Photo filters ───────────────────────────────────────── */
// Each tile shows the filter on your first photo (or a sample), exactly as it will print.
// Controls the strip filter by default; pass value/onChange/sampleSrc to use it elsewhere (Meme Maker).
export function FilterPicker({ value, onChange, sampleSrc } = {}) {
  const { state, actions } = useStore();
  const current = value ?? state.filterId;
  const choose = onChange || ((id) => actions.set({ filterId: id }));
  const src = sampleSrc || state.shots.find(Boolean)?.src || samplePhoto(Math.max(2, state.groupSize));
  return (
    <div className="filter-grid" role="radiogroup" aria-label="Photo filter">
      {FILTERS.map((f) => {
        const on = current === f.id;
        return (
          <motion.button key={f.id} type="button" role="radio" aria-checked={on} className={`filter-tile ${on ? 'is-selected' : ''}`}
            onClick={() => choose(f.id)} whileTap={{ scale: 0.94 }} transition={spring.bouncy}>
            <span className="filter-sample" aria-hidden="true">
              <img src={src} alt="" style={{ filter: f.css }} draggable={false} />
              <FilterLayers filterId={f.id} />
            </span>
            <span className="filter-name">{f.name}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
