import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, LoaderCircle, Plus, Search, X } from 'lucide-react';
import type { Annotation, AppScreen } from './types';
import { useLibrary } from './data/store';
import { Sidebar } from './components/Sidebar';
import { MobileNav } from './components/MobileNav';
import { Brand, LogoMark } from './components/Brand';
import { HomeView } from './views/HomeView';
import { ShelfView } from './views/ShelfView';
import { NotesView } from './views/NotesView';
import { StatsView } from './views/StatsView';
import { DiscoverView } from './views/DiscoverView';
import { SettingsView } from './views/SettingsView';
import { BookDetailsModal } from './views/BookDetailsModal';
import { Reader, type ReaderLocationTarget } from './reader/Reader';
import { cn, uid } from './lib/utils';
import { setSystemBarsStyle } from './lib/systemBars';

interface Toast {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

const ACCEPT = '.epub,.pdf,.txt,.md,.markdown,.html,.htm,.xhtml,.rtf,.fb2,.docx,.odt,.chm,.cbz,.cbr,.rar,.zip,.fb2.zip,.png,.jpg,.jpeg,.webp,.gif,.avif,.bmp,.mobi,.azw,.azw3,.djvu,application/epub+zip,application/pdf,application/x-chm,application/vnd.ms-htmlhelp,text/plain,image/*';

function lightenHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const channels = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16));
  return `#${channels.map((c) => Math.round(c + (255 - c) * amount).toString(16).padStart(2, '0')).join('')}`;
}

export default function App() {
  const { ready, loadMessage, books, settings, importing, importFiles, updateSettings } = useLibrary();
  const [screen, setScreen] = useState<AppScreen>('home');
  const [shelfTag, setShelfTag] = useState<string | null>(null);
  const [searchFocusRequest, setSearchFocusRequest] = useState(0);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [readerState, setReaderState] = useState<{ bookId: string; target?: ReaderLocationTarget | null } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const dragDepth = useRef(0);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-4), { id, message, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), tone === 'error' ? 7500 : 3800);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const resolved = settings.themeMode === 'auto' ? (media.matches ? 'dark' : 'light') : settings.themeMode;
      setResolvedTheme(resolved);
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.setProperty('--accent', resolved === 'dark' ? lightenHex(settings.accent, 0.36) : settings.accent);
      void setSystemBarsStyle(resolved === 'dark');
    };
    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.themeMode, settings.accent]);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [screen]);

  const navigate = useCallback((next: AppScreen) => {
    if (next === 'shelf') setShelfTag(null);
    setScreen(next);
  }, []);

  const selectCollection = (tag: string) => {
    setShelfTag(tag);
    setScreen('shelf');
  };

  const searchLibrary = () => {
    setShelfTag(null);
    setScreen('shelf');
    setSearchFocusRequest((n) => n + 1);
  };

  const openBook = (id: string) => {
    setDetailsId(null);
    setReaderState({ bookId: id, target: null });
  };

  const openAnnotation = (bookId: string, annotation: Annotation) => {
    setDetailsId(null);
    setReaderState({ bookId, target: { percent: annotation.percent, chapterIndex: annotation.chapterIndex, nonce: Date.now() } });
  };

  const pickFiles = () => fileInputRef.current?.click();

  const handleImportFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return;
    const summary = await importFiles(files);
    if (summary.added > 0) notify(`${summary.added} buku berhasil ditambahkan ke rak.`, 'success');
    if (summary.duplicates.length > 0) notify(`${summary.duplicates.length} berkas sudah ada di rak dan dilewati.`, 'info');
    for (const failure of summary.failed.slice(0, 3)) notify(`${failure.name}: ${failure.message}`, 'error');
    if (summary.failed.length > 3) notify(`${summary.failed.length - 3} berkas lain juga gagal diimpor.`, 'error');
  }, [importFiles, notify]);

  const onFileInput = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    await handleImportFiles(files);
  };

  const detailsBook = detailsId ? books.find((b) => b.id === detailsId) : null;
  const resolvedDark = resolvedTheme === 'dark';

  const view = useMemo(() => {
    switch (screen) {
      case 'shelf':
        return <ShelfView initialTag={shelfTag} onClearTag={() => setShelfTag(null)} searchFocusRequest={searchFocusRequest} onOpenBook={openBook} onOpenDetails={setDetailsId} onImport={pickFiles} notify={notify} />;
      case 'notes':
        return <NotesView onOpenAnnotation={openAnnotation} notify={notify} />;
      case 'stats':
        return <StatsView onOpenBook={openBook} />;
      case 'discover':
        return <DiscoverView onOpenShelf={() => navigate('shelf')} notify={notify} />;
      case 'settings':
        return <SettingsView notify={notify} />;
      case 'home':
      default:
        return <HomeView onOpenBook={openBook} onOpenDetails={setDetailsId} onNavigate={navigate} onSearchLibrary={searchLibrary} onImport={pickFiles} />;
    }
  }, [screen, shelfTag, searchFocusRequest, notify]);

  if (!ready) {
    return (
      <div className="splash-screen">
        <div className="splash-glow" aria-hidden="true" />
        <LogoMark size={72} className="splash-logo" />
        <h1>Lumen <em>Reader</em></h1>
        <p>{loadMessage}</p>
        <div className="splash-loader"><i /><i /><i /></div>
      </div>
    );
  }

  return (
    <div
      className="app-shell"
      onDragEnter={(e) => { e.preventDefault(); dragDepth.current += 1; if (e.dataTransfer.types.includes('Files')) setDragging(true); }}
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
      onDragLeave={(e) => { e.preventDefault(); dragDepth.current = Math.max(0, dragDepth.current - 1); if (dragDepth.current === 0) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); dragDepth.current = 0; setDragging(false); const files = Array.from(e.dataTransfer.files ?? []); if (files.length) void handleImportFiles(files); }}
    >
      <Sidebar screen={screen} onNavigate={navigate} onImport={pickFiles} onSelectCollection={selectCollection} onToggleTheme={() => updateSettings({ themeMode: resolvedDark ? 'light' : 'dark' })} />

      <main className="app-main" ref={mainRef}>
        <div className="mobile-header">
          <button className="brand-button" onClick={() => navigate('home')} aria-label="Beranda Lumen"><Brand compact /><span className="mobile-brand-name">Lumen</span></button>
          <div className="mobile-header-actions">
            <button className="icon-btn" onClick={searchLibrary} aria-label="Cari di rak"><Search size={19} /></button>
            <button className="btn btn-primary btn-sm" onClick={pickFiles}><Plus size={16} /> Impor</button>
          </div>
        </div>
        {view}
      </main>

      <MobileNav screen={screen} onNavigate={navigate} />

      <input ref={fileInputRef} type="file" multiple accept={ACCEPT} className="visually-hidden-file" onChange={onFileInput} aria-label="Pilih buku untuk diimpor" />

      {detailsBook && (
        <BookDetailsModal key={detailsBook.id} book={detailsBook} onClose={() => setDetailsId(null)} onRead={openBook} notify={notify} />
      )}

      {readerState && (
        <Reader
          key={`${readerState.bookId}:${readerState.target?.nonce ?? 'plain'}`}
          bookId={readerState.bookId}
          initialTarget={readerState.target}
          onClose={() => setReaderState(null)}
          notify={notify}
        />
      )}

      {importing && (
        <div className="import-pill" role="status"><LoaderCircle size={18} className="spin" /><span>{importing}</span></div>
      )}

      {dragging && (
        <div className="drop-overlay">
          <div className="drop-card"><span><Plus size={32} /></span><h2>Lepaskan buku di sini</h2><p>EPUB, PDF, TXT, MD, DOCX, komik CBZ/CBR, gambar, dan lainnya.</p></div>
        </div>
      )}

      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div className={cn('toast', `toast-${toast.tone}`)} key={toast.id}>
            {toast.tone === 'success' ? <CheckCircle2 size={18} /> : toast.tone === 'error' ? <AlertCircle size={18} /> : <Info size={18} />}
            <span>{toast.message}</span>
            <button onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))} aria-label="Tutup notifikasi"><X size={15} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
