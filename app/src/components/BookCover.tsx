import type { Book } from '../types';
import { cn, formatLabel } from '../lib/utils';

interface Props {
  book: Book;
  className?: string;
  showFormat?: boolean;
}

export function BookCover({ book, className, showFormat = false }: Props) {
  return (
    <div className={cn('book-cover-art', className)} style={{ aspectRatio: '2 / 3' }}>
      <img src={book.cover} alt={`Sampul ${book.title}`} draggable={false} loading="lazy" />
      <span className="book-cover-spine" aria-hidden="true" />
      <span className="book-cover-sheen" aria-hidden="true" />
      {showFormat && <span className="book-format-tag">{formatLabel(book.format)}</span>}
    </div>
  );
}
