import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Loader2, Maximize, Minus, Plus, Scan } from 'lucide-react';
import type { Book } from '../types';
import { clamp, cn } from '../lib/utils';
import { pdfDocumentOptions } from '../lib/pdfjsOptions';
import type { ReaderHandle } from './ReflowReader';

export interface PdfOutlineItem {
  title: string;
  page: number;
  level: number;
}

interface Props {
  book: Book;
  pdfData: Blob;
  initialPercent: number;
  jumpTarget: { percent: number; nonce: number } | null;
  inputBlocked: boolean;
  onProgress: (percent: number, chapterIndex: number, fraction: number) => void;
  onTurn: () => void;
  onToggleChrome: () => void;
  onOutlineChange: (items: PdfOutlineItem[]) => void;
  onPageCountChange: (count: number) => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type FitMode = 'width' | 'page';

export const PdfReader = forwardRef<ReaderHandle, Props>(function PdfReader(
  { book, pdfData, initialPercent, jumpTarget, inputBlocked, onProgress, onTurn, onToggleChrome, onOutlineChange, onPageCountChange, notify },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState(book.totalPages ?? 0);
  const [pageNumber, setPageNumber] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [rendering, setRendering] = useState(false);
  const [pageError, setPageError] = useState('');
  const [renderAttempt, setRenderAttempt] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState<FitMode>('width');
  const [viewSize, setViewSize] = useState({ w: 0, h: 0 });
  const [pageDraft, setPageDraft] = useState('1');
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const read = () => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const horizontal = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const vertical = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      setViewSize({ w: Math.max(160, Math.floor(rect.width - horizontal)), h: Math.max(160, Math.floor(rect.height - vertical)) });
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let doc: any = null;
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const pdfjs: any = await import('pdfjs-dist');
        const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        const data = new Uint8Array(await pdfData.arrayBuffer());
        doc = await pdfjs.getDocument({ data, ...pdfDocumentOptions() }).promise;
        if (cancelled) {
          void doc.loadingTask?.destroy?.();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        onPageCountChange(doc.numPages);
        const startPage = clamp(Math.round((initialPercent / 100) * Math.max(0, doc.numPages - 1)) + 1, 1, doc.numPages);
        setPageNumber(startPage);
        // Resolve the PDF outline into page numbers for the table-of-contents panel.
        try {
          const raw = await doc.getOutline();
          const items: PdfOutlineItem[] = [];
          const resolveDest = async (dest: any): Promise<number | null> => {
            let resolved = dest;
            if (typeof resolved === 'string') resolved = await doc.getDestination(resolved);
            if (!Array.isArray(resolved) || resolved.length === 0) return null;
            try {
              return (await doc.getPageIndex(resolved[0])) + 1;
            } catch {
              return typeof resolved[0] === 'number' ? resolved[0] + 1 : null;
            }
          };
          const walk = async (nodes: any[], level: number) => {
            for (const node of nodes ?? []) {
              if (items.length >= 250) return;
              const page = await resolveDest(node.dest);
              if (page && page >= 1 && page <= doc.numPages) items.push({ title: node.title || 'Bagian', page, level });
              if (node.items?.length) await walk(node.items, level + 1);
            }
          };
          await walk(raw ?? [], 0);
          if (!cancelled) onOutlineChange(items);
        } catch {
          if (!cancelled) onOutlineChange([]);
        }
      } catch (error: any) {
        console.error('Gagal membuka PDF:', error?.name, error?.message, error?.stack);
        if (!cancelled) setLoadError(error?.name === 'PasswordException' ? 'PDF ini terkunci dengan kata sandi.' : `Dokumen PDF tidak dapat dibuka.${error?.message ? ` (${error.message})` : ''}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      onOutlineChange([]);
      if (doc) {
        try {
          void doc.loadingTask?.destroy?.();
        } catch {
          // The page can be torn down while PDF.js is still releasing its worker.
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfData]);

  useEffect(() => {
    if (!pdfDoc || viewSize.w === 0 || loading) return;
    let cancelled = false;
    let renderTask: any = null;
    (async () => {
      setRendering(true);
      setPageError('');
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const fitScale = fitMode === 'page' ? Math.min(viewSize.w / base.width, viewSize.h / base.height) : viewSize.w / base.width;
        const scale = Math.max(0.1, fitScale * zoom);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const outputScale = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
        canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;
        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;
        renderTask = page.render({ canvasContext: ctx, viewport, transform, canvas });
        await renderTask.promise;
      } catch (error: any) {
        if (error?.name !== 'RenderingCancelledException' && !cancelled) {
          console.warn('Render halaman PDF gagal', error);
          setPageError(error?.message || 'Halaman ini tidak dapat dirender.');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // ignore cancellation errors
      }
    };
  }, [pdfDoc, pageNumber, viewSize.w, viewSize.h, zoom, fitMode, loading, renderAttempt]);

  useEffect(() => {
    setPageDraft(String(pageNumber));
    if (!numPages) return;
    const percent = numPages > 1 ? ((pageNumber - 1) / (numPages - 1)) * 100 : 100;
    onProgressRef.current(percent, Math.floor((pageNumber / numPages) * 100), pageNumber / numPages);
  }, [pageNumber, numPages]);

  const goToPage = useCallback((page: number) => {
    if (!numPages) return;
    setPageNumber(clamp(Math.round(page), 1, numPages));
  }, [numPages]);

  const goNext = useCallback(() => {
    setPageNumber((prev) => {
      const next = Math.min(numPages, prev + 1);
      if (next !== prev) onTurn();
      return next;
    });
  }, [numPages, onTurn]);

  const goPrev = useCallback(() => {
    setPageNumber((prev) => {
      const next = Math.max(1, prev - 1);
      if (next !== prev) onTurn();
      return next;
    });
  }, [onTurn]);

  const goToPercent = useCallback((percent: number) => {
    if (!numPages) return;
    setPageNumber(clamp(Math.round((clamp(percent, 0, 100) / 100) * (numPages - 1)) + 1, 1, numPages));
  }, [numPages]);

  useImperativeHandle(ref, () => ({ next: goNext, prev: goPrev, goToPercent }), [goNext, goPrev, goToPercent]);

  useEffect(() => {
    if (!jumpTarget) return;
    goToPercent(jumpTarget.percent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget?.nonce]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (inputBlocked) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, button, a, [contenteditable="true"]')) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(event.key)) {
        event.preventDefault();
        goNext();
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key)) {
        event.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, inputBlocked]);

  const commitPageDraft = () => {
    const parsed = Number(pageDraft);
    if (Number.isFinite(parsed)) goToPage(parsed);
    else setPageDraft(String(pageNumber));
  };

  const handleStageClick = (event: ReactMouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest('a, button, input, .pdf-fixed-toolbar')) return;
    if (inputBlocked) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = (event.clientX - rect.left) / rect.width;
    if (ratio < 0.18) goPrev();
    else if (ratio > 0.82) goNext();
    else onToggleChrome();
  };

  return (
    <div className={cn('pdf-root', loading && 'is-loading')} ref={rootRef} onClick={handleStageClick}>
      <div className="pdf-scroll" ref={scrollRef}>
        {loadError ? (
          <div className="pdf-error"><strong>Dokumen tidak dapat dibuka</strong><p>{loadError}</p></div>
        ) : loading ? (
          <div className="pdf-loading"><Loader2 size={26} className="spin" /><span>Menyiapkan halaman PDF…</span></div>
        ) : (
          <div className={cn('pdf-paper', rendering && 'is-rendering')}>
            <canvas ref={canvasRef} aria-label={`Halaman ${pageNumber} dari ${numPages}`} />
            {pageError && (
              <div className="pdf-page-error" role="alert">
                <strong>Halaman ini belum bisa ditampilkan</strong>
                <p>Bukan berarti halamannya kosong. Coba muat ulang halaman atau periksa format PDF ini.</p>
                <small>{pageError}</small>
                <button type="button" onClick={() => setRenderAttempt((n) => n + 1)}>Coba render lagi</button>
              </div>
            )}
          </div>
        )}
      </div>

      {!loading && !loadError && (
        <div className="pdf-fixed-toolbar" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => setZoom((z) => clamp(z - 0.25, 0.5, 3))} title="Perkecil" aria-label="Perkecil PDF"><Minus size={16} /></button>
          <span className="pdf-zoom-label">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom((z) => clamp(z + 0.25, 0.5, 3))} title="Perbesar" aria-label="Perbesar PDF"><Plus size={16} /></button>
          <i />
          <button className={cn(fitMode === 'width' && 'is-active')} onClick={() => { setFitMode('width'); setZoom(1); }} title="Sesuaikan lebar" aria-label="Sesuaikan lebar"><Scan size={16} /><span>Lebar</span></button>
          <button className={cn(fitMode === 'page' && 'is-active')} onClick={() => { setFitMode('page'); setZoom(1); }} title="Sesuaikan satu halaman" aria-label="Sesuaikan halaman"><Maximize size={15} /><span>Halaman</span></button>
          <i />
          <label className="pdf-page-jump">
            <input value={pageDraft} onChange={(e) => setPageDraft(e.target.value.replace(/[^0-9]/g, ''))} onBlur={commitPageDraft} onKeyDown={(e) => { if (e.key === 'Enter') { commitPageDraft(); (e.target as HTMLInputElement).blur(); } }} aria-label="Lompat ke halaman" inputMode="numeric" />
            <span>/ {numPages}</span>
          </label>
        </div>
      )}
    </div>
  );
});
