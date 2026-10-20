// Search + trending grid for animated GIFs or stickers (GIPHY/Tenor, or the curated list).
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { FitBadge, MemeImg, Notice, Shimmer } from './ui.jsx';
import { PROVIDER_CREDIT, fetchGifs } from '../lib/gifs.js';
import { sortByFit } from '../lib/memes.js';
import { fadeUp, listVariants, spring, stagger } from '../motion/tokens.js';

export default function GifBrowser({ type = 'gifs', onPick, initialQuery = '', category = '', compact = false, groupSize }) {
  const [query, setQuery] = useState(initialQuery);
  const [state, setState] = useState({ status: 'loading', items: [], provider: null, error: '' });
  const seq = useRef(0);

  useEffect(() => {
    const id = ++seq.current;
    setState((s) => ({ ...s, status: 'loading', error: '' }));
    const t = setTimeout(async () => {
      try {
        // Empty search: trending (providers) or this pose's curated GIFs.
        const data = await fetchGifs({ type, q: query.trim(), limit: compact ? 18 : 24, category: query.trim() ? '' : category });
        let items = data.items;
        if (!data.provider && !items.length && !query.trim() && category) items = (await fetchGifs({ type })).items;
        if (id === seq.current) setState({ status: 'ready', items: type === 'gifs' ? sortByFit(items, groupSize) : items, provider: data.provider, error: '' });
      } catch (err) {
        if (id === seq.current) setState({ status: 'error', items: [], provider: null, error: err.message });
      }
    }, query ? 350 : 0);
    return () => clearTimeout(t);
  }, [query, type, category, compact, groupSize]);

  const noun = type === 'stickers' ? 'stickers' : 'GIFs';

  return (
    <div className={`gif-browser ${compact ? 'is-compact' : ''}`}>
      <label className="search">
        <MagnifyingGlass size={18} aria-hidden="true" />
        <input type="search" value={query} placeholder={`Search ${noun}, e.g. ${type === 'stickers' ? 'party' : 'shocked'}`}
          onChange={(e) => setQuery(e.target.value)} aria-label={`Search ${noun}`} />
      </label>

      {state.status === 'loading' ? (
        <div className={`results ${type === 'stickers' ? 'results-stickers' : ''}`}>
          {Array.from({ length: compact ? 6 : 9 }, (_, i) => <Shimmer key={i} className="result-shimmer" />)}
        </div>
      ) : state.status === 'error' ? (
        <Notice>{state.error}</Notice>
      ) : (
        <motion.div key={query + type} className={`results ${type === 'stickers' ? 'results-stickers' : ''}`}
          variants={listVariants(stagger.results)} initial="hidden" animate="show">
          {state.items.map((g) => (
            <motion.button key={g.id} type="button" className="result" variants={fadeUp} onClick={() => onPick(g)}
              whileTap={{ scale: 0.95 }} whileHover={{ y: -2 }} transition={spring.bouncy} title={g.name}>
              <MemeImg url={g.preview || g.url} alt="" loading="lazy" />
              {!compact && groupSize && <FitBadge meme={g} groupSize={groupSize} className="on-media" />}
              {!compact && <span className="result-name">{g.name}</span>}
            </motion.button>
          ))}
          {state.items.length === 0 && (
            <p className="empty">{query ? `No ${noun} match “${query}”.` : `No ${noun} available yet.`}</p>
          )}
        </motion.div>
      )}
      <p className="gif-credit">{PROVIDER_CREDIT[state.provider ?? 'null']}</p>
    </div>
  );
}
