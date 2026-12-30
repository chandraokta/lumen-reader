import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Download,
  FileJson,
  Highlighter,
  Pencil,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { Annotation, AnnotationType } from '../types';
import { useLibrary } from '../data/store';
import { BookCover } from '../components/BookCover';
import { Modal } from '../components/Modal';
import { cn, downloadBlob, formatDate, formatTime } from '../lib/utils';

interface Props {
  onOpenAnnotation: (bookId: string, annotation: Annotation) => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const TYPE_META: Record<AnnotationType, { label: string; icon: typeof Highlighter; cls: string }> = {
  highlight: { label: 'Markah', icon: Highlighter, cls: 'type-highlight' },
  note: { label: 'Catatan', icon: StickyNote, cls: 'type-note' },
  bookmark: { label: 'Penanda', icon: Bookmark, cls: 'type-bookmark' },
};

function annotationColor(color?: string): string {
  return color === 'rose' ? '#e6a4a0' : color === 'sky' ? '#9ec5df' : color === 'violet' ? '#c3b0e3' : color === 'amber' ? '#f0ce84' : '#b7d79b';
}

export function NotesView({ onOpenAnnotation, notify }: Props) {
  const { annotations, books, updateAnnotation, removeAnnotation } = useLibrary();
  const [tab, setTab] = useState<'all' | AnnotationType>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Annotation | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Annotation | null>(null);

  const counts = useMemo(() => ({
    all: annotations.length,
    highlight: annotations.filter((a) => a.type === 'highlight').length,
    note: annotations.filter((a) => a.type === 'note').length,
    bookmark: annotations.filter((a) => a.type === 'bookmark').length,
  }), [annotations]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('id-ID');
    return annotations.filter((a) => {
      if (tab !== 'all' && a.type !== tab) return false;
      if (!q) return true;
      const book = books.find((b) => b.id === a.bookId);
      return [a.excerpt, a.note ?? '', a.label ?? '', a.chapterTitle ?? '', book?.title ?? '', book?.author ?? ''].some((s) => s.toLocaleLowerCase('id-ID').includes(q));
    });
  }, [annotations, tab, query, books]);

  const grouped = useMemo(() => {
    const map = new Map<string, Annotation[]>();
    for (const a of filtered) {
      const list = map.get(a.bookId) ?? [];
      list.push(a);
      map.set(a.bookId, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const startEdit = (annotation: Annotation) => {
    setEditing(annotation);
    setNoteDraft(annotation.note ?? '');
  };

  const saveNote = async () => {
    if (!editing) return;
    await updateAnnotation({ ...editing, note: noteDraft.trim() || undefined });
    setEditing(null);
    notify('Catatan diperbarui.', 'success');
  };

  const exportMarkdown = () => {
    const lines: string[] = ['# Catatan & Markah — Lumen Reader', '', `Diekspor ${new Date().toLocaleString('id-ID')}`, ''];
    for (const [bookId, list] of grouped) {
      const book = books.find((b) => b.id === bookId);
      lines.push(`## ${book?.title ?? 'Buku'}${book?.author ? ` — ${book.author}` : ''}`, '');
      for (const a of list) {
        lines.push(`### ${TYPE_META[a.type].label} · ${a.chapterTitle ?? `Bagian ${a.chapterIndex + 1}`} · ${a.percent}%`);
        if (a.excerpt) lines.push(`> ${a.excerpt.replace(/\n/g, '\n> ')}`, '');
        if (a.note) lines.push(a.note, '');
      }
    }
    downloadBlob(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }), 'lumen-catatan.md');
    notify('Catatan diekspor sebagai Markdown.', 'success');
  };

  const exportJson = () => {
    const payload = { app: 'lumen-reader', exportedAt: new Date().toISOString(), annotations: grouped.flatMap(([bookId, list]) => list.map((a) => ({ ...a, bookTitle: books.find((b) => b.id === bookId)?.title }))) };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'lumen-anotasi.json');
    notify('Anotasi diekspor sebagai JSON.', 'success');
  };

  return (
    <div className="view notes-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">JEJAK BACA</span>
          <h1>Catatan & Markah</h1>
          <p className="page-lead">Semua kalimat yang membuatmu berhenti, tersimpan di satu tempat yang rapi.</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-ghost" onClick={exportJson}><FileJson size={16} /> Ekspor JSON</button>
          <button className="btn btn-primary" onClick={exportMarkdown}><Download size={17} /> Ekspor Markdown</button>
        </div>
      </header>

      <section className="notes-toolbar">
        <div className="notes-tabs" role="tablist" aria-label="Jenis catatan">
          {(['all', 'highlight', 'note', 'bookmark'] as const).map((id) => (
            <button key={id} role="tab" aria-selected={tab === id} className={cn('notes-tab', tab === id && 'is-active')} onClick={() => setTab(id)}>
              {id === 'all' ? 'Semua' : TYPE_META[id].label}
              <span>{counts[id]}</span>
            </button>
          ))}
        </div>
        <div className="shelf-search compact-search">
          <Search size={17} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari dalam catatan…" aria-label="Cari catatan" />
          {query && <button className="clear-input" onClick={() => setQuery('')} aria-label="Hapus pencarian"><X size={15} /></button>}
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-art amber"><Highlighter size={38} strokeWidth={1.4} /></div>
          <h3>{annotations.length === 0 ? 'Belum ada jejak baca' : 'Tidak ada catatan yang cocok'}</h3>
          <p>{annotations.length === 0 ? 'Saat membaca, blok teks untuk membuat markah atau catatan. Kamu juga bisa menambahkan penanda halaman dari bilah atas pembaca.' : 'Coba pilih jenis lain atau ubah kata kunci pencarianmu.'}</p>
          {annotations.length > 0 && <button className="btn btn-ghost" onClick={() => { setTab('all'); setQuery(''); }}>Tampilkan semua catatan</button>}
        </div>
      ) : (
        <div className="notes-groups">
          {grouped.map(([bookId, list]) => {
            const book = books.find((b) => b.id === bookId);
            if (!book) return null;
            return (
              <section className="note-book-group" key={bookId}>
                <header className="note-book-head">
                  <BookCover book={book} className="note-book-cover" />
                  <div>
                    <h2>{book.title}</h2>
                    <p>{book.author} · {list.length} anotasi</p>
                  </div>
                </header>
                <div className="note-cards">
                  {list.map((a) => {
                    const meta = TYPE_META[a.type];
                    const Icon = meta.icon;
                    return (
                      <article className={cn('note-card', meta.cls)} key={a.id}>
                        <div className="note-card-top">
                          <span className={cn('note-type-badge', meta.cls)}><Icon size={13} /> {meta.label}</span>
                          <span className="note-date">{formatDate(a.createdAt, { day: 'numeric', month: 'short' })} · {formatTime(a.createdAt)}</span>
                        </div>
                        {a.excerpt && (
                          <blockquote className={cn('note-excerpt', a.type === 'highlight' && 'is-highlight')} style={a.type === 'highlight' ? { borderColor: annotationColor(a.color) } : undefined}>
                            {a.type === 'highlight' && <mark style={{ background: annotationColor(a.color) }}>{a.excerpt}</mark>}
                            {a.type !== 'highlight' && `“${a.excerpt}”`}
                          </blockquote>
                        )}
                        {a.type === 'bookmark' && <p className="bookmark-label"><Bookmark size={15} /> {a.label || a.chapterTitle || 'Penanda halaman'}</p>}
                        {a.note && <p className="note-body">{a.note}</p>}
                        <div className="note-card-foot">
                          <span className="note-location">{a.chapterTitle ?? `Bagian ${a.chapterIndex + 1}`} <i>·</i> {a.percent}%</span>
                          <div className="note-card-actions">
                            <button className="text-link" onClick={() => onOpenAnnotation(a.bookId, a)}><BookOpen size={14} /> Buka di buku</button>
                            <button className="icon-btn tiny" onClick={() => startEdit(a)} aria-label="Edit catatan" title="Edit catatan"><Pencil size={15} /></button>
                            <button className="icon-btn tiny danger-hover" onClick={() => setPendingDelete(a)} aria-label="Hapus anotasi" title="Hapus"><Trash2 size={15} /></button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {editing && (
        <Modal title="Edit catatan" subtitle={editing.excerpt ? `“${editing.excerpt.slice(0, 110)}${editing.excerpt.length > 110 ? '…' : ''}”` : 'Tambahkan catatan untuk penanda ini.'} onClose={() => setEditing(null)} size="md" footer={<><button className="btn btn-ghost" onClick={() => setEditing(null)}>Batal</button><button className="btn btn-primary" onClick={saveNote}>Simpan catatan</button></>}>
          <label className="field"><span>Catatanmu</span><textarea rows={6} value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} placeholder="Apa yang ingin kamu ingat dari bagian ini?" autoFocus /></label>
        </Modal>
      )}

      {pendingDelete && (
        <Modal title="Hapus anotasi ini?" onClose={() => setPendingDelete(null)} size="sm" footer={<><button className="btn btn-ghost" onClick={() => setPendingDelete(null)}>Batal</button><button className="btn btn-danger" onClick={() => { void removeAnnotation(pendingDelete.id); setPendingDelete(null); notify('Anotasi dihapus.'); }}><Trash2 size={16} /> Hapus</button></>}>
          <p className="modal-text">Markah atau catatan yang dihapus tidak dapat dikembalikan.</p>
        </Modal>
      )}
    </div>
  );
}
