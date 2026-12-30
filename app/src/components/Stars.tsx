import { Star } from 'lucide-react';
import { cn } from '../lib/utils';

interface Props {
  value: number;
  onChange?: (value: number) => void;
  size?: number;
  className?: string;
}

export function Stars({ value, onChange, size = 16, className }: Props) {
  return (
    <div className={cn('stars', className)} aria-label={`Rating ${value} dari 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={cn('star-btn', n <= value && 'is-filled', !onChange && 'is-readonly')}
          disabled={!onChange}
          onClick={(event) => {
            event.stopPropagation();
            onChange?.(n === value ? 0 : n);
          }}
          aria-label={`Beri ${n} bintang`}
        >
          <Star size={size} strokeWidth={1.8} fill={n <= value ? 'currentColor' : 'none'} />
        </button>
      ))}
    </div>
  );
}
