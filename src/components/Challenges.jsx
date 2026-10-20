// Weekly challenges + badges UI (lib/challenges.js holds the rules and storage).
import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera, CheckCircle, Crosshair, FilmSlate, Fire, GlobeHemisphereWest, GraduationCap, LockSimple, Medal, Stack, Sword, Trophy, UsersThree,
} from '@phosphor-icons/react';
import { badgeStatus, challengeStatus, daysLeft } from '../lib/challenges.js';
import { spring, stagger } from '../motion/tokens.js';

const ICONS = { Camera, Stack, UsersThree, Crosshair, GraduationCap, FilmSlate, Sword, Fire, Trophy, GlobeHemisphereWest };

function ChallengeRow({ c, gained = 0 }) {
  const pct = Math.round((c.value / c.goal) * 100);
  return (
    <li className={`challenge ${c.done ? 'is-done' : ''}`}>
      <span className="challenge-icon">{c.done ? <CheckCircle size={18} weight="fill" /> : <Trophy size={16} />}</span>
      <span className="challenge-body">
        <span className="challenge-title">{c.title}</span>
        <span className="challenge-bar" aria-hidden="true"><motion.span initial={{ width: `${Math.round(((c.value - gained) / c.goal) * 100)}%` }} animate={{ width: `${pct}%` }} transition={{ ...spring.soft, delay: 0.3 }} /></span>
      </span>
      <span className="challenge-count">
        {c.value}/{c.goal}
        {gained > 0 && <motion.em initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring.pop}>+{gained}</motion.em>}
      </span>
    </li>
  );
}

/** "This week" card: the 3 weekly challenges with progress. */
export function WeeklyChallenges({ onBadges, className = '' }) {
  const list = useMemo(() => challengeStatus(), []);
  const done = list.filter((c) => c.done).length;
  const left = daysLeft();
  return (
    <div className={`weekly ${className}`}>
      <div className="weekly-head">
        <span><Trophy size={15} weight="fill" /> This week's challenges</span>
        <span className="weekly-meta">{done === list.length ? 'All done!' : `${left} ${left === 1 ? 'day' : 'days'} left`}</span>
      </div>
      <ul className="challenge-list">{list.map((c) => <ChallengeRow key={c.id} c={c} />)}</ul>
      {onBadges && <button type="button" className="link-btn weekly-link" onClick={onBadges}><Medal size={14} /> Your badges</button>}
    </div>
  );
}

/** All badges: unlocked ones in color, locked ones with how to get them. */
export function BadgeGrid() {
  const badges = useMemo(() => badgeStatus(), []);
  const count = badges.filter((b) => b.unlockedAt).length;
  return (
    <div className="badges">
      <p className="field-hint">{count} of {badges.length} unlocked. Badges are saved in this browser.</p>
      <motion.ul className="badge-grid" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: stagger.results } } }}>
        {badges.map((b) => {
          const Icon = ICONS[b.icon] || Medal;
          return (
            <motion.li key={b.id} className={`badge ${b.unlockedAt ? 'is-unlocked' : ''}`} variants={{ hidden: { opacity: 0, scale: 0.9 }, show: { opacity: 1, scale: 1 } }}
              title={b.unlockedAt ? `Unlocked ${new Date(b.unlockedAt).toLocaleDateString()}` : b.hint}>
              <span className="badge-icon">{b.unlockedAt ? <Icon size={26} weight="fill" /> : <LockSimple size={20} />}</span>
              <span className="badge-name">{b.name}</span>
              <span className="badge-hint">{b.hint}</span>
            </motion.li>
          );
        })}
      </motion.ul>
    </div>
  );
}

/** After printing: what this strip added to the weekly challenges, plus any new badges. */
export function StripRewards({ result, onBadges }) {
  if (!result) return null;
  const gained = result.challenges.filter((c) => c.gained > 0);
  return (
    <div className="rewards">
      <AnimatePresence>
        {result.badges.map((b, i) => {
          const Icon = ICONS[b.icon] || Medal;
          return (
            <motion.div key={b.id} className="badge-toast" initial={{ opacity: 0, y: 16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...spring.pop, delay: 0.6 + i * 0.2 }}>
              <span className="badge-icon"><Icon size={24} weight="fill" /></span>
              <span><strong>Badge unlocked: {b.name}</strong><span className="field-hint">{b.hint}</span></span>
            </motion.div>
          );
        })}
      </AnimatePresence>
      <div className="weekly">
        <div className="weekly-head">
          <span><Trophy size={15} weight="fill" /> This week's challenges</span>
          <span className="weekly-meta">{gained.length ? `+${gained.reduce((s, c) => s + c.gained, 0)} progress` : 'No progress this time'}</span>
        </div>
        <ul className="challenge-list">{result.challenges.map((c) => <ChallengeRow key={c.id} c={c} gained={c.gained} />)}</ul>
        {onBadges && <button type="button" className="link-btn weekly-link" onClick={onBadges}><Medal size={14} /> Your badges</button>}
      </div>
    </div>
  );
}
