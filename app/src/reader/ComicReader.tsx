import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Expand, Minus, Plus, RotateCw, Scan } from 'lucide-react';
import type { Book, ComicPage } from '../types';
import { clamp, cn } from '../lib/utils';
import type { ReaderHandle } from './ReflowReader';

interface Props {
  book: Book;
  pages: ComicPage[];
  initialPercent: number;
  jumpTarget: { percent: number; nonce: number } | null;
  inputBlocked: boolean;
  onProgress: (percent: number, chapterIndex: number, fraction: number) => void;
  onTurn: () => void;
  onToggleChrome: () => void;
  onPageCountChange: (count: number) => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type Fit = 'page' | 'width' | 'original';

export const ComicReader = forwardRef<ReaderHandle, Props>(function ComicReader(
  { book, pages, initialPercent, jumpTarget, inputBlocked, onProgress, onTurn, onToggleChrome, onPageCountChange, notify },
  ref,
) {
  const total = pages.length;
  const rootRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(() => clamp(Math.round((initialPercent / 100) * Math.max(0, total - 1)), 0, Math.max(0, total - 1)));
  const [fit, setFit] = useState<Fit>('page');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const urls = useMemo(() => pages.map((p) => URL.createObjectURL(p.blob)), [pages]);

  useEffect(() => () => { urls.forEach((url) => URL.revokeObjectURL(url)); }, [urls]);

  useEffect(() => {
    onPageCountChange(total);
    return () => onPageCountChange(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  useEffect(() => {
    setImageError(false);
    setImageLoading(true);
    setZoom(1);
    setRotation(0);
    if (total > 0) {
      const percent = total > 1 ? (index / (total - 1)) * 100 : 100;
      onProgressRef.current(percent, index, index / total);
    }
  }, [index, total]);

  const goToIndex = useCallback((target: number) => {
    setIndex(clamp(Math.round(target), 0, Math.max(0, total - 1)));
  }, [total]);

  const goNext = useCallback(() => {
    setIndex((prev) => {
      const next = Math.min(total - 1, prev + 1);
      if (next !== prev) onTurn();
      return next;
    });
  }, [total, onTurn]);

  const goPrev = useCallback(() => {
    setIndex((prev) => {
      const next = Math.max(0, prev - 1);
      if (next !== prev) onTurn();
      return next;
    });
  }, [onTurn]);

  const goToPercent = useCallback((percent: number) => {
    if (total <= 1) return;
    setIndex(clamp(Math.round((clamp(percent, 0, 100) / 100) * (total - 1)), 0, total - 1));
  }, [total]);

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

  const handleStageClick = (event: ReactMouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest('button, input, .comic-fixed-toolbar, a')) return;
    if (inputBlocked) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = (event.clientX - rect.left) / rect.width;
    if (ratio < 0.2) goPrev();
    else if (ratio > 0.8) goNext();
    else onToggleChrome();
  };

  const imageStyle: React.CSSProperties = {};
  if (fit === 'width') {
    imageStyle.width = `${zoom * 100}%`;
    imageStyle.height = 'auto';
    imageStyle.maxWidth = 'none';
    imageStyle.maxHeight = 'none';
  } else if (fit === 'page') {
    imageStyle.maxWidth = '100%';
    imageStyle.maxHeight = '100%';
    imageStyle.width = 'auto';
    imageStyle.height = 'auto';
    imageStyle.objectFit = 'contain';
  } else {
    imageStyle.maxWidth = 'none';
    imageStyle.maxHeight = 'none';
  }
  if (fit !== 'width') imageStyle.transform = `scale(${zoom}) rotate(${rotation}deg)`;
  else imageStyle.transform = `rotate(${rotation}deg)`;

  return (
    <div className={cn('comic-root', fit === 'page' && 'fit-page')} ref={rootRef} onClick={handleStageClick}>
      <div className="comic-scroll" onDoubleClick={(e) => { e.stopPropagation(); setZoom((z) => (z > 1.05 ? 1 : 1.6)); }}>
        {total === 0 ? (
          <div className="comic-error"><strong>Komik tidak memiliki halaman.</strong></div>
        ) : imageError ? (
          <div className="comic-error"><strong>Halaman {index + 1} tidak dapat ditampilkan</strong><p>Format gambar ini mungkin tidak didukung browser. Coba konversi halaman ke JPG atau PNG.</p></div>
        ) : (
          <div className="comic-image-wrap">
            {imageLoading && <div className="comic-image-loading">Memuat halaman {index + 1}…</div>}
            <img
              key={urls[index]}
              src={urls[index]}
              alt={`${book.title} — halaman ${index + 1}`}
              className={cn('comic-image', imageLoading && 'is-loading')}
              style={imageStyle}
              draggable={false}
              onLoad={() => setImageLoading(false)}
              onError={() => { setImageLoading(false); setImageError(true); }}
            />
          </div>
        )}
      </div>

      <div className="comic-fixed-toolbar" onClick={(e) => e.stopPropagation()}>
        <button onClick={() => setZoom((z) => clamp(z - 0.25, 0.5, 3))} aria-label="Perkecil" title="Perkecil"><Minus size={16} /></button>
        <span className="comic-zoom-label">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom((z) => clamp(z + 0.25, 0.5, 3))} aria-label="Perbesar" title="Perbesar"><Plus size={16} /></button>
        <i />
        <button className={cn(fit === 'page' && 'is-active')} onClick={() => { setFit('page'); setZoom(1); }} title="Satu halaman"><Expand size={15} /><span>Halaman</span></button>
        <button className={cn(fit === 'width' && 'is-active')} onClick={() => { setFit('width'); setZoom(1); }} title="Sesuaikan lebar"><Scan size={15} /><span>Lebar</span></button>
        <button className={cn(fit === 'original' && 'is-active')} onClick={() => { setFit('original'); setZoom(1); }} title="Ukuran asli">1:1</button>
        <i />
        <button onClick={() => setRotation((r) => (r + 90) % 360)} title="Putar 90°" aria-label="Putar halaman"><RotateCw size={15} /><span>Putar</span></button>
      </div>
    </div>
  );
});
