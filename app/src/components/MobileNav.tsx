import { BarChart3, Bookmark, Home, Library, Settings } from 'lucide-react';
import type { AppScreen } from '../types';
import { cn } from '../lib/utils';

interface Props {
  screen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
}

const ITEMS: Array<{ id: AppScreen; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'shelf', label: 'Rak', icon: Library },
  { id: 'notes', label: 'Catatan', icon: Bookmark },
  { id: 'stats', label: 'Statistik', icon: BarChart3 },
  { id: 'settings', label: 'Atur', icon: Settings },
];

export function MobileNav({ screen, onNavigate }: Props) {
  return (
    <nav className="mobile-nav" aria-label="Navigasi bawah">
      {ITEMS.map(({ id, label, icon: Icon }) => (
        <button key={id} className={cn('mobile-nav-item', screen === id && 'is-active')} onClick={() => onNavigate(id)}>
          <Icon size={20} strokeWidth={screen === id ? 2.2 : 1.7} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
