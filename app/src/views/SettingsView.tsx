import { useRef, useState, type ReactNode } from 'react';
import {
  ArchiveRestore,
  BookOpen,
  Check,
  ChevronRight,
  Download,
  FileText,
  HardDrive,
  Info,
  Library,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useLibrary } from '../data/store';
import { Modal } from '../components/Modal';
import { LogoMark } from '../components/Brand';
import { BookCover } from '../components/BookCover';
import { cn, downloadBlob, formatBytes } from '../lib/utils';
import type { ReaderFontId, ReaderThemeId } from '../types';

const ACCENTS = [
  { color: '#2d6a55', name: 'Hijau pinus' },
  { color: '#9b5d3f', name: 'Terakota' },
  { color: '#3e6484', name: 'Biru senja' },
  { color: '#755a83', name: 'Ungu plum' },
  { color: '#a67c2e', name: 'Oker' },
  { color: '#8e4e59', name: 'Rosewood' },
];
const READER_THEMES: Array<{ id: ReaderThemeId; name: string; bg: string; fg: string }> = [
  { id: 'paper', name: 'Kertas', bg: '#f5ecd9', fg: '#3c3328' },
  { id: 'white', name: 'Putih', bg: '#ffffff', fg: '#202421' },
  { id: 'sepia', name: 'Sepia', bg: '#e8d6b4', fg: '#49351f' },
  { id: 'sage', name: 'Sage', bg: '#dfe8d8', fg: '#243b31' },
  { id: 'graphite', name: 'Grafit', bg: '#1b2020', fg: '#d9d6ca' },
  { id: 'black', name: 'AMOLED', bg: '#000000', fg: '#d9d9d3' },
];
const FONT_OPTIONS: Array<{ id: ReaderFontId; name: string }> = [
  { id: 'newsreader', name: 'Newsreader' },
  { id: 'manrope', name: 'Manrope' },
  { id: 'georgia', name: 'Georgia' },
  { id: 'times', name: 'Times' },
  { id: 'mono', name: 'Mono' },
];

function ToggleRow({ icon, title, description, checked, onChange }: { icon?: ReactNode; title: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="setting-toggle-row">
      {icon && <span className="setting-row-icon">{icon}</span>}
      <span className="setting-row-copy"><strong>{title}</strong>{description && <small>{description}</small>}</span>
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={cn('toggle', checked && 'is-on')} aria-hidden="true"><i /></span>
    </label>
  );
}

function RangeRow({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="range-row">
      <span className="range-head"><strong>{label}</strong><output>{value}{unit}</output></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function SettingsView({ notify }: { notify: (message: string, tone?: 'success' | 'error' | 'info') => void }) {
  const { settings, books, sessions, annotations, updateSettings, resetSettings, exportBackup, restoreBackup, restoreStarterShelf, clearEverything, clearStatistics } = useLibrary();
  const [exporting, setExporting] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ title: string; description: string; label: string; danger?: boolean; action: () => Promise<void> } | null>(null);
  const [showAbout, setShowAbout] = useState(false);
  const restoreInput = useRef<HTMLInputElement>(null);
  const backupSize = books.reduce((sum, b) => sum + b.fileSize, 0);
  const r = settings.reader;

  const doExport = async () => {
    setExporting(true);
    try {
      const blob = await exportBackup();
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `lumen-backup-${stamp}.zip`);
      notify(`Cadangan dibuat (${formatBytes(blob.size)}) berisi ${books.length} buku.`, 'success');
    } catch (error: any) {
      notify(error?.message ?? 'Gagal membuat cadangan.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const doRestore = async (file?: File) => {
    if (!file) return;
    setRestoreBusy(true);
    try {
      const result = await restoreBackup(file);
      notify(`Cadangan dipulihkan: ${result.restored} buku dikembalikan.`, 'success');
    } catch (error: any) {
      notify(error?.message ?? 'Gagal memulihkan cadangan.', 'error');
    } finally {
      setRestoreBusy(false);
      if (restoreInput.current) restoreInput.current.value = '';
    }
  };

  const ask = (options: NonNullable<typeof confirm>) => setConfirm(options);

  return (
    <div className="view settings-view">
      <header className="page-head">
        <div>
          <span className="eyebrow">SESUAIKAN RUANG BACAMU</span>
          <h1>Pengaturan</h1>
          <p className="page-lead">Lumen bekerja dengan caramu. Semua preferensi disimpan di perangkat ini.</p>
        </div>
      </header>

      <div className="settings-grid">
        <section className="settings-card">
          <div className="settings-card-head"><span className="settings-icon"><Palette size={19} /></span><div><h2>Tampilan aplikasi</h2><p>Suasana ruang baca di luar halaman buku.</p></div></div>
          <div className="theme-mode-grid">
            {([
              { id: 'light', label: 'Terang', icon: Sun },
              { id: 'dark', label: 'Gelap', icon: Moon },
              { id: 'auto', label: 'Ikuti sistem', icon: Monitor },
            ] as const).map(({ id, label, icon: Icon }) => (
              <button key={id} className={cn('theme-mode-btn', settings.themeMode === id && 'is-active')} onClick={() => updateSettings({ themeMode: id })}>
                <span><Icon size={19} /></span><strong>{label}</strong>{settings.themeMode === id && <Check size={15} />}
              </button>
            ))}
          </div>
          <div className="setting-block">
            <span className="setting-label">Warna aksen</span>
            <div className="accent-row">
              {ACCENTS.map((a) => (
                <button key={a.color} className={cn('accent-swatch', settings.accent === a.color && 'is-active')} style={{ background: a.color }} onClick={() => updateSettings({ accent: a.color })} aria-label={a.name} title={a.name}>{settings.accent === a.color && <Check size={15} />}</button>
              ))}
            </div>
          </div>
          <div className="setting-divider" />
          <ToggleRow icon={<Library size={18} />} title="Tampilkan progres di sampul" description="Garis tipis di bawah sampul buku yang sedang dibaca." checked={settings.showProgressOnCover} onChange={(v) => updateSettings({ showProgressOnCover: v })} />
          <ToggleRow icon={<ShieldCheck size={18} />} title="Konfirmasi sebelum menghapus" description="Minta persetujuan sebelum buku dan anotasinya dihapus." checked={settings.confirmDelete} onChange={(v) => updateSettings({ confirmDelete: v })} />
          <div className="setting-block">
            <span className="setting-label">Tampilan rak bawaan</span>
            <div className="segmented wide">
              <button className={cn(settings.libraryView === 'grid' && 'is-active')} onClick={() => updateSettings({ libraryView: 'grid' })}>Kisi sampul</button>
              <button className={cn(settings.libraryView === 'list' && 'is-active')} onClick={() => updateSettings({ libraryView: 'list' })}>Daftar rinci</button>
            </div>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card-head"><span className="settings-icon amber"><SlidersHorizontal size={19} /></span><div><h2>Pengalaman membaca</h2><p>Nilai awal untuk setiap buku yang kamu buka. Bisa diubah lagi dari pembaca.</p></div></div>
          <div className="setting-block">
            <span className="setting-label">Tema halaman</span>
            <div className="reader-theme-row">
              {READER_THEMES.map((t) => (
                <button key={t.id} className={cn('reader-theme-btn', r.themeId === t.id && 'is-active')} onClick={() => updateSettings({ reader: { themeId: t.id } })}>
                  <span style={{ background: t.bg, color: t.fg }}>Aa</span><small>{t.name}</small>
                </button>
              ))}
            </div>
          </div>
          <div className="two-col-ranges">
            <RangeRow label="Ukuran huruf" value={r.fontSize} min={14} max={34} step={1} unit=" px" onChange={(v) => updateSettings({ reader: { fontSize: v } })} />
            <RangeRow label="Tinggi baris" value={r.lineHeight} min={1.3} max={2.2} step={0.05} onChange={(v) => updateSettings({ reader: { lineHeight: v } })} />
            <RangeRow label="Margin halaman" value={r.margin} min={24} max={160} step={4} unit=" px" onChange={(v) => updateSettings({ reader: { margin: v } })} />
            <RangeRow label="Jarak paragraf" value={r.paragraphSpacing} min={0.3} max={2} step={0.05} onChange={(v) => updateSettings({ reader: { paragraphSpacing: v } })} />
          </div>
          <div className="field-row">
            <label className="field"><span>Jenis huruf</span>
              <select value={r.fontId} onChange={(e) => updateSettings({ reader: { fontId: e.target.value as ReaderFontId } })}>
                {FONT_OPTIONS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Mode halaman</span>
              <select value={r.pageMode} onChange={(e) => updateSettings({ reader: { pageMode: e.target.value as 'pages' | 'scroll' } })}>
                <option value="pages">Halaman berganti</option>
                <option value="scroll">Gulir tanpa henti</option>
              </select>
            </label>
          </div>
          <ToggleRow title="Dua halaman berdampingan" description="Untuk layar lebar; satu halaman di perangkat kecil." checked={r.dualPage} onChange={(v) => updateSettings({ reader: { dualPage: v } })} />
          <ToggleRow title="Animasi saat membalik halaman" checked={r.animatePages} onChange={(v) => updateSettings({ reader: { animatePages: v } })} />
          <ToggleRow title="Mode E-Ink" description="Hitam-putih, tanpa animasi, kontras tinggi untuk layar tinta elektronik." checked={r.eink} onChange={(v) => updateSettings({ reader: { eink: v } })} />
          <ToggleRow title="Penggaris baca" description="Pita fokus transparan yang mengikuti kursor saat membaca." checked={r.ruler} onChange={(v) => updateSettings({ reader: { ruler: v } })} />
          <ToggleRow title="Jaga layar tetap menyala" description="Menggunakan Screen Wake Lock bila browser mendukung." checked={r.keepAwake} onChange={(v) => updateSettings({ reader: { keepAwake: v } })} />
        </section>

        <section className="settings-card">
          <div className="settings-card-head"><span className="settings-icon blue"><Volume2 size={19} /></span><div><h2>Suara & target</h2><p>Atur temponya, lalu nikmati halaman dengan caramu.</p></div></div>
          <div className="two-col-ranges">
            <RangeRow label="Kecepatan suara TTS" value={settings.tts.rate} min={0.5} max={2} step={0.05} unit="×" onChange={(v) => updateSettings({ tts: { rate: v } })} />
            <RangeRow label="Nada suara TTS" value={settings.tts.pitch} min={0.5} max={1.8} step={0.05} onChange={(v) => updateSettings({ tts: { pitch: v } })} />
          </div>
          <RangeRow label="Target membaca harian" value={settings.dailyGoalMinutes} min={5} max={180} step={5} unit=" menit" onChange={(v) => updateSettings({ dailyGoalMinutes: v })} />
          <p className="form-hint">Pilihan suara bahasa dan timer tidur tersedia di panel Suara saat membaca.</p>
        </section>

        <section className="settings-card">
          <div className="settings-card-head"><span className="settings-icon violet"><HardDrive size={19} /></span><div><h2>Cadangan & pemulihan</h2><p>Bawa rak, anotasi, riwayat, dan pengaturanmu pindah perangkat.</p></div></div>
          <div className="backup-summary">
            <div><strong>{books.length}</strong><span>buku</span></div>
            <div><strong>{annotations.length}</strong><span>anotasi</span></div>
            <div><strong>{sessions.length}</strong><span>sesi baca</span></div>
            <div><strong>± {formatBytes(backupSize)}</strong><span>data buku</span></div>
          </div>
          <p className="settings-paragraph">Cadangan berisi buku, sampul, teks, PDF, halaman komik, posisi baca, anotasi, statistik, dan pengaturan. Berkas disimpan sebagai satu arsip ZIP di perangkatmu — tidak diunggah ke mana pun.</p>
          <div className="inline-actions">
            <button className="btn btn-primary" onClick={doExport} disabled={exporting}><Download size={17} /> {exporting ? 'Menyiapkan cadangan…' : 'Buat cadangan'}</button>
            <button className="btn btn-ghost" onClick={() => restoreInput.current?.click()} disabled={restoreBusy}><Upload size={16} /> {restoreBusy ? 'Memulihkan…' : 'Pulihkan dari cadangan'}</button>
            <input ref={restoreInput} type="file" accept=".zip,application/zip" hidden onChange={(e) => void doRestore(e.target.files?.[0])} />
          </div>
          <p className="form-hint">Memulihkan cadangan akan menggabungkan buku baru dan mengganti data dengan ID yang sama.</p>
        </section>

        <section className="settings-card">
          <div className="settings-card-head"><span className="settings-icon rose"><ArchiveRestore size={19} /></span><div><h2>Data & pemeliharaan</h2><p>Kendalikan apa yang tersimpan di perangkat ini.</p></div></div>
          <div className="settings-action-list">
            <button onClick={() => setShowAbout(true)}><span><Info size={17} /><span><strong>Tentang Lumen Reader</strong><small>Versi, dukungan format, dan catatan keterbatasan</small></span></span><ChevronRight size={17} /></button>
            <button onClick={() => ask({ title: 'Kosongkan semua statistik?', description: 'Semua sesi membaca dan riwayat waktu akan dihapus. Buku dan catatanmu tetap aman.', label: 'Kosongkan statistik', danger: true, action: async () => { await clearStatistics(); notify('Statistik membaca dikosongkan.'); } })}><span><FileText size={17} /><span><strong>Hapus semua statistik</strong><small>{sessions.length} sesi tercatat saat ini</small></span></span><ChevronRight size={17} /></button>
            <button onClick={() => ask({ title: 'Tambahkan kembali buku contoh?', description: 'Empat buku teks contoh akan dikembalikan jika belum ada di rak. Bukumu yang lain tidak tersentuh.', label: 'Pulihkan buku contoh', action: async () => { await restoreStarterShelf(); notify('Buku contoh dipulihkan.'); } })}><span><BookOpen size={17} /><span><strong>Pulihkan buku contoh</strong><small>Empat bacaan pembuka dari Lumen</small></span></span><ChevronRight size={17} /></button>
            <button onClick={() => ask({ title: 'Kembalikan pengaturan bawaan?', description: 'Tema, ukuran huruf, target harian, dan semua preferensi kembali ke nilai awal. Rak bukumu tidak berubah.', label: 'Reset pengaturan', action: async () => { await resetSettings(); notify('Pengaturan dikembalikan ke bawaan.'); } })}><span><RotateCcw size={17} /><span><strong>Reset semua pengaturan</strong><small>Tidak menghapus buku maupun anotasi</small></span></span><ChevronRight size={17} /></button>
            <button className="danger" onClick={() => ask({ title: 'Hapus seluruh isi perpustakaan?', description: `Semua ${books.length} buku, anotasi, posisi baca, dan statistik akan dihapus permanen dari perangkat ini. Buat cadangan terlebih dahulu bila ragu.`, label: 'Hapus semua data', danger: true, action: async () => { await clearEverything(); notify('Seluruh isi perpustakaan telah dihapus.'); } })}><span><Trash2 size={17} /><span><strong>Kosongkan perpustakaan</strong><small>Hapus semua buku dan data baca dari perangkat</small></span></span><ChevronRight size={17} /></button>
          </div>
        </section>
      </div>

      {confirm && (
        <Modal title={confirm.title} onClose={() => setConfirm(null)} size="sm" footer={
          <>
            <button className="btn btn-ghost" onClick={() => setConfirm(null)}>Batal</button>
            <button className={confirm.danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={async () => { const action = confirm.action; setConfirm(null); await action(); }}>{confirm.label}</button>
          </>
        }>
          <p className="modal-text">{confirm.description}</p>
        </Modal>
      )}

      {showAbout && (
        <Modal title="Tentang Lumen Reader" onClose={() => setShowAbout(false)} size="lg" footer={<button className="btn btn-primary" onClick={() => setShowAbout(false)}>Tutup</button>}>
          <div className="about-hero">
            <LogoMark size={58} />
            <div><h3>Lumen Reader <small>v1.2.1</small></h3><p>Ruang baca lokal-first yang tenang, lengkap, dan sepenuhnya milikmu.</p></div>
          </div>
          <div className="about-grid">
            <div><span className="about-label">DAPAT MEMBACA</span><p>EPUB, PDF, TXT, Markdown, HTML, RTF, FB2 (termasuk FB2.zip), CHM Help, DOCX, ODT, CBZ, CBR/RAR, dan berkas gambar.</p></div>
            <div><span className="about-label">FITUR UTAMA</span><p>Rak & koleksi, pencarian, anotasi dan penanda, TTS, pengaturan tipografi, dua halaman, gulir otomatis, penggaris baca, speed read, statistik, katalog OPDS, pembuka CHM, serta cadangan ZIP.</p></div>
            <div><span className="about-label">PRIVASI</span><p>Semua buku, catatan, dan statistik tersimpan di penyimpanan lokal browser (IndexedDB). Tidak ada akun, pelacak, atau iklan. Jaringan hanya dipakai saat kamu membuka katalog OPDS atau kamus daring.</p></div>
            <div><span className="about-label">TENTANG APLIKASI</span><p>Lumen Reader adalah pembaca ebook lokal-first yang independen. Antarmuka, ikon, teks, dan seluruh asetnya dibuat orisinal untuk proyek ini. Buku ber-DRM, sinkronisasi cloud, widget Android, dan format yang belum didukung tidak disertakan; PDF, komik, dan CHM diproses langsung di perangkat.</p></div>
          </div>
          <div className="about-format-list">
            {['EPUB', 'PDF', 'TXT', 'MD', 'HTML', 'RTF', 'FB2', 'CHM', 'DOCX', 'ODT', 'CBZ', 'CBR', 'IMG'].map((f) => <span key={f}>{f}</span>)}
          </div>
        </Modal>
      )}
    </div>
  );
}
