import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Search,
  Trash2,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import type { Annotation, BookContent, BookFile } from '../types';
import { useLibrary } from '../data/store';
import { getContent, getFile } from '../data/db';
import { READER_THEMES, FONT_STACKS, HIGHLIGHT_COLORS } from '../lib/readerThemes';
import { clamp, cn, escapeRegExp, formatMinutes, isNativeApp, uid } from '../lib/utils';
import { setSystemBarsHidden, setSystemBarsStyle } from '../lib/systemBars';
import { ReflowReader, type ReaderHandle } from './ReflowReader';
import { PdfReader, type PdfOutlineItem } from './PdfReader';
import { ComicReader } from './ComicReader';
import { TtsPanel } from './TtsPanel';

export interface ReaderLocationTarget {
  percent?: number;
  chapterIndex?: number;
  nonce?: number;
}

interface Props {
  bookId: string;
  initialTarget?: ReaderLocationTarget | null;
  onClose: () => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type Panel = 'toc' | 'search' | 'marks' | 'display' | null;

interface SearchResult {
  chapterIndex: number;
  start: number;
  end: number;
  before: string;
  match: string;
  after: string;
}

const QUICK_THEME_IDS = ['paper', 'white', 'sepia', 'sage', 'graphite', 'black'] as const;

function switchText(checked: boolean, onChange: (v: boolean) => void, label: string) {
  return (
    <label className="display-check">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
      <span className={cn('toggle small', checked && 'is-on')} aria-hidden="true"><i /></span>
    </label>
  );
}

function ReaderRange({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="display-range">
      <span><strong>{label}</strong><output>{value}{unit ?? ''}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Reader({ bookId, initialTarget, onClose, notify }: Props) {
  const library = useLibrary();
  const { books, settings, annotations, updateSettings, addAnnotation, removeAnnotation, saveProgress, addSession, updateBook, progress } = library;
  const book = books.find((b) => b.id === bookId);
  const reader = settings.reader;
  const theme = READER_THEMES[reader.themeId];
  const viewerRef = useRef<ReaderHandle>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [content, setContent] = useState<BookContent | null>(null);
  const [file, setFile] = useState<BookFile | null>(null);
  const [startPercent, setStartPercent] = useState(0);
  const [currentPercent, setCurrentPercent] = useState(0);
  const [currentChapter, setCurrentChapter] = useState(0);
  const [currentChapterFrac, setCurrentChapterFrac] = useState(0);
  const [totalPages, setTotalPages] = useState(book?.totalPages ?? 0);
  const [panel, setPanel] = useState<Panel>(null);
  const [marksTab, setMarksTab] = useState<'bookmarks' | 'notes'>('bookmarks');
  const [ttsOpen, setTtsOpen] = useState(false);
  const [ttsStartChapter, setTtsStartChapter] = useState(0);
  const [autoScroll, setAutoScroll] = useState(false);
  const [speedReadOpen, setSpeedReadOpen] = useState(false);
  const [speedStartChapter, setSpeedStartChapter] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [jumpTarget, setJumpTarget] = useState<{ percent: number; nonce: number } | null>(null);
  const [pdfOutline, setPdfOutline] = useState<PdfOutlineItem[]>([]);
  const [clockNow, setClockNow] = useState(Date.now());
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));

  // Search state
  const [searchInput, setSearchInput] = useState('');
  const [committedQuery, setCommittedQuery] = useState('');
  const [searchCase, setSearchCase] = useState(false);
  const [searchWhole, setSearchWhole] = useState(false);
  const [searchRegex, setSearchRegex] = useState(false);

  const percentRef = useRef(0);
  const chapterRef = useRef(0);
  const chapterFracRef = useRef(0);
  const startPercentRef = useRef(0);
  const turnsRef = useRef(0);
  const saveSnapshotRef = useRef({ percent: -1, at: 0 });
  const finishedNotifiedRef = useRef(false);
  const jumpNonceRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const chapters = content?.chapters;
  const isReflow = Boolean(chapters && chapters.length > 0);
  const isPdf = book?.format === 'pdf' && Boolean(file?.pdfData);
  const isComic = Boolean(file?.comicPages?.length);
  const bookAnnotations = useMemo(() => annotations.filter((a) => a.bookId === bookId), [annotations, bookId]);
  const bookmarks = useMemo(() => bookAnnotations.filter((a) => a.type === 'bookmark').sort((a, b) => b.createdAt - a.createdAt), [bookAnnotations]);
  const notes = useMemo(() => bookAnnotations.filter((a) => a.type === 'highlight' || a.type === 'note').sort((a, b) => b.createdAt - a.createdAt), [bookAnnotations]);
  const inputBlocked = Boolean(panel || ttsOpen || speedReadOpen || moreOpen);

  /* ------------------------------ load book ------------------------------ */

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      setContent(null);
      setFile(null);
      setPanel(null);
      setTtsOpen(false);
      setSpeedReadOpen(false);
      setAutoScroll(false);
      setMoreOpen(false);
      setPdfOutline([]);
      finishedNotifiedRef.current = false;
      turnsRef.current = 0;
      try {
        if (!book) throw new Error('Buku tidak ditemukan di rak.');
        const [loadedContent, loadedFile] = await Promise.all([book.hasContent ? getContent(bookId) : undefined, book.hasFile ? getFile(bookId) : undefined]);
        if (cancelled) return;
        if (!loadedContent?.chapters?.length && !loadedFile?.pdfData && !loadedFile?.comicPages?.length) throw new Error('Isi buku tidak ditemukan. Coba impor ulang berkasnya.');
        setContent(loadedContent ?? null);
        setFile(loadedFile ?? null);
        const preferred = initialTarget?.percent ?? progress?.[bookId]?.percent ?? 0;
        const initial = clamp(preferred, 0, 100);
        setStartPercent(initial);
        setCurrentPercent(initial);
        percentRef.current = initial;
        startPercentRef.current = initial;
        const startChapterIndex = initialTarget?.chapterIndex ?? progress?.[bookId]?.chapterIndex ?? 0;
        setCurrentChapter(clamp(startChapterIndex, 0, Math.max(0, (loadedContent?.chapters?.length ?? 1) - 1)));
        setCurrentChapterFrac(progress?.[bookId]?.chapterFrac ?? 0);
        if (loadedFile?.comicPages?.length) setTotalPages(loadedFile.comicPages.length);
        else setTotalPages(book.totalPages ?? 0);
      } catch (err: any) {
        if (!cancelled) setError(err?.message ?? 'Buku tidak dapat dibuka.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId]);

  useEffect(() => {
    if (!loading && book && !error) void updateBook(bookId, { lastOpenedAt: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, error, bookId]);

  /* --------------------------- progress & session -------------------------- */

  const handleProgress = useCallback((percent: number, chapterIndex: number, fraction: number) => {
    percentRef.current = percent;
    chapterRef.current = chapterIndex;
    chapterFracRef.current = fraction;
    setCurrentPercent(percent);
    setCurrentChapter(chapterIndex);
    setCurrentChapterFrac(fraction);
    const now = Date.now();
    if (Math.abs(percent - saveSnapshotRef.current.percent) >= 0.15 || now - saveSnapshotRef.current.at > 1800) {
      saveSnapshotRef.current = { percent, at: now };
      void saveProgress({ bookId, percent, chapterIndex, chapterFrac: fraction, updatedAt: now, page: totalPages ? Math.round((percent / 100) * (totalPages - 1)) + 1 : undefined });
    }
    if (percent >= 99.5 && !finishedNotifiedRef.current && !book?.finishedAt) {
      finishedNotifiedRef.current = true;
      void updateBook(bookId, { finishedAt: Date.now() });
      notify('Kamu mencapai akhir buku. Selamat!', 'success');
    }
  }, [bookId, book?.finishedAt, saveProgress, updateBook, notify, totalPages]);

  const handleTurn = useCallback(() => {
    turnsRef.current += 1;
  }, []);

  // Log active, visible reading time in small sessions. Hidden tabs do not count.
  useEffect(() => {
    if (loading || error || !book || !isReflow && !isPdf && !isComic) return undefined;
    let totalMs = 0;
    let segmentStart = document.hidden ? 0 : Date.now();
    let chunkStart = Date.now();
    let chunkPages = 0;
    let lastPages = turnsRef.current;
    const beginChunk = () => {
      chunkStart = Date.now();
      chunkPages = 0;
      lastPages = turnsRef.current;
    };
    const flush = () => {
      if (totalMs >= 3000) {
        const deltaPct = percentRef.current - startPercentRef.current;
        const wordsRead = book.totalWords > 0 ? Math.max(0, Math.round((Math.abs(deltaPct) / 100) * book.totalWords)) : 0;
        const pages = chunkPages || Math.max(0, turnsRef.current - lastPages);
        void addSession({ id: uid('ses'), bookId: book.id, startedAt: chunkStart, endedAt: Date.now(), ms: Math.round(totalMs), pagesTurned: pages, wordsRead });
      }
      totalMs = 0;
      beginChunk();
    };
    const addActive = () => {
      if (segmentStart) {
        const now = Date.now();
        totalMs += now - segmentStart;
        segmentStart = now;
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        addActive();
        segmentStart = 0;
        flush();
      } else {
        segmentStart = Date.now();
        beginChunk();
      }
    };
    const heartbeat = window.setInterval(() => {
      if (document.hidden) return;
      addActive();
      flush();
      segmentStart = Date.now();
      void updateBook(book.id, { lastOpenedAt: Date.now() });
    }, 60000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(heartbeat);
      if (!document.hidden) addActive();
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, error, bookId, isReflow, isPdf, isComic]);

  // Keep the screen awake while reading, when the reader asked for it.
  useEffect(() => {
    if (!reader.keepAwake || loading || error) return undefined;
    let cancelled = false;
    let sentinel: any = null;
    (async () => {
      try {
        const wakeLock = (navigator as any).wakeLock;
        if (!wakeLock) return;
        const lock = await wakeLock.request('screen');
        if (cancelled) void lock.release?.();
        else sentinel = lock;
      } catch {
        // Browsers may refuse wake locks without a direct user gesture; reading still works.
      }
    })();
    return () => {
      cancelled = true;
      try {
        void sentinel?.release?.();
      } catch {
        // ignore
      }
    };
  }, [reader.keepAwake, loading, error]);

  useEffect(() => {
    const id = window.setInterval(() => setClockNow(Date.now()), 20000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);

  // Android edge-to-edge: tint status/navigation icons for the page theme. When the reader's
  // own chrome is hidden, tuck the system bars away as well for truly distraction-free reading;
  // showing the chrome brings them back. CSS safe-area padding keeps controls out of the bars
  // whenever they are visible, for every format (reflow, PDF, comic).
  useEffect(() => {
    if (!isNativeApp()) return;
    void setSystemBarsStyle(reader.eink ? false : reader.themeId === 'graphite' || reader.themeId === 'black');
  }, [reader.themeId, reader.eink]);

  useEffect(() => {
    if (!isNativeApp()) return;
    void setSystemBarsHidden(!chromeVisible);
  }, [chromeVisible]);

  useEffect(() => {
    if (!isNativeApp()) return undefined;
    return () => {
      void setSystemBarsHidden(false);
      void setSystemBarsStyle(document.documentElement.dataset.theme === 'dark');
    };
  }, []);

  // The search button inside the text-selection toolbar dispatches this event.
  useEffect(() => {
    const onSelectionSearch = (event: Event) => {
      const query = String((event as CustomEvent).detail?.query ?? '');
      setSearchInput(query);
      setCommittedQuery(query);
      setPanel('search');
      window.setTimeout(() => searchInputRef.current?.focus(), 80);
    };
    window.addEventListener('lumen:search', onSelectionSearch);
    return () => window.removeEventListener('lumen:search', onSelectionSearch);
  }, []);

  // Escape closes overlays first, then leaves the reader.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (panel) setPanel(null);
      else if (moreOpen) setMoreOpen(false);
      else if (speedReadOpen) setSpeedReadOpen(false);
      else if (ttsOpen) setTtsOpen(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, moreOpen, speedReadOpen, ttsOpen, onClose]);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const close = () => setMoreOpen(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [moreOpen]);

  const jumpTo = useCallback((percent: number) => {
    const target = clamp(percent, 0, 100);
    percentRef.current = target;
    setCurrentPercent(target);
    jumpNonceRef.current += 1;
    setJumpTarget({ percent: target, nonce: jumpNonceRef.current });
    setPanel(null);
  }, []);

  const goNext = () => viewerRef.current?.next();
  const goPrev = () => viewerRef.current?.prev();

  const onProgressSlider = (value: number) => {
    percentRef.current = value;
    setCurrentPercent(value);
    viewerRef.current?.goToPercent(value);
  };

  const chapterStartPercent = (index: number): number => {
    if (!chapters) return 0;
    const total = chapters.reduce((sum, c) => sum + c.text.length, 0) || 1;
    let before = 0;
    for (let i = 0; i < index; i += 1) before += chapters[i].text.length;
    return (before / total) * 100;
  };

  const chapterLabel = isReflow ? chapters?.[currentChapter]?.title ?? 'Baca' : isPdf ? 'Dokumen PDF' : isComic ? 'Komik' : 'Buku';

  /* ------------------------------ bookmarks ------------------------------ */

  const currentTextSnippet = (): string => {
    if (isReflow && chapters?.[currentChapter]) {
      const text = chapters[currentChapter].text;
      const at = Math.floor(chapterFracRef.current * text.length);
      return text.slice(at, at + 150).replace(/\s+/g, ' ').trim();
    }
    return '';
  };

  const addBookmark = async () => {
    let label = chapterLabel;
    let excerpt = '';
    if (isReflow) {
      excerpt = currentTextSnippet();
      label = chapters?.[currentChapter]?.title ?? `Posisi ${Math.round(currentPercent)}%`;
    } else if (isPdf || isComic) {
      const pages = Math.max(1, totalPages);
      const page = clamp(Math.round((currentPercent / 100) * (pages - 1)) + 1, 1, pages);
      label = `Halaman ${page}`;
      excerpt = `Halaman ${page} dari ${pages}`;
    }
    const duplicate = bookmarks.find((b) => Math.abs(b.percent - currentPercent) < (isReflow ? 0.6 : 1.2));
    if (duplicate) {
      notify('Penanda sudah ada di posisi ini.');
      return;
    }
    const annotation: Annotation = {
      id: uid('bm'),
      bookId,
      type: 'bookmark',
      chapterIndex: isReflow ? currentChapter : Math.max(0, Math.round((currentPercent / 100) * Math.max(0, totalPages - 1))),
      excerpt: excerpt.slice(0, 220),
      label,
      chapterTitle: chapterLabel,
      percent: Math.round(currentPercent * 10) / 10,
      createdAt: Date.now(),
    };
    await addAnnotation(annotation);
    notify(`Penanda ditambahkan: ${label}.`, 'success');
  };

  /* ------------------------------- search -------------------------------- */

  const searchResult = useMemo((): { results: SearchResult[]; error?: string; truncated?: boolean } => {
    if (!chapters || !committedQuery) return { results: [] };
    let pattern = searchRegex ? committedQuery : escapeRegExp(committedQuery);
    if (searchWhole) pattern = `\\b(?:${pattern})\\b`;
    let regex: RegExp;
    try {
      regex = new RegExp(pattern, searchCase ? 'g' : 'gi');
    } catch {
      return { results: [], error: 'Ekspresi reguler tidak valid. Periksa tanda kurung dan simbolnya.' };
    }
    const results: SearchResult[] = [];
    let truncated = false;
    chapters.forEach((chapter, chapterIndex) => {
      const text = chapter.text;
      let match: RegExpExecArray | null;
      let iterations = 0;
      while ((match = regex.exec(text)) !== null) {
        iterations += 1;
        if (match[0].length === 0) {
          regex.lastIndex += 1;
          continue;
        }
        if (results.length >= 250) {
          truncated = true;
          break;
        }
        const start = match.index;
        const end = start + match[0].length;
        results.push({
          chapterIndex,
          start,
          end,
          before: text.slice(Math.max(0, start - 42), start).replace(/\s+/g, ' '),
          match: text.slice(start, end).replace(/\s+/g, ' '),
          after: text.slice(end, end + 74).replace(/\s+/g, ' '),
        });
        if (iterations > 5000) break;
      }
      regex.lastIndex = 0;
    });
    return { results, truncated };
  }, [chapters, committedQuery, searchCase, searchWhole, searchRegex]);

  const runSearch = (query = searchInput) => {
    setCommittedQuery(query.trim());
  };

  /* ---------------------------- toolbar actions --------------------------- */

  const openSearch = () => {
    if (!isReflow) {
      notify('Pencarian teks tersedia untuk buku teks, EPUB, dokumen, dan Markdown.', 'info');
      return;
    }
    setMoreOpen(false);
    setPanel(panel === 'search' ? null : 'search');
    if (panel !== 'search') window.setTimeout(() => searchInputRef.current?.focus(), 80);
  };

  const openTts = () => {
    if (!isReflow) {
      notify('Pembacaan suara tersedia untuk buku reflowable (EPUB, teks, Markdown, dan dokumen).', 'info');
      return;
    }
    setMoreOpen(false);
    setPanel(null);
    setTtsStartChapter(currentChapter);
    setTtsOpen(true);
  };

  const openSpeedRead = () => {
    if (!isReflow) {
      notify('Speed read tersedia untuk buku reflowable.', 'info');
      return;
    }
    setMoreOpen(false);
    setSpeedStartChapter(currentChapter);
    setSpeedReadOpen(true);
  };

  const toggleFullscreen = async () => {
    setMoreOpen(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify('Browser menolak mode layar penuh saat ini.', 'info');
    }
  };

  /* ------------------------------ rendering ------------------------------ */

  const pagesCount = totalPages || book?.totalPages || 0;
  const pageForDisplay = pagesCount > 1 ? clamp(Math.round((currentPercent / 100) * (pagesCount - 1)) + 1, 1, pagesCount) : 1;
  const remainingMinutes = book?.totalWords
    ? Math.max(1, ((1 - currentPercent / 100) * book.totalWords) / 230)
    : pagesCount > 0
      ? Math.max(1, (pagesCount - pageForDisplay + 1) * 1.25)
      : 0;
  const progressLabel = pagesCount > 0 && !isReflow ? `Halaman ${pageForDisplay} dari ${pagesCount}` : `${Math.round(currentPercent)}% selesai`;
  const clockText = new Date(clockNow).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  if (loading || error || !book) {
    return (
      <div className="reader reader-loading" style={{ background: theme.bg, color: theme.fg }}>
        <div className="reader-loading-inner">
          {error ? (
            <>
              <span className="reader-loading-mark">!</span>
              <h2>Buku belum bisa dibuka</h2>
              <p>{error}</p>
              <button className="btn btn-primary" onClick={onClose}>Kembali ke rak</button>
            </>
          ) : (
            <>
              <span className="loading-orb"><i /><i /><i /></span>
              <h2>Membuka halaman…</h2>
              <p>{book?.title ?? 'Menyiapkan buku'}</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const rootStyle = {
    background: theme.bg,
    color: theme.fg,
    ['--r-bg' as string]: theme.bg,
    ['--r-fg' as string]: theme.fg,
    ['--r-muted' as string]: theme.muted,
    ['--r-surface' as string]: theme.surface,
    ['--r-line' as string]: theme.line,
    ['--r-accent' as string]: theme.accent,
    ['--r-selection' as string]: theme.selection,
  } as React.CSSProperties;

  const canSearch = isReflow;
  const canTts = isReflow;

  return (
    <div className={cn('reader', reader.eink && 'reader-eink', !chromeVisible && 'chrome-hidden', panel && 'has-panel', ttsOpen && 'has-tts')} style={rootStyle} data-reader-theme={reader.themeId}>
      <div className={cn('reader-stage', !chromeVisible && 'chrome-off')}>
        {isReflow && chapters && (
          <ReflowReader
            ref={viewerRef}
            book={book}
            chapters={chapters}
            initialPercent={startPercent}
            jumpTarget={jumpTarget}
            autoScroll={autoScroll}
            onAutoScrollChange={setAutoScroll}
            onProgress={handleProgress}
            onTurn={handleTurn}
            onToggleChrome={() => setChromeVisible((v) => !v)}
            inputBlocked={inputBlocked}
            notify={notify}
          />
        )}
        {isPdf && file?.pdfData && (
          <PdfReader
            ref={viewerRef}
            book={book}
            pdfData={file.pdfData}
            initialPercent={startPercent}
            jumpTarget={jumpTarget}
            inputBlocked={inputBlocked}
            onProgress={handleProgress}
            onTurn={handleTurn}
            onToggleChrome={() => setChromeVisible((v) => !v)}
            onOutlineChange={setPdfOutline}
            onPageCountChange={(count) => { if (count) setTotalPages(count); }}
            notify={notify}
          />
        )}
        {isComic && file?.comicPages && (
          <ComicReader
            ref={viewerRef}
            book={book}
            pages={file.comicPages}
            initialPercent={startPercent}
            jumpTarget={jumpTarget}
            inputBlocked={inputBlocked}
            onProgress={handleProgress}
            onTurn={handleTurn}
            onToggleChrome={() => setChromeVisible((v) => !v)}
            onPageCountChange={(count) => { if (count) setTotalPages(count); }}
            notify={notify}
          />
        )}
        {!isReflow && !isPdf && !isComic && (
          <div className="reader-unsupported"><h2>Format ini belum bisa ditampilkan</h2><p>Berkas tersimpan di rak, tetapi mesin tampilannya tidak tersedia.</p></div>
        )}

        {/* Warmth and brightness are separate layers so the page stays legible in every theme. */}
        {reader.brightness < 100 && <div className="reader-light-filter" style={{ background: `rgba(0,0,0,${(100 - reader.brightness) / 180})` }} aria-hidden="true" />}
        {reader.warm > 0 && <div className="reader-warm-filter" style={{ background: `rgba(245,165,65,${reader.warm / 100})` }} aria-hidden="true" />}
      </div>

      <header className="reader-top">
        <button className="reader-round-btn" onClick={onClose} aria-label="Tutup buku" title="Kembali ke rak"><ArrowLeft size={20} /></button>
        <div className="reader-title-block">
          <strong>{book.title}</strong>
          <span>{chapterLabel}</span>
        </div>
        <div className="reader-top-actions">
          <button className="reader-tool" onClick={() => { setMoreOpen(false); setPanel(panel === 'toc' ? null : 'toc'); }} title="Daftar isi" aria-label="Daftar isi"><List size={19} /><span>Isi</span></button>
          <button className={cn('reader-tool', panel === 'search' && 'is-active', !canSearch && 'is-muted')} onClick={openSearch} title="Cari dalam buku" aria-label="Cari dalam buku"><Search size={19} /><span>Cari</span></button>
          <button className={cn('reader-tool', ttsOpen && 'is-active', !canTts && 'is-muted')} onClick={openTts} title="Bacakan buku" aria-label="Bacakan buku"><Volume2 size={19} /><span>Suara</span></button>
          <button className="reader-tool hide-mobile" onClick={() => { void addBookmark(); }} title="Tambah penanda" aria-label="Tambah penanda"><BookmarkPlus size={19} /><span>Penanda</span></button>
          <button className={cn('reader-tool hide-mobile', panel === 'marks' && 'is-active')} onClick={() => { setMoreOpen(false); setPanel(panel === 'marks' ? null : 'marks'); }} title="Penanda & catatan" aria-label="Penanda dan catatan"><Bookmark size={19} /><span>Markah</span></button>
          <button className={cn('reader-tool', panel === 'display' && 'is-active')} onClick={() => { setMoreOpen(false); setPanel(panel === 'display' ? null : 'display'); }} title="Tampilan & tata letak" aria-label="Tampilan dan tata letak"><Type size={19} /><span>Tampilan</span></button>
          <div className="reader-more-wrap">
            <button className="reader-round-btn small" onClick={(e) => { e.stopPropagation(); setMoreOpen((v) => !v); }} aria-label="Menu lainnya" title="Lainnya"><MoreHorizontal size={20} /></button>
            {moreOpen && (
              <div className="reader-more-menu" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => void addBookmark()}><BookmarkPlus size={16} /> Tambah penanda di sini</button>
                {isReflow && <button onClick={() => { setMoreOpen(false); setPanel(panel === 'display' ? null : 'display'); }}><Type size={16} /> Tampilan & tata letak</button>}
                {isReflow && <button onClick={() => { setAutoScroll((v) => !v); setMoreOpen(false); setChromeVisible(true); }}><Play size={16} /> {autoScroll ? 'Hentikan gulir otomatis' : 'Mulai gulir otomatis'}</button>}
                {isReflow && <button onClick={openSpeedRead}><Play size={16} /> Speed read (satu kata)</button>}
                <button onClick={() => { setChromeVisible(false); setMoreOpen(false); }}><Minimize2 size={16} /> Sembunyikan bilah</button>
                <button onClick={() => void toggleFullscreen()}>{isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />} {isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}</button>
              </div>
            )}
          </div>
        </div>
      </header>

      {panel && <div className="reader-sheet-backdrop" onClick={() => setPanel(null)} />}

      {panel === 'toc' && (
        <aside className="reader-sheet" aria-label="Daftar isi">
          <div className="reader-sheet-head"><div><span className="eyebrow">NAVIGASI BUKU</span><h2>Daftar Isi</h2></div><button className="icon-btn" onClick={() => setPanel(null)} aria-label="Tutup daftar isi"><X size={18} /></button></div>
          <div className="reader-sheet-body">
            {isReflow && chapters && (
              <div className="toc-list">
                {chapters.map((c, i) => (
                  <button key={c.id} className={cn('toc-row', i === currentChapter && 'is-current')} onClick={() => jumpTo(chapterStartPercent(i))}>
                    <span className="toc-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="toc-name"><strong>{c.title}</strong><small>{Math.round((c.text.length / Math.max(1, book.totalChars)) * 100)}% buku</small></span>
                    {i === currentChapter && <span className="toc-current-dot" />}
                  </button>
                ))}
              </div>
            )}
            {isPdf && (
              pdfOutline.length ? (
                <div className="toc-list pdf-outline">
                  {pdfOutline.map((item, i) => (
                    <button key={`${item.page}-${i}`} className="toc-row pdf-toc-row" style={{ paddingLeft: 16 + item.level * 18 }} onClick={() => jumpTo(pagesCount > 1 ? ((item.page - 1) / (pagesCount - 1)) * 100 : 100)}>
                      <span className="toc-name"><strong>{item.title}</strong><small>Halaman {item.page}</small></span>
                    </button>
                  ))}
                </div>
              ) : <div className="sheet-empty"><List size={28} strokeWidth={1.4} /><p>PDF ini tidak menyertakan daftar isi. Gunakan bilah kemajuan atau tombol halaman di bawah untuk berpindah halaman.</p></div>
            )}
            {isComic && (
              <div className="comic-toc-grid">
                {Array.from({ length: pagesCount }, (_, i) => (
                  <button key={i} className={cn('comic-toc-page', pageForDisplay === i + 1 && 'is-current')} onClick={() => jumpTo(pagesCount > 1 ? (i / (pagesCount - 1)) * 100 : 100)}>{i + 1}</button>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {panel === 'search' && (
        <aside className="reader-sheet search-sheet" aria-label="Cari dalam buku">
          <div className="reader-sheet-head"><div><span className="eyebrow">TEMUKAN DALAM BUKU</span><h2>Cari Teks</h2></div><button className="icon-btn" onClick={() => setPanel(null)} aria-label="Tutup pencarian"><X size={18} /></button></div>
          <div className="reader-sheet-body search-body">
            {!canSearch ? <div className="sheet-empty"><Search size={28} strokeWidth={1.4} /><p>Pencarian teks tersedia untuk buku reflowable.</p></div> : (
              <>
                <form className="reader-search-form" onSubmit={(e) => { e.preventDefault(); runSearch(); }}>
                  <Search size={17} />
                  <input ref={searchInputRef} value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Kata, frasa, atau regex…" aria-label="Kata yang dicari" autoFocus />
                  <button type="submit" className="btn btn-primary btn-sm">Cari</button>
                </form>
                <div className="search-options">
                  <label><input type="checkbox" checked={searchCase} onChange={(e) => setSearchCase(e.target.checked)} /> Peka huruf besar/kecil</label>
                  <label><input type="checkbox" checked={searchWhole} onChange={(e) => setSearchWhole(e.target.checked)} /> Kata utuh</label>
                  <label><input type="checkbox" checked={searchRegex} onChange={(e) => setSearchRegex(e.target.checked)} /> Regex</label>
                </div>
                {searchResult.error && <p className="search-error">{searchResult.error}</p>}
                {committedQuery && !searchResult.error && (
                  <p className="search-summary">{searchResult.results.length === 0 ? `Tidak ada hasil untuk “${committedQuery}”.` : `${searchResult.results.length}${searchResult.truncated ? '+' : ''} hasil untuk “${committedQuery}”.`}</p>
                )}
                <div className="search-results">
                  {searchResult.results.map((r, i) => (
                    <button key={i} className="search-result" onClick={() => jumpTo(chapterStartPercent(r.chapterIndex) + (r.start / Math.max(1, chapters?.[r.chapterIndex]?.text.length ?? 1)) * (chapters ? (chapters[r.chapterIndex].text.length / Math.max(1, book.totalChars)) * 100 : 0))}>
                      <span className="search-result-chapter">{chapters?.[r.chapterIndex]?.title} <small>· {Math.round((r.start / Math.max(1, chapters?.[r.chapterIndex]?.text.length ?? 1)) * 100)}% bagian</small></span>
                      <span className="search-result-snippet">…{r.before}<mark>{r.match}</mark>{r.after}…</span>
                    </button>
                  ))}
                  {searchResult.truncated && <p className="search-truncated">Hanya 250 hasil pertama yang ditampilkan. Persempit kata kunci untuk hasil yang lebih tepat.</p>}
                </div>
              </>
            )}
          </div>
        </aside>
      )}

      {panel === 'marks' && (
        <aside className="reader-sheet" aria-label="Penanda dan catatan">
          <div className="reader-sheet-head"><div><span className="eyebrow">JEJAK DALAM BUKU INI</span><h2>Penanda & Catatan</h2></div><button className="icon-btn" onClick={() => setPanel(null)} aria-label="Tutup penanda"><X size={18} /></button></div>
          <div className="reader-sheet-body">
            <div className="marks-tabs">
              <button className={cn(marksTab === 'bookmarks' && 'is-active')} onClick={() => setMarksTab('bookmarks')}>Penanda <span>{bookmarks.length}</span></button>
              <button className={cn(marksTab === 'notes' && 'is-active')} onClick={() => setMarksTab('notes')}>Markah & catatan <span>{notes.length}</span></button>
            </div>
            <button className="btn btn-ghost btn-sm marks-add-btn" onClick={() => void addBookmark()}><BookmarkPlus size={15} /> Tambah penanda di posisi ini</button>
            {marksTab === 'bookmarks' && (
              bookmarks.length === 0 ? <div className="sheet-empty"><Bookmark size={28} strokeWidth={1.4} /><p>Belum ada penanda. Tekan tombol di atas saat berada di halaman atau bagian yang ingin kamu ingat.</p></div> : (
                <div className="marks-list">
                  {bookmarks.map((b) => (
                    <div className="mark-row" key={b.id}>
                      <button className="mark-row-main" onClick={() => jumpTo(b.percent)}><span className="mark-ribbon"><Bookmark size={14} fill="currentColor" /></span><span><strong>{b.label || b.chapterTitle || 'Penanda'}</strong><small>{b.excerpt || `${b.percent}% dari buku`} · {b.percent}%</small></span></button>
                      <button className="icon-btn tiny danger-hover" onClick={() => void removeAnnotation(b.id)} aria-label="Hapus penanda"><Trash2 size={15} /></button>
                    </div>
                  ))}
                </div>
              )
            )}
            {marksTab === 'notes' && (
              notes.length === 0 ? <div className="sheet-empty"><Bookmark size={28} strokeWidth={1.4} /><p>Belum ada markah atau catatan. Blok teks di halaman buku untuk menandai kalimat dan menuliskan pikiranmu.</p></div> : (
                <div className="marks-list">
                  {notes.map((a) => (
                    <div className="mark-row note-mark-row" key={a.id}>
                      <button className="mark-row-main" onClick={() => jumpTo(a.percent)}>
                        <span className="mark-color-dot" style={{ background: HIGHLIGHT_COLORS.find((c) => c.id === a.color)?.css ?? HIGHLIGHT_COLORS[0].css }} />
                        <span><small className="mark-kind">{a.type === 'note' ? 'CATATAN' : 'MARKAH'} · {a.chapterTitle ?? `Bagian ${a.chapterIndex + 1}`}</small><strong className="mark-excerpt">“{a.excerpt.slice(0, 180)}{a.excerpt.length > 180 ? '…' : ''}”</strong>{a.note && <em>{a.note}</em>}</span>
                      </button>
                      <button className="icon-btn tiny danger-hover" onClick={() => void removeAnnotation(a.id)} aria-label="Hapus markah atau catatan"><Trash2 size={15} /></button>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        </aside>
      )}

      {panel === 'display' && (
        <aside className="reader-sheet display-sheet" aria-label="Tampilan dan tata letak">
          <div className="reader-sheet-head"><div><span className="eyebrow">RUPA HALAMAN</span><h2>Tampilan</h2></div><button className="icon-btn" onClick={() => setPanel(null)} aria-label="Tutup pengaturan tampilan"><X size={18} /></button></div>
          <div className="reader-sheet-body display-body">
            <div className="display-section">
              <span className="display-label">Tema halaman</span>
              <div className="display-theme-row">
                {QUICK_THEME_IDS.map((id) => {
                  const t = READER_THEMES[id];
                  return <button key={id} className={cn('display-theme', reader.themeId === id && 'is-active')} style={{ background: t.bg, color: t.fg, borderColor: t.line }} onClick={() => updateSettings({ reader: { themeId: id } })} title={t.name}><span>Aa</span><small>{t.name}</small></button>;
                })}
              </div>
            </div>
            <div className="display-section">
              <span className="display-label">Huruf & ukuran</span>
              <div className="display-font-row">
                <select value={reader.fontId} onChange={(e) => updateSettings({ reader: { fontId: e.target.value as any } })} aria-label="Jenis huruf">
                  <option value="newsreader">Newsreader</option>
                  <option value="manrope">Manrope</option>
                  <option value="georgia">Georgia</option>
                  <option value="times">Times</option>
                  <option value="mono">Mono</option>
                </select>
                <div className="font-step"><button onClick={() => updateSettings({ reader: { fontSize: clamp(reader.fontSize - 1, 14, 34) } })} aria-label="Perkecil huruf">−</button><strong>{reader.fontSize}px</strong><button onClick={() => updateSettings({ reader: { fontSize: clamp(reader.fontSize + 1, 14, 34) } })} aria-label="Perbesar huruf">+</button></div>
              </div>
              <div className="font-preview" style={{ fontFamily: FONT_STACKS[reader.fontId], fontWeight: reader.bold ? 600 : 400, fontStyle: reader.italic ? 'italic' : 'normal' }}>“Membaca adalah percakapan panjang antara dua kesunyian.”</div>
              <div className="display-inline-btns">
                <button className={cn(reader.bold && 'is-on')} onClick={() => updateSettings({ reader: { bold: !reader.bold } })}><strong>B</strong> Tebal</button>
                <button className={cn(reader.italic && 'is-on')} onClick={() => updateSettings({ reader: { italic: !reader.italic } })}><em>I</em> Miring</button>
              </div>
            </div>
            <div className="display-section">
              <ReaderRange label="Ukuran huruf" value={reader.fontSize} min={14} max={34} step={1} unit=" px" onChange={(v) => updateSettings({ reader: { fontSize: v } })} />
              <ReaderRange label="Tinggi baris" value={reader.lineHeight} min={1.3} max={2.2} step={0.05} onChange={(v) => updateSettings({ reader: { lineHeight: v } })} />
              <ReaderRange label="Jarak paragraf" value={reader.paragraphSpacing} min={0.3} max={2} step={0.05} onChange={(v) => updateSettings({ reader: { paragraphSpacing: v } })} />
              {isReflow && <ReaderRange label="Margin kiri & kanan" value={reader.margin} min={24} max={160} step={4} unit=" px" onChange={(v) => updateSettings({ reader: { margin: v } })} />}
            </div>
            {isReflow && (
              <div className="display-section">
                <span className="display-label">Tata letak halaman</span>
                <div className="segmented wide">
                  <button className={cn(reader.pageMode === 'pages' && 'is-active')} onClick={() => updateSettings({ reader: { pageMode: 'pages' } })}>Halaman</button>
                  <button className={cn(reader.pageMode === 'scroll' && 'is-active')} onClick={() => updateSettings({ reader: { pageMode: 'scroll' } })}>Gulir</button>
                </div>
                <div className="segmented wide three">
                  {(['left', 'justify', 'center'] as const).map((a) => <button key={a} className={cn(reader.alignment === a && 'is-active')} onClick={() => updateSettings({ reader: { alignment: a } })}>{a === 'left' ? 'Kiri' : a === 'justify' ? 'Rata' : 'Tengah'}</button>)}
                </div>
                <div className="display-checks-grid">
                  {switchText(reader.dualPage, (v) => updateSettings({ reader: { dualPage: v } }), 'Dua halaman')}
                  {switchText(reader.animatePages, (v) => updateSettings({ reader: { animatePages: v } }), 'Animasi halaman')}
                  {switchText(reader.hyphenation, (v) => updateSettings({ reader: { hyphenation: v } }), 'Pemenggalan kata')}
                  {switchText(reader.publisherStyles, (v) => updateSettings({ reader: { publisherStyles: v } }), 'Gaya penerbit')}
                  {switchText(reader.ruler, (v) => updateSettings({ reader: { ruler: v } }), 'Penggaris baca')}
                  {switchText(reader.eink, (v) => updateSettings({ reader: { eink: v } }), 'Mode E-Ink')}
                </div>
                {reader.ruler && <ReaderRange label="Kepekatan penggaris" value={Math.round(reader.rulerOpacity * 100)} min={8} max={48} step={2} unit="%" onChange={(v) => updateSettings({ reader: { rulerOpacity: v / 100 } })} />}
              </div>
            )}
            <div className="display-section">
              <span className="display-label">Cahaya & kenyamanan</span>
              <ReaderRange label="Kecerahan" value={reader.brightness} min={60} max={100} step={2} unit="%" onChange={(v) => updateSettings({ reader: { brightness: v } })} />
              <ReaderRange label="Filter cahaya hangat" value={reader.warm} min={0} max={50} step={2} unit="%" onChange={(v) => updateSettings({ reader: { warm: v } })} />
              {isReflow && <ReaderRange label="Kecepatan gulir otomatis" value={reader.autoScrollSpeed} min={10} max={160} step={2} unit=" px/dtk" onChange={(v) => updateSettings({ reader: { autoScrollSpeed: v } })} />}
              {isReflow && <div className="display-auto-row"><button className={cn('btn btn-sm', autoScroll ? 'btn-primary' : 'btn-ghost')} onClick={() => { setAutoScroll((v) => !v); setChromeVisible(true); }}>{autoScroll ? <Pause size={15} /> : <Play size={15} />} {autoScroll ? 'Jeda gulir otomatis' : 'Mulai gulir otomatis'}</button><small>Kecepatan bisa diubah selama berjalan.</small></div>}
              {switchText(reader.keepAwake, (v) => updateSettings({ reader: { keepAwake: v } }), 'Jaga layar tetap menyala')}
            </div>
            <div className="display-section">
              <span className="display-label">Bilah status mini</span>
              <div className="display-checks-grid">
                {switchText(reader.statusBar, (v) => updateSettings({ reader: { statusBar: v } }), 'Tampilkan status')}
                {switchText(reader.showChapter, (v) => updateSettings({ reader: { showChapter: v } }), 'Nama bagian')}
                {switchText(reader.showRemaining, (v) => updateSettings({ reader: { showRemaining: v } }), 'Perkiraan sisa waktu')}
                {switchText(reader.showClock, (v) => updateSettings({ reader: { showClock: v } }), 'Jam sekarang')}
              </div>
            </div>
          </div>
        </aside>
      )}

      <footer className={cn('reader-bottom', !chromeVisible && 'is-hidden')}>
        {reader.statusBar && (
          <div className="reader-statusline">
            {reader.showChapter && <span className="status-chapter">{chapterLabel}</span>}
            <span className="status-progress">{progressLabel}</span>
            {reader.showRemaining && <span className="status-remaining"><Clock size={12} /> Sisa ± {formatMinutes(remainingMinutes)}</span>}
            {reader.showClock && <span className="status-clock">{clockText}</span>}
          </div>
        )}
        <div className="reader-bottom-bar">
          <button className="reader-page-btn" onClick={goPrev} aria-label="Halaman sebelumnya"><ChevronLeft size={21} /></button>
          <div className="reader-progress-wrap">
            <input type="range" min={0} max={100} step={0.1} value={Math.round(currentPercent * 10) / 10} onChange={(e) => onProgressSlider(Number(e.target.value))} aria-label="Kemajuan membaca" style={{ ['--progress' as string]: `${clamp(currentPercent, 0, 100)}%` }} />
            <div className="reader-progress-meta"><span>{Math.round(currentPercent)}%</span>{pagesCount > 0 && !isReflow && <span>Hlm {pageForDisplay} / {pagesCount}</span>}</div>
          </div>
          <button className="reader-page-btn" onClick={goNext} aria-label="Halaman berikutnya"><ChevronRight size={21} /></button>
        </div>
      </footer>

      {ttsOpen && isReflow && chapters && (
        <TtsPanel
          chapters={chapters}
          startChapter={ttsStartChapter}
          tts={settings.tts}
          onUpdateTts={(patch) => updateSettings({ tts: patch })}
          onClose={() => setTtsOpen(false)}
          notify={notify}
        />
      )}

      {speedReadOpen && isReflow && chapters && (
        <SpeedReadOverlay
          chapters={chapters}
          startChapter={speedStartChapter}
          wpm={reader.wpm}
          onWpm={(wpm) => updateSettings({ reader: { wpm } })}
          onClose={() => setSpeedReadOpen(false)}
        />
      )}
    </div>
  );
}

function SpeedReadOverlay({ chapters, startChapter, wpm, onWpm, onClose }: { chapters: NonNullable<BookContent['chapters']>; startChapter: number; wpm: number; onWpm: (wpm: number) => void; onClose: () => void }) {
  const words = useMemo(() => {
    const text = chapters.slice(startChapter).map((c) => c.text).join(' ');
    return text.match(/\S+/g) ?? [];
  }, [chapters, startChapter]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [focus, setFocus] = useState(true);

  useEffect(() => {
    if (!playing || words.length === 0) return undefined;
    const ms = Math.max(50, 60000 / Math.max(60, wpm));
    const timer = window.setTimeout(() => {
      setIndex((i) => {
        if (i + 1 >= words.length) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, ms);
    return () => window.clearTimeout(timer);
  }, [playing, index, wpm, words.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setPlaying((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const word = words[index] ?? '';
  const pivot = Math.max(1, Math.floor(word.length * 0.32));
  const pct = words.length ? ((index + 1) / words.length) * 100 : 0;
  return (
    <div className="speedread-overlay" role="dialog" aria-label="Speed read">
      <div className="speedread-top"><span className="eyebrow">SPEED READ · {startChapter + 1 >= 1 ? 'SATU KATA SEKALIGUS' : ''}</span><button className="icon-btn" onClick={onClose} aria-label="Tutup speed read"><X size={19} /></button></div>
      <div className="speedread-stage" onClick={() => setPlaying((v) => !v)}>
        <div className="speedread-pivot" />
        <div className="speedread-word" aria-live="off"><strong>{word}</strong></div>
      </div>
      <div className="speedread-progress"><span style={{ width: `${pct}%` }} /></div>
      <div className="speedread-controls">
        <button className="speedread-round" onClick={() => setIndex(0)} aria-label="Ulang dari awal"><RotateCcw size={18} /></button>
        <button className="speedread-play" onClick={() => { if (index + 1 >= words.length) setIndex(0); setPlaying((v) => !v); }} aria-label={playing ? 'Jeda' : 'Putar'}>{playing ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" style={{ marginLeft: 3 }} />}</button>
        <button className={cn('speedread-round', focus && 'is-on')} onClick={() => setFocus((v) => !v)} aria-label="Sorot kata" title="Mode fokus">◎</button>
      </div>
      <div className="speedread-bottom">
        <span>{index + 1} / {words.length} kata</span>
        <label><span>Kecepatan <strong>{wpm} kpm</strong></span><input type="range" min={100} max={800} step={10} value={wpm} onChange={(e) => onWpm(Number(e.target.value))} /></label>
        <small>Tekan Spasi untuk jeda/lanjut. Mulai dari bagian {startChapter + 1}.</small>
      </div>
    </div>
  );
}
