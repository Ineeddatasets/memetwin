// Remote friends mode: start a booth (get a code to share) or join a friend's booth with their code.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle, Copy, GlobeHemisphereWest, ShareNetwork, SignOut, SpinnerGap } from '@phosphor-icons/react';
import { useStore } from '../state/store.jsx';
import { Button, Notice, Segmented } from './ui.jsx';
import { createRoom, inviteLink, joinRoom, leaveRoom, normalizeCode } from '../lib/remote.js';
import { spring } from '../motion/tokens.js';

export default function RemotePanel() {
  const { state, actions } = useStore();
  const r = state.remote;
  const [tab, setTab] = useState(state.joinCode ? 'join' : 'host');
  const [name, setName] = useState(() => state.names.split(',')[0]?.trim() || '');
  const [code, setCode] = useState(state.joinCode || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const nameRef = useRef(null);

  // Arrived from an invite link: jump to the name field.
  useEffect(() => { if (state.joinCode) setTimeout(() => nameRef.current?.focus(), 400); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setBusy(true); setError('');
    try {
      const d = tab === 'host' ? await createRoom(name) : await joinRoom(code, name);
      actions.remoteStart({ code: d.code, role: d.peer.role, selfId: d.peer.id, name: d.peer.name });
      try { history.replaceState(null, '', location.pathname); } catch { /* ignore */ }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(inviteLink(r.code)); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setError('Copy failed. Read the code out instead.'); }
  };
  const share = async () => {
    const data = { title: 'Join my MemeTwin booth', text: `Join my MemeTwin booth with code ${r.code}`, url: inviteLink(r.code) };
    if (navigator.canShare?.(data)) { try { await navigator.share(data); } catch { /* cancelled */ } } else copy();
  };

  if (r) {
    const other = r.peers.find((p) => p.id !== r.selfId);
    const host = r.role === 'host';
    return (
      <div className="remote">
        <div className="remote-head">
          <span className="remote-icon"><GlobeHemisphereWest size={22} weight="fill" /></span>
          <div>
            <h3 className="label">{host ? 'Your remote booth' : `You're in ${other?.name || 'your friend'}'s booth`}</h3>
            <p className="field-hint">{host ? 'You pick the poses and start each countdown. Both phones shoot at the same time.' : `${other?.name || 'Your friend'} picks the poses and starts the countdown. Get your camera ready.`}</p>
          </div>
        </div>
        {host && (
          <div className="remote-code-row">
            <span className="remote-code" aria-label={`Booth code ${r.code.split('').join(' ')}`}>{r.code}</span>
            <Button variant="secondary" size="sm" onClick={copy} icon={copied ? <CheckCircle /> : <Copy />}>{copied ? 'Copied' : 'Copy link'}</Button>
            <Button variant="secondary" size="sm" onClick={share} icon={<ShareNetwork />}>Share</Button>
          </div>
        )}
        <ul className="remote-peers">
          <li><span className="peer-dot is-on" /> {r.name} (you)</li>
          <AnimatePresence initial={false}>
            {other ? (
              <motion.li key="o" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring.pop}>
                <span className={`peer-dot ${other.online ? 'is-on' : ''}`} /> {other.name} {other.online ? 'joined' : 'is offline'}
              </motion.li>
            ) : (
              <motion.li key="w" className="peer-waiting" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <SpinnerGap className="spin" size={14} /> Waiting for your friend to join with the code…
              </motion.li>
            )}
          </AnimatePresence>
        </ul>
        {r.status === 'reconnecting' && <Notice tone="info">Connection dropped. Reconnecting…</Notice>}
        {r.status === 'closed' && <Notice>This booth has closed. Leave and start a new one.</Notice>}
        <Button variant="ghost" size="sm" onClick={leaveRoom} icon={<SignOut />}>Leave booth</Button>
      </div>
    );
  }

  return (
    <div className="remote">
      <div className="remote-head">
        <span className="remote-icon"><GlobeHemisphereWest size={22} weight="fill" /></span>
        <div>
          <h3 className="label">Friends far away?</h3>
          <p className="field-hint">Two phones, one strip. You shoot the same poses at the same moment and each photo becomes a split screen.</p>
        </div>
      </div>
      <Segmented id="remote-tab" label="Start or join" value={tab} onChange={(v) => { setTab(v); setError(''); }}
        options={[{ value: 'host', label: 'Start a booth' }, { value: 'join', label: 'Join with a code' }]} />
      <div className="remote-fields">
        {tab === 'join' && (
          <label className="field">
            <span className="label">Booth code</span>
            <input className="code-input" value={code} onChange={(e) => setCode(normalizeCode(e.target.value))} placeholder="K7P2Q" autoCapitalize="characters" autoComplete="off" inputMode="text" maxLength={5} aria-label="Booth code" />
          </label>
        )}
        <label className="field">
          <span className="label">Your name</span>
          <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Mia" onKeyDown={(e) => e.key === 'Enter' && start()} />
        </label>
      </div>
      <Button onClick={start} disabled={busy || !name.trim() || (tab === 'join' && code.length !== 5)} icon={<GlobeHemisphereWest />}>
        {busy ? 'Connecting…' : tab === 'host' ? 'Start remote booth' : 'Join booth'}
      </Button>
      {error && <Notice>{error}</Notice>}
      <p className="field-hint">Photos travel through MemeTwin's server straight to your friend's phone. Nothing is stored.</p>
    </div>
  );
}
