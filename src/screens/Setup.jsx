import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Lightbulb, Monitor } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { Button, Chip, Item, PersonIcon, Screen, Segmented, Toggle } from '../components/ui.jsx';
import StripView, { samplePhoto } from '../components/StripView.jsx';
import ModeSwitch from '../components/ModeSwitch.jsx';
import { DesignPicker, FilterPicker, FramePicker, PackPicker, ShotCountPicker, SizePicker, StripColorPicker, TakesPicker } from '../components/StylePickers.jsx';
import { designLayout } from '../lib/strip.js';
import RemotePanel from '../components/RemotePanel.jsx';
import { FILTERS, GROUP_SIZES, groupTip } from '../config.js';
import { duration, spring } from '../motion/tokens.js';

export default function Setup() {
  const { state, actions } = useStore();
  const { groupSize, paletteId, frameId, filterId, mode } = state;
  const sample = useMemo(() => samplePhoto(groupSize), [groupSize]);
  const sampleShots = Array(state.shots.length).fill({ src: sample });
  const L = designLayout(state);
  const sampleMemes = useMemo(
    () => state.poses.map((p, i) => (mode === 'photobooth' ? null : (mode !== 'classic' && state.memes[i]) || state.library.memes.find((m) => m.category === p.category) || null)),
    [state.poses, state.library.memes, state.memes, mode]
  );
  const [eventOpen, setEventOpen] = useState(!!state.openEventPanel);
  // Invite link (?join=CODE): bring the remote panel into view.
  useEffect(() => {
    if (!state.joinCode && !state.openRemotePanel) return undefined;
    actions.set({ openRemotePanel: false });
    const t = setTimeout(() => document.querySelector('.area-remote')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!state.openEventPanel) return;
    actions.set({ openEventPanel: false });
    const t = setTimeout(() => document.querySelector('.area-event')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const setTeam = (i, name) => {
    const teams = state.teams.slice();
    teams[i] = name;
    actions.set({ teams });
  };

  const startEvent = async () => {
    actions.setKiosk({ enabled: true });
    try { await document.documentElement.requestFullscreen?.(); } catch { /* fullscreen not allowed */ }
    actions.go('home', -1);
  };

  return (
    <Screen direction={state.direction} className="setup">
      <header className="screen-head">
        <Item as="h2" className="screen-title">Set up your booth</Item>
        <Item as="p" className="screen-sub">Tell us who's posing and how the strip should look.</Item>
      </header>

      <div className="setup-grid">
        <Item className="card area-mode">
          <h3 className="label">Mode</h3>
          <ModeSwitch id="mode-setup" />
          <AnimatePresence initial={false}>
            {(mode === 'memeFirst' || mode === 'battle') && (
              <motion.div key="ref" className="ref-style" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                <span className="label">What to mimic</span>
                <Segmented id="ref-style" label="What to mimic" value={state.refStyle} onChange={actions.setRefStyle}
                  options={[{ value: 'still', label: 'Memes' }, { value: 'gif', label: 'GIFs' }]} />
                <span className="field-hint">{state.refStyle === 'gif' ? 'Copy the whole move, not just the face. GIFs loop on the camera screen.' : 'Classic still meme templates.'}</span>
                <Toggle checked={state.videoRemakes} onChange={(v) => actions.set({ videoRemakes: v })} label="Video remakes"
                  hint={state.refStyle === 'gif' ? 'Records 3 seconds of you copying each GIF, for a side-by-side MP4.' : 'Works with animated memes. Pick GIFs above to get them.'} />
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence initial={false}>
            {mode === 'battle' && (
              <motion.div className="team-fields" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                {[0, 1].map((i) => (
                  <label key={i} className="field">
                    <span className="label">Team {i + 1} name</span>
                    <input value={state.teams[i]} maxLength={16} onChange={(e) => setTeam(i, e.target.value)} />
                  </label>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </Item>

        <Item className="card area-group">
          <div className="field-row">
            <h3 className="label">{mode === 'battle' ? 'Pals per team' : 'How many pals?'}</h3>
            <div className="people-row" aria-hidden="true">
              <AnimatePresence initial={false}>
                {Array.from({ length: groupSize }, (_, i) => (
                  <motion.span
                    key={i}
                    className="person"
                    initial={{ scale: 0, y: 10, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    exit={{ scale: 0, y: 10, opacity: 0, transition: { duration: duration.micro } }}
                    transition={spring.pop}
                  >
                    <PersonIcon size={22} color={i === groupSize - 1 ? 'var(--accent)' : 'currentColor'} />
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
          </div>
          <Segmented
            id="group"
            label="Group size"
            value={groupSize}
            onChange={(n) => actions.set({ groupSize: n })}
            options={GROUP_SIZES.map((n) => ({ value: n, label: n, ariaLabel: `${n} ${n === 1 ? 'person' : 'people'}` }))}
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={groupTip(groupSize)} className="tip" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: duration.micro }}>
              <Lightbulb size={16} /> {groupTip(groupSize)}
            </motion.p>
          </AnimatePresence>
          {groupSize > 1 && (
            <>
              <Toggle checked={state.roleCards} onChange={(v) => actions.set({ roleCards: v })} label="Role cards" hint="Tells each person who to play in every shot" />
              {state.roleCards && (
                <label className="field">
                  <span className="label">Names (optional)</span>
                  <input value={state.names} maxLength={120} placeholder="Mia, Jules, Sam" onChange={(e) => actions.set({ names: e.target.value })} />
                  <span className="field-hint">Separate with commas. Leave empty to use Pal 1, Pal 2…</span>
                </label>
              )}
            </>
          )}
          <Toggle checked={state.surprise} onChange={(v) => actions.set({ surprise: v })} label="Surprise me" hint="Each pose stays hidden until the countdown starts" />
        </Item>

        <Item className="card area-photos">
          <h3 className="label label-lg">Photos</h3>
          <ShotCountPicker />
          <TakesPicker />
          <Toggle checked={state.mirrorSelfies} onChange={(v) => actions.set({ mirrorSelfies: v })} label="Save selfies as you see them"
            hint="On: photos match the mirrored camera preview. Off: true orientation, so text on shirts and signs reads the right way." />
          <SizePicker />
        </Item>

        <Item className="card area-theme">
          <h3 className="label">Strip design</h3>
          <DesignPicker />

          <h3 className="label">Theme pack</h3>
          <PackPicker />

          <h3 className="label">Strip color</h3>
          <StripColorPicker />

          <h3 className="label">Frame</h3>
          <FramePicker />

          <h3 className="label">Filter</h3>
          <FilterPicker />
        </Item>

        <Item className="setup-preview area-preview">
          <div className={`preview-backdrop ${L.W > L.H ? 'is-landscape' : ''}`}>
            <StripView
              layout={L}
              className="strip-mini"
              shots={sampleShots}
              memes={sampleMemes}
              paletteId={paletteId}
              customBg={state.customBg}
              frameId={frameId}
              designId={state.designId}
              filterId={filterId}
              header={state.header}
              footer={state.footer}
              mode={mode}
              dateStamp={false}
            />
          </div>
          <span className="preview-label">Live preview</span>
        </Item>

        <Item className="card area-remote">
          <RemotePanel />
        </Item>

        <Item className="card area-event">
          <button type="button" className="event-toggle" aria-expanded={eventOpen} onClick={() => setEventOpen((o) => !o)}>
            <span className="event-icon"><Monitor size={22} /></span>
            <span className="event-copy">
              <span className="label">Hosting a party or wedding?</span>
              <span className="field-hint">Event mode turns a tablet into a self-serve booth that resets for every group.</span>
            </span>
          </button>
          <AnimatePresence initial={false}>
            {eventOpen && (
              <motion.div className="event-fields" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                <label className="field">
                  <span className="label">Event name</span>
                  <input value={state.kiosk.eventName} maxLength={22} placeholder="Ana & Leo's wedding" onChange={(e) => actions.setKiosk({ eventName: e.target.value })} />
                </label>
                <label className="field">
                  <span className="label">Hashtag or footer</span>
                  <input value={state.kiosk.hashtag} maxLength={28} placeholder="#AnaAndLeo2026" onChange={(e) => actions.setKiosk({ hashtag: e.target.value })} />
                </label>
                <Button variant="secondary" onClick={startEvent} icon={<Monitor />}>Start event mode</Button>
              </motion.div>
            )}
          </AnimatePresence>
        </Item>
      </div>

      <Item className="actions">
        <Button size="lg" onClick={() => actions.go('camera', 1)}>Open the camera <ArrowRight /></Button>
      </Item>
    </Screen>
  );
}
