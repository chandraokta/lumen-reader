import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // GitHub Pages serves project sites from /<repo>/; CI builds the app with
  // VITE_BASE_PATH=/lumen-reader/app/ so every asset, worker and sample resolves inside that
  // subpath. Local development and the Android/desktop builds keep the root base.
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Lumen Reader — Pembaca Buku Lokal',
        short_name: 'Lumen',
        description: 'Pembaca ebook lokal-first dengan EPUB, PDF, komik, TTS, anotasi, dan statistik membaca.',
        theme_color: '#1f4d3f',
        background_color: '#f4efe5',
        display: 'standalone',
        orientation: 'any',
        lang: 'id',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,wasm,pdf,cbz,webmanifest,bcmap,pfb,ttf,icc}'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },
    }),
  ],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 5000,
  },
  optimizeDeps: {
    exclude: ['node-unrar-js', '7z-wasm'],
  },
});
