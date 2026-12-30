# Third-party notices

Lumen Reader's original code and assets are MIT licensed (see `LICENSE`). It depends on the following open-source projects. Each remains under its own license; the canonical license text is included in its package after `npm install`.

| Component | Purpose | License |
|---|---|---|
| React, React DOM | UI runtime | MIT |
| Vite, @vitejs/plugin-react | Build tooling (development/build only) | MIT |
| TypeScript | Type checking (development only) | Apache-2.0 |
| vite-plugin-pwa, Workbox | Service worker and PWA precache | MIT / Apache-2.0 |
| lucide-react | Icons | ISC |
| idb | IndexedDB wrapper | ISC |
| JSZip | ZIP reading/writing | MIT or GPL-3.0 |
| DOMPurify | HTML sanitization | Apache-2.0 or MIT |
| marked | Markdown rendering | MIT |
| mammoth | DOCX conversion | BSD-2-Clause |
| pdfjs-dist (Mozilla PDF.js) | PDF rendering | Apache-2.0 |
| node-unrar-js | RAR archive extraction (WASM libunrar) | MIT; includes UnRAR restriction |
| 7z-wasm | CHM/7z extraction via 7-Zip 24.09 WebAssembly | LGPL-2.1-or-later; includes UnRAR restriction |
| @capacitor/core, @capacitor/android, @capacitor/cli | Android WebView wrapper | MIT |
| @fontsource-variable/manrope | Manrope variable font | SIL Open Font License 1.1 |
| @fontsource-variable/newsreader | Newsreader variable font | SIL Open Font License 1.1 |
| Playwright (playwright-core) | Browser tests (development only) | Apache-2.0 |

## Redistribution notes

- **7z-wasm** embeds 7-Zip and unRAR code. Its `License.txt` and `unRarLicense.txt` in `node_modules/7z-wasm` must be preserved with redistributed copies. The unRAR restriction concerns using the unRAR code to create a RAR compressor; it does not prevent extraction. LGPL compliance for the bundled WebAssembly requires keeping the license notices and offering the corresponding source (the 7z-wasm package includes its license; see <https://github.com/use-strict/7z-wasm>).
- **node-unrar-js** includes the UnRAR restriction; see its `LICENSE.md` in the package.
- **PDF.js**, **Capacitor**, **React**, **Vite**, **Workbox** and other Apache/MIT dependencies require retaining their copyright and permission notices in distributions. The APK contains their compiled code.
- **Fonts** (Newsreader, Manrope) are distributed under the SIL Open Font License; the WOFF2 files are bundled in the web app and APK.

Generated cover illustrations, starter books, the sample PDF (`Manifesto Ketenangan`), the sample comic (`Taman Bintang`), the Lumen icon and splash artwork are original project assets and covered by the project's MIT license.
