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
| pdfjs-dist (Mozilla PDF.js) | PDF rendering; includes bundled CMaps, standard font data, ICC profile, and WASM decoders (OpenJPEG, JBIG2, qcms, QuickJS) | Apache-2.0; decoder components carry their own licenses in `public/pdfjs/wasm/LICENSE*` after build |
| node-unrar-js | RAR archive extraction (WASM libunrar) | MIT; includes UnRAR restriction |
| 7z-wasm | CHM/7z extraction via 7-Zip 24.09 WebAssembly | LGPL-2.1-or-later; includes UnRAR restriction |
| @capacitor/core, @capacitor/android, @capacitor/cli | Android WebView wrapper | MIT |
| Electron 39 (electron-builder packaging) | Windows desktop wrapper; runtime includes Chromium, Node.js, and Electron | MIT; Chromium/Node use their own BSD-style licenses (see LICENSE and LICENSES.chromium.html inside the Windows package) |
| @fontsource-variable/manrope | Manrope variable font | SIL Open Font License 1.1 |
| @fontsource-variable/newsreader | Newsreader variable font | SIL Open Font License 1.1 |
| Playwright (playwright-core) | Browser tests (development only) | Apache-2.0 |

## Redistribution notes

- **7z-wasm** embeds 7-Zip and unRAR code. Its `License.txt` and `unRarLicense.txt` in `node_modules/7z-wasm` must be preserved with redistributed copies. The unRAR restriction concerns using the unRAR code to create a RAR compressor; it does not prevent extraction. LGPL compliance for the bundled WebAssembly requires keeping the license notices and offering the corresponding source (the 7z-wasm package includes its license; see <https://github.com/use-strict/7z-wasm>).
- **node-unrar-js** includes the UnRAR restriction; see its `LICENSE.md` in the package.
- **PDF.js**, **Capacitor**, **React**, **Vite**, **Workbox** and other Apache/MIT dependencies require retaining their copyright and permission notices in distributions. The APK contains their compiled code.
- **PDF.js optional support files** (`public/pdfjs`, built into web/APK/desktop) include Mozilla PDF.js CMaps and standard-font data under Apache-2.0, plus bundled `openjpeg.wasm`, `jbig2.wasm`, `qcms_bg.wasm`, `quickjs-eval.wasm` with their license files copied alongside (`LICENSE_OPENJPEG`, `LICENSE_JBIG2`, `LICENSE_QCMS`, `LICENSE_QUICKJS`, and PDF.js wrappers). Keep those files when redistributing.
- **Fonts** (Newsreader, Manrope) are distributed under the SIL Open Font License; the WOFF2 files are bundled in the web app and APK.
- **Electron** ships `LICENSE`, `LICENSES.chromium.html`, Node.js and other third-party notices inside the portable Windows package. The site's landing page uses only local fonts and original project artwork/screenshots.

Generated cover illustrations, starter books, the sample PDF (`Manifesto Ketenangan`), the sample comic (`Taman Bintang`), the Lumen icon and splash artwork are original project assets and covered by the project's MIT license.
