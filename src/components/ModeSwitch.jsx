import { AnimatePresence, motion } from 'motion/react';
import { CalendarStar, Camera, FilmStrip, ImageSquare, Sword } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { duration, spring } from '../motion/tokens.js';

export const MODE_COPY = {
  classic: { label: 'Classic', icon: Camera, blurb: 'Strike the poses, then we find your meme twins.' },
  memeFirst: { label: 'Meme first', icon: ImageSquare, blurb: 'We show you a meme. Your crew recreates it.' },
  daily: { label: 'Daily', icon: CalendarStar, blurb: 'Meme of the Day: the same 4 memes for everyone today. Keep your streak going.' },
  battle: { label: 'Battle', icon: Sword, blurb: 'Two teams recreate the same memes, then everyone votes.' },
  photobooth: { label: 'Photobooth', icon: FilmStrip, blurb: 'A classic photo strip: just your crew, no memes.' },
};

// Mode picker: tiles with a sliding highlight and a one-line explanation.
export default function ModeSwitch({ id = 'mode', compact = false }) {
  const { state, actions } = useStore();
  return (
    <div className={`mode-switch ${compact ? 'is-compact' : ''}`}>
      <div className="mode-grid" role="radiogroup" aria-label="Photobooth mode">
        {Object.entries(MODE_COPY).map(([value, c]) => {
          const active = state.mode === value;
          const Icon = c.icon;
          return (
            <motion.button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              className={`mode-tile ${active ? 'is-active' : ''}`}
              onClick={() => actions.setMode(value)}
              whileTap={{ scale: 0.95 }}
              transition={spring.bouncy}
            >
              {active && <motion.span layoutId={`mode-${id}`} className="mode-tile-bg" transition={spring.soft} />}
              <span className="mode-tile-icon"><Icon size={18} weight={active ? 'fill' : 'bold'} /></span>
              <span className="mode-tile-label">{c.label}</span>
            </motion.button>
          );
        })}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={state.mode}
          className="mode-blurb"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: duration.micro }}
        >
          {MODE_COPY[state.mode].blurb}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
