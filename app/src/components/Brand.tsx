import { cn } from '../lib/utils';

export function LogoMark({ size = 38, className }: { size?: number; className?: string }) {
  return (
    <svg className={cn('logo-mark', className)} width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="currentColor" />
      <circle cx="34" cy="14.5" r="5.2" fill="#e8b45e" />
      <path d="M10 31.5c5.6-2.3 10.3-1.7 14 1.3 3.7-3 8.4-3.6 14-1.3v6.1c-5.6-2.3-10.3-1.6-14 1.4-3.7-3-8.4-3.7-14-1.4v-6.1Z" fill="#f8eedb" />
      <path d="M24 32.8v6.1" stroke="#1d4d3f" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M13 19.5c2.5-4.4 6.4-6.9 10.3-7.1M16 24.2c1.9-3.5 5-5.8 8.4-6.3" stroke="#f8eedb" strokeOpacity=".74" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M28.5 21.5c1.8-2.2 4.1-3.9 6.8-4.8" stroke="#79b7a1" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn('brand', compact && 'brand-compact')}>
      <LogoMark size={compact ? 32 : 38} />
      {!compact && (
        <div className="brand-copy">
          <span className="brand-name">Lumen</span>
          <span className="brand-sub">READER</span>
        </div>
      )}
    </div>
  );
}
