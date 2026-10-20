import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';
import express from 'express';
import { readFileSync } from 'node:fs';
import { createApi } from './server/api.js';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Mounts the Express meme API inside the Vite dev server so `npm run dev` is all you need.
const apiPlugin = {
  name: 'memetwin-api',
  configureServer(server) {
    const app = express();
    app.use(createApi());
    server.middlewares.use(app);
  },
};

// Installable app (PWA): manifest + service worker. The app shell, fonts and icons are precached;
// meme images, the meme list and the face tracking models are cached as they are used, so the booth
// keeps working offline. Remote booths (/api/rooms) always go to the network.
const pwa = VitePWA({
  registerType: 'prompt', // we show our own "new version ready" toast (src/components/AppInstall.jsx)
  injectRegister: false,
  includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'],
  manifest: {
    id: '/',
    name: 'MemeTwin: photobooth with meme twins',
    short_name: 'MemeTwin',
    description: 'A photobooth for 1 to 7 friends, with a famous meme twin beside every shot.',
    start_url: '/?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f7f8fa',
    theme_color: '#f7f8fa',
    categories: ['photo', 'entertainment', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Start photobooth', short_name: 'Start', url: '/?go=booth', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Meme of the Day', short_name: 'Daily', url: '/?go=daily', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Your gallery', short_name: 'Gallery', url: '/?go=gallery', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
    globIgnores: ['mediapipe/**'],
    maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/api\//],
    cleanupOutdatedCaches: true,
    runtimeCaching: [
      {
        // Meme list: fresh when online, last copy when offline.
        urlPattern: ({ url }) => url.pathname === '/api/memes',
        handler: 'NetworkFirst',
        options: { cacheName: 'memetwin-meme-list', networkTimeoutSeconds: 4, expiration: { maxEntries: 2, maxAgeSeconds: 14 * 24 * 3600 } },
      },
      {
        // Meme images, GIFs and MP4 loops through our proxy: they never change.
        urlPattern: ({ url }) => url.pathname === '/api/img',
        handler: 'CacheFirst',
        options: {
          cacheName: 'memetwin-meme-images',
          expiration: { maxEntries: 400, maxAgeSeconds: 60 * 24 * 3600, purgeOnQuotaError: true },
          cacheableResponse: { statuses: [200] },
          rangeRequests: true,
        },
      },
      {
        urlPattern: ({ url }) => url.pathname === '/api/gifs',
        handler: 'NetworkFirst',
        options: { cacheName: 'memetwin-gif-search', networkTimeoutSeconds: 5, expiration: { maxEntries: 40, maxAgeSeconds: 24 * 3600 } },
      },
      {
        // Face/pose tracking (about 20 MB): downloaded once, on first use.
        urlPattern: ({ url }) => url.pathname.startsWith('/mediapipe/'),
        handler: 'CacheFirst',
        options: { cacheName: 'memetwin-face-tracking', expiration: { maxEntries: 12 }, cacheableResponse: { statuses: [200] } },
      },
    ],
  },
  devOptions: { enabled: false }, // the service worker only runs in production builds (npm run build && npm start)
});

// `npm run dev:https` serves over HTTPS so phones on your Wi-Fi can use the camera.
export default defineConfig(({ mode }) => ({
  plugins: [react(), apiPlugin, pwa, ...(mode === 'https' ? [basicSsl()] : [])],
  server: { host: true },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) }, // shown in feedback details
  build: {
    rollupOptions: {
      // Libraries get their own files, so after an app update returning visitors only re-download our code.
      output: {
        // Matched by path (not package name) so only the motion parts we use are bundled.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react';
          if (/[\\/]node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/.test(id)) return 'motion';
          return undefined; // icons stay with the screens that use them
        },
      },
    },
  },
}));
