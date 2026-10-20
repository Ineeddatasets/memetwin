import { Composition, registerRoot } from 'remotion';
import './theme.js';
import Ad, { TOTAL } from './Ad.jsx';

function Root() {
  return (
    <Composition id="MemeTwinAd" component={Ad} durationInFrames={TOTAL} fps={30} width={1080} height={1920} />
  );
}

registerRoot(Root);
