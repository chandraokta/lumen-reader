"""Generate original tiny fixture files for Lumen Reader's import tests."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import shutil

root = Path(__file__).resolve().parent.parent
out = root / 'tests' / 'fixtures'
out.mkdir(parents=True, exist_ok=True)

(out / 'uji-teks.txt').write_text('''Bab 1 — Pagi di Dermaga

Pelabuhan kecil itu bangun sebelum matahari. Perahu-perahu bersandar dalam barisan rapi, dan udara berbau garam serta kayu yang basah.

Seorang anak membawa ember berisi air tawar. Ia berjalan pelan di papan dermaga agar airnya tidak tumpah.

Bab 2 — Siang yang Panjang

Matahari naik tinggi dan bayangan tiang kapal memendek. Di warung dekat dermaga, orang-orang bercerita tentang laut dengan suara rendah.

Menjelang sore, angin berubah arah. Layar-layar kecil mulai terisi, dan dermaga kembali ramai oleh kepulangan.
''', encoding='utf-8')

(out / 'uji-markdown.md').write_text('''# Catatan dari Balik Jendela

## Bab Satu: Kopi yang Lupa Didinginkan

Pagi ini hujan turun sangat pelan. Saya duduk di dekat jendela dan membiarkan kopi menjadi dingin.

Ada sesuatu yang melegakan tentang tidak terburu-buru. Halaman buku terbuka di meja, belum selesai, dan itu tidak apa-apa.

## Bab Dua: Buku yang Kembali

Sorenya saya membaca ulang catatan lama. Ternyata kalimat yang dulu biasa saja kini terasa berbeda.

Setiap buku punya waktu kedatangannya sendiri. Hari ini saya belajar menunggu tanpa kehilangan rasa ingin tahu.
''', encoding='utf-8')

(out / 'uji-html.html').write_text('''<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Surat untuk Pembaca</title></head><body>
<h1>Surat untuk Pembaca</h1>
<p>Ada buku yang selesai dibaca sekali lalu dilupakan. Ada pula buku yang dibaca bertahun-tahun dan tetap menemukan kalimat baru.</p>
<h2>Bab Satu — Tentang Perpustakaan Kecil</h2>
<p>Perpustakaan itu hanya selebar dapur. Raknya terbuat dari kayu jati tua dan dijaga seorang ibu yang hafal judul setiap buku.</p>
<p>Di sinilah saya pertama kali belajar bahwa membaca bisa menjadi tindakan menjaga.</p>
<h2>Bab Dua — Tentang Pulang</h2>
<p>Sepuluh tahun kemudian saya kembali. Rak-raknya sudah berganti warna, tetapi bau kertas dan tehnya masih sama.</p>
<p>Saya meminjam satu buku, lalu pulang dengan perasaan bahwa ada bagian dari diri saya yang baru saja dikembalikan.</p>
</body></html>''', encoding='utf-8')

(out / 'uji-rtf.rtf').write_text(r'''{\rtf1\ansi\deff0 {\fonttbl {\f0 Georgia;}}
\pard\b\fs36 Catatan RTF\par
\pard\b0\fs24 Ini adalah dokumen RTF kecil untuk menguji impor.\par
Paragraf kedua tetap terbaca setelah tanda kurung kurawal dan kontrol kata dibersihkan.\par
Bab Dua\par
Isi bagian kedua juga tidak panjang. Cukup untuk memastikan pemisah bab bekerja.\par
}''', encoding='utf-8')

(out / 'uji-fb2.fb2').write_text('''<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0">
<description><title-info><book-title>Lentera di Tepi Sawah</book-title><author><first-name>Raka</first-name><last-name>Pradana</last-name></author><lang>id</lang></title-info></description>
<body>
<section><title><p>Bab 1 — Senja</p></title><p>Lentera itu menyala setiap senja, meskipun belum ada bintang yang tampak.</p><p>Orang-orang Desa Sumber menyebutnya lentera penunjuk arah pulang.</p></section>
<section><title><p>Bab 2 — Bintang Pertama</p></title><p>Malam itu bintang pertama muncul tepat di atas sawah.</p><empty-line/><p>Seorang anak mengangkat kepalanya, lalu tersenyum.</p></section>
</body>
</FictionBook>''', encoding='utf-8')

# DOCX with headings using python-docx
try:
    from docx import Document
    doc = Document()
    doc.add_heading('Buku Catatan Dokumen', 0)
    doc.add_heading('Bab Satu: Meja Kayu', level=1)
    doc.add_paragraph('Meja itu menyimpan bekas tetesan tinta dan goresan penggaris. Ia menjadi saksi dari puluhan halaman yang ditulis lalu dihapus.')
    doc.add_paragraph('Di laci paling bawah ada buku kecil bersampul kain biru.')
    doc.add_heading('Bab Dua: Halaman Terakhir', level=1)
    doc.add_paragraph('Halaman terakhir tidak berisi kesimpulan. Ia hanya berisi satu pertanyaan yang ditulis dengan huruf besar.')
    doc.add_paragraph('Pertanyaan itu masih menunggu jawaban sampai hari ini.')
    doc.save(out / 'uji-docx.docx')
except Exception as exc:
    print('docx skipped', exc)

# Minimal ODT with two headings and paragraphs
odt_content = '''<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:xlink="http://www.w3.org/1999/xlink" office:version="1.3"><office:body><office:text>
<text:h text:outline-level="1">Peta Kecil ODT</text:h>
<text:h text:outline-level="2">Bab Satu — Jalan Setapak</text:h>
<text:p>Jalan setapak itu berkelok di antara kebun teh. Langkah pertama selalu terasa paling berat.</text:p>
<text:p>Setelah beberapa menit, napas mulai mengikuti irama langkah.</text:p>
<text:h text:outline-level="2">Bab Dua — Puncak</text:h>
<text:p>Dari puncak, kabut terlihat seperti laut yang belum tenang.</text:p>
<text:p>Kami duduk dan membagi satu roti.</text:p>
</office:text></office:body></office:document-content>'''
manifest = '''<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.3"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>'''
with ZipFile(out / 'uji-odt.odt', 'w') as z:
    z.writestr('mimetype', 'application/vnd.oasis.opendocument.text', compress_type=ZIP_STORED)
    z.writestr('META-INF/manifest.xml', manifest)
    z.writestr('content.xml', odt_content)

# Minimal EPUB 3 with two chapters and an inline SVG illustration
container = '''<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'''
opf = '''<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:uuid:lumen-test-epub</dc:identifier><dc:title>Rumah di Antara Dua Halaman</dc:title><dc:creator>Maya Aksara</dc:creator><dc:language>id</dc:language><dc:publisher>Lumen Test Press</dc:publisher><dc:subject>Fiksi</dc:subject><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="img" href="images/peta.svg" media-type="image/svg+xml" properties="cover-image"/><item id="c1" href="text/bab1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="text/bab2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>'''
nav = '''<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Daftar Isi</title></head><body><nav epub:type="toc"><ol><li><a href="text/bab1.xhtml">Bab 1: Halaman Pertama</a></li><li><a href="text/bab2.xhtml">Bab 2: Halaman Kedua</a></li></ol></nav></body></html>'''
svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450"><rect width="300" height="450" fill="#254b46"/><circle cx="212" cy="115" r="52" fill="#e9b65e"/><path d="M0 265L90 170L165 248L228 185L300 262V450H0Z" fill="#142e32"/></svg>'''
ch1 = '''<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Bab 1</title></head><body><h1>Bab 1: Halaman Pertama</h1><p>Buku ini dimulai dari sebuah rumah yang hanya muncul ketika seseorang membuka halamannya.</p><figure><img src="../images/peta.svg" alt="Ilustrasi bukit dan matahari"/><figcaption>Peta kecil menuju rumah itu.</figcaption></figure><p>Di ambang pintunya tergantung sebuah papan kayu bertuliskan: “Masuklah pelan-pelan.”</p><p>Maya membuka pintu dan mendapati lampu kuning sudah menyala, seolah tahu ia akan datang.</p></body></html>'''
ch2 = '''<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Bab 2</title></head><body><h1>Bab 2: Halaman Kedua</h1><p>Di dalam rumah itu, setiap dinding adalah rak buku. Pintu-pintunya terbuat dari sampul lama yang dilapisi lak.</p><p>Maya mengambil satu buku, dan hujan di luar terdengar seperti nyanyian yang sudah lama menunggu untuk didengar.</p></body></html>'''
with ZipFile(out / 'uji-epub.epub', 'w') as z:
    z.writestr('mimetype', 'application/epub+zip', compress_type=ZIP_STORED)
    z.writestr('META-INF/container.xml', container, compress_type=ZIP_DEFLATED)
    z.writestr('OEBPS/content.opf', opf, compress_type=ZIP_DEFLATED)
    z.writestr('OEBPS/nav.xhtml', nav, compress_type=ZIP_DEFLATED)
    z.writestr('OEBPS/images/peta.svg', svg, compress_type=ZIP_DEFLATED)
    z.writestr('OEBPS/text/bab1.xhtml', ch1, compress_type=ZIP_DEFLATED)
    z.writestr('OEBPS/text/bab2.xhtml', ch2, compress_type=ZIP_DEFLATED)

# Single image book fixture
shutil.copyfile(root / 'public' / 'icon-192.png', out / 'uji-gambar.png')
print('fixtures ready:', [p.name for p in out.iterdir()])
