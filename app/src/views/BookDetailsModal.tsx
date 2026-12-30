import { useRef, useState } from 'react';
import { BookOpen, CheckCircle2, Heart, ImageUp, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { Book } from '../types';
import { useLibrary } from '../data/store';
import { Modal } from '../components/Modal';
import { Stars } from '../components/Stars';
import { BookCover } from '../components/BookCover';
import { blobToDataUrl, cn, formatBytes, formatDate, formatLabel, generateCoverDataUrl } from '../lib/utils';

interface Props {
  book: Book;
  onClose: () => void;
  onRead: (id: string) => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function BookDetailsModal({ book, onClose, onRead, notify }: Props) {
  const { updateBook, removeBook, progress } = useLibrary();
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [series, setSeries] = useState(book.series ?? '');
  const [tags, setTags] = useState(book.tags.join(', '));
  const [description, setDescription] = useState(book.description);
  const [rating, setRating] = useState(book.rating);
  const [favorite, setFavorite] = useState(book.favorite);
  const [cover, setCover] = useState(book.cover);
  const [status, setStatus] = useState<'unread' | 'reading' | 'finished'>(() => (book.finishedAt || (progress[book.id]?.percent ?? 0) >= 99.5 ? 'finished' : (progress[book.id]?.percent ?? 0) > 0 ? 'reading' : 'unread'));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const coverInput = useRef<HTMLInputElement>(null);

  const pct = Math.round(progress[book.id]?.percent ?? 0);

  const chooseCover = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Sampul harus berupa berkas gambar.', 'error');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      notify('Ukuran gambar sampul maksimal 4 MB.', 'error');
      return;
    }
    setCover(await blobToDataUrl(file));
    notify('Sampul baru siap disimpan.', 'info');
  };

  const resetCover = () => {
    setCover(generateCoverDataUrl(title || book.title, author || book.author, book.id, book.coverPalette));
    notify('Sampul dikembalikan ke desain otomatis.', 'info');
  };

  const save = async () => {
    if (!title.trim()) {
      notify('Judul buku tidak boleh kosong.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateBook(book.id, {
        title: title.trim(),
        author: author.trim() || 'Penulis tidak diketahui',
        series: series.trim() || undefined,
        tags: Array.from(new Set(tags.split(',').map((t) => t.trim()).filter(Boolean))).slice(0, 12),
        description: description.trim(),
        rating,
        favorite,
        cover,
        finishedAt: status === 'finished' ? (book.finishedAt ?? Date.now()) : undefined,
      });
      notify('Detail buku tersimpan.', 'success');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await removeBook(book.id);
    notify(`“${book.title}” telah dihapus.`);
    onClose();
  };

  return (
    <Modal title="Detail buku" subtitle="Rapikan identitas bukumu dan atur koleksinya." onClose={onClose} size="lg" footer={
      <>
        <button className="btn btn-danger-ghost" onClick={doDelete}><Trash2 size={16} /> {confirmDelete ? 'Yakin? Klik untuk menghapus' : 'Hapus buku'}</button>
        <span className="flex-spacer" />
        <button className="btn btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn btn-primary" onClick={save} disabled={saving}><Save size={16} /> {saving ? 'Menyimpan…' : 'Simpan perubahan'}</button>
      </>
    }>
      <div className="details-layout">
        <div className="details-cover-col">
          <div className="details-cover-preview"><BookCover book={{ ...book, cover, title, author }} /></div>
          <div className="details-cover-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => coverInput.current?.click()}><ImageUp size={15} /> Ganti sampul</button>
            <button className="btn btn-ghost btn-sm" onClick={resetCover}><RotateCcw size={14} /> Otomatis</button>
            <input ref={coverInput} type="file" accept="image/*" hidden onChange={(e) => void chooseCover(e.target.files?.[0])} />
          </div>
          <button className="btn btn-primary details-read-btn" onClick={() => onRead(book.id)}><BookOpen size={17} /> Buka buku <span>{pct}%</span></button>
          <dl className="details-facts">
            <div><dt>Format</dt><dd>{formatLabel(book.format)}</dd></div>
            <div><dt>Ukuran</dt><dd>{formatBytes(book.fileSize)}</dd></div>
            <div><dt>Ditambahkan</dt><dd>{formatDate(book.addedAt)}</dd></div>
            {book.totalWords > 0 && <div><dt>Jumlah kata</dt><dd>{book.totalWords.toLocaleString('id-ID')}</dd></div>}
            {book.totalPages ? <div><dt>Halaman</dt><dd>{book.totalPages}</dd></div> : null}
            {book.publisher && <div><dt>Penerbit</dt><dd>{book.publisher}</dd></div>}
          </dl>
        </div>
        <div className="details-form">
          <label className="field"><span>Judul</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul buku" /></label>
          <div className="field-row">
            <label className="field"><span>Penulis</span><input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Nama penulis" /></label>
            <label className="field"><span>Seri <small>opsional</small></span><input value={series} onChange={(e) => setSeries(e.target.value)} placeholder="Nama seri" /></label>
          </div>
          <label className="field"><span>Label & koleksi <small>pisahkan dengan koma</small></span><input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Fiksi, Favorit 2026, Klasik" /></label>
          <label className="field"><span>Sinopsis</span><textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tulis sinopsis singkat…" /></label>
          <div className="field-row align-center">
            <div className="field"><span>Ratingmu</span><Stars value={rating} onChange={setRating} size={22} /></div>
            <div className="field"><span>Status baca</span>
              <div className="segmented">
                {(['unread', 'reading', 'finished'] as const).map((s) => (
                  <button key={s} type="button" className={cn(status === s && 'is-active')} onClick={() => setStatus(s)}>
                    {s === 'unread' ? 'Belum' : s === 'reading' ? 'Dibaca' : 'Selesai'}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <button type="button" className={cn('favorite-toggle', favorite && 'is-active')} onClick={() => setFavorite((v) => !v)}>
            <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
            <div><strong>{favorite ? 'Tersimpan di Favorit' : 'Jadikan buku favorit'}</strong><span>{favorite ? 'Buku ini muncul di filter Favorit.' : 'Tandai untuk membaca ulang kapan saja.'}</span></div>
            {favorite && <CheckCircle2 size={18} />}
          </button>
        </div>
      </div>
    </Modal>
  );
}
