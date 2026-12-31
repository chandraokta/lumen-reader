# Lumen Reader

**Ruang baca lokal-first yang tenang, lengkap, dan sepenuhnya milikmu.**

Lumen Reader adalah aplikasi pembaca ebook independen: rak buku pribadi, impor berbagai format, pembaca yang dapat diatur, anotasi, TTS, statistik, katalog OPDS, dan cadangan — semuanya berjalan lokal di perangkat. Nama, ikon, antarmuka, teks, sampul, komik, dan PDF contoh dibuat orisinal untuk proyek ini.

![Beranda Lumen Reader](docs/screens/01-home.png)

## Fitur

- **Rak buku**: impor banyak berkas atau seret-lepas, deteksi duplikat, pencarian, filter Semua/Sedang dibaca/Favorit/Belum dibaca/Selesai, urutan, tampilan kisi/daftar, favorit, rating, label/koleksi, edit metadata, ganti sampul, hapus, detail buku.
- **Format**: EPUB 2/3, PDF, TXT, Markdown, HTML, RTF, FB2/FB2.zip, **CHM Help**, DOCX, ODT, CBZ, **CBR/RAR5**, gambar, dan ZIP.
- **CHM Help**: ekstraksi lokal dengan mesin 7-Zip WebAssembly; daftar isi diambil dari `.hhc`, halaman HTML dibersihkan, gambar lokal disematkan, lalu dibaca seperti buku lain dengan pencarian, tema, TTS, dan anotasi.
- **Pembaca**: mode Halaman dan Gulir, halaman ganda, 6 tema (Kertas, Putih, Sepia, Sage, Grafit, AMOLED), 5 pilihan font, ukuran huruf, tinggi baris, jarak paragraf, margin, perataan, tebal/miring, hyphenation, gaya penerbit, penggaris baca, kecerahan, filter cahaya hangat, mode E-Ink, layar penuh.
- **Navigasi aman di semua format**: toolbar atas, bilah kemajuan bawah, panel samping, TTS, dan kontrol zoom PDF/komik menghormati status bar serta gesture/navigation bar perangkat. Saat bilah baca disembunyikan dengan mengetuk tengah halaman, bilah sistem Android ikut disembunyikan untuk mode baca imersif; muncul kembali saat bilah baca ditampilkan.
- **Fokus**: TTS Web Speech API (suara, kecepatan, nada, volume, timer tidur), **Speed read** 100–800 kpm, gulir/balik halaman otomatis, Screen Wake Lock.
- **Anotasi**: markah 5 warna, catatan, salin, cari teks terpilih, kamus daring, penanda halaman; panel penanda & catatan; halaman Catatan & Markah dengan pencarian, edit, hapus, serta ekspor Markdown/JSON.
- **Pencarian & kamus**: cari di rak; cari dalam buku reflowable dengan opsi peka huruf, kata utuh, dan regex. Kamus Inggris → fallback Wiktionary Indonesia.
- **Statistik**: total waktu, sesi, hari aktif, rentetan saat ini/terbaik, buku selesai, halaman, kata, rata-rata harian, grafik 7/30/90 hari, kalender bulanan, buku teratas, target harian.
- **PDF & komik**: zoom PDF 50–300%, sesuaikan lebar/halaman, lompat halaman, outline PDF, bookmark halaman; komik CBZ/CBR/gambar dengan zoom, rotasi, dan ketuk-dua kali.
- **Jelajahi katalog**: 3 katalog Project Gutenberg bawaan, tambah/hapus katalog OPDS kustom, saring lokal, muat halaman berikutnya, unduh EPUB/PDF/teks lalu baca offline.
- **Cadangan**: ekspor satu ZIP berisi seluruh buku, konten, PDF, halaman komik, progres, anotasi, sesi, pengaturan, dan katalog; pulihkan di profil browser/perangkat lain.
- **Privasi & tampilan**: tanpa akun, iklan, pelacak, atau telemetri. Mode terang/gelap/ikuti sistem, 6 warna aksen, responsif ponsel–desktop, PWA installable dan offline.

### Tangkapan layar

| | |
|---|---|
| ![Rak buku](docs/screens/02-shelf.png) **Rak Buku** | ![Pembaca](docs/screens/07-reader-fixed.png) **Pembaca halaman** |
| ![CHM](docs/screens/51-reader-chm-start.png) **Pembaca CHM** | ![Daftar isi CHM](docs/screens/52-reader-chm-toc.png) **Daftar isi CHM** |
| ![PDF](docs/screens/16-reader-pdf.png) **PDF** | ![Komik](docs/screens/17-reader-comic.png) **Komik CBZ** |
| ![Statistik](docs/screens/15-stats-after-reading.png) **Statistik** | ![Ponsel aman](docs/screens/61-mobile-safe-reader.png) **Ponsel — area aman** |

## APK Android

APK siap pasang ada di folder ini: **`Lumen-Reader-v1.1.1.apk`**.

- Package `id.lumen.reader`, nama **Lumen Reader**, versi 1.1.1 (`versionCode 3`).
- SHA-256 APK: `325dfac7b6baa173c5133f535878d939fb362cd15c876e6aeccc725e4c3bb5ff`.
- Android 8.0+ (`minSdk 26`), `targetSdk 37`.
- Dibangun sebagai aplikasi Capacitor WebView; semua aset web, WASM CHM, WASM RAR, PDF worker, ikon, dan splash tertanam di APK. Tidak perlu server untuk membaca buku.
- Ditandatangani kunci rilis lokal proyek (APK Signature Scheme v2) dan sudah lolos `zipalign` 16 KB.
- Salin APK ke perangkat, izinkan pemasangan dari sumber tidak dikenal bila diminta, lalu instal. Impor berkas lewat tombol **Impor buku**.
- Katalog OPDS, unduhan, dan kamus memakai HTTP native Android (CapacitorHttp), sehingga tidak bergantung pada header CORS situs sumber.
- APK adalah pembungkus WebView. Integrasi Android khusus seperti widget, pintasan beranda, notifikasi latar, tombol headset, dan asosiasi “buka dengan” untuk berkas belum tersedia.

Status verifikasi: build Gradle rilis, tanda tangan, alignment, manifest, serta isi aset APK sudah diperiksa. APK belum dijalankan di perangkat/emulator Android nyata oleh pembuat build ini; pengujian UI dilakukan di Chrome terhadap build web yang sama.

## Menjalankan versi web

Butuh Node.js 22+.

```powershell
cd app
npm install
npm run build
npm run start
```

Buka <http://127.0.0.1:4173>. Server hanya mendengarkan `127.0.0.1` dan menyediakan proksi lokal untuk katalog/unduhan/kamus. Data tersimpan di IndexedDB browser.

Untuk mode pengembangan: `npm run dev`.

### Membangun ulang APK

Butuh JDK 21, Android SDK (platform + build-tools 37), dan Gradle wrapper yang sudah ada di `app/android`.

```powershell
cd app
npm install
npm run android:apk
```

Skrip membangun web, menyinkronkan aset ke proyek Capacitor, menjalankan `gradlew assembleRelease`, lalu menyalin APK ke root. **Kunci rilis dan kata sandinya tidak disertakan dalam repo publik.** Tanpa kunci, build rilis ditandatangani dengan kunci debug Android agar tetap dapat dipasang untuk pengujian lokal. Untuk distribusi/update resmi, buat keystore sendiri dan letakkan `keystore.properties` (tidak boleh di-commit) di `app/android/` berisi `keystore.file`, `keystore.password`, `key.alias`, dan `key.password`. APK yang disertakan di repo ini ditandatangani dengan kunci rilis lokal pembuat aslinya; sidik jari sertifikatnya dapat diperiksa dengan `apksigner verify --print-certs`.

## Pengujian

```powershell
cd app
npm run typecheck
npm test                # core, imports, chm, pwa-mobile, extras
npm run test:online     # OPDS Gutenberg: jelajah → unduh → baca EPUB → katalog kustom
```

- **Core**: buka buku, progres tidak meloncat, balik halaman, cari teks, daftar isi, penanda, pilih teks → markah, ganti tema/gulir, Speed read, panel TTS, sesi/statistik, PDF pindah halaman, komik CBZ, ekspor cadangan.
- **Imports & restore**: 10 format fixture (DOCX, EPUB bergambar, FB2, PNG, HTML, CBR RAR5, Markdown, ODT, RTF, TXT) + PDF/CBZ bawaan, cadangan ZIP dipulihkan di profil baru.
- **CHM**: tes memakai `C:/Program Files/7-Zip/7-zip.chm` bila tersedia (dapat diatur lewat `CHM_FIXTURE`); jika tidak ada, tes dilewati. Pada mesin pengembangan: 70 bab/23.244 kata untuk `7-zip.chm`, dan `AIMP-en.chm` menghasilkan 109 bab dengan 15 halaman bergambar tersemat.
- **PWA & mobile**: offline reload + buka buku dari IndexedDB, viewport 390 px tanpa overflow, mode gelap.
- **Safe area / edge-to-edge**: simulasi inset status bar 38 px dan gesture bar 24 px pada viewport 390 px; tombol kembali, judul, kemajuan, kontrol PDF, dan kontrol komik berada di dalam area sentuh aman; toolbar, teks, dan bilah bawah diuji tidak saling bertumpuk.
- **Extras**: pencarian/filter/detail/rating, kamus “Hujan”, buat/edit catatan, impor duplikat dilewati.
- **Online**: 25 kartu Gutenberg, unduhan, impor EPUB ±130.000 kata, pembacaan banyak bab, katalog kustom.

**Belum diuji:** output suara TTS nyata di perangkat bersuara, instalasi/peluncuran APK di perangkat Android nyata, RAR terenkripsi/multi-volume, OPDS di luar Gutenberg, atau aksesibilitas dengan pembaca layar.

## Struktur

```text
Lumen-Reader-Public/
├─ README.md
├─ LICENSE
├─ THIRD_PARTY_NOTICES.md
├─ Lumen-Reader-v1.1.1.apk
├─ Mulai-Lumen.cmd
├─ docs/screens/             ← tangkapan layar aplikasi
└─ app/
   ├─ src/                   ← React + TypeScript
   │  ├─ reader/             ← ReflowReader, PdfReader, ComicReader, TtsPanel, Reader
   │  ├─ views/              ← Home, Shelf, Notes, Stats, Discover, Settings, Detail
   │  ├─ lib/                ← importers, CHM (7z-wasm), statistik, tema, utilitas
   │  ├─ data/               ← IndexedDB, store, buku contoh orisinal
   │  └─ components/
   ├─ public/                ← ikon, manifest PWA, PDF & CBZ contoh
   ├─ scripts/               ← pembuat sampel, ikon, fixture, build APK
   ├─ tests/                 ← E2E Playwright + fixture
   ├─ android/               ← proyek Capacitor Android + Gradle wrapper
   ├─ server.mjs             ← server statis + proksi lokal
   ├─ dist/                  ← hasil build web
   └─ package.json, vite.config.ts, capacitor.config.ts
```

## Keterbatasan

- Format yang belum didukung: MOBI/AZW3/PRC, DjVu, UMD, MHTML, dan buku ber-DRM.
- PDF dirender per halaman; belum ada pencarian teks PDF, TTS PDF, anotasi/form/handwriting, atau cetak PDF.
- TTS memakai suara browser/OS; belum berjalan di latar Android atau lewat tombol headset.
- Belum ada impor font kustom (TTF), PIN/biometrik, kamus offline, terjemahan mesin.
- Belum ada sinkronisasi cloud (Dropbox/Drive/WebDAV/FTP) atau cadangan otomatis; cadangan bersifat manual.
- OPDS: pencarian katalog dilakukan pada kartu yang sudah dimuat; belum ada autentikasi OPDS.
- CBR diuji pada arsip RAR5 tidak terenkripsi.
- APK berjalan di dalam WebView; belum ada widget, pintasan, receiver berbagi, atau kontrol perangkat keras/sensor.

## Lisensi

Kode dan aset orisinal Lumen Reader dilisensikan di bawah **MIT License** — lihat `LICENSE`. Komponen pihak ketiga memakai lisensi masing-masing; ringkasannya ada di `THIRD_PARTY_NOTICES.md`.
