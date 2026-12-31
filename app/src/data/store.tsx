import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import JSZip from 'jszip';
import type {
  Annotation,
  AppSettings,
  Book,
  BookContent,
  Catalog,
  ReaderSettings,
  ReadingProgress,
  ReadingSession,
  TtsSettings,
} from '../types';
import { DEFAULT_SETTINGS } from '../types';
import {
  clearLibrary,
  clearSessions,
  deleteAnnotation,
  deleteBookDeep,
  deleteCatalog,
  getAllAnnotations,
  getAllBooks,
  getAllProgress,
  getAllSessions,
  getCatalogs,
  getContent,
  getDB,
  getFile,
  getSettings,
  putAnnotation,
  putBook,
  putCatalog,
  putContent,
  putFile,
  putSession,
  restoreRecords,
  saveProgress as saveProgressRow,
  saveSettings,
  deleteCatalog as removeCatalogRow,
  putCatalog as putCatalogRow,
} from './db';
import { SEED_ENTRIES } from './seed';
import { fetchAsFile, importFile, type ImportResult } from '../lib/importers';
import { blobToDataUrl, uid } from '../lib/utils';

const BUILTIN_CATALOGS: Catalog[] = [
  { id: 'cat-gutenberg', name: 'Project Gutenberg', url: 'https://www.gutenberg.org/ebooks/search.opds/?sort_order=downloads', builtin: true },
  { id: 'cat-gutenberg-fiction', name: 'Gutenberg — Fiksi', url: 'https://www.gutenberg.org/ebooks/search.opds/?sort_order=downloads&query=subject%3A%22Fiction%22', builtin: true },
  { id: 'cat-gutenberg-scifi', name: 'Gutenberg — Fiksi Ilmiah', url: 'https://www.gutenberg.org/ebooks/search.opds/?sort_order=downloads&query=subject%3A%22Science%20fiction%22', builtin: true },
];

export interface ImportSummary {
  added: number;
  duplicates: string[];
  failed: Array<{ name: string; message: string }>;
}

type SettingsPatch = Omit<Partial<AppSettings>, 'reader' | 'tts'> & {
  reader?: Partial<ReaderSettings>;
  tts?: Partial<TtsSettings>;
};

interface LibraryContextValue {
  ready: boolean;
  loadMessage: string;
  books: Book[];
  progress: Record<string, ReadingProgress>;
  annotations: Annotation[];
  sessions: ReadingSession[];
  settings: AppSettings;
  catalogs: Catalog[];
  importing: string | null;
  importFiles: (files: File[]) => Promise<ImportSummary>;
  updateBook: (id: string, patch: Partial<Book>) => Promise<void>;
  removeBook: (id: string) => Promise<void>;
  saveProgress: (progress: ReadingProgress) => Promise<void>;
  addAnnotation: (annotation: Annotation) => Promise<void>;
  removeAnnotation: (id: string) => Promise<void>;
  updateAnnotation: (annotation: Annotation) => Promise<void>;
  addSession: (session: ReadingSession) => Promise<void>;
  updateSettings: (patch: SettingsPatch) => Promise<void>;
  resetSettings: () => Promise<void>;
  addCatalog: (catalog: Catalog) => Promise<void>;
  removeCatalog: (id: string) => Promise<void>;
  exportBackup: () => Promise<Blob>;
  restoreBackup: (file: File) => Promise<{ restored: number }>;
  restoreStarterShelf: () => Promise<void>;
  clearEverything: () => Promise<void>;
  clearStatistics: () => Promise<void>;
  refresh: () => Promise<void>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

async function storeImportResult(result: ImportResult): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['books', 'contents', 'files'], 'readwrite');
  await tx.objectStore('books').put(result.book);
  if (result.content) await tx.objectStore('contents').put(result.content);
  if (result.file) await tx.objectStore('files').put(result.file);
  await tx.done;
}

export function LibraryProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const [loadMessage, setLoadMessage] = useState('Membuka rak buku…');
  const [books, setBooks] = useState<Book[]>([]);
  const [progress, setProgress] = useState<Record<string, ReadingProgress>>({});
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [sessions, setSessions] = useState<ReadingSession[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [catalogs, setCatalogs] = useState<Catalog[]>([]);
  const [importing, setImporting] = useState<string | null>(null);
  const seededRef = useRef(false);
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const refresh = useCallback(async () => {
    const [b, p, a, s, set, cats] = await Promise.all([
      getAllBooks(),
      getAllProgress(),
      getAllAnnotations(),
      getAllSessions(),
      getSettings(),
      getCatalogs(),
    ]);
    setBooks(b);
    setProgress(p);
    setAnnotations(a);
    setSessions(s);
    setSettings(set);
    setCatalogs(cats);
  }, []);

  useEffect(() => {
    if (seededRef.current) return;
    seededRef.current = true;
    (async () => {
      try {
        let currentSettings = await getSettings();
        let existingBooks = await getAllBooks();
        let existingCatalogs = await getCatalogs();
        if (!currentSettings.seeded) {
          if (existingBooks.length === 0) {
            setLoadMessage('Menyiapkan rak contoh…');
            for (const entry of SEED_ENTRIES) {
              await storeImportResult({ book: entry.book, content: { bookId: entry.book.id, chapters: entry.chapters } });
            }
            // A few honest "starter notes" demonstrate highlights, notes, and bookmarks without
            // pretending to be the reader's own history.
            const jendela = SEED_ENTRIES.find((e) => e.book.id === 'seed-jendela');
            const peta = SEED_ENTRIES.find((e) => e.book.id === 'seed-peta-pagi');
            const rawText = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
            if (jendela) {
              const chapter = jendela.chapters[0];
              const quote = 'Ada yang melegakan tentang perjalanan yang belum selesai, tetapi ada pula yang menakutkan tentang pulang.';
              const raw = rawText(chapter.html);
              const start = raw.indexOf(quote);
              if (start >= 0) {
                await putAnnotation({
                  id: 'seed-highlight-1',
                  bookId: jendela.book.id,
                  type: 'highlight',
                  chapterIndex: 0,
                  startOffset: start,
                  endOffset: start + quote.length,
                  excerpt: quote,
                  color: 'amber',
                  chapterTitle: chapter.title,
                  percent: 7,
                  createdAt: Date.now() - 1000 * 60 * 60 * 5,
                });
              }
              const bookmarkChapter = jendela.chapters[1];
              const bookmarkQuote = 'Rumah kaca itu dibangun ayah ketika Ayu berumur tujuh tahun.';
              await putAnnotation({
                id: 'seed-bookmark-1',
                bookId: jendela.book.id,
                type: 'bookmark',
                chapterIndex: 1,
                excerpt: bookmarkQuote,
                label: 'Rumah Kaca',
                chapterTitle: bookmarkChapter.title,
                percent: 31,
                createdAt: Date.now() - 1000 * 60 * 60 * 20,
              });
            }
            if (peta) {
              const chapter = peta.chapters[1];
              const quote = 'Membaca perlahan bukan berarti malas. Ia adalah cara memberi perhatian.';
              const raw = rawText(chapter.html);
              const start = raw.indexOf(quote);
              if (start >= 0) {
                await putAnnotation({
                  id: 'seed-note-1',
                  bookId: peta.book.id,
                  type: 'note',
                  chapterIndex: 1,
                  startOffset: start,
                  endOffset: start + quote.length,
                  excerpt: quote,
                  note: 'Melambat bukan berarti berhenti. Ini pengingat untuk membaca ulang dengan lebih hadir.',
                  color: 'leaf',
                  chapterTitle: chapter.title,
                  percent: 39,
                  createdAt: Date.now() - 1000 * 60 * 60 * 28,
                });
              }
            }
            try {
              const pdfFile = await fetchAsFile(`${import.meta.env.BASE_URL}samples/a-quiet-manifesto.pdf`, 'Manifesto Ketenangan.pdf');
              const pdfResult = await importFile(pdfFile);
              pdfResult.book.id = 'seed-manifesto';
              if (pdfResult.file) pdfResult.file.bookId = 'seed-manifesto';
              pdfResult.book.fingerprint = 'seed:manifesto';
              pdfResult.book.addedAt = new Date('2026-12-05T07:00:00+07:00').getTime();
              pdfResult.book.tags = ['Esai visual', 'PDF'];
              pdfResult.book.favorite = true;
              if (!pdfResult.book.author || pdfResult.book.author === 'Penulis tidak diketahui') pdfResult.book.author = 'Studio Lumen';
              pdfResult.book.cover = pdfResult.book.cover || pdfResult.book.cover;
              await storeImportResult(pdfResult);
            } catch (error) {
              console.warn('PDF contoh tidak tersedia', error);
            }
            try {
              setLoadMessage('Menyiapkan komik contoh…');
              const cbzFile = await fetchAsFile(`${import.meta.env.BASE_URL}samples/taman-bintang.cbz`, 'Taman Bintang.cbz');
              const cbzResult = await importFile(cbzFile);
              cbzResult.book.id = 'seed-taman-bintang';
              if (cbzResult.file) {
                cbzResult.file.bookId = 'seed-taman-bintang';
                cbzResult.file.comicPages?.forEach((page, index) => {
                  page.name = `halaman-${index + 1}.svg`;
                });
              }
              cbzResult.book.fingerprint = 'seed:taman-bintang';
              cbzResult.book.addedAt = new Date('2026-11-28T10:30:00+07:00').getTime();
              cbzResult.book.tags = ['Komik', 'Seni'];
              cbzResult.book.author = 'Sekar Langit';
              await storeImportResult(cbzResult);
            } catch (error) {
              console.warn('Komik contoh tidak tersedia', error);
            }
          }
          currentSettings = { ...currentSettings, seeded: true };
          await saveSettings(currentSettings);
        }
        if (existingCatalogs.length === 0) {
          for (const c of BUILTIN_CATALOGS) await putCatalogRow(c);
        }
        existingBooks = await getAllBooks();
        setBooks(existingBooks);
        setProgress(await getAllProgress());
        setAnnotations(await getAllAnnotations());
        setSessions(await getAllSessions());
        setSettings(await getSettings());
        setCatalogs(await getCatalogs());
      } catch (error) {
        console.error('Gagal memuat perpustakaan', error);
        setLoadMessage('Gagal memuat data. Muat ulang halaman.');
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const importFiles = useCallback(async (files: File[]): Promise<ImportSummary> => {
    const summary: ImportSummary = { added: 0, duplicates: [], failed: [] };
    const known = new Set((await getAllBooks()).map((b) => b.fingerprint));
    let index = 0;
    for (const file of files) {
      index += 1;
      setImporting(files.length > 1 ? `Mengimpor ${index}/${files.length}: ${file.name}` : `Mengimpor ${file.name}…`);
      const fingerprint = `${file.name}:${file.size}:${file.lastModified}`;
      if (known.has(fingerprint)) {
        summary.duplicates.push(file.name);
        continue;
      }
      try {
        const result = await importFile(file);
        if (known.has(result.book.fingerprint)) {
          summary.duplicates.push(file.name);
          continue;
        }
        await storeImportResult(result);
        known.add(result.book.fingerprint);
        summary.added += 1;
      } catch (error: any) {
        console.error('Impor gagal', file.name, error);
        summary.failed.push({ name: file.name, message: error?.message ?? 'Gagal mengimpor berkas.' });
      }
    }
    setImporting(null);
    await refresh();
    return summary;
  }, [refresh]);

  const updateBook = useCallback(async (id: string, patch: Partial<Book>) => {
    const db = await getDB();
    const existing = await db.get('books', id);
    if (!existing) return;
    const next = { ...existing, ...patch, updatedAt: Date.now() };
    await putBook(next);
    setBooks((prev) => prev.map((b) => (b.id === id ? next : b)));
  }, []);

  const removeBook = useCallback(async (id: string) => {
    await deleteBookDeep(id);
    setBooks((prev) => prev.filter((b) => b.id !== id));
    setAnnotations((prev) => prev.filter((a) => a.bookId !== id));
    setSessions((prev) => prev.filter((s) => s.bookId !== id));
    setProgress((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const saveProgress = useCallback(async (row: ReadingProgress) => {
    await saveProgressRow(row);
    setProgress((prev) => ({ ...prev, [row.bookId]: row }));
  }, []);

  const addAnnotation = useCallback(async (annotation: Annotation) => {
    await putAnnotation(annotation);
    setAnnotations((prev) => [annotation, ...prev]);
  }, []);

  const removeAnnotation = useCallback(async (id: string) => {
    await deleteAnnotation(id);
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const updateAnnotation = useCallback(async (annotation: Annotation) => {
    await putAnnotation(annotation);
    setAnnotations((prev) => prev.map((a) => (a.id === annotation.id ? annotation : a)));
  }, []);

  const addSession = useCallback(async (session: ReadingSession) => {
    await putSession(session);
    setSessions((prev) => [...prev, session]);
  }, []);

  const updateSettings = useCallback(async (patch: SettingsPatch) => {
    const prev = settingsRef.current;
    const next: AppSettings = {
      ...prev,
      ...patch,
      reader: { ...prev.reader, ...(patch.reader ?? {}) },
      tts: { ...prev.tts, ...(patch.tts ?? {}) },
    };
    settingsRef.current = next;
    setSettings(next);
    await saveSettings(next);
  }, []);

  const resetSettings = useCallback(async () => {
    const next = { ...DEFAULT_SETTINGS, seeded: true };
    settingsRef.current = next;
    await saveSettings(next);
    setSettings(next);
  }, []);

  const addCatalog = useCallback(async (catalog: Catalog) => {
    await putCatalog(catalog);
    setCatalogs((prev) => [...prev.filter((c) => c.id !== catalog.id), catalog]);
  }, []);

  const removeCatalog = useCallback(async (id: string) => {
    await deleteCatalog(id);
    setCatalogs((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const exportBackup = useCallback(async (): Promise<Blob> => {
    const zip = new JSZip();
    const db = await getDB();
    const [allBooks, allProgress, allAnnotations, allSessions, curSettings, allCatalogs] = await Promise.all([
      getAllBooks(),
      getAllProgress(),
      getAllAnnotations(),
      getAllSessions(),
      getSettings(),
      getCatalogs(),
    ]);
    const contents: BookContent[] = [];
    for (const key of await db.getAllKeys('contents')) {
      const c = await getContent(key);
      if (c) contents.push(c);
    }
    const fileRefs: Array<{ bookId: string; pdfEntry?: string; pages?: Array<{ name: string; type: string; entry: string }> }> = [];
    for (const key of await db.getAllKeys('files')) {
      const f = await getFile(key);
      if (!f) continue;
      const ref: { bookId: string; pdfEntry?: string; pages?: Array<{ name: string; type: string; entry: string }> } = { bookId: f.bookId };
      if (f.pdfData) {
        ref.pdfEntry = `files/${f.bookId}/document.pdf`;
        zip.file(ref.pdfEntry, f.pdfData);
      }
      if (f.comicPages?.length) {
        ref.pages = [];
        for (let i = 0; i < f.comicPages.length; i += 1) {
          const page = f.comicPages[i];
          const ext = page.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '') || 'img';
          const entry = `files/${f.bookId}/pages/${String(i + 1).padStart(4, '0')}.${ext}`;
          zip.file(entry, page.blob);
          ref.pages.push({ name: page.name, type: page.type, entry });
        }
      }
      fileRefs.push(ref);
    }
    const manifest = {
      app: 'lumen-reader',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: curSettings,
      catalogs: allCatalogs,
      books: allBooks,
      contents,
      progress: Object.values(allProgress),
      annotations: allAnnotations,
      sessions: allSessions,
      fileRefs,
    };
    zip.file('manifest.json', JSON.stringify(manifest));
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }, []);

  const restoreBackup = useCallback(async (file: File): Promise<{ restored: number }> => {
    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(await file.arrayBuffer());
    } catch {
      throw new Error('Berkas cadangan tidak dapat dibuka.');
    }
    const manifestFile = zip.file('manifest.json');
    if (!manifestFile) throw new Error('Berkas ini bukan cadangan Lumen Reader.');
    const manifest = JSON.parse(await manifestFile.async('string'));
    if (manifest.app !== 'lumen-reader' || manifest.version !== 1) throw new Error('Versi cadangan tidak dikenali.');
    const files = [];
    for (const ref of manifest.fileRefs ?? []) {
      const item: { bookId: string; pdfData?: Blob; comicPages?: Array<{ name: string; type: string; blob: Blob }> } = { bookId: ref.bookId };
      if (ref.pdfEntry) {
        const data = await zip.file(ref.pdfEntry)?.async('uint8array');
        if (data) item.pdfData = new Blob([data as unknown as BlobPart], { type: 'application/pdf' });
      }
      if (ref.pages?.length) {
        item.comicPages = [];
        for (const p of ref.pages) {
          const data = await zip.file(p.entry)?.async('uint8array');
          if (data) item.comicPages.push({ name: p.name, type: p.type, blob: new Blob([data as unknown as BlobPart], { type: p.type }) });
        }
      }
      files.push(item);
    }
    await restoreRecords({
      books: manifest.books ?? [],
      contents: manifest.contents ?? [],
      files,
      progress: manifest.progress ?? [],
      annotations: manifest.annotations ?? [],
      sessions: manifest.sessions ?? [],
    });
    if (manifest.settings) {
      const restored: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...manifest.settings,
        reader: { ...DEFAULT_SETTINGS.reader, ...manifest.settings.reader },
        tts: { ...DEFAULT_SETTINGS.tts, ...manifest.settings.tts },
        seeded: true,
      };
      await saveSettings(restored);
    }
    for (const c of manifest.catalogs ?? []) await putCatalogRow(c);
    await refresh();
    return { restored: manifest.books?.length ?? 0 };
  }, [refresh]);

  const restoreStarterShelf = useCallback(async () => {
    const current = await getAllBooks();
    const ids = new Set(current.map((b) => b.id));
    for (const entry of SEED_ENTRIES) {
      if (!ids.has(entry.book.id)) {
        await storeImportResult({ book: entry.book, content: { bookId: entry.book.id, chapters: entry.chapters } });
      }
    }
    await refresh();
  }, [refresh]);

  const clearEverything = useCallback(async () => {
    await clearLibrary();
    setBooks([]);
    setProgress({});
    setAnnotations([]);
    setSessions([]);
  }, []);

  const clearStatistics = useCallback(async () => {
    await clearSessions();
    setSessions([]);
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      ready,
      loadMessage,
      books,
      progress,
      annotations,
      sessions,
      settings,
      catalogs,
      importing,
      importFiles,
      updateBook,
      removeBook,
      saveProgress,
      addAnnotation,
      removeAnnotation,
      updateAnnotation,
      addSession,
      updateSettings,
      resetSettings,
      addCatalog,
      removeCatalog,
      exportBackup,
      restoreBackup,
      restoreStarterShelf,
      clearEverything,
      clearStatistics,
      refresh,
    }),
    [ready, loadMessage, books, progress, annotations, sessions, settings, catalogs, importing, importFiles, updateBook, removeBook, saveProgress, addAnnotation, removeAnnotation, updateAnnotation, addSession, updateSettings, resetSettings, addCatalog, removeCatalog, exportBackup, restoreBackup, restoreStarterShelf, clearEverything, clearStatistics, refresh],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary harus dipakai di dalam LibraryProvider');
  return ctx;
}
