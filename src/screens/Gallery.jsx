// Private gallery: strips saved in this browser (IndexedDB). Nothing here is uploaded.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, DownloadSimple, Images, ShareNetwork, Trash, X } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { Button, IconButton, Item, Screen, Shimmer } from '../components/ui.jsx';
import { deleteStrip, gallerySupported, listStrips } from '../lib/gallery.js';
import { MODE_COPY } from '../components/ModeSwitch.jsx';
import { BadgeGrid, WeeklyChallenges } from '../components/Challenges.jsx';
import { duration, spring, stagger } from '../motion/tokens.js';

export default function Gallery() {
  const { state, actions } = useStore();
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null);       // record being viewed
  const [confirm, setConfirm] = useState(null); // id pending delete
  const [urls, setUrls] = useState({});

  useEffect(() => {
    if (!gallerySupported()) { setItems([]); return; }
    listStrips().then((list) => {
      setItems(list);
      setUrls(Object.fromEntries(list.map((r) => [r.id, { thumb: URL.createObjectURL(r.thumb), full: URL.createObjectURL(r.blob) }])));
    }).catch(() => setItems([]));
  }, []);
  useEffect(() => () => Object.values(urls).forEach((u) => { URL.revokeObjectURL(u.thumb); URL.revokeObjectURL(u.full); }), [urls]);

  const remove = async (id) => {
    await deleteStrip(id);
    setItems((list) => list.filter((r) => r.id !== id));
    setConfirm(null);
    setOpen(null);
  };

  const download = (r) => {
    const a = document.createElement('a');
    a.href = urls[r.id].full;
    a.download = `memetwin-${new Date(r.createdAt).toISOString().slice(0, 10)}.png`;
    a.click();
  };

  const share = async (r) => {
    const file = new File([r.blob], 'memetwin-strip.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Our MemeTwin strip' }); } catch { /* cancelled */ }
    } else download(r);
  };

  return (
    <Screen direction={state.direction} className="gallery">
      <header className="screen-head">
        <Item as="h1" className="screen-title">Your gallery</Item>
        <Item as="p" className="screen-sub">Strips you saved live only in this browser. Clearing your browser data removes them.</Item>
      </header>

      <div className="gallery-progress">
        <Item className="card">
          <WeeklyChallenges />
        </Item>
        <Item className="card">
          <h3 className="label">Badges</h3>
          <BadgeGrid />
        </Item>
      </div>

      {items === null ? (
        <div className="gallery-grid">{Array.from({ length: 6 }, (_, i) => <Shimmer key={i} className="gallery-shimmer" />)}</div>
      ) : items.length === 0 ? (
        <Item className="card gallery-empty">
          <span className="match-icon"><Images size={26} /></span>
          <h3>No saved strips yet</h3>
          <p className="field-hint">After printing, tap Save to gallery and your strips will show up here.</p>
          <Button onClick={actions.startBooth}>Start photobooth</Button>
        </Item>
      ) : (
        <motion.ul className="gallery-grid" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: stagger.results } } }}>
          {items.map((r) => (
            <motion.li key={r.id} variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }} layout>
              <button type="button" className="gallery-item" onClick={() => setOpen(r)}>
                <img src={urls[r.id]?.thumb} alt={`${r.header || 'MemeTwin'} strip from ${new Date(r.createdAt).toLocaleDateString()}`} loading="lazy" />
                <span className="gallery-meta">
                  <span>{new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                  <span>{r.mode === 'maker' ? 'Meme' : MODE_COPY[r.mode]?.label || 'Classic'}</span>
                </span>
              </button>
            </motion.li>
          ))}
        </motion.ul>
      )}

      <AnimatePresence>
        {open && (
          <motion.div className="lightbox" role="dialog" aria-modal="true" aria-label="Saved strip"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: duration.short }}
            onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
            <motion.div className="lightbox-panel" initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }} transition={spring.soft}>
              <IconButton label="Close" className="lightbox-close" onClick={() => setOpen(null)}><X /></IconButton>
              <img src={urls[open.id]?.full} alt="Saved strip" className="lightbox-img" />
              <div className="btn-row">
                <Button onClick={() => download(open)} icon={<DownloadSimple />}>Download</Button>
                <Button variant="secondary" onClick={() => share(open)} icon={<ShareNetwork />}>Share</Button>
                {confirm === open.id ? (
                  <Button variant="secondary" className="btn-danger" onClick={() => remove(open.id)} icon={<Trash />}>Delete for good?</Button>
                ) : (
                  <Button variant="ghost" onClick={() => setConfirm(open.id)} icon={<Trash />}>Delete</Button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Item className="actions">
        <Button variant="ghost" onClick={() => actions.go('home', -1)} icon={<ArrowLeft />}>Back to home</Button>
      </Item>
    </Screen>
  );
}
