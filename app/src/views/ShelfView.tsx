import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Heart,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Book } from '../types';
import { useLibrary } from '../data/store';
import { BookCover } from '../components/BookCover';
import { Modal } from '../components/Modal';
import { Stars } from '../components/Stars';
import { cn, formatBytes, formatLabel, formatRelative } from '../lib/utils';

interface Props {
  initialTag: string | null;
  onClearTag: () => void;
  searchFocusRequest: number;
  onOpenBook: (id: string) => void;
  onOpenDetails: (id: string) => void;
  onImport: () => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type Filter = 'all' | 'reading' | 'favorites' | 'unread' | 'finished';
type Sort = 'recent' | 'added' | 'title' | 'author' | 'progress' | 'rating';

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'reading', label: 'Sedang dibaca' },
  { id: 'favorites', label: 'Favorit' },
  { id: 'unread', label: 'Belum dibaca' },
  { id: 'finished', label: 'Selesai' },
];

export function ShelfView({ initialTag, onClearTag, searchFocusRequest, onOpenBook, onOpenDetails, onImport, notify }: Props) {
  const { books, progress, settings, updateBook, removeBook, updateSettings } = useLibrary();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [activeTag, setActiveTag] = useState<string | null>(initialTag);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Book | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setActiveTag(initialTag);
  }, [initialTag]);

  useEffect(() => {
    if (searchFocusRequest > 0) {
      searchRef.current?.focus();
      searchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [searchFocusRequest]);

  useEffect(() => {
    const onDocClick = () => setMenuId(null);
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const counts = useMemo(() => {
    const reading = books.filter((b) => (progress[b.id]?.percent ?? 0) > 0 && !b.finishedAt).length;
    const finished = books.filter((b) => Boolean(b.finishedAt) || (progress[b.id]?.percent ?? 0) >= 99.5).length;
    const favorites = books.filter((b) => b.favorite).length;
    return { reading, finished, favorites };
  }, [books, progress]);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('id-ID');
    let rows = books.filter((book) => {
      if (filter === 'favorites' && !book.favorite) return false;
      if (filter === 'unread' && ((progress[book.id]?.percent ?? 0) > 0 || book.finishedAt)) return false;
      if (filter === 'finished' && !(book.finishedAt || (progress[book.id]?.percent ?? 0) >= 99.5)) return false;
      if (filter === 'reading' && !((progress[book.id]?.percent ?? 0) > 0 && !(book.finishedAt || (progress[book.id]?.percent ?? 99) >= 99.5))) return false;
      if (activeTag && !book.tags.includes(activeTag)) return false;
      if (!q) return true;
      return [book.title, book.author, book.description, ...book.tags, book.format, book.series ?? ''].some((value) => value.toLocaleLowerCase('id-ID').includes(q));
    });
    rows = [...rows].sort((a, b) => {
      switch (sort) {
        case 'title': return a.title.localeCompare(b.title, 'id-ID');
        case 'author': return a.author.localeCompare(b.author, 'id-ID');
        case 'added': return b.addedAt - a.addedAt;
        case 'progress': return (progress[b.id]?.percent ?? 0) - (progress[a.id]?.percent ?? 0);
        case 'rating': return b.rating - a.rating;
        case 'recent':
        default: return (progress[b.id]?.updatedAt ?? b.lastOpenedAt ?? b.addedAt) - (progress[a.id]?.updatedAt ?? a.lastOpenedAt ?? a.addedAt);
      }
    });
    return rows;
  }, [books, progress, filter, activeTag, query, sort]);

  const setView = (view: 'grid' | 'list') => updateSettings({ libraryView: view });

  const toggleFavorite = async (book: Book) => {
    await updateBook(book.id, { favorite: !book.favorite });
    notify(book.favorite ? 'Dihapus dari favorit.' : 'Ditambahkan ke favorit.', 'success');
  };

  const toggleFinished = async (book: Book) => {
    const isFinished = Boolean(book.finishedAt) || (progress[book.id]?.percent ?? 0) >= 99.5;
    if (isFinished) {
      await updateBook(book.id, { finishedAt: undefined });
      notify('Buku ditandai belum selesai.');
    } else {
      await updateBook(book.id, { finishedAt: Date.now() });
      notify('Selamat! Buku ditandai selesai.', 'success');
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const title = pendingDelete.title;
    await removeBook(pendingDelete.id);
    setPendingDelete(null);
    notify(`“${title}” dihapus dari rak.`);
  };

  const requestDelete = (book: Book) => {
    setMenuId(null);
    if (settings.confirmDelete) setPendingDelete(book);
    else void performDelete(book);
  };
  const performDelete = async (book: Book) => {
    await removeBook(book.id);
    notify(`“${book.title}” dihapus dari rak.`);
  };

  const clearFilters = () => {
    setQuery('');
    setFilter('all');
    setActiveTag(null);
    onClearTag();
  };

  return (
    <div className="view shelf-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">PERPUSTAKAANMU</span>
          <h1>Rak Buku</h1>
          <p className="page-lead">{books.length} buku tersimpan di perangkat ini. Semuanya milikmu, tanpa perlu jaringan.</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-primary" onClick={onImport}><Plus size={18} /> Impor buku</button>
        </div>
      </header>

      <section className="shelf-stats-row">
        <div className="mini-stat"><span className="mini-stat-icon mint"><BookOpen size={19} /></span><div><strong>{counts.reading}</strong><span>sedang dibaca</span></div></div>
        <div className="mini-stat"><span className="mini-stat-icon amber"><Star size={19} /></span><div><strong>{counts.favorites}</strong><span>favorit</span></div></div>
        <div className="mini-stat"><span className="mini-stat-icon blue"><CheckCircle2 size={19} /></span><div><strong>{counts.finished}</strong><span>selesai</span></div></div>
        <div className="mini-stat quote-mini"><span className="serif-mark">“</span><div><strong>Buku adalah rumah</strong><span>yang bisa dibawa ke mana-mana.</span></div></div>
      </section>

      <section className="shelf-toolbar">
        <div className="shelf-search">
          <Search size={18} />
          <input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari judul, penulis, atau label…" aria-label="Cari di rak buku" />
          {query && <button className="clear-input" onClick={() => setQuery('')} aria-label="Hapus pencarian"><X size={15} /></button>}
        </div>
        <div className="filter-pills" role="tablist" aria-label="Filter rak">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id} className={cn('filter-pill', filter === f.id && 'is-active')} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
        <div className="shelf-toolbar-end">
          <label className="sort-select">
            <span>Urutkan</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Urutkan buku">
              <option value="recent">Terakhir dibaca</option>
              <option value="added">Terbaru ditambah</option>
              <option value="title">Judul A–Z</option>
              <option value="author">Penulis A–Z</option>
              <option value="progress">Progres terbesar</option>
              <option value="rating">Rating tertinggi</option>
            </select>
          </label>
          <div className="view-switch" role="group" aria-label="Gaya tampilan rak">
            <button className={cn(settings.libraryView === 'grid' && 'is-active')} onClick={() => setView('grid')} aria-label="Tampilan kisi" title="Kisi"><LayoutGrid size={17} /></button>
            <button className={cn(settings.libraryView === 'list' && 'is-active')} onClick={() => setView('list')} aria-label="Tampilan daftar" title="Daftar"><List size={18} /></button>
          </div>
        </div>
      </section>

      {activeTag && (
        <div className="active-filter-row">
          <span>Menampilkan koleksi</span>
          <button className="tag-chip active" onClick={() => { setActiveTag(null); onClearTag(); }}>{activeTag} <X size={13} /></button>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="empty-state">
          <div className="empty-art"><BookOpen size={38} strokeWidth={1.4} /></div>
          <h3>{books.length === 0 ? 'Rakmu masih kosong' : 'Tidak ada buku yang cocok'}</h3>
          <p>{books.length === 0 ? 'Tambahkan buku pertamamu. Lumen membaca EPUB, PDF, komik, teks, dan banyak lagi.' : 'Coba kata kunci lain, atau bersihkan filter untuk melihat semua buku.'}</p>
          {books.length === 0 ? <button className="btn btn-primary" onClick={onImport}><Plus size={17} /> Impor buku</button> : <button className="btn btn-ghost" onClick={clearFilters}>Bersihkan filter</button>}
        </div>
      ) : settings.libraryView === 'grid' ? (
        <div className="book-grid">
          {visible.map((book) => {
            const pct = Math.round(progress[book.id]?.percent ?? 0);
            const finished = Boolean(book.finishedAt) || pct >= 99.5;
            return (
              <article className="book-card" key={book.id}>
                <div className="book-card-cover">
                  <button className="cover-open-btn" onClick={() => onOpenBook(book.id)} aria-label={`Baca ${book.title}`}>
                    <BookCover book={book} showFormat />
                    {settings.showProgressOnCover && (
                      <span className="cover-progress"><span style={{ width: `${finished ? 100 : Math.max(pct > 0 ? 4 : 0, pct)}%` }} /></span>
                    )}
                    <span className="cover-hover"><BookOpen size={18} /> Baca sekarang</span>
                  </button>
                  <button className={cn('cover-heart', book.favorite && 'is-active')} onClick={() => toggleFavorite(book)} aria-label={book.favorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}>
                    <Heart size={17} fill={book.favorite ? 'currentColor' : 'none'} />
                  </button>
                  {finished && <span className="cover-finished"><Check size={12} /> Selesai</span>}
                </div>
                <div className="book-card-body">
                  <div className="book-card-title-row">
                    <button className="book-card-title" onClick={() => onOpenDetails(book.id)}>{book.title}</button>
                    <button className="icon-btn tiny" onClick={(e) => { e.stopPropagation(); setMenuId(menuId === book.id ? null : book.id); }} aria-label={`Opsi untuk ${book.title}`}>
                      <MoreHorizontal size={18} />
                    </button>
                    {menuId === book.id && (
                      <div className="book-menu" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => { setMenuId(null); onOpenBook(book.id); }}><BookOpen size={15} /> Buka buku</button>
                        <button onClick={() => { setMenuId(null); onOpenDetails(book.id); }}><Pencil size={15} /> Detail & edit</button>
                        <button onClick={() => { setMenuId(null); void toggleFinished(book); }}><CheckCircle2 size={15} /> {finished ? 'Tandai belum selesai' : 'Tandai selesai'}</button>
                        <button onClick={() => { setMenuId(null); void toggleFavorite(book); }}><Heart size={15} /> {book.favorite ? 'Hapus favorit' : 'Jadikan favorit'}</button>
                        <hr />
                        <button className="danger" onClick={() => requestDelete(book)}><Trash2 size={15} /> Hapus dari rak</button>
                      </div>
                    )}
                  </div>
                  <p className="book-card-author">{book.author}</p>
                  <div className="book-card-meta">
                    {pct > 0 ? <span className="progress-copy">{finished ? 'Selesai dibaca' : `${pct}% dibaca`}</span> : <span>{formatLabel(book.format)}</span>}
                    {book.rating > 0 && <Stars value={book.rating} size={12} className="compact-stars" />}
                  </div>
                  {book.tags.length > 0 && (
                    <div className="book-card-tags">
                      {book.tags.slice(0, 2).map((tag) => <button key={tag} className="tag-chip" onClick={() => setActiveTag(tag)}>{tag}</button>)}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="book-list">
          {visible.map((book) => {
            const pct = Math.round(progress[book.id]?.percent ?? 0);
            const finished = Boolean(book.finishedAt) || pct >= 99.5;
            return (
              <article className="book-row-card" key={book.id}>
                <button className="book-row-cover" onClick={() => onOpenBook(book.id)} aria-label={`Baca ${book.title}`}><BookCover book={book} /></button>
                <div className="book-row-main">
                  <button className="book-card-title" onClick={() => onOpenDetails(book.id)}>{book.title}</button>
                  <p className="book-card-author">{book.author}</p>
                  <p className="book-row-desc">{book.description}</p>
                  <div className="book-row-tags">{book.tags.slice(0, 3).map((tag) => <span key={tag} className="tag-chip static">{tag}</span>)}</div>
                </div>
                <div className="book-row-stats">
                  <span className="format-badge">{formatLabel(book.format)}</span>
                  <span>{book.totalWords ? `${book.totalWords.toLocaleString('id-ID')} kata` : `${book.totalPages ?? 0} halaman`}</span>
                  <span>{formatBytes(book.fileSize)}</span>
                </div>
                <div className="book-row-reading">
                  <div className="book-row-progress-head"><strong>{finished ? 'Selesai' : pct > 0 ? `${pct}%` : 'Belum dibaca'}</strong><span>{formatRelative(progress[book.id]?.updatedAt ?? book.lastOpenedAt)}</span></div>
                  <div className="book-row-progress"><span style={{ width: `${finished ? 100 : pct}%` }} /></div>
                  <div className="book-row-actions">
                    <button className="btn btn-primary btn-sm" onClick={() => onOpenBook(book.id)}><BookOpen size={15} /> {pct > 0 ? 'Lanjutkan' : 'Baca'}</button>
                    <button className={cn('icon-btn', book.favorite && 'is-fav')} onClick={() => toggleFavorite(book)} aria-label="Favorit"><Heart size={17} fill={book.favorite ? 'currentColor' : 'none'} /></button>
                    <button className="icon-btn danger-hover" onClick={() => requestDelete(book)} aria-label="Hapus"><Trash2 size={17} /></button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pendingDelete && (
        <Modal
          title="Hapus buku dari rak?"
          subtitle="Buku, catatan, markah, dan riwayat bacanya akan dihapus dari perangkat ini."
          onClose={() => setPendingDelete(null)}
          size="sm"
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setPendingDelete(null)}>Batal</button>
              <button className="btn btn-danger" onClick={confirmDelete}><Trash2 size={16} /> Hapus buku</button>
            </>
          }
        >
          <div className="confirm-book-row">
            <BookCover book={pendingDelete} className="confirm-cover" />
            <div><strong>{pendingDelete.title}</strong><span>{pendingDelete.author}</span></div>
          </div>
        </Modal>
      )}
    </div>
  );
}
