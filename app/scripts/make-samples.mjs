// Builds Lumen's original starter artwork: PWA icons, a typeset sample PDF and a vector CBZ.
// Everything here is authored for this project; no assets from the reference app are copied.
import { chromium } from 'playwright-core';
import JSZip from 'jszip';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const samplesDir = path.join(publicDir, 'samples');
await fs.mkdir(samplesDir, { recursive: true });
const chromePath = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({ executablePath: chromePath, headless: true });

/* ------------------------------ PWA icons ------------------------------ */
const iconSvg = await fs.readFile(path.join(publicDir, 'icon.svg'), 'utf8');
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0;background:transparent">${iconSvg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: path.join(publicDir, `icon-${size}.png`), omitBackground: true });
  await page.close();
}

/* ------------------------------ sample PDF ------------------------------ */
const pdfPages = [
  {
    kicker: 'CATATAN PEMBUKA',
    title: 'Manifesto<br/><em>Ketenangan</em>',
    lead: 'Catatan kecil untuk membaca, bernapas, dan hidup sedikit lebih pelan.',
    kind: 'cover',
  },
  {
    kicker: 'SATU',
    title: 'Membaca adalah<br/>memberi waktu',
    paragraphs: [
      'Setiap kali kita membuka buku, kita sedang mengucapkan sebuah janji kecil: bahwa selama beberapa menit, dunia yang serba cepat boleh menunggu. Tidak ada notifikasi yang lebih penting daripada satu paragraf yang sedang berusaha kita pahami.',
      'Membaca dengan tenang bukan berarti membaca sedikit. Ia berarti hadir pada kalimat yang sedang kita baca, bukan pada kalimat berikutnya. Kadang satu halaman sudah cukup untuk mengubah arah hari.',
      'Di halaman-halaman berikutnya, tidak ada daftar sepuluh cara menjadi produktif. Yang ada hanya pengingat-pengingat sederhana, ditulis pelan, untuk dibaca pelan.',
    ],
  },
  {
    kicker: 'DUA',
    title: 'Ruang kosong<br/>adalah bagian dari isi',
    paragraphs: [
      'Lihatlah halaman buku yang paling kamu sukai. Kemungkinan besar yang membuatnya indah bukan hanya kata-katanya, melainkan juga ruang di sekelilingnya. Margin yang lapang. Jarak antarbaris yang cukup. Paragraf yang tahu kapan harus berhenti.',
      'Hidup kita sering kali seperti naskah yang dipaksa memenuhi setiap inci kertas. Padahal, tanpa ruang kosong, mata tidak tahu ke mana harus beristirahat. Tanpa jeda, makna kehilangan tempat untuk tumbuh.',
      'Mulailah dari hal kecil: biarkan meja memiliki satu sudut yang kosong. Biarkan percakapan memiliki jeda sebelum dijawab. Biarkan akhir pekan tidak sepenuhnya terisi. Ruang kosong tidak perlu diisi. Ia sudah melakukan pekerjaannya dengan hadir.',
    ],
  },
  {
    kicker: 'TIGA',
    title: 'Pelan bukan<br/>berarti tertinggal',
    paragraphs: [
      'Dunia sering memberi tahu bahwa lebih cepat selalu lebih baik. Lebih banyak buku, lebih banyak halaman, lebih banyak catatan. Tetapi sebuah bacaan tidak diukur dari seberapa cepat ia selesai. Ia diukur dari seberapa lama ia tinggal di dalam kita.',
      'Ada buku yang selesai dalam semalam dan dilupakan dalam sepekan. Ada pula yang menemani bertahun-tahun, bukan karena tebal, melainkan karena kita pernah berhenti di satu halamannya dan benar-benar mendengarkan.',
      'Maka jangan buru-buru mengejar halaman terakhir. Halaman terakhir akan datang dengan sendirinya. Yang perlu kamu jaga adalah kesediaan untuk tetap berada di sini, pada kalimat ini, untuk satu menit lagi.',
    ],
  },
  {
    kicker: 'PENUTUP',
    title: 'Sebuah ruang<br/>untuk pulang',
    paragraphs: [
      'Buku adalah salah satu tempat paling murah untuk pulang. Ia tidak menuntut kita menjadi siapa pun. Ia hanya menunggu, diam-diam, di rak atau di dalam saku, sampai kita siap membuka halamannya lagi.',
      'Semoga Lumen menjadi jendela kecil semacam itu: tenang, pribadi, dan selalu bisa kamu temui tanpa harus pergi jauh-jauh. Simpanlah catatanmu di sini. Biarkan waktu membacamu tumbuh menjadi kebiasaan yang lembut.',
      'Sekarang tutuplah layar ini sebentar. Hirup napas. Lalu, bila kamu mau, bukalah satu halaman lagi.',
    ],
    sign: '— Studio Lumen',
  },
];

function pdfPageHtml(p, index) {
  const total = String(pdfPages.length).padStart(2, '0');
  const num = String(index + 1).padStart(2, '0');
  if (p.kind === 'cover') {
    return `<section class="page cover">
      <div class="cover-rule"></div>
      <div class="cover-mark"><span>L</span></div>
      <p class="kicker">${p.kicker}</p>
      <h1>${p.title}</h1>
      <p class="lead">${p.lead}</p>
      <div class="cover-orbit o1"></div><div class="cover-orbit o2"></div><div class="cover-orbit o3"></div>
      <div class="cover-moon"></div>
      <footer><span>LUMEN EDITIONS · VOL. 01</span><span>${num} / ${total}</span></footer>
    </section>`;
  }
  return `<section class="page">
    <header><span class="brand">LUMEN EDITIONS</span><span>MANIFESTO KETENANGAN</span></header>
    <div class="body">
      <p class="kicker">${p.kicker}</p>
      <h2>${p.title}</h2>
      ${p.paragraphs.map((t) => `<p>${t}</p>`).join('')}
      ${p.sign ? `<p class="sign">${p.sign}</p>` : ''}
      <div class="dot-rule"><i></i><i></i><i></i></div>
    </div>
    <footer><span>Ditulis untuk mereka yang suka membaca pelan-pelan.</span><span>${num} / ${total}</span></footer>
  </section>`;
}

const pdfHtml = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Manifesto Ketenangan</title><meta name="author" content="Studio Lumen"><style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #f5ecd9; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #3b3228; }
  .page { width: 210mm; height: 297mm; padding: 23mm 24mm 20mm; position: relative; overflow: hidden; background: #f5ecd9; page-break-after: always; display: flex; flex-direction: column; }
  .page:last-child { page-break-after: auto; }
  header, footer { display: flex; justify-content: space-between; align-items: center; font-family: 'Trebuchet MS', Arial, sans-serif; font-size: 8pt; letter-spacing: 1.5pt; color: #8d7a63; }
  header { padding-bottom: 5mm; border-bottom: 0.4pt solid rgba(59,50,40,.25); margin-bottom: 27mm; }
  .brand { font-weight: 700; color: #9b5b32; letter-spacing: 2.2pt; }
  footer { margin-top: auto; padding-top: 5mm; border-top: 0.4pt solid rgba(59,50,40,.22); font-size: 7.2pt; letter-spacing: .8pt; }
  .kicker { font-family: 'Trebuchet MS', Arial, sans-serif; font-size: 8pt; font-weight: 700; letter-spacing: 2.5pt; color: #9b5b32; margin: 0 0 5mm; }
  h2 { font-weight: 500; font-size: 31pt; line-height: 1.06; letter-spacing: -0.5pt; margin: 0 0 12mm; color: #2d322c; }
  .body > p:not(.kicker):not(.sign) { font-size: 12.3pt; line-height: 1.8; margin: 0 0 4.5mm; color: #483c30; }
  .body > p:first-of-type { font-size: 13.2pt; }
  .sign { font-style: italic; font-size: 15pt; margin-top: 8mm; color: #9b5b32; }
  .dot-rule { display: flex; gap: 4mm; align-items: center; margin-top: 13mm; }
  .dot-rule i { display: block; width: 4px; height: 4px; border-radius: 50%; background: #c99857; }
  .cover { background: radial-gradient(130mm 110mm at 85% 15%, #326c56, transparent 70%), linear-gradient(145deg, #214f3f 0%, #12372c 75%); color: #f5ecd9; justify-content: flex-start; padding: 25mm 24mm 20mm; }
  .cover header, .cover footer { color: rgba(245,236,217,.62); border-color: rgba(245,236,217,.22); }
  .cover footer { margin-top: auto; position: relative; z-index: 2; }
  .cover-rule { width: 13mm; height: 2px; background: #e1b267; margin-bottom: 11mm; }
  .cover .kicker { color: #e1b267; margin-bottom: 8mm; }
  .cover h1 { font-weight: 500; font-size: 63pt; line-height: 0.98; letter-spacing: -1.8pt; margin: 0 0 12mm; color: #faf0dd; position: relative; z-index: 2; }
  .cover h1 em { color: #e4b567; font-weight: 400; }
  .cover .lead { font-size: 15pt; font-style: italic; line-height: 1.5; max-width: 105mm; color: rgba(245,236,217,.8); margin: 0; position: relative; z-index: 2; }
  .cover-mark { position: absolute; right: 24mm; top: 25mm; width: 20mm; height: 20mm; border-radius: 50%; background: #e2b265; display: grid; place-items: center; color: #1c4436; font-size: 24pt; font-weight: 700; }
  .cover-moon { position: absolute; width: 100mm; height: 100mm; border-radius: 50%; right: -22mm; bottom: 42mm; background: radial-gradient(circle at 35% 35%, rgba(247,221,159,.22), transparent 68%); border: 1px solid rgba(240,207,140,.25); }
  .cover-orbit { position: absolute; border-radius: 50%; border: 1px solid rgba(240,207,140,.16); }
  .o1 { width: 150mm; height: 150mm; right: -45mm; bottom: 18mm; }
  .o2 { width: 113mm; height: 113mm; right: -28mm; bottom: 36mm; }
  .o3 { width: 175mm; height: 175mm; right: -58mm; bottom: 6mm; opacity: .55; }
</style></head><body>${pdfPages.map(pdfPageHtml).join('')}</body></html>`;

const pdfPage = await browser.newPage();
await pdfPage.setContent(pdfHtml, { waitUntil: 'load' });
await pdfPage.pdf({ path: path.join(samplesDir, 'a-quiet-manifesto.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
await pdfPage.close();
console.log('PDF selesai');

/* ------------------------------ sample CBZ ------------------------------ */
const W = 900;
const H = 1300;
const caption = (text, y = 1150, dark = false) => `<text x="450" y="${y}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="31" fill="${dark ? '#f9e9c4' : '#f8ecd5'}" opacity=".9">${text}</text>`;
function pageBase(num, bgA, bgB, content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bgA}"/><stop offset="1" stop-color="${bgB}"/></linearGradient>
      <radialGradient id="glow" cx=".5" cy=".25" r=".6"><stop offset="0" stop-color="#f7d995" stop-opacity=".35"/><stop offset="1" stop-color="#f7d995" stop-opacity="0"/></radialGradient>
      <pattern id="stars" width="86" height="92" patternUnits="userSpaceOnUse"><circle cx="13" cy="19" r="1.6" fill="#f7e6bc" opacity=".65"/><circle cx="61" cy="56" r="1" fill="#f7e6bc" opacity=".5"/><circle cx="38" cy="82" r="1.4" fill="#f7e6bc" opacity=".35"/></pattern>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
    <rect width="${W}" height="${H}" fill="url(#stars)" opacity=".75"/>
    <rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="10" fill="none" stroke="#f4e5c2" stroke-opacity=".33" stroke-width="2"/>
    ${content}
    <text x="52" y="72" font-family="Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="3" fill="#f8e7c3" opacity=".7">TAMAN BINTANG</text>
    <text x="${W - 52}" y="${H - 48}" text-anchor="end" font-family="Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="2" fill="#f8e7c3" opacity=".6">${String(num).padStart(2, '0')} / 05</text>
  </svg>`;
}
const flower = (x, y, scale, color = '#f4c56f', stem = '#79a58c', rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})"><path d="M0 0 C-6 45 9 80 0 125" fill="none" stroke="${stem}" stroke-width="4" stroke-linecap="round"/><path d="M0 55 C-30 40 -36 22 -26 20 C-8 20 -2 36 0 55Z" fill="${stem}" opacity=".85"/><g fill="${color}"><ellipse cx="0" cy="-16" rx="10" ry="19"/><ellipse cx="15" cy="-5" rx="19" ry="10" transform="rotate(18)"/><ellipse cx="-15" cy="-5" rx="19" ry="10" transform="rotate(-18)"/><ellipse cx="10" cy="9" rx="17" ry="9" transform="rotate(48)"/><ellipse cx="-10" cy="9" rx="17" ry="9" transform="rotate(-48)"/></g><circle r="9" fill="#8a4e39"/></g>`;
const starShape = (x, y, s = 1, color = '#f7d27f', opacity = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${color}" opacity="${opacity}"><path d="M0 -16 L4 -4 L16 0 L4 4 L0 16 L-4 4 L-16 0 L-4 -4Z"/></g>`;
const pages = [];

// 1 — the garden at night
pages.push(pageBase(1, '#122840', '#1b4751', `
  <circle cx="660" cy="256" r="112" fill="#f4d083"/>
  <circle cx="702" cy="226" r="99" fill="#173b48"/>
  <path d="M0 820 C160 730 260 840 390 768 C530 692 690 770 900 660 L900 1300 L0 1300Z" fill="#0e2d34"/>
  <path d="M0 930 C150 850 314 940 480 878 C650 814 780 876 900 812 L900 1300 L0 1300Z" fill="#173f3f"/>
  <path d="M0 1020 C210 950 340 1028 508 976 C694 918 792 972 900 936 L900 1300 L0 1300Z" fill="#1e4c43"/>
  ${flower(160, 890, 1.6, '#f1bd67', '#5e9a81', -12)}
  ${flower(255, 960, 1.15, '#e9a26f', '#5e9a81', 9)}
  ${flower(744, 900, 1.55, '#e7b45f', '#548f78', 11)}
  ${flower(650, 978, 0.95, '#edd192', '#548f78', -7)}
  <g transform="translate(450 540)"><circle r="53" fill="#f9e9c5" opacity=".1"/><circle r="17" fill="#f6de9c"/><g stroke="#f6de9c" stroke-width="5" stroke-linecap="round"><path d="M0 -34v-12M0 34v12M-34 0h-12M34 0h12M-24 -24l-8 -8M24 24l8 8M24 -24l8 -8M-24 24l-8 8"/></g></g>
  ${starShape(570, 470, 1.2)}${starShape(350, 645, .7)}${starShape(588, 680, .6)}${starShape(330, 370, .9, '#f1b06b')}
  ${caption('Ada taman yang hanya terbuka setelah kota tertidur.')}
`));

// 2 — a gate of vines
pages.push(pageBase(2, '#142c38', '#254b46', `
  <path d="M0 1120 C170 1020 310 1128 490 1050 C660 980 760 1030 900 980 L900 1300 L0 1300Z" fill="#0e2a30"/>
  <path d="M214 1070 L214 560 C214 342 404 250 450 250 C496 250 686 342 686 560 L686 1070Z" fill="#0c232a" stroke="#e9bd76" stroke-width="8"/>
  <path d="M264 1050 L264 570 C264 390 408 316 450 316 C492 316 636 390 636 570 L636 1050Z" fill="#2e6460" opacity=".32"/>
  <circle cx="465" cy="650" r="102" fill="#f3cf84" opacity=".15"/><circle cx="465" cy="650" r="52" fill="#f3cf84" opacity=".85"/>
  <g fill="none" stroke="#76a78b" stroke-width="8" stroke-linecap="round"><path d="M208 1010 C150 880 200 760 160 650 C130 560 190 460 170 360"/><path d="M690 1010 C742 880 700 740 730 620 C754 520 710 430 730 330"/><path d="M200 850 C270 820 300 760 310 700"/><path d="M702 790 C640 760 610 700 600 650"/></g>
  <g fill="#78a98c" opacity=".9"><ellipse cx="162" cy="780" rx="28" ry="12" transform="rotate(34 162 780)"/><ellipse cx="176" cy="600" rx="27" ry="11" transform="rotate(-25 176 600)"/><ellipse cx="724" cy="700" rx="27" ry="11" transform="rotate(-35 724 700)"/><ellipse cx="722" cy="530" rx="25" ry="10" transform="rotate(25 722 530)"/></g>
  ${flower(248, 815, .76, '#e7b261', '#6c9d83', -16)}${flower(642, 790, .8, '#e6a873', '#6c9d83', 14)}${flower(590, 930, .57, '#e7cb8e', '#6c9d83', 6)}
  ${starShape(180, 275, 1.1)}${starShape(738, 300, 1.45)}${starShape(640, 184, .65)}${starShape(312, 192, .6, '#f1b06b')}
  ${caption('Di ambangnya, seorang penjaga menyalakan lampu kecil.')}
`));

// 3 — girl and lantern
pages.push(pageBase(3, '#183348', '#2d5650', `
  <path d="M0 1090 C180 1010 320 1100 500 1040 C660 985 780 1030 900 1000 L900 1300 L0 1300Z" fill="#102c31"/>
  <circle cx="612" cy="410" r="184" fill="#f5d289" opacity=".08"/><circle cx="612" cy="410" r="111" fill="#f5d289" opacity=".11"/>
  <g transform="translate(328 524)"><path d="M30 500 C30 390 18 318 34 245 C42 210 45 188 45 168" fill="none" stroke="#f7dfb3" stroke-width="9" opacity=".8"/><circle cx="45" cy="145" r="62" fill="#f1c57b"/><path d="M-20 132 C20 88 72 96 108 128 C82 103 53 100 29 113 C10 125 -8 138 -20 132Z" fill="#234b4f"/><path d="M-84 340 C-8 290 88 304 152 370 L162 605 C70 570 -15 570 -96 608Z" fill="#1e4c52"/><path d="M2 330 C38 390 46 462 30 520 C65 480 76 415 56 350Z" fill="#e8aa68"/><circle cx="24" cy="204" r="39" fill="#f6d7ae"/><path d="M-18 196 C-6 144 50 144 64 198 C46 170 22 164 2 176Z" fill="#20454c"/><path d="M-38 180 C-76 242 -66 310 -38 360 C-48 300 -38 240 -28 200Z" fill="#20454c"/><path d="M58 190 C92 252 82 320 56 366 C68 300 62 242 48 202Z" fill="#20454c"/></g>
  <g transform="translate(498 612)"><path d="M0 0 C-54 56 -66 146 -13 180 L113 180 C164 142 150 58 96 0Z" fill="#f5d089" opacity=".28"/><rect x="16" y="63" width="64" height="92" rx="13" fill="#f8e6bd"/><rect x="29" y="76" width="38" height="65" rx="7" fill="#f5c368"/><path d="M18 63 C18 29 78 29 78 63" fill="none" stroke="#f8e6bd" stroke-width="6"/><circle cx="48" cy="102" r="22" fill="#fff1c9" opacity=".65"/></g>
  ${flower(118, 920, .8, '#e2ad70', '#5c967f', -12)}${flower(790, 918, 1.1, '#e8b66a', '#5c967f', 12)}${flower(700, 980, .66, '#eece8f', '#5c967f', -8)}
  ${starShape(768, 240, .8)}${starShape(206, 232, .75, '#efb26c')}${starShape(440, 355, .45)}${starShape(120, 124, .5)}${starShape(800, 428, .55)}
  ${caption('Namanya Sari. Ia membawa satu pertanyaan yang belum berani diucapkan.')}
`));

// 4 — star seeds falling
pages.push(pageBase(4, '#162d43', '#293f5d', `
  <circle cx="174" cy="224" r="80" fill="#f4d28a"/>
  <circle cx="207" cy="206" r="71" fill="#1a3348"/>
  <path d="M0 1140 C180 1050 330 1140 500 1085 C680 1028 792 1090 900 1040 L900 1300 L0 1300Z" fill="#102b37"/>
  <g fill="none" stroke="#e8b96f" stroke-width="3" opacity=".48"><path d="M308 384 C368 520 302 690 402 866"/><path d="M472 310 C560 490 500 620 560 846"/><path d="M634 370 C702 508 614 632 658 792"/><path d="M750 270 C798 410 742 532 782 702"/></g>
  ${starShape(402, 856, 1.4, '#f7cf7b')}${starShape(560, 838, 1.05, '#f2b977')}${starShape(658, 782, 1.25, '#f9dd99')}${starShape(782, 692, .9, '#f5c883')}${starShape(480, 540, .6)}${starShape(608, 480, .52, '#f2b977')}${starShape(350, 612, .5)}${starShape(724, 420, .64, '#f9dd99')}${starShape(300, 372, .55, '#f5c883')}${starShape(688, 594, .42)}
  <path d="M0 1070 C140 953 250 1012 366 976 C482 942 558 980 638 974 C754 966 804 1008 900 958 L900 1300 L0 1300Z" fill="#1c4740"/>
  ${flower(140, 956, 1.25, '#e9b467', '#5d9981', -9)}${flower(770, 934, 1.15, '#e9b467', '#5d9981', 12)}
  ${caption('Malam itu, bintang-bintang jatuh seperti benih yang lupa cara tidur.')}
`));

// 5 — the star tree blooms
pages.push(pageBase(5, '#163346', '#2a5d51', `
  <circle cx="450" cy="298" r="230" fill="#f4d38b" opacity=".08"/>
  <path d="M0 1135 C190 1048 338 1128 500 1082 C668 1034 792 1084 900 1048 L900 1300 L0 1300Z" fill="#102e33"/>
  <path d="M438 1080 C452 910 418 760 450 610 C460 556 424 490 446 402" fill="none" stroke="#d4a96f" stroke-width="30" stroke-linecap="round"/>
  <g fill="none" stroke="#d4a96f" stroke-width="14" stroke-linecap="round"><path d="M448 768 C352 718 306 652 264 574"/><path d="M448 680 C520 630 580 584 628 504"/><path d="M440 548 C394 486 346 446 288 418"/><path d="M458 510 C504 458 550 426 594 392"/></g>
  <g fill="#5b9c7f" opacity=".9"><ellipse cx="280" cy="562" rx="56" ry="26" transform="rotate(-32 280 562)"/><ellipse cx="618" cy="506" rx="57" ry="25" transform="rotate(-35 618 506)"/><ellipse cx="330" cy="432" rx="46" ry="21" transform="rotate(-22 330 432)"/><ellipse cx="338" cy="664" rx="46" ry="21" transform="rotate(33 338 664)"/><ellipse cx="550" cy="580" rx="46" ry="21" transform="rotate(28 550 580)"/></g>
  <g fill="#f5cd7f"><circle cx="262" cy="568" r="37"/><circle cx="302" cy="608" r="28"/><circle cx="342" cy="552" r="31"/><circle cx="392" cy="484" r="32"/><circle cx="460" cy="418" r="37"/><circle cx="542" cy="472" r="33"/><circle cx="608" cy="505" r="30"/><circle cx="634" cy="444" r="27"/><circle cx="470" cy="514" r="25"/><circle cx="364" cy="640" r="24"/></g>
  <g fill="#e9ac6e"><circle cx="392" cy="484" r="13"/><circle cx="608" cy="505" r="13"/><circle cx="342" cy="552" r="12"/><circle cx="542" cy="472" r="12"/><circle cx="634" cy="444" r="11"/></g>
  ${flower(160, 970, 1.15, '#e5b168', '#6aa08a', -14)}${flower(274, 1008, .85, '#e9c786', '#6aa08a', 8)}${flower(736, 968, 1.25, '#e4a974', '#6aa08a', 17)}${flower(660, 1018, .68, '#f0ce89', '#6aa08a', -6)}
  ${starShape(196, 238, 1)}${starShape(688, 254, .75)}${starShape(760, 362, .55, '#eeb16c')}${starShape(118, 390, .56)}${starShape(488, 164, .45)}
  <g transform="translate(600 840)"><circle cx="0" cy="-46" r="29" fill="#f4d5ac"/><path d="M-32 -48 C-22 -95 28 -94 36 -48 C24 -67 5 -73 -10 -62Z" fill="#21464e"/><path d="M-55 -6 C-10 -28 28 -28 70 -8 L82 158 C28 139 -21 140 -76 159Z" fill="#244f55"/><path d="M-62 30 C-126 62 -158 114 -151 164" fill="none" stroke="#e9b36e" stroke-width="19" stroke-linecap="round"/><path d="M60 32 C104 62 123 98 128 130" fill="none" stroke="#e9b36e" stroke-width="18" stroke-linecap="round"/></g>
  ${caption('Dan di taman itu, malam pertama kali belajar mekar.')}
`));

const zip = new JSZip();
pages.forEach((svg, i) => zip.file(`halaman-01-${String(i + 1).padStart(2, '0')}.svg`, svg));
const cbz = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
await fs.writeFile(path.join(samplesDir, 'taman-bintang.cbz'), cbz);
console.log('CBZ selesai');

await browser.close();
