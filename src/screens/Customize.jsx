import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Printer, Trash } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { Button, Chip, Item, Screen, Toggle } from '../components/ui.jsx';
import StripView from '../components/StripView.jsx';
import { DesignPicker, FilterPicker, FramePicker, SizePicker, StripColorPicker } from '../components/StylePickers.jsx';
import { designLayout } from '../lib/strip.js';
import StickerPanel, { StickerTextEditor } from '../components/StickerPanel.jsx';
import { sfx } from '../lib/sound.js';

let stickerSeq = 0;

export default function Customize() {
  const { state, actions } = useStore();
  const [selected, setSelected] = useState(null);
  const sel = state.stickers.find((s) => s.id === selected);

  const L = designLayout(state);

  // Drop new stickers on the photo column, cycling down the rows so they don't stack up.
  // `look` is { emoji } for emoji stickers or { url, animated, format } for GIF stickers.
  const addSticker = (look) => {
    const cell = L.cells[state.stickers.length % L.cells.length].photo;
    const id = `st${Date.now().toString(36)}${stickerSeq++}`;
    // Drawn/uploaded stickers start a bit bigger and straight; words get a playful tilt.
    const big = look.url || look.art || look.style;
    actions.addSticker({ id, ...look, x: cell.x + cell.w * (big ? 0.5 : 0.78), y: cell.y + cell.h * (big ? 0.42 : 0.28), size: Math.round(cell.h * (big ? 0.42 : 0.33)), rot: look.style === 'word' ? -6 : big ? 0 : -8 });
    setSelected(id);
    sfx.pop();
  };

  return (
    <Screen direction={state.direction} className="customize">
      <header className="screen-head">
        <Item as="h2" className="screen-title">Make it yours</Item>
        <Item as="p" className="screen-sub">Everything updates on the strip as you type. Drag stickers to move them.</Item>
      </header>

      <div className="two-col">
        <Item className="customize-preview">
          <div className={`preview-backdrop ${L.W > L.H ? 'is-landscape' : ''}`}>
            <StripView
              layout={L}
              shots={state.shots}
              memes={state.memes}
              paletteId={state.paletteId}
              customBg={state.customBg}
              frameId={state.frameId}
              designId={state.designId}
              filterId={state.filterId}
              header={state.header}
              footer={state.footer}
              dateStamp={state.dateStamp}
              mode={state.mode}
              captions={state.captions}
              stickers={state.stickers}
              selectedSticker={selected}
              onSelectSticker={setSelected}
              onMoveSticker={(id, pos) => actions.updateSticker(id, pos)}
              onChangeSticker={(id, patch) => actions.updateSticker(id, patch)}
              stickerSizeRange={[Math.round(30 * L.k), Math.round(480 * L.k)]}
            />
          </div>
        </Item>

        <div className="customize-controls">
          <Item className="card">
            <label className="field">
              <span className="label">Header text</span>
              <input value={state.header} maxLength={20} onChange={(e) => actions.set({ header: e.target.value })} placeholder="PHOTOKIOSK" />
            </label>
            <label className="field">
              <span className="label">Footer text</span>
              <input value={state.footer} maxLength={28} onChange={(e) => actions.set({ footer: e.target.value })} placeholder="Group name, event, or date" />
            </label>
          </Item>

          <Item className="card">
            <h3 className="label">{state.mode === 'photobooth' ? 'Photo captions' : 'Meme captions'}</h3>
            <p className="field-hint">{state.mode === 'photobooth' ? 'Optional white text on each photo. Leave blank for a clean strip.' : 'Classic white meme text on each photo. Leave blank to skip.'}</p>
            {state.shots.map((shot, i) => (
              <label key={i} className="field caption-field">
                <span className="caption-thumb">{shot && <img src={shot.src} alt="" />}</span>
                <input
                  value={state.captions[i]}
                  maxLength={48}
                  placeholder={state.mode === 'photobooth' ? 'Optional caption' : ['when the group chat goes quiet', 'me pretending to understand', 'nobody: absolutely nobody:', 'the plan vs. reality', 'us after one coffee'][i]}
                  aria-label={`Caption for photo ${i + 1}`}
                  onChange={(e) => actions.setCaption(i, e.target.value)}
                />
              </label>
            ))}
          </Item>

          <Item className="card">
            <h3 className="label">Stickers</h3>
            <StickerPanel onAdd={addSticker} />
            <AnimatePresence initial={false}>
              {sel ? (
                <motion.div key="edit" className="sticker-edit" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  <StickerTextEditor sticker={sel} onChange={(patch) => actions.updateSticker(sel.id, patch)} />
                  <label className="field">
                    <span className="label">Size</span>
                    <input type="range" min={Math.round(30 * L.k)} max={Math.round(480 * L.k)} value={sel.size} onChange={(e) => actions.updateSticker(sel.id, { size: Number(e.target.value) })} />
                  </label>
                  <label className="field">
                    <span className="label">Rotate</span>
                    <input type="range" min="-180" max="180" value={sel.rot || 0} onChange={(e) => actions.updateSticker(sel.id, { rot: Number(e.target.value) })} />
                  </label>
                  <Button variant="secondary" size="sm" icon={<Trash />} onClick={() => { actions.removeSticker(sel.id); setSelected(null); }}>Remove sticker</Button>
                </motion.div>
              ) : state.stickers.length > 0 && (
                <motion.p key="hint" className="field-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>Tap a sticker on the strip to resize, tilt, or remove it.</motion.p>
              )}
            </AnimatePresence>
          </Item>

          <Item className="card">
            <SizePicker />
          </Item>

          <Item className="card">
            <h3 className="label">Strip designs</h3>
            <p className="field-hint">Ready-made looks. Tap one, then change anything you like.</p>
            <DesignPicker />
          </Item>

          <Item className="card">
            <h3 className="label">Background</h3>
            <StripColorPicker />
            <h3 className="label">Frame</h3>
            <FramePicker />
            <h3 className="label">Filter</h3>
            <FilterPicker />
            <Toggle checked={state.dateStamp} onChange={(v) => actions.set({ dateStamp: v })} label="Date stamp" />
          </Item>
        </div>
      </div>

      <Item className="actions">
        <Button size="lg" onClick={() => actions.go('result', 1)}><Printer /> Print my strip</Button>
      </Item>
    </Screen>
  );
}
