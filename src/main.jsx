import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { IconContext } from '@phosphor-icons/react';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/geist';
import '@fontsource/anton';
import './lib/install.js'; // catch the install prompt before React renders
import { StoreProvider } from './state/store.jsx';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <IconContext.Provider value={{ size: 20, weight: 'bold', mirrored: false }}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </IconContext.Provider>
  </StrictMode>
);
