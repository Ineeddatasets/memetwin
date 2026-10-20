// Plain-language Privacy Policy and Terms of Service.
// These describe what the app actually does today. Have them reviewed before relying on them legally.
import { useStore } from '../state/store.jsx';
import { Item, Screen } from '../components/ui.jsx';
import { SITE } from '../site.js';

function LegalPage({ title, intro, sections }) {
  const { state } = useStore();
  return (
    <Screen direction={state.direction} className="legal">
      <header className="screen-head">
        <Item as="h1" className="screen-title">{title}</Item>
        <Item as="p" className="screen-sub">Last updated {SITE.legalUpdated}</Item>
      </header>
      <Item as="p" className="legal-intro">{intro}</Item>
      {sections.map((s) => (
        <Item as="section" key={s.h} className="legal-section">
          <h2>{s.h}</h2>
          {s.p.map((para, i) => <p key={i}>{para}</p>)}
        </Item>
      ))}
      <Item as="section" className="legal-section">
        <h2>Contact</h2>
        <p>Questions about this page? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
      </Item>
    </Screen>
  );
}

export function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={`${SITE.name} is a free browser photobooth made by ${SITE.owner}. This page explains what happens to your information when you use it. The short version: your photos stay on your device, unless you choose to shoot with a friend in remote mode.`}
      sections={[
        { h: 'Your photos and camera', p: [
          'When you allow camera access, the video is used only inside your browser to show the preview and take your photos.',
          'Photos and the finished strip are created on your device. Outside remote mode (below) they are never uploaded to our server or anyone else.',
          'So a closed tab or a refresh doesn’t lose your work, the strip you are working on (photos, memes, captions and stickers) is kept in this browser on this device for up to 24 hours. Tapping Start over or starting a new strip deletes it, and it is never kept in event mode. Your choices such as group size, colors and photo size are also remembered in this browser.',
          'If you upload photos instead of using the camera, those files are also processed only on your device.',
        ] },
        { h: 'Memes and images you add', p: [
          'Meme images are loaded through our server from public sources such as Imgflip so the strip can be saved as a PNG. Our server receives the address of the meme image, not your photos.',
          'If you paste an image link to add your own meme, our server fetches that link for you. If you upload a meme file from your device, it stays on your device.',
        ] },
        { h: 'GIF and sticker search', p: [
          'When you browse or search GIFs and stickers, our server sends the search words to a GIF service (GIPHY or Tenor, if enabled) and loads the results for you. The GIF service sees our server, not your device, and never receives your photos. Their own privacy policies apply to the search requests we send.',
        ] },
        { h: 'Accounts, cookies, and tracking', p: [
          `${SITE.name} has no accounts and does not ask for your name, email, or phone number.`,
          'We do not use advertising or analytics trackers. The app remembers a few settings in your browser so they stick next time: whether sound is on, your Meme of the Day streak, and event mode details (event name and hashtag) if you use it.',
        ] },
        { h: 'Your gallery', p: [
          'If you tap Save to gallery (or use event mode, which saves automatically), the finished strip is stored in your browser on this device. It is never uploaded. You can delete strips from the gallery at any time, and clearing your browser data removes them.',
        ] },
        { h: 'Meme match score, match meter, and AI match', p: [
          'If you use Score our remakes, the live match meter, or AI match, MemeTwin downloads face and pose tracking models from this website and runs them in your browser to compare your photos (or the live camera) with the original memes. Your photos and camera are analyzed on your device and are not sent anywhere.',
        ] },
        { h: 'Remote mode (shooting with a friend far away)', p: [
          'Remote mode is the one feature where photos leave your device. When you start or join a remote booth, each photo you take is sent through our server to the other phone in that booth, so both of you can build the same split-screen strip. The name you type and the poses and memes for the session are sent the same way.',
          'Our server only passes these messages along. It keeps them in memory just long enough to forward them, does not save them to disk, and closes the booth when both phones leave or after 30 minutes without activity. Anyone with the 5-letter booth code can join while the booth has a free spot, so only share the code with the person you want to shoot with.',
        ] },
        { h: 'Feedback', p: [
          'If you send feedback, your rating, your comment, and (only if you type it) your email address are sent through our server to the maker of MemeTwin by email or a private chat channel, so they can read it and reply. Our server does not keep a copy.',
          'If you tick "Include basic details", the message also lists the app version, the screen and mode you were on, your device type, operating system, browser, language, and whether MemeTwin is installed. Photos and strips are never included.',
          'If you tick "You can show my comment", we may publish your comment with the first name and city you typed in the "What people are saying" section, after reviewing it. We never publish email addresses. Email us to have a published comment removed.',
        ] },
        { h: 'Server logs', p: [
          'Like most websites, the server that hosts MemeTwin may keep basic technical logs, such as IP address, browser type, and the pages or images requested. These are used only to keep the service running and to fix problems.',
        ] },
        { h: 'Sharing', p: [
          'We do not sell or share personal information. When you tap Share, your device sends the strip to the app you choose, and that app\'s own privacy policy applies.',
        ] },
        { h: 'Children', p: [
          `${SITE.name} is meant for a general audience and does not knowingly collect personal information from children. Photos stay on the device except in remote mode, where they are passed between the two phones in a booth and not stored.`,
        ] },
        { h: 'Event mode', p: [
          "Event mode is for hosts who set up a shared tablet. Strips made in event mode are saved to that device's gallery so the host can collect them. Guests should download or share their strip before the screen resets.",
        ] },
        { h: 'Changes', p: [
          'If this policy changes, the date at the top of this page will be updated.',
        ] },
      ]}
    />
  );
}

export function Terms() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={`By using ${SITE.name}, you agree to these terms. They are written to be easy to read.`}
      sections={[
        { h: 'Using MemeTwin', p: [
          `${SITE.name} is free to use for personal, non-commercial fun. You can take photos, pair them with memes, and download or share the strips you make.`,
        ] },
        { h: 'Your photos and consent', p: [
          'You own the photos you take. Please only photograph people who are happy to be in the picture, and get their permission before sharing a strip publicly.',
          'Do not use MemeTwin to create content that is illegal, hateful, harassing, or that violates someone else\'s privacy or rights.',
        ] },
        { h: 'Memes and other people\'s content', p: [
          'Memes and meme templates belong to their original creators. MemeTwin shows them next to your photos for personal, non-commercial use. If you share a strip, you are responsible for how you use it.',
          'If you add your own meme by upload or link, make sure you have the right to use that image.',
          'GIFs and stickers found through search are provided by GIPHY or Tenor and belong to their creators. Their terms apply to that content.',
          `If you own a meme in the library and want it removed, email ${SITE.email}.`,
        ] },
        { h: 'No warranty', p: [
          `${SITE.name} is provided as is. We do our best to keep it working, but we cannot promise it will always be available, error-free, or work on every device or browser.`,
          'To the fullest extent allowed by law, we are not liable for any loss or damage that comes from using MemeTwin, including lost photos. Download your strip if you want to keep it.',
        ] },
        { h: 'Changes', p: [
          'We may update MemeTwin or these terms. If the terms change, the date at the top of this page will be updated. Continuing to use MemeTwin means you accept the updated terms.',
        ] },
      ]}
    />
  );
}
