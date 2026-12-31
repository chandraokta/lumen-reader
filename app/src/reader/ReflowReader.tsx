import {
  useCallback,
  useEffect,
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react';
import { BookmarkPlus, Copy, Highlighter, Languages, Plus, Search, StickyNote, X } from 'lucide-react';
import type { Annotation, Book, Chapter } from '../types';
import { useLibrary } from '../data/store';
import { FONT_STACKS, HIGHLIGHT_COLORS, READER_THEMES } from '../lib/readerThemes';
import { clamp, cn, isNativeApp, uid } from '../lib/utils';

interface SelectionInfo {
  chapterIndex: number;
  startOffset: number;
  endOffset: number;
  text: string;
  x: number;
  y: number;
}

interface DictEntry {
  word: string;
  phonetic?: string;
  meanings: Array<{ partOfSpeech: string; definitions: Array<{ definition: string; example?: string }> }>;
}

interface DictState {
  word: string;
  loading: boolean;
  entries?: DictEntry[];
  extract?: string;
  error?: string;
  source?: string;
}

interface Props {
  book: Book;
  chapters: Chapter[];
  initialPercent: number;
  jumpTarget: { percent: number; nonce: number } | null;
  autoScroll: boolean;
  onAutoScrollChange: (value: boolean) => void;
  onProgress: (percent: number, chapterIndex: number, fraction: number) => void;
  onTurn: () => void;
  onToggleChrome: () => void;
  inputBlocked: boolean;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const HIGHLIGHT_NAMES = ['amber', 'leaf', 'rose', 'sky', 'violet'];

export interface ReaderHandle {
  next: () => void;
  prev: () => void;
  goToPercent: (percent: number) => void;
}

function textOffsetAtPoint(root: HTMLElement, container: Node, offset: number): number | null {
  if (!root.contains(container)) return null;
  try {
    const range = document.createRange();
    range.selectNodeContents(root);
    range.setEnd(container, offset);
    return range.toString().length;
  } catch {
    return null;
  }
}

function rangeForOffsets(root: HTMLElement, start: number, end: number): Range | null {
  if (end <= start) return null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let acc = 0;
  let startNode: Text | null = null;
  let endNode: Text | null = null;
  let startOffset = 0;
  let endOffset = 0;
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node as Text;
    const len = text.data.length;
    if (!startNode && start >= acc && start <= acc + len) {
      startNode = text;
      startOffset = start - acc;
    }
    if (startNode && end >= acc && end <= acc + len) {
      endNode = text;
      endOffset = end - acc;
      break;
    }
    acc += len;
  }
  if (!startNode || !endNode) return null;
  try {
    const range = document.createRange();
    range.setStart(startNode, clamp(startOffset, 0, startNode.data.length));
    range.setEnd(endNode, clamp(endOffset, 0, endNode.data.length));
    return range;
  } catch {
    return null;
  }
}

function chapterAtFraction(chapters: Chapter[], fraction: number): { chapterIndex: number; chapterFrac: number } {
  const cumulative: number[] = [];
  let total = 0;
  for (const c of chapters) {
    cumulative.push(total);
    total += c.text.length;
  }
  if (total === 0) return { chapterIndex: 0, chapterFrac: 0 };
  const point = clamp(fraction, 0, 1) * total;
  let idx = 0;
  for (let i = 0; i < chapters.length; i += 1) {
    if (point >= cumulative[i]) idx = i;
    else break;
  }
  return { chapterIndex: idx, chapterFrac: clamp((point - cumulative[idx]) / Math.max(1, chapters[idx].text.length), 0, 1) };
}

export const ReflowReader = forwardRef<ReaderHandle, Props>(function ReflowReader({
  book,
  chapters,
  initialPercent,
  jumpTarget,
  autoScroll,
  onAutoScrollChange,
  onProgress,
  onTurn,
  onToggleChrome,
  inputBlocked,
  notify,
}: Props, ref) {
  const { settings, annotations, addAnnotation, removeAnnotation, updateSettings } = useLibrary();
  const reader = settings.reader;
  const mode = reader.pageMode;
  const theme = READER_THEMES[reader.themeId];
  const rootRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const targetPercentRef = useRef(clamp(initialPercent, 0, 100));
  const lastReportedRef = useRef(-1);
  const selectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1280);
  const [layout, setLayout] = useState({ w: 0, h: 0 });
  const [totalPages, setTotalPages] = useState(1);
  const [pageIndex, setPageIndex] = useState(0);
  const [selectionInfo, setSelectionInfo] = useState<SelectionInfo | null>(null);
  const [noteDraft, setNoteDraft] = useState<{ info: SelectionInfo; text: string } | null>(null);
  const [dictState, setDictState] = useState<DictState | null>(null);
  const [rulerY, setRulerY] = useState(43);

  const bookAnnotations = useMemo(() => annotations.filter((a) => a.bookId === book.id), [annotations, book.id]);
  const prefix = useMemo(() => {
    const arr: number[] = [];
    let total = 0;
    for (const c of chapters) {
      arr.push(total);
      total += c.text.length;
    }
    return { arr, total };
  }, [chapters]);

  const gap = layout.w >= 1000 ? 64 : 44;
  const spread = mode === 'pages' && reader.dualPage && layout.w >= 920;
  const step = spread ? 2 : 1;
  const colW = spread ? Math.floor((layout.w - gap) / 2) : layout.w;
  const edge = windowWidth < 700 ? 22 : windowWidth < 1100 ? Math.min(reader.margin, 56) : reader.margin;
  const topPad = windowWidth < 700 ? 68 : 78;
  const bottomPad = windowWidth < 700 ? 62 : 58;

  const percentForTextPoint = useCallback((chapterIndex: number, charOffset: number): number => {
    if (prefix.total === 0) return 0;
    const within = clamp(charOffset / Math.max(1, chapters[chapterIndex]?.text.length ?? 1), 0, 1);
    const local = prefix.arr[chapterIndex] + within * (chapters[chapterIndex]?.text.length ?? 0);
    return clamp((local / prefix.total) * 100, 0, 100);
  }, [chapters, prefix]);

  const report = useCallback((percent: number, fraction?: number) => {
    const rounded = Math.round(clamp(percent, 0, 100) * 100) / 100;
    if (Math.abs(rounded - lastReportedRef.current) < 0.05 && fraction === undefined) return;
    lastReportedRef.current = rounded;
    const loc = chapterAtFraction(chapters, fraction ?? rounded / 100);
    onProgress(rounded, loc.chapterIndex, loc.chapterFrac);
  }, [chapters, onProgress]);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Observe the actual page canvas. Its size changes with window size and reader margins.
  useLayoutEffect(() => {
    if (mode !== 'pages') return;
    const el = canvasRef.current;
    if (!el) return;
    const read = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      setLayout((prev) => (Math.abs(prev.w - w) > 1 || Math.abs(prev.h - h) > 1 ? { w, h } : prev));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [mode, edge, windowWidth]);

  // Recalculate the number of columns and restore the same reading fraction after any
  // typography or viewport change.
  useLayoutEffect(() => {
    if (mode !== 'pages') return;
    const flow = flowRef.current;
    if (!flow || layout.w <= 0 || layout.h <= 0) return;
    const scrollWidth = flow.scrollWidth;
    const pages = Math.max(1, Math.round((scrollWidth + gap) / (colW + gap)));
    const maxStart = Math.max(0, Math.floor((pages - 1) / step) * step);
    const target = clamp(targetPercentRef.current, 0, 100);
    const index = maxStart > 0 ? clamp(Math.round((target / 100) * (maxStart / step)) * step, 0, maxStart) : 0;
    setTotalPages(pages);
    setPageIndex(index);
    targetPercentRef.current = maxStart > 0 ? (index / maxStart) * 100 : 0;
  }, [mode, layout.w, layout.h, colW, gap, step, reader.fontSize, reader.lineHeight, reader.fontId, reader.bold, reader.italic, reader.paragraphSpacing, reader.margin, reader.alignment, reader.dualPage, reader.publisherStyles, reader.hyphenation, chapters]);

  const maxStart = Math.max(0, Math.floor((totalPages - 1) / step) * step);
  const displayTotal = Math.max(1, Math.floor((totalPages - 1) / step) + 1);
  const displayPage = Math.floor(pageIndex / step) + 1;

  // Report paginated progress whenever the displayed spread changes.
  useEffect(() => {
    if (mode !== 'pages' || layout.w <= 0) return;
    // While the first column measurement is still settling totalPages may be its initial
    // value of 1. Don't mistake that transient state for having reached the end of the book.
    const flow = flowRef.current;
    if (totalPages <= 1 && flow && flow.scrollWidth > colW + gap) return;
    const percent = maxStart > 0 ? (pageIndex / maxStart) * 100 : 0;
    targetPercentRef.current = percent;
    report(percent);
  }, [mode, pageIndex, maxStart, layout.w, totalPages, colW, gap, report]);

  const goToPercent = useCallback((percent: number) => {
    const target = clamp(percent, 0, 100);
    targetPercentRef.current = target;
    if (mode === 'pages') {
      const max = Math.max(0, Math.floor((totalPages - 1) / step) * step);
      const next = max > 0 ? clamp(Math.round((target / 100) * (max / step)) * step, 0, max) : 0;
      setPageIndex(next);
    } else {
      const el = scrollRef.current;
      if (el) {
        const max = el.scrollHeight - el.clientHeight;
        el.scrollTop = (target / 100) * Math.max(0, max);
        setSelectionInfo(null);
        report(target);
      }
    }
  }, [mode, totalPages, step, report]);

  useEffect(() => {
    if (!jumpTarget) return;
    goToPercent(jumpTarget.percent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTarget?.nonce]);

  // Switching layout mode restores the reading fraction in the new mode.
  useEffect(() => {
    setSelectionInfo(null);
    if (mode === 'scroll') {
      const id = requestAnimationFrame(() => {
        const el = scrollRef.current;
        if (!el) return;
        el.scrollTop = (targetPercentRef.current / 100) * Math.max(0, el.scrollHeight - el.clientHeight);
        report(targetPercentRef.current);
      });
      return () => cancelAnimationFrame(id);
    }
    return undefined;
  }, [mode, report]);

  const scrollRaf = useRef(0);
  const handleScroll = useCallback(() => {
    if (mode !== 'scroll') return;
    if (scrollRaf.current) return;
    scrollRaf.current = requestAnimationFrame(() => {
      scrollRaf.current = 0;
      const el = scrollRef.current;
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      const percent = max > 0 ? (el.scrollTop / max) * 100 : 100;
      targetPercentRef.current = percent;
      report(percent);
    });
  }, [mode, report]);

  const goNext = useCallback(() => {
    setSelectionInfo(null);
    if (mode === 'pages') {
      if (pageIndex >= maxStart) return;
      setPageIndex((prev) => Math.min(maxStart, prev + step));
      onTurn();
    } else {
      const el = scrollRef.current;
      if (el) el.scrollBy({ top: el.clientHeight * 0.86, behavior: reader.animatePages ? 'smooth' : 'auto' });
      onTurn();
    }
  }, [mode, pageIndex, maxStart, step, onTurn, reader.animatePages]);

  const goPrev = useCallback(() => {
    setSelectionInfo(null);
    if (mode === 'pages') {
      if (pageIndex <= 0) return;
      setPageIndex((prev) => Math.max(0, prev - step));
      onTurn();
    } else {
      const el = scrollRef.current;
      if (el) el.scrollBy({ top: -el.clientHeight * 0.86, behavior: reader.animatePages ? 'smooth' : 'auto' });
      onTurn();
    }
  }, [mode, pageIndex, step, onTurn, reader.animatePages]);

  useImperativeHandle(ref, () => ({ next: goNext, prev: goPrev, goToPercent }), [goNext, goPrev, goToPercent]);

  // Keyboard arrows, Page Up/Down and Space turn pages when no input or overlay owns focus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (inputBlocked || selectionInfo) return;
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
  }, [goNext, goPrev, inputBlocked, selectionInfo]);

  // Auto-scroll: pixels per second in continuous mode, seconds per page in paged mode.
  useEffect(() => {
    if (!autoScroll) return;
    if (mode === 'scroll') {
      let raf = 0;
      let previous = performance.now();
      let accumulator = 0;
      const tick = (now: number) => {
        const el = scrollRef.current;
        if (el) {
          const dt = Math.min(80, now - previous);
          previous = now;
          accumulator += (reader.autoScrollSpeed * dt) / 1000;
          if (accumulator >= 1) {
            const moved = Math.floor(accumulator);
            accumulator -= moved;
            const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
            if (atEnd) {
              onAutoScrollChange(false);
              return;
            }
            el.scrollTop += moved;
          }
        } else previous = now;
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }
    const seconds = Math.max(4, 120 - reader.autoScrollSpeed * 0.9);
    const id = window.setInterval(() => {
      if (pageIndex >= maxStart) {
        onAutoScrollChange(false);
        return;
      }
      goNext();
    }, seconds * 1000);
    return () => window.clearInterval(id);
  }, [autoScroll, mode, pageIndex, maxStart, reader.autoScrollSpeed, goNext, onAutoScrollChange]);

  /* --------------------------- selection & annotations --------------------------- */

  const captureSelection = useCallback(() => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const root = rootRef.current;
    if (!root || !root.contains(range.commonAncestorContainer)) return;
    const startSection = (range.startContainer.nodeType === 1 ? (range.startContainer as Element) : range.startContainer.parentElement)?.closest('.chapter') as HTMLElement | null;
    const endSection = (range.endContainer.nodeType === 1 ? (range.endContainer as Element) : range.endContainer.parentElement)?.closest('.chapter') as HTMLElement | null;
    if (!startSection || !endSection) return;
    if (startSection !== endSection) {
      notify('Pilih teks dalam satu bagian agar bisa ditandai.', 'info');
      return;
    }
    const body = startSection.querySelector('.chapter-body') as HTMLElement | null;
    if (!body) return;
    if (!body.contains(range.startContainer) || !body.contains(range.endContainer)) return;
    const startOffset = textOffsetAtPoint(body, range.startContainer, range.startOffset);
    const endOffset = textOffsetAtPoint(body, range.endContainer, range.endOffset);
    if (startOffset == null || endOffset == null || endOffset <= startOffset) return;
    const text = selection.toString().replace(/\s+/g, ' ').trim();
    if (!text) return;
    const rect = range.getBoundingClientRect();
    const chapterIndex = Number(startSection.dataset.chapter);
    const x = window.innerWidth < 620 ? window.innerWidth / 2 : clamp(rect.left + rect.width / 2, 200, window.innerWidth - 200);
    const y = rect.bottom + 12;
    setSelectionInfo({ chapterIndex, startOffset, endOffset, text: selection.toString(), x, y });
    setNoteDraft(null);
  }, [notify]);

  const onMouseUp = (event: ReactMouseEvent) => {
    if ((event.target as HTMLElement).closest('.selection-toolbar, .note-composer, .dict-card')) return;
    requestAnimationFrame(captureSelection);
  };

  const onTouchEnd = (_event: ReactTouchEvent) => {
    if (selectionTimerRef.current) clearTimeout(selectionTimerRef.current);
    selectionTimerRef.current = setTimeout(captureSelection, 380);
  };

  const clearSelection = () => {
    window.getSelection()?.removeAllRanges();
    setSelectionInfo(null);
    setNoteDraft(null);
  };

  const addHighlight = async (color: string) => {
    if (!selectionInfo) return;
    const { chapterIndex, startOffset, endOffset, text } = selectionInfo;
    const excerpt = text.replace(/\s+/g, ' ').trim().slice(0, 700);
    const annotation: Annotation = {
      id: uid('hl'),
      bookId: book.id,
      type: 'highlight',
      chapterIndex,
      startOffset,
      endOffset,
      excerpt,
      color,
      chapterTitle: chapters[chapterIndex]?.title,
      percent: Math.round(percentForTextPoint(chapterIndex, startOffset)),
      createdAt: Date.now(),
    };
    await addAnnotation(annotation);
    clearSelection();
    notify('Markah disimpan. Lihat semua di Catatan & Markah.', 'success');
  };

  const saveNote = async () => {
    if (!noteDraft) return;
    const { info, text } = noteDraft;
    const note = text.trim();
    if (!note) {
      notify('Tulis isi catatan terlebih dahulu.', 'error');
      return;
    }
    const annotation: Annotation = {
      id: uid('note'),
      bookId: book.id,
      type: 'note',
      chapterIndex: info.chapterIndex,
      startOffset: info.startOffset,
      endOffset: info.endOffset,
      excerpt: info.text.replace(/\s+/g, ' ').trim().slice(0, 700),
      note,
      color: 'leaf',
      chapterTitle: chapters[info.chapterIndex]?.title,
      percent: Math.round(percentForTextPoint(info.chapterIndex, info.startOffset)),
      createdAt: Date.now(),
    };
    await addAnnotation(annotation);
    clearSelection();
    notify('Catatan dan markah disimpan.', 'success');
  };

  const copySelection = async () => {
    if (!selectionInfo) return;
    try {
      await navigator.clipboard.writeText(selectionInfo.text);
      notify('Teks disalin ke papan klip.', 'success');
    } catch {
      notify('Browser tidak mengizinkan akses papan klip.', 'error');
    }
    clearSelection();
  };

  const lookupDictionary = async () => {
    if (!selectionInfo) return;
    const word = (selectionInfo.text.trim().match(/[\p{L}\p{M}'’-]+/u)?.[0] ?? selectionInfo.text.trim()).slice(0, 60);
    setSelectionInfo(null);
    window.getSelection()?.removeAllRanges();
    setDictState({ word, loading: true });
    let english: DictEntry[] | null = null;
    try {
      const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          english = data.slice(0, 2).map((item: any) => ({
            word: item.word ?? word,
            phonetic: item.phonetic ?? item.phonetics?.find((p: any) => p.text)?.text,
            meanings: (item.meanings ?? []).slice(0, 4).map((m: any) => ({
              partOfSpeech: m.partOfSpeech ?? '',
              definitions: (m.definitions ?? []).slice(0, 3).map((d: any) => ({ definition: d.definition ?? '', example: d.example })),
            })),
          }));
        }
      }
    } catch {
      english = null;
    }
    if (english && english.length) {
      setDictState({ word, loading: false, entries: english, source: 'Free Dictionary API' });
      return;
    }
    // Indonesian Wiktionary as a second, CORS-friendly open dictionary.
    try {
      const apiUrl = `https://id.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&origin=*&titles=${encodeURIComponent(word)}`;
      let response: Response;
      if (isNativeApp()) {
        response = await fetch(apiUrl);
      } else {
        try {
          response = await fetch(`/api/proxy?url=${encodeURIComponent(apiUrl)}`);
          if (!response.ok) throw new Error();
        } catch {
          response = await fetch(apiUrl);
        }
      }
      if (response.ok) {
        const data = await response.json();
        const pages = data?.query?.pages ?? {};
        const first: any = Object.values(pages)[0];
        const extract = typeof first?.extract === 'string' ? first.extract.replace(/\s+/g, ' ').trim() : '';
        if (extract) {
          setDictState({ word, loading: false, extract: extract.slice(0, 1200), source: 'Wiktionary bahasa Indonesia' });
          return;
        }
      }
    } catch {
      // fall through to the message below
    }
    setDictState({ word, loading: false, error: 'Kata ini belum ditemukan di kamus daring. Coba pilih satu kata dalam bahasa Inggris atau Indonesia.' });
  };

  const openSearchFromSelection = () => {
    // Copying the word keeps the reader independent from its toolbar; the top search sheet
    // is opened by dispatching a custom event handled in Reader.
    if (!selectionInfo) return;
    window.dispatchEvent(new CustomEvent('lumen:search', { detail: { query: selectionInfo.text.trim().slice(0, 80) } }));
    clearSelection();
  };

  /* --------------------------- CSS Custom Highlight API --------------------------- */

  useEffect(() => {
    const highlights = (CSS as any)?.highlights;
    const HighlightCtor = (window as any).Highlight;
    if (!highlights || !HighlightCtor) return undefined;
    HIGHLIGHT_NAMES.forEach((name) => highlights.delete(`lumen-${name}`));
    const flow = flowRef.current;
    if (!flow) return undefined;
    const groups = new Map<string, Range[]>();
    for (const a of bookAnnotations) {
      if ((a.type !== 'highlight' && a.type !== 'note') || a.startOffset == null || a.endOffset == null) continue;
      const body = flow.querySelector(`[data-chapter="${a.chapterIndex}"] .chapter-body`) as HTMLElement | null;
      if (!body) continue;
      const range = rangeForOffsets(body, a.startOffset, a.endOffset);
      if (!range) continue;
      const color = HIGHLIGHT_NAMES.includes(a.color ?? '') ? a.color! : 'amber';
      const list = groups.get(color) ?? [];
      list.push(range);
      groups.set(color, list);
    }
    for (const [color, ranges] of groups) {
      if (ranges.length) highlights.set(`lumen-${color}`, new HighlightCtor(...ranges));
    }
    return () => {
      HIGHLIGHT_NAMES.forEach((name) => highlights.delete(`lumen-${name}`));
    };
  }, [bookAnnotations, chapters, mode, totalPages, layout.w, layout.h, reader.fontSize, reader.lineHeight, reader.fontId, reader.dualPage]);

  const handleStageClick = (event: ReactMouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest('a, button, input, select, textarea, .selection-toolbar, .note-composer, .dict-card, .reader-moving-pill')) return;
    if (window.getSelection()?.toString().trim()) return;
    if (selectionInfo) {
      clearSelection();
      return;
    }
    if (inputBlocked) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = (event.clientX - rect.left) / rect.width;
    if (ratio < 0.2) goPrev();
    else if (ratio > 0.8) goNext();
    else onToggleChrome();
    setDictState(null);
  };

  const fontStack = FONT_STACKS[reader.fontId];
  const onRulerMove = (event: ReactMouseEvent) => {
    if (!reader.ruler) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    setRulerY(clamp(((event.clientY - rect.top) / rect.height) * 100, 4, 94));
  };

  const flowStyle: React.CSSProperties = {
    fontFamily: fontStack,
    fontSize: `${reader.fontSize}px`,
    lineHeight: reader.lineHeight,
    fontWeight: reader.bold ? 600 : 400,
    fontStyle: reader.italic ? 'italic' : 'normal',
    textAlign: reader.alignment,
    hyphens: reader.hyphenation ? 'auto' : 'manual',
    WebkitHyphens: reader.hyphenation ? 'auto' : 'manual',
    ['--para-space' as string]: `${reader.paragraphSpacing}em`,
  };

  const pagesStyle: React.CSSProperties = {
    ...flowStyle,
    width: `${colW}px`,
    height: `${layout.h}px`,
    columnWidth: `${colW}px`,
    columnGap: `${gap}px`,
    columnFill: 'auto',
    transform: `translateX(-${pageIndex * (colW + gap)}px)`,
    transition: reader.animatePages && !reader.eink ? 'transform 280ms cubic-bezier(.22,.61,.36,1)' : 'none',
  };

  const scrollStyle: React.CSSProperties = {
    ...flowStyle,
    maxWidth: reader.dualPage ? 1120 : 760,
  };

  return (
    <div
      className={cn('reflow-root', mode === 'pages' ? 'mode-pages' : 'mode-scroll', reader.eink && 'is-eink', spread && 'is-spread')}
      ref={rootRef}
      onClick={handleStageClick}
      onMouseMove={reader.ruler ? onRulerMove : undefined}
      onMouseUp={onMouseUp}
      onTouchEnd={onTouchEnd}
      style={{ ['--reader-edge' as string]: `${edge}px`, ['--reader-top' as string]: `calc(${topPad}px + var(--safe-top, 0px))`, ['--reader-bottom' as string]: `calc(${bottomPad}px + var(--safe-bottom, 0px))`, background: theme.bg, color: theme.fg }}
    >
      {mode === 'pages' ? (
        <div className="reflow-canvas" ref={canvasRef}>
          <div className="reflow-window">
            <div className={cn('reflow-flow', reader.publisherStyles && 'respect-publisher')} ref={flowRef} style={pagesStyle}>
              {chapters.map((chapter, index) => (
                <section className="chapter" data-chapter={index} key={chapter.id}>
                  <h2 className="chapter-title">{chapter.title}</h2>
                  <div className="chapter-body" dangerouslySetInnerHTML={{ __html: chapter.html }} />
                </section>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="reflow-scroll" ref={scrollRef} onScroll={handleScroll}>
          <div className={cn('reflow-flow scroll-flow', reader.publisherStyles && 'respect-publisher')} ref={flowRef} style={scrollStyle}>
            {chapters.map((chapter, index) => (
              <section className="chapter" data-chapter={index} key={chapter.id}>
                <h2 className="chapter-title">{chapter.title}</h2>
                <div className="chapter-body" dangerouslySetInnerHTML={{ __html: chapter.html }} />
              </section>
            ))}
          </div>
        </div>
      )}

      {reader.ruler && (
        <div className="reading-ruler" style={{ top: `${rulerY}%`, opacity: Math.max(0.08, reader.rulerOpacity) }} aria-hidden="true">
          <span />
          <span />
        </div>
      )}

      {reader.autoScrollSpeed > 0 && autoScroll && (
        <div className="reader-moving-pill" onClick={(e) => e.stopPropagation()}>
          <span className="pulse-dot" /> {mode === 'pages' ? 'Halaman berjalan otomatis' : 'Gulir otomatis'} · {reader.autoScrollSpeed} {mode === 'pages' ? '' : 'px/dtk'}
          <button onClick={() => onAutoScrollChange(false)}>Jeda</button>
        </div>
      )}

      {selectionInfo && (
        <div
          className="selection-toolbar"
          style={{ left: selectionInfo.x, top: selectionInfo.y }}
          onMouseDown={(e) => e.preventDefault()}
          onMouseUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="selection-quote">“{selectionInfo.text.replace(/\s+/g, ' ').trim().slice(0, 140)}{selectionInfo.text.length > 140 ? '…' : ''}”</div>
          <div className="selection-colors">
            <span>Markah</span>
            {HIGHLIGHT_COLORS.map((color) => (
              <button key={color.id} className="hl-color-btn" style={{ background: color.css }} title={color.name} aria-label={`Markah ${color.name}`} onClick={() => void addHighlight(color.id)} />
            ))}
          </div>
          <div className="selection-actions">
            <button onClick={() => setNoteDraft({ info: selectionInfo, text: '' })}><StickyNote size={15} /> Catat</button>
            <button onClick={() => void copySelection()}><Copy size={15} /> Salin</button>
            <button onClick={openSearchFromSelection}><Search size={15} /> Cari</button>
            <button onClick={() => void lookupDictionary()}><Languages size={15} /> Kamus</button>
            <button className="selection-close" onClick={clearSelection} aria-label="Tutup"><X size={15} /></button>
          </div>
        </div>
      )}

      {noteDraft && (
        <div className="reflow-modal-layer" onClick={() => setNoteDraft(null)}>
          <div className="note-composer" onClick={(e) => e.stopPropagation()}>
            <div className="note-composer-head"><span><StickyNote size={17} /> Catatan baru</span><button className="icon-btn tiny" onClick={() => setNoteDraft(null)} aria-label="Tutup catatan"><X size={16} /></button></div>
            <blockquote>{noteDraft.info.text.replace(/\s+/g, ' ').trim().slice(0, 260)}{noteDraft.info.text.length > 260 ? '…' : ''}</blockquote>
            <textarea autoFocus rows={4} value={noteDraft.text} onChange={(e) => setNoteDraft({ ...noteDraft, text: e.target.value })} placeholder="Tulis pikiranmu tentang kalimat ini…" />
            <div className="note-composer-foot"><button className="btn btn-ghost btn-sm" onClick={() => setNoteDraft(null)}>Batal</button><button className="btn btn-primary btn-sm" onClick={() => void saveNote()}><Plus size={15} /> Simpan catatan</button></div>
          </div>
        </div>
      )}

      {dictState && (
        <div className="dict-card" onClick={(e) => e.stopPropagation()}>
          <div className="dict-card-head">
            <span><Languages size={17} /> Kamus · <strong>{dictState.word}</strong></span>
            <button className="icon-btn tiny" onClick={() => setDictState(null)} aria-label="Tutup kamus"><X size={16} /></button>
          </div>
          {dictState.loading ? (
            <div className="dict-loading"><span className="tiny-spinner dark" /> Mencari arti kata…</div>
          ) : dictState.entries ? (
            <div className="dict-entries">
              {dictState.entries.map((entry, i) => (
                <div key={i}>
                  <div className="dict-word-row"><strong>{entry.word}</strong>{entry.phonetic && <span>{entry.phonetic}</span>}</div>
                  {entry.meanings.map((meaning, j) => (
                    <div className="dict-meaning" key={j}>
                      <em>{meaning.partOfSpeech}</em>
                      <ol>{meaning.definitions.map((def, k) => <li key={k}>{def.definition}{def.example && <small>“{def.example}”</small>}</li>)}</ol>
                    </div>
                  ))}
                </div>
              ))}
              <small className="dict-source">Sumber: {dictState.source}</small>
            </div>
          ) : dictState.extract ? (
            <div className="dict-entries"><p className="dict-extract">{dictState.extract}</p><small className="dict-source">Sumber: {dictState.source}</small></div>
          ) : (
            <div className="dict-empty"><p>{dictState.error}</p><a href={`https://id.wiktionary.org/wiki/${encodeURIComponent(dictState.word)}`} target="_blank" rel="noreferrer">Cari “{dictState.word}” di Wiktionary <Languages size={13} /></a></div>
          )}
        </div>
      )}

      <span className="sr-only" aria-live="polite">{mode === 'pages' ? `Halaman ${displayPage} dari ${displayTotal}` : ''}</span>
    </div>
  );
});
