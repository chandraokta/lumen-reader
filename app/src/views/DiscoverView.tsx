import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Compass,
  Download,
  ExternalLink,
  Globe2,
  Info,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useLibrary } from '../data/store';
import type { Catalog } from '../types';
import { Modal } from '../components/Modal';
import { cn, generateCoverDataUrl, isNativeApp, titleFromFilename, uid } from '../lib/utils';

interface OpdsLink {
  href: string;
  type: string;
  rel: string;
  title: string;
  length?: string;
}

interface OpdsEntry {
  id: string;
  title: string;
  author: string;
  summary: string;
  detailUrl: string;
  cover?: string;
  downloads: OpdsLink[];
}

interface OpdsFeed {
  title: string;
  entries: OpdsEntry[];
  next?: string;
}

function resolveHref(href: string, baseUrl: string): string {
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return href;
  }
}

function parseLinks(el: Element, baseUrl: string): OpdsLink[] {
  return Array.from(el.getElementsByTagName('link')).map((link) => ({
    href: resolveHref(link.getAttribute('href') ?? '', baseUrl),
    type: link.getAttribute('type') ?? '',
    rel: link.getAttribute('rel') ?? '',
    title: link.getAttribute('title') ?? '',
    length: link.getAttribute('length') ?? undefined,
  })).filter((l) => l.href);
}

export function parseOpdsFeed(xmlText: string, baseUrl: string): OpdsFeed {
  const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Katalog bukan umpan OPDS yang valid.');
  const root = doc.documentElement;
  if (!/feed/i.test(root.localName)) throw new Error('Alamat ini bukan katalog OPDS.');
  const feedLinks = parseLinks(root, baseUrl);
  // getElementsByTagName on the feed would include entry links, so only read feed children.
  const directLinks: OpdsLink[] = Array.from(root.children)
    .filter((el) => el.localName === 'link')
    .map((link) => ({
      href: resolveHref(link.getAttribute('href') ?? '', baseUrl),
      type: link.getAttribute('type') ?? '',
      rel: link.getAttribute('rel') ?? '',
      title: link.getAttribute('title') ?? '',
    }))
    .filter((l) => l.href);
  const next = directLinks.find((l) => l.rel.split(/\s+/).includes('next'))?.href;

  const entries: OpdsEntry[] = Array.from(root.getElementsByTagName('entry')).map((entry) => {
    const title = (entry.getElementsByTagName('title')[0]?.textContent ?? 'Tanpa Judul').replace(/\s+/g, ' ').trim();
    const links = parseLinks(entry, baseUrl);
    const contentEl = entry.getElementsByTagName('content')[0];
    const contentText = contentEl && contentEl.children.length === 0 ? (contentEl.textContent ?? '').replace(/\s+/g, ' ').trim() : '';
    const authorName = (entry.getElementsByTagName('author')[0]?.getElementsByTagName('name')[0]?.textContent ?? '').replace(/\s+/g, ' ').trim();
    const summaryEl = entry.getElementsByTagName('summary')[0];
    const summary = (summaryEl?.textContent ?? '').replace(/\s+/g, ' ').trim() || (contentEl && contentEl.children.length > 0 ? (contentEl.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 360) : '');
    const navLink = links.find((l) => l.rel.split(/\s+/).includes('subsection') || /profile=opds-catalog/.test(l.type));
    const detailUrl = navLink?.href || (entry.getElementsByTagName('id')[0]?.textContent?.startsWith('http') ? entry.getElementsByTagName('id')[0].textContent!.trim() : links.find((l) => l.rel === 'alternate')?.href || '');
    const downloads = links.filter((l) => /acquisition/.test(l.rel) || /epub|pdf|text\/plain|text\/html|fb2|mobipocket/i.test(l.type));
    return {
      id: entry.getElementsByTagName('id')[0]?.textContent ?? `${title}-${detailUrl}`,
      title,
      author: authorName || contentText || 'Penulis tidak diketahui',
      summary,
      detailUrl,
      home: links.find((l) => l.rel === 'alternate' && l.type.includes('html'))?.href,
      downloads,
    } as OpdsEntry & { home?: string };
  });
  return { title: root.getElementsByTagName('title')[0]?.textContent ?? 'Katalog', entries, next };
}

const TYPE_LABEL: Record<string, string> = {
  'application/epub+zip': 'EPUB',
  'application/pdf': 'PDF',
  'text/plain; charset=utf-8': 'Teks',
  'text/plain': 'Teks',
  'text/html': 'HTML',
  'application/x-mobipocket-ebook': 'MOBI',
  'application/x-fictionbook+xml': 'FB2',
};

function chooseDownload(links: OpdsLink[]): OpdsLink | undefined {
  const epubs = links.filter((l) => l.type.startsWith('application/epub+zip'));
  if (epubs.length) {
    return epubs.find((l) => /image|gambar/i.test(l.title) && !/no.?images/i.test(l.title)) ?? epubs.find((l) => !/no.?images/i.test(l.title)) ?? epubs[0];
  }
  return links.find((l) => ['application/pdf', 'text/plain; charset=utf-8', 'text/plain', 'text/html'].includes(l.type)) ?? links.find((l) => l.type.startsWith('text/'));
}

function extForLink(link: OpdsLink): string {
  if (link.type.startsWith('application/pdf')) return 'pdf';
  if (link.type.startsWith('application/epub')) return 'epub';
  if (link.type.startsWith('text/html')) return 'html';
  return 'txt';
}

interface Props {
  onOpenShelf: () => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function DiscoverView({ onOpenShelf, notify }: Props) {
  const { catalogs, addCatalog, removeCatalog, importFiles } = useLibrary();
  const [activeId, setActiveId] = useState<string>(catalogs[0]?.id ?? 'cat-gutenberg');
  const activeCatalog = catalogs.find((c) => c.id === activeId) ?? catalogs[0];
  const [feedEntries, setFeedEntries] = useState<OpdsEntry[]>([]);
  const [nextUrl, setNextUrl] = useState<string | undefined>();
  const [feedTitle, setFeedTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState<Record<string, boolean>>({});
  const [detailEntry, setDetailEntry] = useState<OpdsEntry | null>(null);

  const fetchText = useCallback(async (url: string): Promise<string> => {
    // The bundled local server offers a same-origin proxy so public OPDS catalogues without
    // CORS headers remain readable. Static hosting falls back to a direct request.
    let response: Response | null = null;
    if (!isNativeApp()) {
      try {
        response = await fetch(`/api/proxy?url=${encodeURIComponent(url)}`);
      } catch {
        response = null;
      }
    }
    if (!response || !response.ok) {
      try {
        response = await fetch(url);
      } catch {
        throw new Error('Tidak dapat terhubung ke katalog. Periksa koneksi internetmu.');
      }
    }
    if (!response.ok) throw new Error(`Katalog menolak permintaan (HTTP ${response.status}).`);
    return response.text();
  }, []);

  const loadFeed = useCallback(async (catalog: Catalog) => {
    setLoading(true);
    setError('');
    setFeedEntries([]);
    setNextUrl(undefined);
    try {
      const text = await fetchText(catalog.url);
      const feed = parseOpdsFeed(text, catalog.url);
      setFeedTitle(feed.title);
      setFeedEntries(feed.entries);
      setNextUrl(feed.next);
      if (feed.entries.length === 0) setError('Katalog ini tidak mengembalikan buku. Coba muat ulang atau pilih katalog lain.');
    } catch (err: any) {
      setError(err?.message ?? 'Gagal memuat katalog.');
    } finally {
      setLoading(false);
    }
  }, [fetchText]);

  useEffect(() => {
    if (activeCatalog) void loadFeed(activeCatalog);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCatalog?.id]);

  useEffect(() => {
    if (!catalogs.some((c) => c.id === activeId) && catalogs[0]) setActiveId(catalogs[0].id);
  }, [catalogs, activeId]);

  const loadMore = async () => {
    if (!nextUrl || !activeCatalog) return;
    setLoadingMore(true);
    try {
      const feed = parseOpdsFeed(await fetchText(nextUrl), nextUrl);
      setFeedEntries((prev) => {
        const ids = new Set(prev.map((e) => e.id));
        return [...prev, ...feed.entries.filter((e) => !ids.has(e.id))];
      });
      setNextUrl(feed.next);
    } catch (err: any) {
      notify(err?.message ?? 'Gagal memuat halaman berikutnya.', 'error');
    } finally {
      setLoadingMore(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('id-ID');
    if (!q) return feedEntries;
    return feedEntries.filter((e) => [e.title, e.author, e.summary].some((s) => s.toLocaleLowerCase('id-ID').includes(q)));
  }, [feedEntries, query]);

  const saveCatalog = async () => {
    const name = newName.trim();
    let url = newUrl.trim();
    if (!name) return notify('Beri nama untuk katalog ini.', 'error');
    if (!/^https?:\/\//i.test(url)) return notify('Alamat katalog harus dimulai dengan http:// atau https://', 'error');
    try {
      const parsed = new URL(url);
      if (!parsed.hostname) throw new Error();
    } catch {
      return notify('Alamat katalog tidak valid.', 'error');
    }
    const catalog: Catalog = { id: uid('catalog'), name, url };
    await addCatalog(catalog);
    setActiveId(catalog.id);
    setAddOpen(false);
    setNewName('');
    setNewUrl('');
    notify(`Katalog “${name}” ditambahkan.`, 'success');
  };

  const downloadEntry = async (entry: OpdsEntry) => {
    setDownloadingId(entry.id);
    try {
      let links = entry.downloads;
      if (!links.some((l) => chooseDownload([l]))) {
        if (!entry.detailUrl) throw new Error('Tautan unduhan tidak ditemukan untuk buku ini.');
        const detailText = await fetchText(entry.detailUrl);
        const detail = parseOpdsFeed(detailText, entry.detailUrl);
        const candidates = detail.entries.flatMap((e) => e.downloads);
        const chosen = chooseDownload(candidates);
        if (!chosen) throw new Error('Katalog tidak menyediakan format unduhan yang didukung (EPUB, PDF, atau teks).');
        links = [chosen];
      }
      const chosen = chooseDownload(links);
      if (!chosen) throw new Error('Katalog tidak menyediakan format unduhan yang didukung.');
      let blob: Blob;
      if (isNativeApp()) {
        // CapacitorHttp (enabled in capacitor.config.ts) routes fetch through the native
        // Android HTTP stack, so public catalogues without CORS headers can be downloaded.
        try {
          const direct = await fetch(chosen.href);
          if (!direct.ok) throw new Error(`HTTP ${direct.status}`);
          blob = await direct.blob();
        } catch {
          throw new Error('Unduhan gagal. Periksa koneksi internet perangkat lalu coba lagi.');
        }
      } else {
        let response: Response | null = null;
        try {
          response = await fetch(`/api/download?url=${encodeURIComponent(chosen.href)}`);
        } catch {
          response = null;
        }
        if (response && response.ok) {
          blob = await response.blob();
        } else if (response && response.status !== 404) {
          throw new Error(`Unduhan ditolak server (HTTP ${response.status}).`);
        } else {
          try {
            const direct = await fetch(chosen.href);
            if (!direct.ok) throw new Error(`HTTP ${direct.status}`);
            blob = await direct.blob();
          } catch {
            throw new Error('Unduhan langsung diblokir oleh kebijakan CORS situs katalog. Jalankan Lumen lewat server lokal bawaan (start.cmd) untuk mengunduh.');
          }
        }
      }
      const ext = extForLink(chosen);
      const safeTitle = entry.title.replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 100) || 'buku';
      const file = new File([blob], `${safeTitle}.${ext}`, { type: blob.type || chosen.type });
      const summary = await importFiles([file]);
      if (summary.added > 0) {
        setDownloaded((prev) => ({ ...prev, [entry.id]: true }));
        notify(`“${entry.title}” berhasil diunduh dan ditambahkan ke rak.`, 'success');
      } else if (summary.duplicates.length) {
        setDownloaded((prev) => ({ ...prev, [entry.id]: true }));
        notify('Buku ini sudah ada di rakmu.');
      } else {
        throw new Error(summary.failed[0]?.message ?? 'Buku gagal diimpor.');
      }
    } catch (err: any) {
      notify(err?.message ?? 'Unduhan gagal.', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="view discover-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">DUNIA DI LUAR RAK</span>
          <h1>Jelajahi Katalog</h1>
          <p className="page-lead">Temukan bacaan domain publik dari katalog OPDS terbuka, lalu simpan ke rakmu untuk dibaca offline.</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-ghost" onClick={() => activeCatalog && void loadFeed(activeCatalog)} disabled={loading}><RefreshCw size={16} className={cn(loading && 'spin')} /> Muat ulang</button>
          <button className="btn btn-primary" onClick={() => setAddOpen(true)}><Plus size={17} /> Tambah katalog</button>
        </div>
      </header>

      <section className="catalog-layout">
        <aside className="catalog-side">
          <span className="side-label">KATALOG TERSIMPAN</span>
          <div className="catalog-list">
            {catalogs.map((c) => (
              <button key={c.id} className={cn('catalog-item', c.id === activeCatalog?.id && 'is-active')} onClick={() => setActiveId(c.id)}>
                <span className="catalog-icon"><Compass size={17} /></span>
                <span className="catalog-item-copy"><strong>{c.name}</strong><small>{c.builtin ? 'Katalog bawaan' : new URL(c.url).hostname.replace('www.', '')}</small></span>
                {!c.builtin && <span className="catalog-delete" role="button" tabIndex={0} aria-label={`Hapus ${c.name}`} onClick={(e) => { e.stopPropagation(); void removeCatalog(c.id); notify('Katalog dihapus.'); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); void removeCatalog(c.id); } }}><Trash2 size={14} /></span>}
              </button>
            ))}
          </div>
          <div className="catalog-note">
            <Globe2 size={18} />
            <div><strong>OPDS terbuka</strong><p>Katalog membutuhkan internet. Setelah diunduh, buku tersimpan di perangkat dan bisa dibaca tanpa jaringan.</p></div>
          </div>
        </aside>

        <div className="catalog-main">
          <div className="catalog-main-head">
            <div>
              <span className="eyebrow">SEDANG MENJELAJAH</span>
              <h2>{activeCatalog?.name ?? 'Katalog'}</h2>
              <p>{feedTitle && feedTitle !== activeCatalog?.name ? feedTitle : 'Pilih buku untuk melihat detail, atau unduh langsung ke rak.'}</p>
            </div>
            <div className="shelf-search compact-search catalog-search">
              <Search size={17} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Saring judul atau penulis…" aria-label="Saring katalog" />
              {query && <button className="clear-input" onClick={() => setQuery('')} aria-label="Hapus saringan"><X size={15} /></button>}
            </div>
          </div>

          {loading ? (
            <div className="catalog-loading">
              <span className="big-spinner" />
              <h3>Membuka katalog…</h3>
              <p>Mengambil daftar buku dari {activeCatalog?.name}. Ini hanya butuh sebentar.</p>
            </div>
          ) : error ? (
            <div className="empty-state catalog-error">
              <div className="empty-art terracotta"><Globe2 size={38} strokeWidth={1.4} /></div>
              <h3>Katalog belum bisa dibuka</h3>
              <p>{error}</p>
              <div className="inline-actions"><button className="btn btn-primary" onClick={() => activeCatalog && void loadFeed(activeCatalog)}>Coba lagi</button><button className="btn btn-ghost" onClick={() => setAddOpen(true)}>Tambah katalog lain</button></div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-art"><Search size={38} strokeWidth={1.4} /></div>
              <h3>Tidak ada judul yang cocok</h3>
              <p>Coba kata kunci lain atau muat halaman katalog berikutnya.</p>
            </div>
          ) : (
            <>
              <div className="catalog-grid">
                {filtered.map((entry) => (
                  <article className="catalog-card" key={entry.id}>
                    <button className="catalog-cover-btn" onClick={() => setDetailEntry(entry)} aria-label={`Detail ${entry.title}`}>
                      <img src={generateCoverDataUrl(entry.title, entry.author, entry.id)} alt="" loading="lazy" />
                    </button>
                    <div className="catalog-card-copy">
                      <h3>{entry.title}</h3>
                      <p className="catalog-author">{entry.author}</p>
                      <p className="catalog-summary">{entry.summary || 'Buku domain publik dari katalog OPDS.'}</p>
                      <div className="catalog-card-foot">
                        <button className="btn btn-primary btn-sm catalog-download" onClick={() => void downloadEntry(entry)} disabled={downloadingId === entry.id}>
                          {downloadingId === entry.id ? <span className="tiny-spinner" /> : downloaded[entry.id] ? <Check size={15} /> : <Download size={15} />}
                          {downloadingId === entry.id ? 'Mengunduh…' : downloaded[entry.id] ? 'Di rak' : 'Unduh EPUB'}
                        </button>
                        <button className="icon-btn" onClick={() => setDetailEntry(entry)} aria-label="Lihat ringkasan"><Info size={17} /></button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {nextUrl && (
                <div className="load-more-row">
                  <button className="btn btn-ghost" onClick={loadMore} disabled={loadingMore}>{loadingMore ? <span className="tiny-spinner dark" /> : <RefreshCw size={15} />} {loadingMore ? 'Memuat…' : 'Muat buku berikutnya'}</button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <div className="source-strip">
        <BookOpen size={16} />
        <span>Sumber katalog saat ini: <strong>Project Gutenberg</strong>, perpustakaan buku domain publik yang dikurasi relawan. Hak cipta tiap judul mengikuti keterangan di katalog asalnya.</span>
        <button className="text-link" onClick={onOpenShelf}>Kembali ke rak <Check size={14} /></button>
      </div>

      {detailEntry && (
        <Modal title={detailEntry.title} subtitle={detailEntry.author} onClose={() => setDetailEntry(null)} size="md" footer={
          <>
            {(detailEntry as OpdsEntry & { home?: string }).home && <a className="btn btn-ghost" href={(detailEntry as OpdsEntry & { home?: string }).home} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Buka di situs asal</a>}
            <span className="flex-spacer" />
            <button className="btn btn-primary" onClick={() => { void downloadEntry(detailEntry); setDetailEntry(null); }} disabled={downloadingId === detailEntry.id}><Download size={16} /> {downloaded[detailEntry.id] ? 'Sudah di rak' : 'Unduh & tambahkan ke rak'}</button>
          </>
        }>
          <div className="opds-detail">
            <img src={generateCoverDataUrl(detailEntry.title, detailEntry.author, detailEntry.id)} alt="" />
            <div>
              <p className="opds-summary">{detailEntry.summary || 'Katalog tidak menyertakan sinopsis untuk judul ini. Buka halaman asal untuk informasi lebih lanjut.'}</p>
              <dl className="opds-facts">
                <div><dt>Domain publik</dt><dd>Project Gutenberg</dd></div>
                <div><dt>Format tersedia</dt><dd>EPUB, Kindle, teks</dd></div>
                <div><dt>Bahasa</dt><dd>Mengikuti metadata katalog</dd></div>
              </dl>
            </div>
          </div>
        </Modal>
      )}

      {addOpen && (
        <Modal title="Tambah katalog OPDS" subtitle="Masukkan alamat umpan Atom/OPDS yang menyediakan buku untuk diunduh." onClose={() => setAddOpen(false)} size="md" footer={<><button className="btn btn-ghost" onClick={() => setAddOpen(false)}>Batal</button><button className="btn btn-primary" onClick={saveCatalog}>Simpan katalog</button></>}>
          <div className="form-stack">
            <label className="field"><span>Nama katalog</span><input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Contoh: Katalog Perpustakaan Kota" autoFocus /></label>
            <label className="field"><span>Alamat OPDS</span><input value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="https://contoh.org/opds.xml" inputMode="url" /></label>
            <p className="form-hint">Lumen membaca umpan OPDS 1/2 berbasis Atom. Unduhan memerlukan server lokal bawaan agar tidak terhalang CORS.</p>
          </div>
        </Modal>
      )}
    </div>
  );
}
