import { useMemo, useState } from 'react';
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Clock, Flame } from 'lucide-react';
import { useLibrary } from '../data/store';
import { BookCover } from '../components/BookCover';
import { getBestStreak, getCurrentStreak, getLastDays, getMonthGrid, sessionsByDay } from '../lib/stats';
import { cn, dayKey, formatMinutes, startOfDay } from '../lib/utils';

interface Props {
  onOpenBook: (id: string) => void;
}

const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const WEEKDAY_SHORT = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];
const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function intensity(minutes: number): number {
  if (minutes <= 0) return 0;
  if (minutes < 10) return 1;
  if (minutes < 20) return 2;
  if (minutes < 40) return 3;
  return 4;
}

function shortMinutes(minutes: number): string {
  if (minutes <= 0) return '0 mnt';
  if (minutes < 1) return '< 1 mnt';
  return formatMinutes(minutes);
}

export function StatsView({ onOpenBook }: Props) {
  const { sessions, books, progress, settings } = useLibrary();
  const [range, setRange] = useState<7 | 30 | 90>(7);
  const today = new Date();
  const [monthView, setMonthView] = useState({ year: today.getFullYear(), month: today.getMonth() });

  const totalMs = sessions.reduce((sum, s) => sum + s.ms, 0);
  const totalMinutes = totalMs / 60000;
  const streak = getCurrentStreak(sessions);
  const bestStreak = getBestStreak(sessions);
  const finishedBooks = books.filter((b) => b.finishedAt || (progress[b.id]?.percent ?? 0) >= 99.5);
  const totalWords = sessions.reduce((sum, s) => sum + s.wordsRead, 0);
  const totalPages = sessions.reduce((sum, s) => sum + s.pagesTurned, 0);
  const activeDayCount = new Set(sessions.map((s) => dayKey(s.startedAt))).size;
  const avgActive = activeDayCount ? totalMinutes / activeDayCount : 0;

  const lastDays = useMemo(() => getLastDays(sessions, range), [sessions, range]);
  const maxMinutes = Math.max(1, ...lastDays.map((d) => d.minutes));
  const rangeTotal = lastDays.reduce((sum, d) => sum + d.minutes, 0);
  const dayMap = useMemo(() => sessionsByDay(sessions), [sessions]);

  const todayStart = startOfDay(new Date());
  const todayMinutes = sessions.filter((s) => s.startedAt >= todayStart).reduce((sum, s) => sum + s.ms, 0) / 60000;
  const goal = settings.dailyGoalMinutes;
  const goalPercent = Math.min(100, Math.round((todayMinutes / goal) * 100));

  const calendarCells = useMemo(() => getMonthGrid(monthView.year, monthView.month), [monthView]);

  const bookStats = useMemo(() => {
    const map = new Map<string, { ms: number; sessions: number }>();
    for (const s of sessions) {
      const row = map.get(s.bookId) ?? { ms: 0, sessions: 0 };
      row.ms += s.ms;
      row.sessions += 1;
      map.set(s.bookId, row);
    }
    return Array.from(map.entries())
      .map(([bookId, data]) => ({ book: books.find((b) => b.id === bookId), ...data }))
      .filter((row) => Boolean(row.book))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 5);
  }, [sessions, books]);

  const shiftMonth = (delta: number) => {
    setMonthView((prev) => {
      const date = new Date(prev.year, prev.month + delta, 1);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
  };

  const todayKey = dayKey(new Date());

  return (
    <div className="view stats-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">JEJAK YANG TUMBUH</span>
          <h1>Statistik Membaca</h1>
          <p className="page-lead">Tidak untuk berlomba, hanya untuk melihat bahwa waktu yang kamu berikan pada buku tidak hilang begitu saja.</p>
        </div>
        <div className="stats-range-switch segmented">
          {([7, 30, 90] as const).map((r) => (
            <button key={r} className={cn(range === r && 'is-active')} onClick={() => setRange(r)}>{r} hari</button>
          ))}
        </div>
      </header>

      <section className="stat-cards">
        <article className="stat-card featured">
          <span className="stat-card-icon"><Clock size={19} /></span>
          <span className="stat-label">Total waktu membaca</span>
          <strong>{shortMinutes(totalMinutes)}</strong>
          <span className="stat-context">{sessions.length} sesi · {activeDayCount} hari aktif</span>
          <div className="stat-card-ornament" aria-hidden="true" />
        </article>
        <article className="stat-card">
          <span className="stat-card-icon amber"><Flame size={19} /></span>
          <span className="stat-label">Rentetan saat ini</span>
          <strong>{streak}<small> hari</small></strong>
          <span className="stat-context">Rekor terbaikmu {bestStreak} hari</span>
        </article>
        <article className="stat-card">
          <span className="stat-card-icon blue"><BookOpen size={19} /></span>
          <span className="stat-label">Buku diselesaikan</span>
          <strong>{finishedBooks.length}<small> buku</small></strong>
          <span className="stat-context">{totalPages} halaman · {totalWords.toLocaleString('id-ID')} kata</span>
        </article>
        <article className="stat-card">
          <span className="stat-card-icon rose"><CalendarDays size={19} /></span>
          <span className="stat-label">Rata-rata per hari aktif</span>
          <strong>{shortMinutes(avgActive)}</strong>
          <span className="stat-context">Dari {activeDayCount} hari yang punya sesi</span>
        </article>
      </section>

      <section className="stats-main-grid">
        <article className="chart-card">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">RITME {range} HARI TERAKHIR</span>
              <h2>Irama membaca</h2>
            </div>
            <div className="chart-total"><strong>{shortMinutes(rangeTotal)}</strong><span>total periode ini</span></div>
          </div>
          <div className="bar-chart-wrap">
            <div className="bar-y-axis"><span>{Math.round(maxMinutes)} mnt</span><span>{Math.round(maxMinutes / 2)}</span><span>0</span></div>
            <div className="bar-chart" style={{ gridTemplateColumns: `repeat(${lastDays.length}, minmax(0, 1fr))` }}>
              {lastDays.map((d, i) => {
                const height = d.minutes > 0 ? Math.max(5, (d.minutes / maxMinutes) * 100) : 0;
                const showLabel = range === 7 || (range === 30 && i % 5 === 0) || (range === 90 && i % 15 === 0) || i === lastDays.length - 1;
                const dateObj = d.date;
                const label = range === 7 ? WEEKDAY_SHORT[dateObj.getDay()] : `${dateObj.getDate()}/${dateObj.getMonth() + 1}`;
                return (
                  <div className="bar-col" key={d.key} title={`${dateObj.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}: ${Math.round(d.minutes)} menit`}>
                    <div className="bar-area">
                      {d.minutes > 0 && <span className={cn('bar-fill', d.key === todayKey && 'is-today')} style={{ height: `${height}%` }}><i>{Math.round(d.minutes)}</i></span>}
                    </div>
                    <small className={cn(!showLabel && 'bar-hidden-label')}>{label}</small>
                  </div>
                );
              })}
            </div>
          </div>
          {rangeTotal === 0 && <p className="chart-empty-note">Grafik akan terisi secara otomatis saat kamu membaca. Setiap sesi dihitung hanya ketika halaman pembaca sedang terbuka.</p>}
        </article>

        <aside className="daily-goal-card">
          <span className="eyebrow">TARGET HARI INI</span>
          <div className="big-goal-ring" style={{ background: `conic-gradient(var(--accent) ${goalPercent * 3.6}deg, var(--line) 0deg)` }}>
            <div><strong>{Math.round(todayMinutes)}</strong><span>dari {goal} menit</span></div>
          </div>
          <h3>{goalPercent >= 100 ? 'Target tercapai!' : todayMinutes > 0 ? 'Terus perlahan.' : 'Mulai dari satu halaman.'}</h3>
          <p>Atur target harianmu di Pengaturan. Tidak ada hukuman jika terlewat — besok selalu halaman baru.</p>
        </aside>
      </section>

      <section className="stats-lower-grid">
        <article className="calendar-card">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">KALENDER BACA</span>
              <h2>{MONTH_NAMES[monthView.month]} {monthView.year}</h2>
            </div>
            <div className="calendar-nav">
              <button className="icon-btn" onClick={() => shiftMonth(-1)} aria-label="Bulan sebelumnya"><ChevronLeft size={17} /></button>
              <button className="icon-btn" onClick={() => shiftMonth(1)} aria-label="Bulan berikutnya"><ChevronRight size={17} /></button>
            </div>
          </div>
          <div className="calendar-grid">
            {WEEKDAYS.map((d) => <span className="calendar-weekday" key={d}>{d}</span>)}
            {calendarCells.map((cell, i) => {
              if (!cell.key) return <span className="calendar-day empty" key={`e${i}`} />;
              const mins = dayMap.get(cell.key)?.minutes ?? 0;
              const level = intensity(mins);
              return (
                <span
                  key={cell.key}
                  className={cn('calendar-day', `level-${level}`, cell.key === todayKey && 'is-today')}
                  title={`${cell.date?.toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })}: ${Math.round(mins)} menit`}
                >
                  {cell.day}
                </span>
              );
            })}
          </div>
          <div className="calendar-legend"><span>Kurang</span><i className="level-0" /><i className="level-1" /><i className="level-2" /><i className="level-3" /><i className="level-4" /><span>Lebih banyak</span></div>
        </article>

        <article className="top-books-card">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">PALING SETIA</span>
              <h2>Buku yang menemanimu</h2>
            </div>
          </div>
          {bookStats.length === 0 ? (
            <div className="stats-empty-inline"><BookOpen size={28} strokeWidth={1.4} /><p>Belum ada buku yang tercatat. Buka buku mana pun dari rak dan mulai membaca; waktumu akan muncul di sini.</p></div>
          ) : (
            <div className="top-books-list">
              {bookStats.map(({ book, ms, sessions: count }, index) => {
                if (!book) return null;
                const pct = Math.round(progress[book.id]?.percent ?? 0);
                return (
                  <button className="top-book-row" key={book.id} onClick={() => onOpenBook(book.id)}>
                    <span className="top-book-number">{index + 1}</span>
                    <BookCover book={book} className="top-book-cover" />
                    <span className="top-book-info"><strong>{book.title}</strong><span>{book.author}</span><i><span style={{ width: `${Math.max(2, pct)}%` }} /></i></span>
                    <span className="top-book-time"><b>{shortMinutes(ms / 60000)}</b><small>{count} sesi · {pct}%</small></span>
                  </button>
                );
              })}
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
