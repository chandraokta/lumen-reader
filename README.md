# Lumen Reader

**Ruang baca lokal-first yang tenang, lengkap, dan sepenuhnya milikmu.**

Lumen Reader adalah aplikasi pembaca ebook independen: rak buku pribadi, impor berbagai format, pembaca yang dapat diatur, anotasi, TTS, statistik, katalog OPDS, dan cadangan — semuanya berjalan lokal di perangkat. Nama, ikon, antarmuka, teks, sampul, komik, dan PDF contoh dibuat orisinal untuk proyek ini.

**Situs resmi:** <https://chandraokta.github.io/lumen-reader/> · **Aplikasi web:** <https://chandraokta.github.io/lumen-reader/app/>

![Beranda Lumen Reader](docs/screens/01-home.png)

## Fitur

- **Rak buku**: impor banyak berkas atau seret-lepas, deteksi duplikat, pencarian, filter Semua/Sedang dibaca/Favorit/Belum dibaca/Selesai, urutan, tampilan kisi/daftar, favorit, rating, label/koleksi, edit metadata, ganti sampul, hapus, detail buku.
- **Format**: EPUB 2/3, PDF, TXT, Markdown, HTML, RTF, FB2/FB2.zip, **CHM Help**, DOCX, ODT, CBZ, **CBR/RAR5**, gambar, dan ZIP.
- **CHM Help**: ekstraksi lokal dengan mesin 7-Zip WebAssembly; daftar isi diambil dari `.hhc`, halaman HTML dibersihkan, gambar lokal disematkan, lalu dibaca seperti buku lain dengan pencarian, tema, TTS, dan anotasi.
- **PDF lengkap**: render halaman dengan PDF.js 6.5.438; semua aset pendukung ikut dibundel — CMap CJK/CID, data font standar, profil ICC, serta decoder WASM **OpenJPEG (JPEG 2000)**, **JBIG2**, dan qcms. Jadi halaman yang memakai gambar JPEG 2000, teks CJK non-embedded, atau font standar tidak lagi tampil putih kosong. Jika satu halaman benar-benar gagal dirender, pembaca menampilkan pesan dan tombol **Coba render lagi**, bukan kanvas putih tanpa penjelasan.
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

## Unduh

| Platform | Berkas | Ukuran |
|---|---|---|
| Android 8.0+ | [`Lumen-Reader-v1.2.1.apk`](Lumen-Reader-v1.2.1.apk) | ±6,6 MB |
| Windows 10/11 64-bit | [`Lumen-Reader-Windows.exe`](https://github.com/chandraokta/lumen-reader/releases/latest/download/Lumen-Reader-Windows.exe) (portable, di GitHub Release) | ±96 MB |
| Web / PWA | <https://chandraokta.github.io/lumen-reader/app/> | — |
| Situs fitur & unduhan | <https://chandraokta.github.io/lumen-reader/> | — |

Unduhan stabil di GitHub Releases: [`Lumen-Reader-Android.apk`](https://github.com/chandraokta/lumen-reader/releases/latest/download/Lumen-Reader-Android.apk) · [`Lumen-Reader-Windows.exe`](https://github.com/chandraokta/lumen-reader/releases/latest/download/Lumen-Reader-Windows.exe)

## APK Android

APK siap pasang ada di folder ini: **`Lumen-Reader-v1.2.1.apk`**.

- Package `id.lumen.reader`, nama **Lumen Reader**, versi 1.2.1 (`versionCode 5`).
- SHA-256 APK: `91a7a5c959564313237ea03e7d4963bed20a64c2912fc200b08f8326cd7a8306`.
- Android 8.0+ (`minSdk 26`), `targetSdk 37`.
- Dibangun sebagai aplikasi Capacitor WebView; semua aset web, WASM CHM, WASM RAR, PDF.js + worker + CMap + font standar + OpenJPEG/JBIG2/qcms WASM + ICC, ikon, dan splash tertanam di APK. Tidak perlu server untuk membaca buku.
- Ditandatangani kunci rilis lokal proyek (APK Signature Scheme v2) dan sudah lolos `zipalign` 16 KB.
- Salin APK ke perangkat, izinkan pemasangan dari sumber tidak dikenal bila diminta, lalu instal. Impor berkas lewat tombol **Impor buku**.
- Katalog OPDS, unduhan, dan kamus memakai HTTP native Android (CapacitorHttp), sehingga tidak bergantung pada header CORS situs sumber.
- APK adalah pembungkus WebView. Integrasi Android khusus seperti widget, pintasan beranda, notifikasi latar, tombol headset, dan asosiasi “buka dengan” untuk berkas belum tersedia.

Status verifikasi: build Gradle rilis, tanda tangan, alignment, manifest, serta isi aset APK sudah diperiksa. APK belum dijalankan di perangkat/emulator Android nyata oleh pembuat build ini; pengujian UI dilakukan di Chrome terhadap build web yang sama.

## Desktop Windows

Versi Windows tersedia sebagai satu berkas portable **Electron**: `Lumen-Reader-Windows.exe` (di GitHub Releases, ±96 MB). Cukup jalankan; tidak ada wizard instalasi. Data buku tersimpan di profil aplikasi di komputer.

- Build: **Electron 39.8.10** dengan renderer build web yang sama (React/TypeScript, 7z-wasm, pdf.js + seluruh aset pendukung, unrar WASM).
- **Server lokal loopback** dijalankan di dalam aplikasi dari `app/server.mjs`; server ini menyajikan renderer dan proksi `/api/proxy` serta `/api/download`, sehingga katalog Gutenberg/OPDS dan kamus daring bekerja tanpa masalah CORS.
- Jendela 1280×880 (minimum 860×620), menu bawaan disembunyikan, tautan eksternal dibuka di browser default, satu instance aplikasi, riwayat/IndexedDB tersimpan di profil Electron.
- Server hanya mendengarkan `127.0.0.1` pada port acak; tidak ada eksposur jaringan.
- Berkas belum ditandatangani sertifikat komersial, jadi Windows SmartScreen dapat menampilkan peringatan: pilih **Informasi selengkapnya → Jalankan tetap**.
- **Status verifikasi:** `electron-builder` berhasil membuat paket portable, isi `app.asar` sudah diperiksa (main process, server, renderer, WASM, sampel). Peluncuran GUI Electron belum dapat diuji di lingkungan otomasi ini karena runtime Electron ditolak oleh host; uji UI lengkap dilakukan pada Chrome terhadap build renderer yang sama. Uji coba manual di Windows 10/11 tetap disarankan.
- Bangun ulang desktop:

```powershell
cd app
npm install
npm run desktop:prepare   # build web (prebuild menyalin aset PDF.js) + salin dist & server.mjs ke desktop/renderer
cd ../desktop
npm install
npm run build             # portable exe -> desktop/dist/Lumen-Reader-Windows-1.2.1.exe
```

Butuh Node.js 22+ dan koneksi internet sekali untuk mengunduh runtime Electron. `desktop/renderer`, `desktop/server.mjs`, `desktop/dist`, dan `desktop/node_modules` tidak di-commit (dibangkitkan oleh `desktop:prepare`/build).

## Menjalankan versi web

Butuh Node.js 22+.

```powershell
cd app
npm install
npm run build       # prebuild otomatis menyalin aset PDF.js ke public/pdfjs lalu Vite build
npm run start
```

Buka <http://127.0.0.1:4173>. Server hanya mendengarkan `127.0.0.1` dan menyediakan proksi lokal untuk katalog/unduhan/kamus. Data tersimpan di IndexedDB browser.

Untuk mode pengembangan: `npm run dev` (predev menyalin aset PDF.js lebih dulu).

### Situs & versi web di GitHub Pages

- **Landing page SEO:** <https://chandraokta.github.io/lumen-reader/> — metadata lengkap (title, description, canonical, Open Graph, Twitter Card, JSON-LD `SoftwareApplication` + `FAQPage` + `WebSite`), `robots.txt`, `sitemap.xml`, gambar sosial 1200×630, serta desain responsif.
- **Aplikasi web/PWA:** <https://chandraokta.github.io/lumen-reader/app/> — build Vite dengan `VITE_BASE_PATH=/lumen-reader/app/`, service worker & manifest ikut di bawah subpath tersebut, termasuk aset PDF.js (`/lumen-reader/app/pdfjs/...`).
- Workflow **GitHub Actions** `.github/workflows/pages.yml` menjalankan `npm ci`, `npm run build` (prebuild menyalin aset PDF.js), menyalin `app/dist` ke `site/app`, lalu men-deploy folder `site` ke GitHub Pages setiap push ke `main`.
- Di hosting statis, proksi `/api/*` tidak ada. Katalog Gutenberg tetap bisa dijelajahi lewat fallback CORS, tetapi unduhan OPDS langsung bergantung pada CORS katalog. Untuk pengalaman OPDS penuh, gunakan APK, aplikasi Windows, atau server lokal.

### Membangun ulang APK

Butuh JDK 21, Android SDK (platform + build-tools 37), dan Gradle wrapper yang sudah ada di `app/android`.

```powershell
cd app
npm install
npm run android:apk
```

Skrip membangun web, menyinkronkan aset (termasuk `public/pdfjs`) ke proyek Capacitor, menjalankan `gradlew assembleRelease`, lalu menyalin APK ke root. **Kunci rilis dan kata sandinya tidak disertakan dalam repo publik.** Tanpa kunci, build rilis ditandatangani dengan kunci debug Android agar tetap dapat dipasang untuk pengujian lokal. Untuk distribusi/update resmi, buat keystore sendiri dan letakkan `keystore.properties` (tidak boleh di-commit) di `app/android/` berisi `keystore.file`, `keystore.password`, `key.alias`, dan `key.password`. APK yang disertakan di repo ini ditandatangani dengan kunci rilis lokal pembuat aslinya; sidik jari sertifikatnya dapat diperiksa dengan `apksigner verify --print-certs`.

## Pengujian

```powershell
cd app
npm run typecheck
npm test                # core, imports, chm, pdf-regression, pwa-mobile, safe-area, extras
npm run test:online     # OPDS Gutenberg: jelajah → unduh → baca EPUB → katalog kustom
npm run test:pdf        # hanya regresi PDF
```

Tes khusus situs/desktop (opsional, butuh server preview):

```powershell
# setelah build Pages: VITE_BASE_PATH='/lumen-reader/app/'; npm run build
# salin app/dist ke ../Lumen-Reader-Public/site/app (atau ../site di checkout publik), lalu:
node tests/pages-preview-server.mjs      # http://127.0.0.1:4176/lumen-reader/
$env:SITE_PREVIEW_URL='http://127.0.0.1:4176/lumen-reader/'; node tests/site.mjs
node tests/github-pages.mjs             # preview subpath di port 4174
node tests/desktop.mjs                  # butuh Electron terpasang di desktop/
```

- **Core**: buka buku, progres tidak meloncat, balik halaman, cari teks, daftar isi, penanda, pilih teks → markah, ganti tema/gulir, Speed read, panel TTS, sesi/statistik, PDF pindah halaman, komik CBZ, ekspor cadangan.
- **Imports & restore**: 10 format fixture (DOCX, EPUB bergambar, FB2, PNG, HTML, CBR RAR5, Markdown, ODT, RTF, TXT) + PDF/CBZ bawaan, cadangan ZIP dipulihkan di profil baru.
- **CHM**: tes memakai `C:/Program Files/7-Zip/7-zip.chm` bila tersedia (dapat diatur lewat `CHM_FIXTURE`); jika tidak ada, tes dilewati. Pada mesin pengembangan: 70 bab/23.244 kata untuk `7-zip.chm`, dan `AIMP-en.chm` menghasilkan 109 bab dengan 15 halaman bergambar tersemat.
- **PDF regression** (`tests/pdf-regression.mjs`): fixture PDF dua halaman dengan halaman kedua berupa gambar **JPEG 2000** (`jpx-interior.pdf`) dirender dengan `openjpeg.wasm`; sebelumnya halaman kedua putih kosong dan PDF.js menulis `Ensure that the wasmUrl API parameter is provided`, sekarang rasio piksel bertinta 98%. Juga menguji PDF font standar non-embedded (`nonembedded-helvetica.pdf`) halaman 1–2 dan memastikan aset `pdfjs/wasm/openjpeg.wasm`, `jbig2.wasm`, CMap, font standar, ICC dapat diakses.
- **PWA & mobile**: offline reload + buka buku dari IndexedDB, viewport 390 px tanpa overflow, mode gelap; precache kini mencakup aset PDF.js (CMap/font/WASM/ICC).
- **Safe area / edge-to-edge**: simulasi inset status bar 38 px dan gesture bar 24 px pada viewport 390 px; tombol kembali, judul, kemajuan, kontrol PDF, dan kontrol komik berada di dalam area sentuh aman; toolbar, teks, dan bilah bawah diuji tidak saling bertumpuk.
- **Extras**: pencarian/filter/detail/rating, kamus “Hujan”, buat/edit catatan, impor duplikat dilewati.
- **Online**: 25 kartu Gutenberg, unduhan, impor EPUB ±130.000 kata, pembacaan banyak bab, katalog kustom.
- **Situs & SEO**: `tests/site.mjs` memeriksa title/description, canonical, Open Graph, Twitter Card, JSON-LD `SoftwareApplication` + `FAQPage` (7 pertanyaan), heading, alt gambar, tautan keluar `noopener`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, OG image, overflow 1440/1024/768/390/360 px, dan menu mobile.
- **GitHub Pages subpath**: `tests/github-pages.mjs` memeriksa render di `/lumen-reader/app/`, manifest/scope, service worker, reload offline, dan akses sampel PDF di subpath.

**Belum diuji:** output suara TTS nyata di perangkat bersuara, instalasi/peluncuran APK di perangkat Android nyata, peluncuran GUI EXE Electron di lingkungan otomasi ini, RAR terenkripsi/multi-volume, OPDS di luar Gutenberg, atau aksesibilitas dengan pembaca layar.

## Struktur

```text
Lumen-Reader-Public/
├─ README.md
├─ LICENSE
├─ THIRD_PARTY_NOTICES.md
├─ Lumen-Reader-v1.2.1.apk
├─ Mulai-Lumen.cmd
├─ docs/screens/             ← tangkapan layar aplikasi
├─ site/                     ← landing page SEO + aset situs
│  ├─ index.html, 404.html, robots.txt, sitemap.xml, site.webmanifest
│  └─ assets/               ← CSS, JS, font, ikon, og-cover, screenshot WebP
├─ desktop/                  ← aplikasi Windows Electron (main.cjs, server.mjs)
├─ .github/workflows/pages.yml ← build & deploy GitHub Pages
└─ app/
   ├─ src/                   ← React + TypeScript
   │  ├─ reader/             ← ReflowReader, PdfReader, ComicReader, TtsPanel, Reader
   │  ├─ views/              ← Home, Shelf, Notes, Stats, Discover, Settings, Detail
   │  ├─ lib/                ← importers, CHM (7z-wasm), pdfjsOptions, statistik, tema, utilitas
   │  ├─ data/               ← IndexedDB, store, buku contoh orisinal
   │  └─ components/
   ├─ public/                ← ikon, manifest PWA, PDF & CBZ contoh; pdfjs/ dihasilkan prebuild
   ├─ scripts/               ← pembuat sampel, ikon, fixture, build APK, prepare-pdfjs-assets
   ├─ tests/                 ← E2E Playwright + fixture + pdf-fixtures
   ├─ android/               ← proyek Capacitor Android + Gradle wrapper
   ├─ server.mjs             ← server statis + proksi lokal (dipakai web & Electron)
   ├─ dist/                  ← hasil build web
   └─ package.json, vite.config.ts, capacitor.config.ts
```

## Keterbatasan

- Format yang belum didukung: MOBI/AZW3/PRC, DjVu, UMD, MHTML, dan buku ber-DRM.
- PDF dirender per halaman; belum ada pencarian teks PDF, TTS PDF, anotasi/form/handwriting, atau cetak PDF. PDF terkunci kata sandi belum didukung.
- TTS memakai suara browser/OS; belum berjalan di latar Android atau lewat tombol headset.
- Belum ada impor font kustom (TTF), PIN/biometrik, kamus offline, terjemahan mesin.
- Belum ada sinkronisasi cloud (Dropbox/Drive/WebDAV/FTP) atau cadangan otomatis; cadangan bersifat manual.
- OPDS: pencarian katalog dilakukan pada kartu yang sudah dimuat; belum ada autentikasi OPDS.
- CBR diuji pada arsip RAR5 tidak terenkripsi.
- APK berjalan di dalam WebView; belum ada widget, pintasan, receiver berbagi, atau kontrol perangkat keras/sensor.

## Lisensi

Kode dan aset orisinal Lumen Reader dilisensikan di bawah **MIT License** — lihat `LICENSE`. Komponen pihak ketiga memakai lisensi masing-masing; ringkasannya ada di `THIRD_PARTY_NOTICES.md`.
