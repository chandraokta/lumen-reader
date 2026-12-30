import type { Book, BookFormat, Chapter } from '../types';
import { countWords, generateCoverDataUrl, stripHtml } from '../lib/utils';

export interface SeedEntry {
  book: Book;
  chapters: Chapter[];
}

interface SeedInput {
  id: string;
  title: string;
  author: string;
  format: BookFormat;
  tags: string[];
  description: string;
  palette: number;
  chapters: Array<{ title: string; html: string }>;
  addedAt: string;
  favorite?: boolean;
  rating?: number;
  language?: string;
}

function toChapter(bookId: string, index: number, title: string, html: string): Chapter {
  return {
    id: `${bookId}_c${index}`,
    title,
    html,
    text: stripHtml(html),
  };
}

function seedEntry(input: SeedInput): SeedEntry {
  const chapters = input.chapters.map((c, i) => toChapter(input.id, i + 1, c.title, c.html));
  const totalWords = chapters.reduce((sum, c) => sum + countWords(c.text), 0);
  const totalChars = chapters.reduce((sum, c) => sum + c.text.length, 0);
  return {
    book: {
      id: input.id,
      title: input.title,
      author: input.author,
      format: input.format,
      addedAt: new Date(input.addedAt).getTime(),
      updatedAt: new Date(input.addedAt).getTime(),
      favorite: Boolean(input.favorite),
      rating: input.rating ?? 0,
      tags: input.tags,
      description: input.description,
      cover: generateCoverDataUrl(input.title, input.author, input.id, input.palette),
      coverPalette: input.palette,
      totalWords,
      totalChars,
      sourceName: `${input.title}.${input.format}`,
      fileSize: totalChars * 2 + 2048,
      fingerprint: `seed:${input.id}`,
      language: input.language ?? 'id',
      hasContent: true,
    },
    chapters,
  };
}

const p = (...paragraphs: string[]) => paragraphs.map((text) => `<p>${text}</p>`).join('\n');

const jendela = seedEntry({
  id: 'seed-jendela',
  title: 'Jendela di Ujung Musim',
  author: 'Nara Ardhana',
  format: 'epub',
  tags: ['Fiksi sastra', 'Pilihan editor'],
  description: 'Seorang arsitek kembali ke kota kelahirannya untuk mengemas rumah ibunya, lalu menemukan rumah kaca yang menyimpan surat-surat belum terkirim dan sebuah rencana yang belum selesai.',
  palette: 0,
  addedAt: '2026-12-27T08:20:00+07:00',
  favorite: true,
  rating: 5,
  chapters: [
    {
      title: 'Hujan di Stasiun Tua',
      html: p(
        'Kereta yang seharusnya tiba pukul empat baru terdengar jauh di utara ketika lampu stasiun telah menyala. Hujan turun miring, menabuh atap seng dengan irama yang tidak ingin diselesaikan. Ayu menarik kerah mantelnya dan menghitung delapan orang lain yang menunggu di peron yang sama. Semuanya memandang ke arah rel, seolah kereta adalah jawaban bagi pertanyaan yang belum sempat mereka ucapkan.',
        'Stasiun itu tidak banyak berubah. Jam bundarnya masih terlambat sembilan menit, pot-pot waru masih berjajar di bawah jendela loket, dan bau besi basah masih sama seperti dua puluh tahun lalu. Dulu ayahnya membawanya ke sini setiap awal liburan. Mereka akan membeli dua gelas teh jahe dari pedagang yang kini sudah tidak ada, lalu duduk di bangku paling ujung untuk menonton kereta datang dan pergi tanpa ikut naik.',
        '“Kamu selalu datang terlalu awal,” kata ayahnya dahulu. “Padahal kereta selalu datang terlambat.”',
        '“Aku suka bagian menunggunya,” jawab Ayu kecil.',
        'Kini ia kembali dengan satu koper kecil dan daftar pekerjaan yang ditulis di halaman belakang tiket. Rumah ibu harus dikosongkan sebelum akhir bulan. Surat penawaran sudah ditandatangani, dan seorang pembeli dari kota kabupaten akan datang melihat bangunan tua itu pekan depan. Ayu mencoba mengingat kapan terakhir kali ia menyebut tempat ini sebagai rumah, bukan sekadar alamat yang tercetak di amplop.',
        'Peluit kereta memotong hujan. Rangkaian gerbong yang basah meluncur masuk, membawa penumpang yang terlelap di balik kaca berembun. Ayu menaiki gerbong paling belakang dan menemukan tempat di dekat jendela. Di luar, stasiun mulai memudar menjadi deretan lampu kuning yang bergetar di atas air. Ada yang melegakan tentang perjalanan yang belum selesai, tetapi ada pula yang menakutkan tentang pulang.'
      ),
    },
    {
      title: 'Rumah Kaca',
      html: p(
        'Rumah ibu berdiri di ujung gang Kenanga, dicat hijau pucat yang telah berubah menjadi warna lumut. Kuncinya masih terselip di bawah pot anggrek yang sudah kering, tepat seperti yang pernah ditulis ibu di buku resepnya. Ayu membuka pintu dan udara rumah itu menyambutnya: kapur, kayu cendana, dan hujan yang tertinggal di lantai.',
        'Ia menunda membuka kamar-kamar. Alasannya praktis: ia lelah. Tetapi alasan yang sebenarnya adalah ia ingin menunda perasaan bahwa setiap lemari yang dibuka akan mengurangi sesuatu. Ia meletakkan koper di ruang tengah dan berjalan menuju dapur belakang, tempat sebuah pintu kaca menuju rumah kaca.',
        'Rumah kaca itu dibangun ayah ketika Ayu berumur tujuh tahun. Kerangka besinya telah berkarat di beberapa sambungan, tetapi kaca-kacanya masih utuh. Di dalamnya, rak-rak kayu menahan puluhan pot tanah yang sebagian telah mengering, sebagian lain masih hidup dengan daun kecil yang keras kepala. Di meja kerja ibu ada kaleng biscuit biru tua. Ayu membukanya pelan.',
        'Isinya bukan kue. Ada puluhan kantong benih yang dilipat rapi dan ditulisi tanggal, nama tanaman, serta kalimat-kalimat pendek. “Tomat ceri untuk pagi yang dingin.” “Bayam merah, tumbuh cepat, sabar.” “Bunga matahari — jangan lupa dipindah.” Di dasar kaleng, sebuah amplop bertuliskan nama Ayu dengan tinta biru yang pernah sangat ia kenal.',
        'Ia duduk di bangku kayu, membiarkan amplop itu di pangkuan. Hujan kembali turun, kali ini pelan, seperti seseorang yang mengetuk pintu dengan buku jarinya. Di balik kaca yang buram, dunia tampak seperti lukisan cat air yang baru setengah selesai. Ayu akhirnya membuka amplop, dan untuk pertama kalinya sejak tiba, ia tidak merasa sedang mengemas rumah orang lain.'
      ),
    },
    {
      title: 'Surat dari Utara',
      html: p(
        '“Ayu sayang, kalau kamu membaca ini, berarti kamu sudah berani masuk ke rumah kaca. Aku tahu kamu akan menunda. Kamu selalu menunda hal-hal yang paling kamu sayangi, sejak kecil.”',
        'Ayu berhenti membaca dan menertawakan satu kalimat itu. Ia bisa mendengar suara ibunya: datar, sedikit mengganggu, tetapi selalu tepat.',
        'Dalam suratnya, ibu bercerita tentang sebuah taman bacaan yang dulu ia impikan bersama teman-temannya di sekolah guru. Mereka ingin membuat ruang kecil di mana anak-anak gang Kenanga bisa meminjam buku, belajar menanam, dan menuliskan cerita mereka sendiri. Rencana itu tertunda oleh pekerjaan, oleh pindah kota, oleh hidup yang selalu punya daftar lain. “Sekarang aku tahu, sesuatu yang ditunda tidak selalu hilang,” tulis ibu. “Kadang ia hanya menunggu orang yang lebih muda untuk memulainya.”',
        'Di sisi lain amplop ada nama Ilham dan nomor telepon rumah yang sudah tidak dipakai. Ayu mengingat Pak Ilham, guru gambar ayah yang kini mengelola perpustakaan kelurahan. Ia menelepon keesokan paginya. Suara lelaki tua di seberang menjawab dengan batuk pendek, lalu diam cukup lama ketika Ayu menyebut nama ibunya.',
        '“Rumah kaca itu sudah siap sejak lama,” kata Pak Ilham akhirnya. “Ibumu selalu bilang, atapnya belum perlu diganti karena nanti ada yang lebih muda yang tahu cara membetulkannya.”',
        'Ayu memandang langit-langit kaca yang bocor di satu sudut. Setetes air jatuh ke ember yang telah ia letakkan tanpa berpikir. Di luar, pagi mulai terang dan burung-burung gereja berebut tempat di kawat listrik. Ia belum tahu apakah akan tinggal lebih lama dari sepekan. Tetapi ia membuka catatan di ponselnya dan menulis: “Cari tukang kaca. Tanya Pak Ilham soal rak buku.”'
      ),
    },
    {
      title: 'Jendela di Ujung Musim',
      html: p(
        'Pekan terakhir musim hujan, rumah kaca itu kembali penuh suara. Anak-anak dari gang Kenanga datang membawa tas sekolah dan rasa penasaran yang sulit diatur. Di rak paling rendah, buku-buku sumbangan dari perpustakaan kelurahan berjajar bersebelahan dengan pot basil dan tomat ceri. Ayu mengajari mereka membaca benih: ada yang bulat seperti butiran merica, ada yang pipih seperti kuku kupu-kupu.',
        'Pak Ilham duduk di kursi lipat dekat pintu, membetulkan engsel yang berdecit dengan obeng tua. Sesekali ia berhenti untuk memberi tahu seorang anak cara menyiram tanpa membuat tanah meluap. Tidak ada yang memanggil tempat itu perpustakaan atau kebun. Mereka hanya menyebutnya “rumah kaca”, dengan nada seolah tempat itu sudah ada sejak dulu.',
        'Pembeli rumah datang pada Sabtu pagi. Ia perempuan bersahaja yang membawa payung biru dan berjalan pelan mengelilingi ruang tengah. Ketika melihat rumah kaca dari jendela dapur, ia berhenti lama. “Saya kira ini hanya rumah tua,” katanya. “Ternyata ada halaman yang hidup.” Ayu menjelaskan bahwa bangunan itu akan tetap ia rawat. Ada kesepakatan yang belum selesai, dan mungkin tidak perlu buru-buru diselesaikan.',
        'Menjelang petang, hujan terakhir musim itu turun ringan. Ayu duduk di bangku kayu dengan secangkir teh jahe. Di hadapannya, sebuah buku catatan baru telah terisi daftar nama anak-anak, jadwal menjaga rumah kaca, dan judul buku yang ingin mereka baca berikutnya. Katup jendela yang dibiarkan terbuka mengantar bau tanah masuk ke ruangan. Angin menggeser tirai, sekali, dua kali, seperti tangan yang melambai dari kejauhan.',
        'Ayu tidak lagi mendengar jam stasiun yang terlambat sembilan menit. Ia mendengar halaman yang tumbuh. Di ujung musim, jendela itu tidak lagi memandang ke luar; ia membuka ke dalam, ke ruang yang ternyata cukup luas untuk tinggal.'
      ),
    },
  ],
});

const petaPagi = seedEntry({
  id: 'seed-peta-pagi',
  title: 'Peta Pagi yang Pelan',
  author: 'Larasati Wibawa',
  format: 'md',
  tags: ['Esai', 'Nonfiksi', 'Gaya hidup'],
  description: 'Empat esai pendek tentang bangun sebelum kota, membaca tanpa tergesa, memberi ruang bagi kekosongan, dan menjadikan meja sebagai pulau kecil tempat pikiran berlabuh.',
  palette: 3,
  addedAt: '2026-12-22T06:45:00+07:00',
  favorite: true,
  rating: 4,
  chapters: [
    {
      title: 'Sebelum Kota Terbangun',
      html: p(
        'Ada jam tertentu di pagi hari ketika kota belum memutuskan akan menjadi apa. Pukul lima lewat sepuluh, lampu jalan masih menyala tetapi langit sudah cukup terang untuk membuat semuanya tampak pucat. Di jam itu, suara pertama yang terdengar biasanya bukan mesin, melainkan sapu. Seorang petugas menyapu daun di depan taman, dan bunyi itu bergerak pelan, teratur, seperti napas yang sedang ditenangkan.',
        'Saya mulai bangun lebih awal bukan karena disiplin. Awalnya hanya karena tidak bisa tidur. Tetapi setelah beberapa minggu, saya menyadari bahwa pagi memberi sesuatu yang tidak diberikan waktu lain: ruang sebelum permintaan orang lain datang. Tidak ada pesan yang perlu dibalas, tidak ada berita yang harus dikejar. Yang ada hanya air yang mendidih, jendela yang berembun, dan tubuh yang perlahan sadar bahwa ia masih hidup.',
        'Ritual pagi tidak perlu mahal atau rumit. Saya menyeduh kopi dengan cara yang sama setiap hari, membuka jendela selama beberapa menit, lalu duduk tanpa ponsel sampai cangkir kosong. Terkadang saya menulis tiga kalimat di buku catatan. Terkadang tidak sama sekali. Yang penting bukan isinya, melainkan keputusan kecil untuk memulai hari tanpa tergesa-gesa.',
        'Menjelang pukul enam, kota mulai bangun. Motor pertama melintas, gerbang toko berderet dibuka, dan langit berubah menjadi warna yang tidak punya nama yang tepat. Saya menyukai momen ketika semua itu dimulai, karena saya sudah sempat menjadi milik diri sendiri lebih dulu.'
      ),
    },
    {
      title: 'Membaca Tanpa Tergesa',
      html: p(
        'Target membaca sering kali berubah menjadi perlombaan. Kita menghitung buku seperti menghitung medali, lalu merasa bersalah ketika sebuah paragraf harus dibaca dua kali. Padahal membaca adalah salah satu dari sedikit pekerjaan yang hasilnya justru bertambah ketika kita melambat.',
        'Ketika saya masih kuliah, saya biasa membaca sambil mendengarkan musik dan menjawab pesan. Halaman berganti dengan cepat, tetapi tiga hari kemudian saya hanya ingat judulnya. Sekarang saya mencoba membaca sepuluh halaman tanpa gangguan. Saya menandai kalimat yang membuat saya berhenti, bukan karena kalimat itu indah, melainkan karena ia menyentuh sesuatu yang belum selesai dalam pikiran saya.',
        'Membaca perlahan bukan berarti malas. Ia adalah cara memberi perhatian. Sebuah buku hanya dapat mengubah kita sejauh kita bersedia tinggal di dalamnya cukup lama untuk merasa tidak nyaman, terkejut, atau dikenali. Kadang yang kita butuhkan bukan buku baru, melainkan halaman yang sama dibaca pada usia yang berbeda.',
        'Malam ini saya membaca ulang sebuah bab yang dulu saya lewati. Ternyata di sana ada satu paragraf tentang pulang. Saya membacanya tiga kali, menutup buku, lalu mematikan lampu. Pagi berikutnya saya ingat bukan kalimatnya, melainkan perasaan yang ditinggalkannya.'
      ),
    },
    {
      title: 'Ruang untuk Kosong',
      html: p(
        'Kita terbiasa mengisi. Jadwal diisi rapat, percakapan diisi lelucon, keheningan diisi layar. Bahkan waktu istirahat diisi dengan kabar dari orang-orang yang tidak sedang bersama kita. Seolah-olah kekosongan adalah kesalahan yang harus segera ditutup.',
        'Padahal banyak hal baik tumbuh di ruang yang tidak diberi nama. Di sela-sela jadwal, saya suka berjalan tanpa tujuan ke arah yang belum pernah saya lewati. Di meja kerja, saya menyisakan sudut yang dibiarkan kosong, bukan karena tidak punya barang, melainkan karena saya ingin melihat kayunya. Di percakapan, saya mencoba berhenti sejenak sebelum menjawab. Ternyata jawaban yang muncul setelah jeda itu sering kali lebih jujur.',
        'Kekosongan bukan kemalasan. Ia semacam kesediaan untuk tidak segera tahu. Seperti halaman yang masih kosong di buku catatan: ia tidak menuntut apa-apa, tetapi kehadirannya membuat halaman lain terasa lebih lega.',
        'Suatu sore saya duduk di teras tanpa membawa apa pun. Hujan baru berhenti dan dari talang masih terdengar tetesan air. Saya tidak memikirkan pekerjaan atau rencana. Untuk beberapa menit, tidak ada yang perlu saya selesaikan. Ternyata saya tidak bosan. Ternyata itu yang selama ini saya sebut pulang.'
      ),
    },
    {
      title: 'Meja sebagai Pulau',
      html: p(
        'Meja saya kecil, hanya cukup untuk satu laptop, satu cangkir, dan sebuah buku yang selalu terbuka. Di atasnya ada pecahan keramik yang saya temukan di pantai, sebuah koin asing yang tidak saya ingat asalnya, dan vas kaca berisi dua tangkai daun kering. Tidak satu pun barang itu penting. Justru karena tidak penting, mereka membuat meja ini terasa milik saya.',
        'Setiap pagi saya merapikan meja sebelum mulai bekerja. Saya menyeka debunya, mengembalikan pulpen ke wadahnya, dan meletakkan ponsel di laci. Tindakan sederhana ini seperti mendorong perahu dari dermaga: belum ada yang dikerjakan, tetapi arah sudah ditentukan. Ketika meja sudah bersih, pikiran terasa punya tempat untuk duduk.',
        'Meja yang baik tidak harus mahal atau selalu rapi. Ia hanya perlu cukup jujur untuk menunjukkan apa yang sedang Anda perhatikan. Jika di atasnya hanya ada buku dan teh, mungkin hari itu memang tentang membaca dan berpikir pelan. Jika di atasnya ada kertas-kertas kecil dengan coretan, mungkin hari itu tentang mencari sesuatu yang belum berbentuk.',
        'Menjelang malam, saya menutup buku dan memandangi meja dari kursi. Lampu kuning membuat kayunya tampak hangat. Di luar, kota sudah ribut dengan urusannya. Di sini, untuk sementara, hanya ada sebuah pulau kecil yang tenang, dan saya baru saja selesai tinggal di dalamnya.'
      ),
    },
  ],
});

const lampu = seedEntry({
  id: 'seed-lampu',
  title: 'Penjaga Lampu Terakhir',
  author: 'Bima Renata',
  format: 'txt',
  tags: ['Petualangan', 'Cerita pendek'],
  description: 'Di pulau kecil yang akan segera memakai mercusuar otomatis, seorang penjaga tua tetap menyalakan lampunya setiap senja. Sebuah cerita tentang pekerjaan yang tidak selalu diukur oleh hasil.',
  palette: 2,
  addedAt: '2026-12-18T19:10:00+07:00',
  rating: 4,
  chapters: [
    {
      title: 'Mercusuar di Bukit Garam',
      html: p(
        'Setiap sore, ketika matahari mulai menyentuh garis laut, Alif menaiki seratus tujuh belas anak tangga menuju ruang lampu. Ia melakukannya dengan ritme yang sama seperti empat puluh tahun terakhir: tangan kiri menyusuri pagar, tangan kanan membawa kunci, dan langkahnya berhenti sebentar di anak tangga keempat puluh untuk mengatur napas. Mercusuar di Bukit Garam sudah berdiri sejak zaman Belanda, tetapi bagi Alif ia sama tuanya dengan ingatan pertama tentang ayahnya menggendongnya ke puncak.',
        'Pemerintah kabupaten akan memasang lampu otomatis bulan depan. Sebuah kapal membawa panel surya dan sensor yang bisa menyalakan lampu ketika langit gelap tanpa bantuan manusia. Para pejabat mengucapkan terima kasih dalam rapat kecil di balai desa. Mereka menyebut Alif “pahlawan tanpa tanda jasa” dan memberinya sebuah piagam yang dibingkai kayu. Alif menerimanya dengan senyum, lalu pulang dan tetap menyalakan lampu sore itu.',
        '“Lampu sudah otomatis, Pak,” kata Sari, cucu Bu Hadijah yang mengantar nasi bungkus. “Kenapa masih naik?” Alif menjawab sambil membersihkan kaca: “Lampu ini bukan cuma untuk kapal.” Ia tidak menjelaskan lebih jauh. Ia sendiri tidak yakin bisa menjelaskannya tanpa terdengar seperti orang tua yang keras kepala.',
        'Malam itu angin bertiup dari barat daya. Ombak memukul batu pemecah di kaki bukit, dan lampu mercusuar menyapu permukaan laut dengan jalur kuning yang panjang. Alif duduk di depan jendela ruang lampu sampai tengah malam, seperti biasanya. Di kejauhan, sebuah lampu kecil berkedip tiga kali. Ia mengangkat tangannya, meskipun tahu tidak ada seorang pun yang bisa melihatnya.'
      ),
    },
    {
      title: 'Tamu di Malam Badai',
      html: p(
        'Badai datang lebih cepat dari prakiraan. Pukul tujuh malam, hujan turun seperti ditumpahkan dari ember raksasa, dan kabut menelan pulau sampai hanya tersisa puncak mercusuar. Alif sedang menutup jendela ketika pintu bawah diguncang. Ia mengira angin, sampai terdengar suara memanggil namanya berulang-ulang.',
        'Sari berdiri di ambang pintu, basah kuyup dan menggigil. Ia membawa termos berisi kopi untuk kakeknya yang bekerja di dermaga, tetapi perahunya terbalik di dekat karang. “Saya sempat berpegangan pada pelampung,” katanya. “Lalu saya melihat lampu ini.”',
        'Alif menyuruhnya naik, memberi handuk, dan menyeduh teh jahe. Sari duduk di lantai ruang lampu sambil memeluk lutut. Di bawah mereka, laut mengamuk. Ia bertanya mengapa Alif tidak takut tinggal sendirian di tempat setinggi ini. Alif menunjuk ke luar. “Kalau kita di bawah, laut terlihat seperti mau menelan semuanya. Dari sini, kita bisa melihat jalannya. Kadang orang cuma butuh melihat sedikit lebih jauh.”',
        'Menjelang fajar badai mereda. Sari melihat dari balik kaca sebuah titik kecil di antara ombak. Itu perahu kakeknya yang tertunda pulang, mencari jalan di tengah kabut. Lampu mercusuar berputar tepat ke arah perahu itu, lalu berputar lagi. Perlahan-lahan, titik kecil tadi mulai bergerak menuju mulut dermaga. Sari menangis tanpa suara. Alif pura-pura sibuk memeriksa sumbu lampu.'
      ),
    },
    {
      title: 'Cahaya yang Dijaga',
      html: p(
        'Sehari setelah badai, kapal pemasang lampu otomatis bersandar di dermaga. Teknisi muda itu memeriksa panel dan tersenyum puas. “Sistemnya bekerja otomatis, Pak. Tidak perlu lagi naik turun setiap hari.” Warga berkumpul, sebagian bersorak, sebagian hanya mengangguk. Sore itu, lampu baru dinyalakan untuk pertama kalinya. Cahayanya lebih putih dan lebih terang dari lampu Alif.',
        'Malamnya listrik pulau padam. Generator tua di balai desa mati, dan panel surya belum terisi cukup karena badai. Dermaga menjadi gelap. Seorang nelayan yang baru pulang terlambat kehilangan arah. Di tengah kebingungan itu, sebuah berkas kuning berpendar dari puncak bukit. Alif telah menaiki tangga seperti biasa, menyalakan lampu cadangan dengan bahan bakar yang ia simpan di bawah tangga. Perahu nelayan itu akhirnya menemukan mulut dermaga.',
        'Kepala desa datang keesokan paginya untuk berterima kasih. Mereka sepakat mempertahankan lampu tua sebagai cadangan. Alif tidak lagi harus berjaga setiap malam, tetapi ia tetap naik ketika senja. Hal yang ia jaga bukan lagi nyala lampu, melainkan kebiasaan memperhatikan. Ia mencatat arah angin, nama kapal yang lewat, dan cerita para nelayan di sebuah buku tulis bersampul kain.',
        'Bertahun-tahun kemudian, ruang di bawah mercusuar berubah menjadi perpustakaan kecil dan ruang cerita. Anak-anak datang untuk membaca, para nelayan datang untuk mengingat. Di dindingnya tergantung foto sebuah mercusuar tua dengan lampu kuning yang menyala. Di bawah foto itu, Alif menulis satu kalimat dengan huruf kapital: “Yang terang bukan cuma lampunya.”'
      ),
    },
  ],
});

const hujan = seedEntry({
  id: 'seed-resep-hujan',
  title: 'Resep untuk Hujan',
  author: 'Ayu Kinasih',
  format: 'html',
  tags: ['Puisi', 'Prosa liris'],
  description: 'Lima resep kecil untuk menemani hujan: tentang menunggu, garam, api yang dijaga, waktu, dan cara meminum hari dengan perlahan.',
  palette: 4,
  addedAt: '2026-12-10T05:15:00+07:00',
  rating: 5,
  chapters: [
    {
      title: 'Resep I — Air',
      html: p(
        'Ambil satu hari yang belum selesai.<br/>Bilas dengan hujan yang turun tanpa diminta.<br/>Jangan diperas. Biarkan sisa awan tinggal di ujung rambut.',
        'Tuang ke dalam gelas yang paling disukai.<br/>Boleh gelas retak dari pasar loak,<br/>asal ia masih bisa menampung langit.',
        'Aduk pelan dengan satu ingatan.<br/>Jika air berubah warna menjadi rindu,<br/>itu tandanya takaran ingatan terlalu banyak.<br/>Kurangi sedikit. Tambahkan udara pagi.'
      ),
    },
    {
      title: 'Resep II — Garam',
      html: p(
        'Garam adalah guru yang tidak banyak bicara.<br/>Ia hanya perlu sedikit untuk membuat yang tawar menjadi hidup.<br/>Demikian pula keberanian: kadang cukup sebesar biji garam<br/>untuk membuka pintu yang terkunci sejak lama.',
        'Tetapi ingat:<br/>garam yang berlebihan membuat tanah tidak bisa ditanami.<br/>Jangan biarkan luka menjadi satu-satunya bumbu<br/>yang kau kenal seumur hidup.'
      ),
    },
    {
      title: 'Resep III — Api Kecil',
      html: p(
        'Api tidak selalu lahir dari kayu besar.<br/>Kadang ia mulai dari gesekan dua benda yang tidak pernah disangka cocok.',
        'Jaga api kecil di telapak tangan.<br/>Jangan sibuk menutupnya agar tetap menyala;<br/>api yang tidak diberi udara akan mati.<br/>Berilah ia angin secukupnya, lalu duduklah di dekatnya.',
        'Biarkan ia memasak sesuatu yang lambat:<br/>sup, keputusan, atau doa yang belum selesai.'
      ),
    },
    {
      title: 'Resep IV — Waktu',
      html: p(
        'Waktu tidak dapat diiris dengan pisau.<br/>Ia hanya bisa dibagi dengan sepenuh hati.',
        'Sisihkan satu jam untuk hal yang tidak menghasilkan apa-apa.<br/>Berjalan ke ujung gang dan kembali.<br/>Memandangi capung di atas pot bunga.<br/>Mendengarkan air mendidih sebelum kau menuangkannya.',
        'Orang-orang akan bertanya apa yang telah kau kerjakan.<br/>Jawablah dengan jujur:<br/>“Saya sedang menunggu beberapa hal menjadi lebih terang.”'
      ),
    },
    {
      title: 'Resep V — Untuk Diminum Perlahan',
      html: p(
        'Sajikan di cangkir kesabaran.<br/>Nikmati selagi hangat, jangan tergesa.<br/>Jika terasa pahit, mungkin itu bagian yang membuatmu tumbuh.<br/>Jika terasa manis, syukuri tanpa curiga.',
        'Hujan akan berhenti dengan sendirinya.<br/>Jalan akan mengering.<br/>Kau akan keluar dengan pakaian berbeda,<br/>dan langit tidak akan bertanya ke mana saja kau pergi.',
        'Simpan resep ini di laci dapur.<br/>Suatu hari nanti, seseorang yang kau cintai<br/>akan membutuhkannya.'
      ),
    },
  ],
});

export const SEED_ENTRIES: SeedEntry[] = [jendela, petaPagi, lampu, hujan];
