// Battle mode voting: pass the phone around, everyone taps their favorite remake per round.
import { useState } from 'react';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react';
import { ArrowCounterClockwise, ArrowRight, Crown, Trophy } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { Button, Item, MemeImg, Screen } from '../components/ui.jsx';
import Confetti from '../components/Confetti.jsx';
import { FILTERS } from '../config.js';
import { sfx } from '../lib/sound.js';
import { popKeyframes, popTransition, spring } from '../motion/tokens.js';

export function battleResult(votes) {
  const rounds = votes.map(([a, b]) => (a === b ? -1 : a > b ? 0 : 1));
  const wins = [rounds.filter((r) => r === 0).length, rounds.filter((r) => r === 1).length];
  const totals = [votes[0][0] + votes[1][0], votes[0][1] + votes[1][1]];
  let champ = wins[0] === wins[1] ? (totals[0] === totals[1] ? -1 : totals[0] > totals[1] ? 0 : 1) : wins[0] > wins[1] ? 0 : 1;
  return { rounds, wins, totals, champ };
}

export default function Vote() {
  const { state, actions } = useStore();
  const reduced = useReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const filterCss = FILTERS.find((f) => f.id === state.filterId)?.css || 'none';
  const totalVotes = state.votes.flat().reduce((a, b) => a + b, 0);
  const result = battleResult(state.votes);

  const reveal = () => {
    setRevealed(true);
    sfx.success();
  };

  return (
    <Screen direction={state.direction} className="vote">
      <header className="screen-head">
        <Item as="h2" className="screen-title">Who nailed it?</Item>
        <Item as="p" className="screen-sub">Pass the phone around. Everyone taps their favorite remake in each round.</Item>
      </header>

      {[0, 1].map((round) => (
        <Item key={round} className="card vote-round">
          <div className="vote-original">
            <span className="vote-original-img"><MemeImg url={state.memes[round * 2]?.url} alt={state.memes[round * 2]?.name || 'Original meme'} /></span>
            <div>
              <span className="prompt-step">Round {round + 1}: the original</span>
              <h3>{state.memes[round * 2]?.name}</h3>
            </div>
          </div>
          <div className="vote-pair">
            {[0, 1].map((team) => (
              <VoteSide
                key={team}
                team={state.teams[team]}
                src={state.shots[round * 2 + team]?.src}
                filterCss={filterCss}
                count={state.votes[round][team]}
                winning={revealed && result.rounds[round] === team}
                onVote={() => { actions.vote(round, team, 1); sfx.pop(); }}
                onUndo={() => actions.vote(round, team, -1)}
              />
            ))}
          </div>
        </Item>
      ))}

      <Item className="actions">
        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.div key="cta" className="actions" exit={{ opacity: 0 }}>
              <Button size="lg" onClick={reveal} disabled={totalVotes === 0} icon={<Trophy />}>Reveal the winner</Button>
              <span className="hint">{totalVotes === 0 ? 'Cast at least one vote first.' : `${totalVotes} vote${totalVotes === 1 ? '' : 's'} so far`}</span>
            </motion.div>
          ) : (
            <motion.div key="winner" className="winner-card card" initial={{ scale: 0.6, opacity: 0, rotate: -4 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={spring.pop}>
              <span className="winner-icon"><Crown size={30} weight="fill" /></span>
              <h3>{result.champ === -1 ? "It's a tie!" : `${state.teams[result.champ]} wins!`}</h3>
              <p>
                {result.champ === -1
                  ? 'Both teams were equally iconic. A rematch might be in order.'
                  : `${result.wins[result.champ]} of 2 rounds, ${result.totals[result.champ]} votes in total.`}
              </p>
              <Button size="lg" onClick={() => actions.go('customize', 1)}>Style the strip <ArrowRight /></Button>
              <Button variant="ghost" onClick={() => setRevealed(false)} icon={<ArrowCounterClockwise />}>Keep voting</Button>
              <AnimatePresence>{!reduced && <Confetti key="c" />}</AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </Item>
    </Screen>
  );
}

function VoteSide({ team, src, filterCss, count, winning, onVote, onUndo }) {
  const [scope, animate] = useAnimate();
  const reduced = useReducedMotion();
  const vote = () => {
    onVote();
    if (!reduced && scope.current) animate(scope.current, popKeyframes, popTransition);
  };
  return (
    <div className={`vote-side ${winning ? 'is-winner' : ''}`}>
      <button type="button" className="vote-photo" onClick={vote} aria-label={`Vote for ${team}`}>
        {src ? <img src={src} alt={`${team}'s remake`} style={{ filter: filterCss }} /> : <span className="twin-empty">No photo</span>}
        {winning && <span className="vote-crown"><Crown size={18} weight="fill" /></span>}
      </button>
      <div className="vote-meta">
        <span className="vote-team">{team}</span>
        <span ref={scope} className="vote-count" aria-live="polite">{count}</span>
      </div>
      <div className="vote-actions">
        <Button size="sm" onClick={vote}>Vote</Button>
        <button type="button" className="vote-undo" onClick={onUndo} disabled={count === 0} aria-label={`Remove a vote from ${team}`}>Undo</button>
      </div>
    </div>
  );
}
