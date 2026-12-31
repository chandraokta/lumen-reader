// Options shared by every PDF.js document (reader + cover generator).
//
// PDF.js lazily loads optional support files:
//  - bcmap CMaps for CJK/CID fonts,
//  - Foxit standard font data for non-embedded base fonts,
//  - WASM decoders for JPEG 2000 (openjpeg), JBIG2 and ICC/QuickJS helpers.
// If these URLs are missing, a document can look fine on its cover while later pages come out
// blank (for example a scanned page stored as JPEG 2000). Vite copies public/pdfjs into every
// target; resolving from document.baseURI keeps it correct under /lumen-reader/app/ on Pages.
export function pdfDocumentOptions() {
  const assets = new URL('pdfjs/', document.baseURI).href;
  return {
    useWorkerFetch: false,
    isEvalSupported: false,
    cMapUrl: `${assets}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${assets}standard_fonts/`,
    wasmUrl: `${assets}wasm/`,
    iccUrl: `${assets}iccs/`,
  };
}
