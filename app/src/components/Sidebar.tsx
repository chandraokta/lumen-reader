import { useMemo } from 'react';
import {
  BarChart3,
  Bookmark,
  Compass,
  Flame,
  Home,
  Library,
  Moon,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import type { AppScreen } from '../types';
import { useLibrary } from '../data/store';
import { cn, startOfDay } from '../lib/utils';
import { Brand } from './Brand';

interface Props {
  screen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onImport: () => void;
  onSelectCollection: (tag: string) => void;
  onToggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: AppScreen; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'shelf', label: 'Rak Buku', icon: Library },
  { id: 'notes', label: 'Catatan & Markah', icon: Bookmark },
  { id: 'stats', label: 'Statistik', icon: BarChart3 },
  { id: 'discover', label: 'Jelajahi Katalog', icon: Compass },
];

export function Sidebar({ screen, onNavigate, onImport, onSelectCollection, onToggleTheme }: Props) {
  const { books, sessions, settings } = useLibrary();
  const todayStart = startOfDay(new Date());
  const todayMinutes = useMemo(
    () => sessions.filter((s) => s.startedAt >= todayStart).reduce((sum, s) => sum + s.ms, 0) / 60000,
    [sessions, todayStart],
  );
  const goal = settings.dailyGoalMinutes;
  const percent = Math.min(100, Math.round((todayMinutes / goal) * 100));
  const collections = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of books) for (const t of b.tags) counts.set(t, (counts.get(t) || 0) + 1);
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [books]);

  const resolvedDark = document.documentElement.dataset.theme === 'dark';

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <button className="brand-button" onClick={() => onNavigate('home')} aria-label="Ke Beranda Lumen">
          <Brand />
        </button>
        <p className="sidebar-tagline">Baca pelan-pelan.<br />Tinggalkan jejak yang berarti.</p>
      </div>

      <nav className="side-nav" aria-label="Navigasi utama">
        <span className="side-label">RUANG BACA</span>
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button key={id} className={cn('nav-item', screen === id && 'is-active')} onClick={() => onNavigate(id)} aria-current={screen === id ? 'page' : undefined}>
            <Icon size={18} strokeWidth={1.8} />
            <span>{label}</span>
            {id === 'shelf' && <span className="nav-count">{books.length}</span>}
          </button>
        ))}
      </nav>

      <div className="side-collections">
        <span className="side-label">KOLEKSI SAYA</span>
        {collections.map(([tag, count], idx) => (
          <button className="collection-link" key={tag} onClick={() => onSelectCollection(tag)}>
            <span className={cn('collection-dot', `dot-${idx % 5}`)} />
            <span className="collection-name">{tag}</span>
            <span className="collection-count">{count}</span>
          </button>
        ))}
        {collections.length === 0 && <p className="side-empty">Tambahkan label pada buku untuk membuat koleksi.</p>}
      </div>

      <div className="sidebar-spacer" />

      <div className="goal-card">
        <div className="goal-ring" style={{ background: `conic-gradient(var(--accent) ${percent * 3.6}deg, var(--line) 0deg)` }}>
          <span>{percent}%</span>
        </div>
        <div className="goal-copy">
          <span className="goal-eyebrow"><Flame size={13} /> TARGET HARI INI</span>
          <strong>{Math.round(todayMinutes)} <small>/ {goal} menit</small></strong>
          <span>{percent >= 100 ? 'Target tercapai. Luar biasa.' : 'Sedikit lagi, jangan menyerah.'}</span>
        </div>
      </div>

      <div className="sidebar-bottom">
        <button className="nav-item" onClick={() => onNavigate('settings')}>
          <Settings size={18} strokeWidth={1.8} />
          <span>Pengaturan</span>
        </button>
        <button className="nav-item theme-quick" onClick={onToggleTheme} aria-label="Ganti tema antarmuka">
          {resolvedDark ? <Sun size={17} /> : <Moon size={17} />}
          <span>{resolvedDark ? 'Mode terang' : 'Mode malam'}</span>
        </button>
      </div>

      <button className="sidebar-add" onClick={onImport}>
        <Plus size={18} strokeWidth={2.2} />
        Tambah buku
      </button>
    </aside>
  );
}
