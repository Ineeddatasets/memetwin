// Meme Maker: make your own meme or GIF from your photos, a boomerang burst, a video remake clip,
// a meme template, or an upload. Classic meme text, stickers, filters; saves a PNG or a looping GIF.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowCounterClockwise, DownloadSimple, FilmStrip, Images, MagnifyingGlass, ShareNetwork, Trash, UploadSimple, VideoCamera } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { Button, Chip, Item, MemeImg, Notice, Screen, Segmented, Shimmer, useSuccessFlash } from '../components/ui.jsx';
import GifBrowser from '../components/GifBrowser.jsx';
import { FilterPicker } from '../components/StylePickers.jsx';
import StickerPanel, { StickerHandles, StickerImage, StickerTextEditor, rotateKey } from '../components/StickerPanel.jsx';
import { MAKER_STICKER_SCALE, MEME_SHAPES, TEXT_STYLES, drawMeme, exportMeme, loadSource, memeLayout } from '../lib/memeMaker.js';
import { memeSrc, searchMemes } from '../lib/memes.js';
import { toMeme } from '../lib/gifs.js';
import { gallerySupported, saveStrip } from '../lib/gallery.js';
import { readFileAsDataUrl } from '../lib/images.js';
import { sfx } from '../lib/sound.js';

let stickerSeq = 0;

// Everything you made in this session that can become a meme: photos, boomerang bursts, video clips.
function sessionSources(state) {
  const out = [];
  state.shots.forEach((shot, i) => {
    if (!shot) return;
    out.push({ key: `p${i}`, kind: 'photo', src: shot.src, thumb: shot.src, label: `Photo ${i + 1}`, name: `Photo ${i + 1}` });
    if (state.bursts[i]?.length > 1) out.push({ key: `b${i}`, kind: 'burst', frames: state.bursts[i], thumb: shot.src, label: `Boomerang ${i + 1}`, name: `Boomerang ${i + 1}`, moving: true });
    if (state.clips?.[i]?.frames?.length > 1) out.push({ key: `c${i}`, kind: 'clip', clip: state.clips[i], thumb: state.clips[i].frames[0], label: `Video ${i + 1}`, name: `Video ${i + 1}`, moving: true });
  });
  return out;
}

export default function Maker() {
  const { state, actions } = useStore();
  const mine = useMemo(() => sessionSources(state), [state.shots, state.bursts, state.clips]); // eslint-disable-line react-hooks/exhaustive-deps
  const [tab, setTab] = useState(mine.length ? 'mine' : 'templates');
  const [spec, setSpec] = useState(mine[0] || null);
  const [src, setSrc] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [style, setStyle] = useState('classic');
  const [top, setTop] = useState('');
  const [bottom, setBottom] = useState('');
  const [textScale, setTextScale] = useState(1);
  const [shape, setShape] = useState('original');
  const [filterId, setFilterId] = useState('color');
  const [stickers, setStickers] = useState([]);
  const [selected, setSelected] = useState(null);

  const [saving, setSaving] = useState(null); // null | progress 0..1
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState('');
  const [downloaded, flashDownloaded] = useSuccessFlash();
  const [shared, flashShared] = useSuccessFlash();
  const lastExport = useRef(null);

  // Load the chosen source.
  useEffect(() => {
    if (!spec) { setSrc(null); return undefined; }
    let alive = true;
    setLoading(true);
    setError('');
    loadSource(spec)
      .then((s) => { if (alive) { setSrc(s); setLoading(false); } })
      .catch(() => { if (alive) { setError('That one couldn’t be loaded. Try another.'); setLoading(false); } });
    return () => { alive = false; };
  }, [spec]);

  const opts = { style, top, bottom, textScale, shape };
  const L = useMemo(() => (src ? memeLayout(src, opts, 1080) : null), [src, style, top, bottom, textScale, shape]); // eslint-disable-line react-hooks/exhaustive-deps
  const exportKey = JSON.stringify([spec?.key || spec?.item?.url, style, top, bottom, textScale, shape, filterId, stickers]);
  useEffect(() => { setSaved(false); lastExport.current = null; }, [exportKey]);

  const pick = (s) => { setSpec(s); setSelected(null); sfx.pop(); };

  const addSticker = (look) => {
    const id = `ms${Date.now().toString(36)}${stickerSeq++}`;
    const big = look.url || look.art || look.style;
    setStickers((list) => [...list, { id, ...look, x: (big ? 0.5 : 0.78) - (list.length % 3) * 0.1, y: (big ? 0.45 : 0.3) + (list.length % 3) * 0.1, size: big ? 0.22 : 0.16, rot: look.style === 'word' ? -6 : big ? 0 : -8 }]);
    setSelected(id);
    sfx.pop();
  };
  const updateSticker = (id, patch) => setStickers((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const sel = stickers.find((s) => s.id === selected);

  const make = async () => {
    if (lastExport.current) return lastExport.current;
    setSaving(0);
    try {
      const r = await exportMeme(src, { ...opts, filterId, stickers }, { onProgress: setSaving });
      lastExport.current = r;
      return r;
    } finally {
      setSaving(null);
    }
  };
  const fileName = (ext) => `memetwin-${(top || bottom || 'meme').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30).replace(/^-|-$/g, '') || 'meme'}.${ext}`;
  const download = async () => {
    const { blob, ext } = await make();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName(ext);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    flashDownloaded();
    sfx.success();
  };
  const share = async () => {
    setNotice('');
    const { blob, ext } = await make();
    const file = new File([blob], fileName(ext), { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Made with MemeTwin' }); flashShared(); } catch (err) { if (err.name !== 'AbortError') setNotice('Sharing failed. Try downloading instead.'); }
    } else {
      await download();
      setNotice('Sharing isn’t supported in this browser, so we saved the file instead.');
    }
  };
  const saveToGallery = async () => {
    const { blob } = await make();
    try { await saveStrip({ blob, header: top || bottom || 'Meme', mode: 'maker' }); setSaved(true); sfx.pop(); } catch { setNotice('Could not save to the gallery on this browser.'); }
  };
  const reset = () => { setTop(''); setBottom(''); setStickers([]); setSelected(null); setFilterId('color'); setTextScale(1); setShape('original'); setStyle('classic'); };

  return (
    <Screen direction={state.direction} className="maker">
      <header className="screen-head">
        <Item as="h1" className="screen-title">Meme Maker</Item>
        <Item as="p" className="screen-sub">Turn your photos, boomerangs or any template into a meme or a looping GIF. It all stays on this device.</Item>
      </header>

      <div className="two-col maker-cols">
        <Item className="maker-preview">
          <div className="preview-backdrop">
            {!spec ? (
              <div className="maker-empty"><Images size={32} /><p>Pick something to start: one of your photos, a template, or an upload.</p></div>
            ) : loading || !src || !L ? (
              error ? <Notice>{error}</Notice> : <Shimmer className="maker-shimmer" />
            ) : (
              <MemeCanvas src={src} L={L} filterId={filterId} stickers={stickers} selected={selected} onSelect={setSelected} onMove={updateSticker} />
            )}
          </div>
          {src?.animated && <span className="preview-label"><FilmStrip size={14} /> Animated: saves as a looping GIF</span>}
        </Item>

        <div className="customize-controls">
          <Item className="card">
            <h3 className="label">1. Pick a picture</h3>
            <Segmented id="maker-src" label="Picture source" value={tab} onChange={setTab}
              options={[{ value: 'mine', label: 'Your photos' }, { value: 'templates', label: 'Templates' }, { value: 'upload', label: 'Upload' }]} />
            {tab === 'mine' && (mine.length ? (
              <div className="maker-sources">
                {mine.map((s) => (
                  <button key={s.key} type="button" className={`maker-source ${spec?.key === s.key ? 'is-selected' : ''}`} onClick={() => pick(s)}>
                    <img src={s.thumb} alt="" />
                    <span>{s.moving ? (s.kind === 'clip' ? <VideoCamera size={12} weight="fill" /> : <FilmStrip size={12} weight="fill" />) : null} {s.label}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="maker-none">
                <p className="field-hint">No photos yet. Take some in the photobooth and they show up here, with their boomerangs and video clips.</p>
                <Button variant="secondary" size="sm" onClick={actions.startBooth}>Start photobooth</Button>
              </div>
            ))}
            {tab === 'templates' && <TemplatePicker selectedUrl={spec?.item?.url} onPick={(item) => pick({ key: item.url, kind: 'meme', item })} />}
            {tab === 'upload' && <UploadPicker onPick={(item) => pick({ key: item.url, kind: 'upload', item })} />}
          </Item>

          <Item className="card">
            <h3 className="label">2. Add your text</h3>
            <Segmented id="maker-style" label="Text style" value={style} onChange={setStyle}
              options={TEXT_STYLES.map((t) => ({ value: t.id, label: t.name }))} />
            <p className="field-hint">{TEXT_STYLES.find((t) => t.id === style).hint}</p>
            <label className="field"><span className="label">{style === 'caption' ? 'Caption above' : 'Top text'}</span>
              <input value={top} maxLength={120} onChange={(e) => setTop(e.target.value)} placeholder={style === 'caption' ? 'me explaining the group chat to my mom' : 'WHEN THE WIFI COMES BACK'} /></label>
            <label className="field"><span className="label">{style === 'caption' ? 'Caption below' : 'Bottom text'} <span className="optional">optional</span></span>
              <input value={bottom} maxLength={120} onChange={(e) => setBottom(e.target.value)} placeholder={style === 'caption' ? '' : 'AFTER 3 SECONDS'} /></label>
            <label className="field"><span className="label">Text size</span>
              <input type="range" min="0.6" max="1.5" step="0.05" value={textScale} onChange={(e) => setTextScale(Number(e.target.value))} /></label>
          </Item>

          <Item className="card">
            <h3 className="label">3. Make it yours</h3>
            <span className="label">Shape</span>
            <Segmented id="maker-shape" label="Shape" value={shape} onChange={setShape} options={MEME_SHAPES.map((s) => ({ value: s.id, label: s.name }))} />
            <span className="label">Stickers</span>
            <StickerPanel onAdd={addSticker} />
            <AnimatePresence initial={false}>
              {sel ? (
                <motion.div key="edit" className="sticker-edit" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  <StickerTextEditor sticker={sel} onChange={(patch) => updateSticker(sel.id, patch)} />
                  <label className="field"><span className="label">Size</span>
                    <input type="range" min="0.04" max="0.7" step="0.01" value={sel.size} onChange={(e) => updateSticker(sel.id, { size: Number(e.target.value) })} /></label>
                  <label className="field"><span className="label">Rotate</span>
                    <input type="range" min="-180" max="180" value={sel.rot || 0} onChange={(e) => updateSticker(sel.id, { rot: Number(e.target.value) })} /></label>
                  <Button variant="secondary" size="sm" icon={<Trash />} onClick={() => { setStickers((l) => l.filter((x) => x.id !== sel.id)); setSelected(null); }}>Remove sticker</Button>
                </motion.div>
              ) : stickers.length > 0 && <p key="hint" className="field-hint">Drag stickers on the meme. Tap one, then use its handles to rotate or resize it.</p>}
            </AnimatePresence>
            <span className="label">Filter</span>
            <FilterPicker value={filterId} onChange={setFilterId} sampleSrc={spec?.thumb || (spec?.item && !/\.(mp4|webm)|^blob:/i.test(spec.item.url) ? memeSrc(spec.item.url) : undefined)} />
          </Item>
        </div>
      </div>

      <Item className="actions result-actions">
        <div className="btn-row">
          <Button onClick={download} disabled={!src || saving != null} success={downloaded} icon={<DownloadSimple />}>
            {saving != null ? `Making your ${src?.animated ? 'GIF' : 'meme'}… ${Math.round(saving * 100)}%` : `Download ${src?.animated ? 'GIF' : 'PNG'}`}
          </Button>
          <Button variant="secondary" onClick={share} disabled={!src || saving != null} success={shared} icon={<ShareNetwork />}>Share</Button>
          {gallerySupported() && <Button variant="secondary" onClick={saveToGallery} disabled={!src || saved || saving != null} success={saved} icon={<Images />}>Save to gallery</Button>}
        </div>
        <AnimatePresence>{notice && <Notice key={notice} tone="info">{notice}</Notice>}</AnimatePresence>
        <Button variant="ghost" onClick={reset} icon={<ArrowCounterClockwise />}>Clear text and stickers</Button>
      </Item>
    </Screen>
  );
}

// Live preview: the real renderer draws into a canvas (animated sources play); stickers float on top
// so they can be dragged, and are only drawn into the file on export.
function MemeCanvas({ src, L, filterId, stickers, selected, onSelect, onMove }) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const [boxW, setBoxW] = useState(0);

  useEffect(() => {
    const el = boxRef.current;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth));
    ro.observe(el);
    setBoxW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !boxW) return undefined;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(Math.min(boxW * dpr, L.W));
    c.height = Math.round((c.width * L.H) / L.W);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const scale = c.width / L.W;
    let i = 0, timer;
    const tick = () => {
      drawMeme(ctx, L, src, i, { filterId, skipStickers: true }, scale);
      if (!src.animated) return;
      timer = setTimeout(() => { i = (i + 1) % src.frames.length; tick(); }, Math.max(30, src.delays[i] || 90));
    };
    tick();
    return () => clearTimeout(timer);
  }, [src, L, filterId, boxW]);

  const down = (s) => (e) => {
    e.stopPropagation();
    onSelect(s.id);
    const el = e.currentTarget;
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const r = boxRef.current.getBoundingClientRect();
    const move = (ev) => onMove(s.id, { x: Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)) });
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return (
    <div ref={boxRef} className="meme-canvas" style={{ aspectRatio: `${L.W} / ${L.H}`, '--meme-ar': L.W / L.H }} onPointerDown={() => onSelect(null)}>
      <canvas ref={canvasRef} aria-label="Meme preview" />
      {stickers.map((s) => (
        <span key={s.id} data-sticker="" className={`maker-sticker ${selected === s.id ? 'is-selected' : ''}`} onPointerDown={down(s)}
          role="button" tabIndex={0} aria-label={`Sticker ${s.emoji || s.text || s.art || 'image'}. Drag to move.`}
          onKeyDown={(e) => {
            if (rotateKey(e, s, (patch) => onMove(s.id, patch))) return;
            const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
            if (d) { e.preventDefault(); onMove(s.id, { x: s.x + d[0], y: s.y + d[1] }); }
          }}
          style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, ...(s.emoji ? { fontSize: s.size * boxW } : { width: s.size * boxW * MAKER_STICKER_SCALE }), transform: `translate(-50%, -50%) rotate(${s.rot}deg)` }}>
          <StickerImage sticker={s} />
          {selected === s.id && <StickerHandles sticker={s} min={0.04} max={0.7} onChange={(patch) => onMove(s.id, patch)} />}
        </span>
      ))}
    </div>
  );
}

function TemplatePicker({ selectedUrl, onPick }) {
  const { state } = useStore();
  const [kind, setKind] = useState('memes');
  const [query, setQuery] = useState('');
  const lib = state.library;
  const results = useMemo(() => {
    if (query.trim()) return searchMemes(lib.memes, lib.categories, query).slice(0, 36);
    return [...lib.memes.filter((m) => m.source === 'library'), ...lib.memes.filter((m) => m.source === 'imgflip')].slice(0, 36);
  }, [lib, query]);
  return (
    <div className="maker-templates">
      <Segmented id="maker-tpl" label="Template type" value={kind} onChange={setKind} options={[{ value: 'memes', label: 'Memes' }, { value: 'gifs', label: 'GIFs' }]} />
      {kind === 'gifs' ? (
        <GifBrowser type="gifs" compact onPick={(g) => onPick(toMeme(g))} />
      ) : (
        <>
          <label className="search">
            <MagnifyingGlass size={18} aria-hidden="true" />
            <input type="search" placeholder="Search templates, e.g. drake" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search meme templates" />
          </label>
          <div className="cat-chips">
            {Object.entries(lib.categories).slice(0, 8).map(([key, c]) => (
              <Chip key={key} selected={query.toLowerCase() === c.label.toLowerCase()} onClick={() => setQuery(c.label)}>{c.label}</Chip>
            ))}
          </div>
          <div className="results">
            {results.map((m) => (
              <button key={m.url} type="button" className={`result ${selectedUrl === m.url ? 'is-picked' : ''}`} onClick={() => onPick(m)}>
                <MemeImg url={m.url} alt="" loading="lazy" />
                <span className="result-name">{m.name}</span>
              </button>
            ))}
            {!results.length && <p className="empty">No templates match “{query}”.</p>}
          </div>
        </>
      )}
    </div>
  );
}

function UploadPicker({ onPick }) {
  const [error, setError] = useState('');
  const onFiles = async (files) => {
    setError('');
    const file = files?.[0];
    if (!file) return;
    const isVideo = /^video\/(mp4|webm|quicktime)$/.test(file.type);
    if (!file.type.startsWith('image/') && !isVideo) { setError('Pick a photo, a GIF, or a short video.'); return; }
    if (file.size > 40 * 1024 * 1024) { setError('That file is over 40 MB. Try a shorter clip.'); return; }
    const url = isVideo ? URL.createObjectURL(file) : await readFileAsDataUrl(file);
    const animated = isVideo || file.type === 'image/gif';
    onPick({ name: file.name.replace(/\.[^.]+$/, ''), url, ...(animated && { animated: true, format: isVideo ? 'mp4' : 'gif' }) });
  };
  return (
    <div className="maker-upload">
      <label className="dropzone">
        <input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
        <span className="drop-icon"><UploadSimple size={22} /></span>
        <span><strong>Upload a photo, GIF or short video</strong> from your device</span>
      </label>
      <p className="field-hint">GIFs and videos become animated memes (the first few seconds). Files stay on your device.</p>
      {error && <Notice>{error}</Notice>}
    </div>
  );
}
