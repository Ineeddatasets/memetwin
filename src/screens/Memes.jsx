import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react';
import { useStore } from '../state/store.jsx';
import { ArrowRight, LinkSimple, MagnifyingGlass, MagicWand, Shuffle, UploadSimple, UsersThree } from '@phosphor-icons/react';
import { Button, Chip, FitBadge, Item, MemeImg, Notice, Screen, Segmented, Shimmer } from '../components/ui.jsx';
import GifBrowser from '../components/GifBrowser.jsx';
import { toMeme } from '../lib/gifs.js';
import { FILTERS } from '../config.js';
import { fitsGroup, memesInCategory, pickMeme, searchMemes, sortByFit } from '../lib/memes.js';
import { loadMemeImage, readFileAsDataUrl } from '../lib/images.js';
import { sfx } from '../lib/sound.js';
import { duration, easing, fadeUp, listVariants, spring, stagger } from '../motion/tokens.js';

const REEL_LENGTH = 6;

export default function Memes() {
  const { state, actions } = useStore();
  const { library, shots, memes, poses } = state;
  const [target, setTarget] = useState(0);
  const [snapKeys, setSnapKeys] = useState(() => Array(shots.length).fill(0));
  const searchRef = useRef(null);
  const filterCss = FILTERS.find((f) => f.id === state.filterId)?.css || 'none';
  const ready = library.status === 'ready';

  useEffect(() => { if (ready) actions.autoPickMemes(); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // AI match: rank memes by how much they look like each photo (face + pose), on this device.
  const [ai, setAi] = useState({ status: 'idle', results: null, note: '' });
  const runAi = async () => {
    setAi({ status: 'running', results: null, note: 'Loading face tracking…' });
    try {
      const { suggestMemes } = await import('../lib/matcher.js');
      const results = await suggestMemes({
        shots, library: library.memes, groupSize: state.groupSize,
        onProgress: (p) => setAi((a) => ({ ...a, note: p.stage === 'models' ? 'Loading face tracking…' : p.stage === 'memes' ? `Studying new memes… ${p.done}/${p.total}` : `Reading photo ${Math.min(p.done + 1, p.total)} of ${p.total}…` })),
      });
      results.forEach((r, i) => {
        if (!r.pick) return;
        actions.setMeme(i, r.pick.meme);
        actions.setScore(i, { score: r.pick.score });
      });
      setSnapKeys((k) => k.map((v, i) => (results[i]?.pick ? v + 1 : v)));
      const found = results.filter((r) => r.pick).length;
      setAi({ status: 'done', results, note: found ? `Matched ${found} of ${shots.length} by your faces and poses.` : 'No faces or poses found in your photos. Try the category picks instead.' });
      sfx.success();
    } catch (err) {
      console.warn(err);
      setAi({ status: 'error', results: null, note: 'Face tracking couldn’t load. Check your connection and try again.' });
    }
  };
  const pickAlt = (i, cand) => {
    actions.setMeme(i, cand.meme);
    actions.setScore(i, { score: cand.score });
    setSnapKeys((k) => k.map((v, j) => (j === i ? v + 1 : v)));
    sfx.pop();
  };

  const drop = (meme) => {
    actions.setMeme(target, meme);
    setSnapKeys((k) => k.map((v, i) => (i === target ? v + 1 : v)));
    sfx.pop();
  };

  const chooseTarget = (i) => {
    setTarget(i);
    searchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <Screen direction={state.direction} className="memes">
      <header className="screen-head">
        <Item as="h2" className="screen-title">Meet your meme twins</Item>
        <Item as="p" className="screen-sub">We matched a famous meme to each pose{state.groupSize > 1 ? `, with room for all ${state.groupSize} of you` : ''}. Shuffle, search, or add your own.</Item>
      </header>

      <Item className="card ai-match">
        <span className="ai-icon"><MagicWand size={22} weight="fill" /></span>
        <div className="ai-copy">
          <h3>AI match</h3>
          <p className="field-hint">{ai.note || 'Find the memes that look most like your photos: same expression, same pose. Runs on this device; the first time downloads about 20 MB.'}</p>
        </div>
        <Button variant={ai.status === 'done' ? 'secondary' : 'primary'} onClick={runAi} disabled={ai.status === 'running' || !ready || !shots.some(Boolean)} icon={<MagicWand />}>
          {ai.status === 'running' ? 'Matching…' : ai.status === 'done' ? 'Match again' : 'Match our faces'}
        </Button>
      </Item>

      <div className="two-col">
        <div className="twin-list">
          {shots.map((_, i) => (
            <Item key={i} className={`twin-row ${target === i ? 'is-target' : ''}`}>
              <div className="twin-photo">
                {shots[i] ? <img src={shots[i].src} alt={`Your shot ${i + 1}`} style={{ filter: filterCss }} /> : <div className="twin-empty">No photo</div>}
                <span className="twin-pose">{poses[i]?.emoji} {poses[i]?.text}</span>
              </div>
              <MemeSlot
                index={i}
                meme={memes[i]}
                ready={ready}
                category={poses[i]?.category}
                library={library}
                groupSize={state.groupSize}
                snapKey={snapKeys[i] || 0}
                selected={target === i}
                onSelect={() => chooseTarget(i)}
                onLand={(m) => actions.setMeme(i, m)}
                ai={ai.results?.[i]}
                score={state.scores[i]?.score}
                onAlt={(cand) => pickAlt(i, cand)}
              />
            </Item>
          ))}
        </div>

        <Item className="picker" ref={searchRef}>
          <MemePicker library={library} target={target} setTarget={setTarget} poses={poses} groupSize={state.groupSize} onPick={drop} />
        </Item>
      </div>

      <Item className="actions">
        <Button size="lg" onClick={() => actions.go('customize', 1)} disabled={!memes.every(Boolean)}>Style the strip <ArrowRight /></Button>
      </Item>
    </Screen>
  );
}

function MemeSlot({ index, meme, ready, category, library, groupSize, snapKey, selected, onSelect, onLand, ai, score, onAlt }) {
  const reduced = useReducedMotion();
  const [scope, animate] = useAnimate();
  const [reel, setReel] = useState(null); // array of memes spinning past
  const firstMeme = useRef(true);

  // "Snap" bounce whenever a meme is dropped into this slot from the picker.
  useEffect(() => {
    if (snapKey && scope.current && !reduced) animate(scope.current, { scale: [0.88, 1.06, 1] }, { duration: duration.short * 1.4, ease: easing.overshoot });
  }, [snapKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const shuffle = () => {
    if (reel || !ready) return;
    const pool = memesInCategory(library.memes, category);
    const final = pickMeme(library.memes, category, meme ? [meme.url] : [], { groupSize });
    if (!final) return;
    sfx.pop();
    if (reduced) { onLand(final); return; }
    const spinners = Array.from({ length: REEL_LENGTH - 1 }, () => pool[Math.floor(Math.random() * pool.length)]);
    setReel([meme || final, ...spinners.slice(1), final]);
  };

  const landReel = () => {
    const final = reel.at(-1);
    setReel(null);
    onLand(final);
    if (scope.current) animate(scope.current, { scale: [0.94, 1.05, 1] }, { duration: duration.short, ease: easing.overshoot });
  };

  // Develop effect only for the first meme shown in each slot.
  const developDelay = firstMeme.current ? index * stagger.memeReveal : 0;
  useEffect(() => { if (meme) firstMeme.current = false; }, [meme]);

  return (
    <div className="twin-meme">
      <div ref={scope} className={`meme-frame ${selected ? 'is-selected' : ''}`} onClick={onSelect} role="button" tabIndex={0}
        aria-label={`Meme slot ${index + 1}${meme ? `: ${meme.name}` : ''}. Tap to choose a different meme.`}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect()}>
        {!ready || (!meme && !reel) ? (
          <Shimmer className="meme-shimmer" />
        ) : reel ? (
          <motion.div
            className="reel"
            initial={{ y: '0%' }}
            animate={{ y: `-${(reel.length - 1) * 100}%` }}
            transition={{ duration: duration.reel, ease: [0.3, 0.1, 0.2, 1] }}
            onAnimationComplete={landReel}
          >
            {reel.map((m, k) => <MemeImg key={k} url={m.url} alt="" className="reel-img" />)}
          </motion.div>
        ) : (
          <AnimatePresence mode="popLayout" initial={true}>
            <motion.div
              key={meme.url}
              className="meme-develop"
              initial={{ opacity: 0, filter: 'blur(14px) saturate(0.2) brightness(1.4)' }}
              animate={{ opacity: 1, filter: 'blur(0px) saturate(1) brightness(1)' }}
              exit={{ opacity: 0, transition: { duration: duration.micro } }}
              transition={{ duration: duration.reveal, delay: developDelay, ease: easing.out }}
            >
              <MemeImg url={meme.url} alt={meme.name} />
            </motion.div>
          </AnimatePresence>
        )}
      </div>
      <div className="meme-meta">
        <span className="meme-name" title={meme?.name}>{reel ? 'Spinning…' : meme?.name || '…'}</span>
        {!reel && meme && <FitBadge meme={meme} groupSize={groupSize} />}
        <motion.button className="shuffle-btn" onClick={shuffle} disabled={!!reel || !ready}
          whileTap={{ scale: 0.9, rotate: 180 }} transition={spring.bouncy} aria-label={`Shuffle meme ${index + 1}`}>
          <Shuffle size={14} /> Shuffle
        </motion.button>
      </div>
      {ai && typeof score === 'number' && [ai.pick, ...(ai.alternatives || [])].some((c) => c?.meme.url === meme?.url) && (
        <span className="ai-chip"><MagicWand size={12} weight="fill" /> {meme.url === ai.pick?.meme.url ? 'AI pick · ' : ''}{score}% alike</span>
      )}
      {ai?.alternatives?.length > 0 && (
        <div className="ai-alts" aria-label="Other close matches">
          {ai.alternatives.filter((c) => c.meme.url !== meme?.url).slice(0, 3).map((c) => (
            <button key={c.meme.url} type="button" className="ai-alt" onClick={() => onAlt(c)} title={`${c.meme.name}: ${c.score}% alike`} aria-label={`Use ${c.meme.name}, ${c.score} percent alike`}>
              <MemeImg url={c.meme.url} alt="" loading="lazy" />
              <span>{c.score}%</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MemePicker({ library, target, setTarget, poses, groupSize, onPick }) {
  const [query, setQuery] = useState('');
  const [fitOnly, setFitOnly] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const results = useMemo(() => {
    if (!query.trim()) {
      // Default view: memes for the selected slot's pose category, then popular live picks.
      const cat = poses[target]?.category;
      const inCat = library.memes.filter((m) => m.category === cat);
      const popular = library.memes.filter((m) => m.source === 'imgflip' && m.category !== cat).slice(0, 12);
      const list = sortByFit([...inCat, ...popular], groupSize);
      return fitOnly ? list.filter((m) => fitsGroup(m, groupSize)) : list;
    }
    const found = sortByFit(searchMemes(library.memes, library.categories, query), groupSize);
    return (fitOnly ? found.filter((m) => fitsGroup(m, groupSize)) : found).slice(0, 48);
  }, [query, library, target, poses, groupSize, fitOnly]);

  const [tab, setTab] = useState('memes');
  const pose = poses[target];

  const addCustom = async (url, name, extra = {}) => {
    setError('');
    setAdding(true);
    try {
      await loadMemeImage(url); // validates it's a loadable, export-safe image
      onPick({ name: name || 'Your meme', url, category: 'custom', ...extra });
      setUrlInput('');
    } catch {
      setError("Couldn't load that image. Try a direct link ending in .jpg, .png, or .gif.");
    } finally {
      setAdding(false);
    }
  };

  const onFiles = async (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('That file isn’t an image.'); return; }
    addCustom(await readFileAsDataUrl(file), file.name.replace(/\.[^.]+$/, ''), file.type === 'image/gif' ? { animated: true, format: 'gif' } : {});
  };

  return (
    <div className="card picker-panel">
      <div className="picker-head">
        <h3 className="picker-title">Pick something to match slot</h3>
        <Segmented id="target" label="Target slot" value={target} onChange={setTarget}
          options={poses.map((p, i) => ({ value: i, label: i + 1, ariaLabel: `Slot ${i + 1}` }))} />
      </div>

      <Segmented id="picker-tab" label="What to pick from" value={tab} onChange={setTab}
        options={[
          { value: 'memes', label: 'Memes' },
          { value: 'gifs', label: 'GIFs' },
          ...(library.gifProvider ? [{ value: 'stickers', label: 'Stickers' }] : []),
        ]} />

      {tab !== 'memes' ? (
        <GifBrowser key={tab + target} type={tab} category={pose?.category || ''} groupSize={groupSize}
          onPick={(g) => onPick(toMeme(g, pose?.category))} />
      ) : (
      <>
      <label className="search">
        <MagnifyingGlass size={18} aria-hidden="true" />
        <input
          type="search"
          placeholder="Search memes, e.g. cat"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search memes"
        />
      </label>
      <div className="cat-chips">
        <Chip selected={fitOnly} onClick={() => setFitOnly((v) => !v)} className="chip-fit" ariaLabel={`Only memes for ${groupSize} ${groupSize === 1 ? 'person' : 'people'}`}>
          <UsersThree size={14} weight="bold" aria-hidden="true" /> Fits {groupSize}
        </Chip>
        {Object.entries(library.categories).map(([key, c]) => (
          <Chip key={key} selected={query.toLowerCase() === c.label.toLowerCase()} onClick={() => setQuery(c.label)}>{c.label}</Chip>
        ))}
      </div>

      {library.status !== 'ready' ? (
        <div className="results">{Array.from({ length: 6 }, (_, i) => <Shimmer key={i} className="result-shimmer" />)}</div>
      ) : (
        <motion.div key={query + target} className="results" variants={listVariants(stagger.results)} initial="hidden" animate="show">
          {results.map((m) => (
            <motion.button key={m.url} className="result" variants={fadeUp} onClick={() => onPick(m)} whileTap={{ scale: 0.95 }} whileHover={{ y: -2 }} transition={spring.bouncy}>
              <MemeImg url={m.url} alt="" loading="lazy" />
              <FitBadge meme={m} groupSize={groupSize} className="on-media" />
              <span className="result-name">{m.name}</span>
            </motion.button>
          ))}
          {results.length === 0 && (
            <p className="empty">
              {fitOnly
                ? <>Nothing {query ? `for “${query}”` : 'in this category'} fits {groupSize} {groupSize === 1 ? 'person' : 'people'} yet. <button type="button" className="link-btn" onClick={() => setFitOnly(false)}>Show all memes</button></>
                : <>No memes match “{query}”. Try another word, or add your own below.</>}
            </p>
          )}
        </motion.div>
      )}
      </>
      )}

      <h3 className="label">Add your own</h3>
      <motion.label
        className={`dropzone ${dragOver ? 'is-over' : ''}`}
        animate={dragOver ? { rotate: [0, -1.5, 1.5, -1, 1, 0], scale: 1.02 } : { rotate: 0, scale: 1 }}
        transition={dragOver ? { duration: 0.5, repeat: Infinity } : spring.soft}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); onFiles(e.dataTransfer.files); }}
      >
        <input type="file" accept="image/*" onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
        <span className="drop-icon"><UploadSimple size={22} /></span>
        <span><strong>Upload an image</strong> or drop one here</span>
      </motion.label>
      <form className="url-row" onSubmit={(e) => { e.preventDefault(); if (urlInput.trim()) addCustom(urlInput.trim()); }}>
        <LinkSimple size={18} aria-hidden="true" className="url-icon" />
        <input type="url" placeholder="Or paste an image link" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} aria-label="Image URL" />
        <Button variant="secondary" type="submit" disabled={adding || !urlInput.trim()}>{adding ? 'Adding…' : 'Add'}</Button>
      </form>
      <AnimatePresence>{error && <Notice key={error}>{error}</Notice>}</AnimatePresence>
    </div>
  );
}
