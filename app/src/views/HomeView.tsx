import { useMemo } from 'react';
import { ArrowRight, BookOpen, Clock, Flame, Plus, Search, Sparkles } from 'lucide-react';
import type { AppScreen } from '../types';
import { useLibrary } from '../data/store';
import { BookCover } from '../components/BookCover';
import { getCurrentStreak, getLastDays } from '../lib/stats';
import { cn, formatMinutes, formatRelative, startOfDay } from '../lib/utils';

interface Props {
  onOpenBook: (id: string) => void;
  onOpenDetails: (id: string) => void;
  onNavigate: (screen: AppScreen) => void;
  onSearchLibrary: () => void;
  onImport: () => void;
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 19) return 'Selamat sore';
  return 'Selamat malam';
}

export function HomeView({ onOpenBook, onOpenDetails, onNavigate, onSearchLibrary, onImport }: Props) {
  const { books, progress, sessions, annotations, settings } = useLibrary();

  const continueBook = useMemo(() => {
    const active = books
      .filter((b) => (progress[b.id]?.percent ?? 0) > 0 && (progress[b.id]?.percent ?? 0) < 99.5)
      .sort((a, b) => (progress[b.id]?.updatedAt ?? 0) - (progress[a.id]?.updatedAt ?? 0));
    if (active.length) return active[0];
    const opened = books.filter((b) => b.lastOpenedAt).sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0));
    if (opened.length) return opened[0];
    return books.find((b) => b.favorite) ?? books[0];
  }, [books, progress]);

  const continuePercent = continueBook ? Math.round(progress[continueBook.id]?.percent ?? 0) : 0;
  const featured = useMemo(() => {
    const sorted = [...books].sort((a, b) => {
      const fa = Number(a.favorite) * 2 + (a.id.startsWith('seed-') ? 1 : 0);
      const fb = Number(b.favorite) * 2 + (b.id.startsWith('seed-') ? 1 : 0);
      return fb - fa;
    });
    return sorted.slice(0, 5);
  }, [books]);

  const todayStart = startOfDay(new Date());
  const todayMinutes = sessions.filter((s) => s.startedAt >= todayStart).reduce((sum, s) => sum + s.ms, 0) / 60000;
  const goal = settings.dailyGoalMinutes;
  const percent = Math.min(100, Math.round((todayMinutes / goal) * 100));
  const streak = getCurrentStreak(sessions);
  const lastDays = getLastDays(sessions, 7);
  const finishedCount = books.filter((b) => b.finishedAt || (progress[b.id]?.percent ?? 0) >= 99.5).length;
  const recentSessionBooks = useMemo(() => {
    const ids = Array.from(new Set(sessions.slice().reverse().map((s) => s.bookId)));
    return ids.map((id) => books.find((b) => b.id === id)).filter(Boolean).slice(0, 3) as typeof books;
  }, [sessions, books]);
  const recentBooks = recentSessionBooks.length ? recentSessionBooks : featured.slice(0, 3);
  const latestHighlight = annotations.find((a) => a.type === 'highlight' || a.type === 'note');
  const quote = latestHighlight?.excerpt || 'Di ujung musim, jendela itu tidak lagi memandang ke luar; ia membuka ke dalam, ke ruang yang ternyata cukup luas untuk tinggal.';
  const quoteSource = latestHighlight ? books.find((b) => b.id === latestHighlight.bookId)?.title ?? 'Catatanmu' : 'Jendela di Ujung Musim';

  const dateLabel = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return (
    <div className="view home-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">{dateLabel}</span>
          <h1>{greeting()}, <em>Pembaca.</em></h1>
          <p className="page-lead">Rakmu menunggu. Ambil satu buku, seduh sesuatu, dan tinggallah sebentar di halaman ini.</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-ghost" onClick={onSearchLibrary}><Search size={17} /> Cari di rak</button>
          <button className="btn btn-primary" onClick={onImport}><Plus size={18} /> Impor buku</button>
        </div>
      </header>

      <section className="home-hero-grid">
        {continueBook && (
          <article className="continue-card">
            <div className="continue-orbs" aria-hidden="true"><span /><span /><span /></div>
            <div className="continue-copy">
              <span className="eyebrow light"><Sparkles size={13} /> {continuePercent > 0 ? 'LANJUTKAN MEMBACA' : 'MULAI DARI SINI'}</span>
              <h2>{continueBook.title}</h2>
              <p className="continue-author">oleh {continueBook.author}</p>
              <p className="continue-desc">{continueBook.description}</p>
              <div className="continue-progress-row">
                <div className="continue-bar"><span style={{ width: `${Math.max(3, continuePercent)}%` }} /></div>
                <strong>{continuePercent}%</strong>
              </div>
              <div className="continue-actions">
                <button className="btn btn-cream" onClick={() => onOpenBook(continueBook.id)}>
                  <BookOpen size={18} /> {continuePercent > 0 ? 'Lanjutkan membaca' : 'Buka buku'}
                </button>
                <button className="text-link light" onClick={() => onOpenDetails(continueBook.id)}>Detail buku <ArrowRight size={14} /></button>
              </div>
            </div>
            <button className="continue-cover" onClick={() => onOpenBook(continueBook.id)} aria-label={`Buka ${continueBook.title}`}>
              <BookCover book={continueBook} />
            </button>
            <span className="continue-index" aria-hidden="true">01</span>
          </article>
        )}

        <aside className="today-card">
          <div className="today-head">
            <div>
              <span className="eyebrow">HARI INI</span>
              <h3>Waktu untukmu</h3>
            </div>
            <div className="goal-ring small" style={{ background: `conic-gradient(var(--accent) ${percent * 3.6}deg, var(--line) 0deg)` }}>
              <span>{percent}%</span>
            </div>
          </div>
          <div className="today-number"><strong>{Math.round(todayMinutes)}</strong><span> / {goal} menit</span></div>
          <p className="today-note">{percent >= 100 ? 'Target hari ini tercapai. Nikmati sisa halamanmu.' : todayMinutes > 0 ? 'Kamu sudah mulai. Beberapa halaman lagi terasa lebih tenang.' : 'Belum ada yang dibaca hari ini. Mulai dari sepuluh menit saja.'}</p>
          <div className="week-dots">
            {lastDays.map((d, i) => {
              const h = Math.min(1, d.minutes / Math.max(10, goal));
              return (
                <div className="week-dot-col" key={d.key} title={`${Math.round(d.minutes)} menit`}>
                  <div className="week-dot-track"><span style={{ height: `${Math.max(8, Math.round(h * 100))}%` }} className={cn(d.minutes > 0 && 'has-read', i === 6 && 'is-today')} /></div>
                  <small>{['S', 'S', 'R', 'K', 'J', 'S', 'M'][d.date.getDay()]}</small>
                </div>
              );
            })}
          </div>
          <div className="today-stats">
            <span><Flame size={15} /> {streak} hari beruntun</span>
            <span>{finishedCount} buku selesai</span>
          </div>
        </aside>
      </section>

      <section className="home-section">
        <div className="section-head">
          <div>
            <span className="eyebrow">DARI RAKMU</span>
            <h2>Masih hangat untuk dibaca</h2>
          </div>
          <button className="text-link" onClick={() => onNavigate('shelf')}>Lihat semua buku <ArrowRight size={15} /></button>
        </div>
        <div className="book-row">
          {featured.map((book, index) => {
            const pct = Math.round(progress[book.id]?.percent ?? 0);
            return (
              <button className="home-book" key={book.id} onClick={() => onOpenBook(book.id)} onDoubleClick={() => onOpenDetails(book.id)}>
                <div className="home-book-cover-wrap">
                  <BookCover book={book} />
                  <span className="home-book-rank">{String(index + 1).padStart(2, '0')}</span>
                  {settings.showProgressOnCover && pct > 0 && (
                    <span className="home-book-progress"><span style={{ width: `${pct}%` }} /></span>
                  )}
                </div>
                <div className="home-book-meta">
                  <strong>{book.title}</strong>
                  <span>{book.author}</span>
                </div>
              </button>
            );
          })}
          <button className="add-book-tile" onClick={onImport}>
            <span className="add-book-plus"><Plus size={24} /></span>
            <strong>Tambah buku baru</strong>
            <span>EPUB, PDF, TXT, MD, DOCX, komik…</span>
          </button>
        </div>
      </section>

      <section className="home-bottom-grid">
        <article className="home-recent-card">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">AKTIVITAS</span>
              <h2>Terakhir kamu buka</h2>
            </div>
            <Clock size={18} className="muted-icon" />
          </div>
          <div className="recent-list">
            {recentBooks.map((book) => {
              const pct = Math.round(progress[book.id]?.percent ?? 0);
              return (
                <button className="recent-row" key={book.id} onClick={() => onOpenBook(book.id)}>
                  <BookCover book={book} className="recent-thumb" />
                  <span className="recent-info">
                    <strong>{book.title}</strong>
                    <span>{book.author}</span>
                    <span className="recent-progress-line"><i style={{ width: `${Math.max(2, pct)}%` }} /></span>
                  </span>
                  <span className="recent-side">
                    <b>{pct}%</b>
                    <small>{formatRelative(progress[book.id]?.updatedAt ?? book.lastOpenedAt)}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </article>

        <article className="quote-card">
          <span className="quote-mark" aria-hidden="true">“</span>
          <span className="eyebrow">KUTIPAN HARI INI</span>
          <blockquote>{quote}</blockquote>
          <footer>— {quoteSource}</footer>
          <div className="quote-deco" aria-hidden="true"><span /><span /><span /></div>
        </article>
      </section>
    </div>
  );
}
