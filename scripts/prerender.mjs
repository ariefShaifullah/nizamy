import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DIST_DIR = path.resolve(__dirname, '../dist');
const INDEX_PATH = path.join(DIST_DIR, 'index.html');
const API_BASE = 'https://nizamy.com/api';

if (!fs.existsSync(INDEX_PATH)) {
  console.error('dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const baseHtml = fs.readFileSync(INDEX_PATH, 'utf-8');

const escapeHtmlAttr = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const stripTags = (html) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const routes = [
  {
    path: '/faraidh',
    title: 'Kalkulator Waris Islam (Faraidh) | NIZAMY',
    description:
      'Hitung pembagian harta waris sesuai kaidah Faraidh secara deterministik, transparan, dan dilengkapi rujukan dalil. Gratis dan tersimpan lokal di perangkat Anda.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Kalkulator Waris Islam (Faraidh) NIZAMY',
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Any',
      url: 'https://nizamy.com/faraidh/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
    },
    body: {
      h1: 'Kalkulator Waris Islam (Faraidh)',
      p1: 'Hitung pembagian harta waris sesuai kaidah Fiqih Mawaris secara deterministik, mencakup pengurangan utang, batas wasiat 1/3, Hajb, Furudh, Ashabah, Aul, Radd, dan kasus khusus.',
      p2: 'Setiap hasil menampilkan rujukan dalil dan batas wewenang bahwa keluaran ini adalah alat hitung simulasi, bukan fatwa final atau penetapan Pengadilan Agama.',
    },
  },
  {
    path: '/zakat',
    title: 'Kalkulator Zakat Fitrah, Maal & Penghasilan | NIZAMY',
    description:
      'Hitung zakat fitrah, maal, penghasilan, emas, perak, niaga, tani, dan ternak sesuai rujukan BAZNAS dan fikih arus utama Indonesia. Privat di perangkat Anda.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Kalkulator Zakat NIZAMY',
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Any',
      url: 'https://nizamy.com/zakat/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
    },
    body: {
      h1: 'Kalkulator Zakat Online',
      p1: 'Hitung zakat fitrah, maal, penghasilan/profesi, emas, perak, perniagaan, pertanian, dan peternakan dalam satu tempat secara privat di perangkat Anda.',
      p2: 'Harga emas, perak, dan beras merupakan acuan manual yang dapat Anda sesuaikan dengan harga terkini di daerah Anda.',
    },
  },
  {
    path: '/hafalan',
    title: 'Hafalan Quran Tracker (SRS) & Murajaah | NIZAMY',
    description:
      'Jaga hafalan Al-Quran Anda dengan jadwal murajaah otomatis berbasis pengulangan terjadwal (SRS), empat mode sembunyi teks, dan multi-profil keluarga lokal.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Hafalan Quran Tracker NIZAMY',
      applicationCategory: 'EducationApplication',
      operatingSystem: 'Any',
      url: 'https://nizamy.com/hafalan/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
    },
    body: {
      h1: 'Hafalan Quran Tracker (SRS)',
      p1: 'Catat target hafalan dan biarkan sistem pengulangan terjadwal mengatur waktu murajaah otomatis untuk setiap potongan ayat agar hafalan Anda tetap terjaga.',
      p2: 'Mendukung beberapa Profil lokal dalam satu perangkat untuk keluarga, empat mode sembunyi teks, dan pemutar audio per ayat.',
    },
  },
  {
    path: '/mushaf',
    title: 'Mushaf Digital Al-Quran & Tajwid | NIZAMY',
    description:
      'Baca Al-Quran digital dengan pewarnaan tajwid, arti per kata, audio murottal, tafsir Kemenag RI, dan lanjut baca cepat dalam satu tampilan yang tenang.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Mushaf Digital NIZAMY',
      applicationCategory: 'EducationApplication',
      operatingSystem: 'Any',
      url: 'https://nizamy.com/mushaf/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
    },
    body: {
      h1: 'Mushaf Digital Al-Quran & Tajwid',
      p1: 'Baca seluruh surat dan juz Al-Quran dengan tampilan tenang, pewarnaan hukum tajwid, bedah arti per kata, audio murottal, serta tafsir Kemenag RI.',
      p2: 'Posisi terakhir dibaca dan penanda ayat tersimpan lokal di peramban Anda untuk akses cepat kapan saja.',
    },
  },
  {
    path: '/hede',
    title: 'Cek Finansial Syariah & Kalkulator Tathhir | NIZAMY',
    description:
      'Refleksi mandiri titik rawan riba, gharar, dan maysir secara privat di perangkat Anda, lengkap dengan kalkulator tathhirul mal dan contoh draf akad syariah.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Cek Finansial Syariah NIZAMY',
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Any',
      url: 'https://nizamy.com/hede/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
    },
    body: {
      h1: 'Cek Finansial Syariah & Roadmap Hijrah',
      p1: 'Lakukan refleksi mandiri atas penghasilan, utang, dan kebiasaan transaksi Anda untuk mengenali potensi riba, gharar, maysir, atau zulm secara privat di perangkat Anda.',
      p2: 'Dilengkapi kalkulator tathhirul mal, contoh draf akad syariah, dan jurnal langkah hijrah. Keluaran alat ini adalah refleksi mandiri, bukan fatwa final.',
    },
  },
  {
    path: '/amal',
    title: 'Amal Yaumi: Catatan Ibadah Harian | NIZAMY',
    description:
      'Catat ibadah wajib, sunnah, dan sosial harian Anda secara cepat dan privat di perangkat. Pantau konsistensi ibadah melalui peta panas 150 hari terakhir.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Amal Yaumi NIZAMY',
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Any',
      url: 'https://nizamy.com/amal/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
    },
    body: {
      h1: 'Amal Yaumi: Catatan Ibadah Harian',
      p1: 'Catat sholat fardhu, ibadah sunnah, tilawah, dzikir, dan amal sosial harian Anda secara privat langsung di perangkat tanpa perlu mendaftar akun.',
      p2: 'Pantau konsistensi ibadah harian Anda melalui peta panas 150 hari untuk bahan muhasabah.',
    },
  },
  {
    path: '/sholat',
    title: 'Jadwal Sholat Kemenag & Arah Kiblat | NIZAMY',
    description:
      'Lihat jadwal sholat harian dan bulanan standar Kemenag RI sesuai lokasi Anda, lengkapi dengan penunjuk arah kiblat berbasis sensor kompas perangkat.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Jadwal Sholat & Arah Kiblat NIZAMY',
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Any',
      url: 'https://nizamy.com/sholat/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
    },
    body: {
      h1: 'Jadwal Sholat & Arah Kiblat',
      p1: 'Cek waktu Subuh, Syuruq, Dzuhur, Ashar, Maghrib, dan Isya sesuai metode Kemenag RI berdasarkan koordinat lokasi Anda.',
      p2: 'Dilengkapi tampilan kalender bulanan, unduhan PDF jadwal sholat, dan kompas arah kiblat.',
    },
  },
  {
    path: '/scanner',
    title: 'Cek Komposisi Bahan (Eksperimental) | NIZAMY',
    description:
      'Alat eksperimental untuk membaca teks komposisi kemasan. Bukan sertifikasi halal resmi; selalu rujuk logo halal dan situs resmi BPJPH.',
    noindex: true,
    body: {
      h1: 'Cek Komposisi Bahan (Eksperimental)',
      p1: 'Alat bantu eksperimental untuk membaca daftar bahan pada kemasan produk menggunakan pemrosesan gambar di server.',
      p2: 'Hasil alat ini bukan sertifikasi atau fatwa halal resmi. Selalu pastikan status kehalalan melalui logo halal dan situs resmi BPJPH.',
    },
  },
  {
    path: '/blog',
    title: 'Artikel Waris, Zakat & Keuangan Syariah | NIZAMY',
    description:
      'Panduan praktis mengenai waris faraidh, zakat, hafalan Al-Quran, dan keuangan syariah berdasarkan rujukan arus utama Indonesia dan dalil yang jelas.',
    schema: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Artikel Nizamy',
      url: 'https://nizamy.com/blog/',
      description: 'Kumpulan panduan waris, zakat, hafalan Quran, dan keuangan syariah.',
    },
    body: {
      h1: 'Artikel Waris, Zakat & Keuangan Syariah',
      p1: 'Kumpulan panduan praktis mengenai faraidh (waris), zakat, hafalan Al-Quran, dan keuangan syariah berdasarkan rujukan arus utama Indonesia.',
      p2: 'Setiap topik disertai jembatan ke kalkulator dan alat ibadah terkait di Nizamy.',
    },
  },
];

function applyMeta(html, { title, description, canonical, image, noindex, ogType }) {
  const safeTitle = escapeHtmlAttr(title);
  const safeDesc = escapeHtmlAttr(description);
  const safeCanonical = escapeHtmlAttr(canonical);
  const safeImage = escapeHtmlAttr(image || 'https://nizamy.com/images/logo_nizamy.png');

  let out = html.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title data-rh="true">${safeTitle}</title>`);
  out = out.replace(
    /<meta[^>]*name="description"[^>]*\/?>/i,
    `<meta data-rh="true" name="description" content="${safeDesc}" />`
  );
  out = out.replace(
    /<link[^>]*rel="canonical"[^>]*\/?>/i,
    `<link data-rh="true" rel="canonical" href="${safeCanonical}" />`
  );
  out = out.replace(
    /<meta[^>]*property="og:type"[^>]*\/?>/i,
    `<meta property="og:type" content="${ogType || 'website'}">`
  );
  out = out.replace(
    /<meta[^>]*property="og:title"[^>]*\/?>/i,
    `<meta data-rh="true" property="og:title" content="${safeTitle}">`
  );
  out = out.replace(
    /<meta[^>]*property="og:description"[^>]*\/?>/i,
    `<meta data-rh="true" property="og:description" content="${safeDesc}">`
  );
  out = out.replace(
    /<meta[^>]*property="og:url"[^>]*\/?>/i,
    `<meta data-rh="true" property="og:url" content="${safeCanonical}">`
  );
  out = out.replace(
    /<meta[^>]*property="og:image"[^>]*\/?>/i,
    `<meta property="og:image" content="${safeImage}">`
  );
  out = out.replace(
    /<meta[^>]*name="twitter:title"[^>]*\/?>/i,
    `<meta data-rh="true" name="twitter:title" content="${safeTitle}">`
  );
  out = out.replace(
    /<meta[^>]*name="twitter:description"[^>]*\/?>/i,
    `<meta data-rh="true" name="twitter:description" content="${safeDesc}">`
  );
  out = out.replace(
    /<meta[^>]*name="twitter:url"[^>]*\/?>/i,
    `<meta data-rh="true" name="twitter:url" content="${safeCanonical}">`
  );
  out = out.replace(
    /<meta[^>]*name="twitter:image"[^>]*\/?>/i,
    `<meta name="twitter:image" content="${safeImage}">`
  );
  if (noindex) {
    out = out.replace('</head>', '  <meta name="robots" content="noindex, follow" />\n</head>');
  }
  return out;
}

function replaceStaticRoot(html, bodyHtml) {
  return html.replace(
    /<!-- Static content for SEO and non-JS users -->[\s\S]*?<\/div>\s*<\/div>/,
    `<!-- Static content for SEO and non-JS users -->\n    ${bodyHtml}\n  </div>`
  );
}

for (const route of routes) {
  const routeDir = path.join(DIST_DIR, route.path);
  fs.mkdirSync(routeDir, { recursive: true });
  const canonical = `https://nizamy.com${route.path}/`;

  let html = applyMeta(baseHtml, {
    title: route.title,
    description: route.description,
    canonical,
    noindex: route.noindex,
  });

  const bodyHtml = `<div style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Inter',sans-serif;">
      <h1>${escapeHtmlAttr(route.body.h1)}</h1>
      <p>${escapeHtmlAttr(route.body.p1)}</p>
      <p>${escapeHtmlAttr(route.body.p2)}</p>
      <p><a href="/">Kembali ke Beranda Nizamy</a></p>
      ${route.schema ? `<script type="application/ld+json">${JSON.stringify(route.schema)}</script>` : ''}
    </div>`;

  html = replaceStaticRoot(html, bodyHtml);
  fs.writeFileSync(path.join(routeDir, 'index.html'), html);
  console.log(`Prerendered ${route.path}/index.html`);
}

async function prerenderBlogPosts() {
  const posts = [];
  let page = 1;
  let totalPages = 1;

  try {
    while (page <= totalPages && page <= 25) {
      const res = await fetch(`${API_BASE}/posts.php?page=${page}&per_page=20`);
      if (!res.ok) {
        console.warn(`Blog prerender skipped (HTTP ${res.status} on page ${page}).`);
        return;
      }
      const data = await res.json();
      if (!data || !Array.isArray(data.posts) || data.posts.length === 0) break;
      for (const p of data.posts) {
        if (p.status !== 'draft' && p.status !== 'archived' && p.slug) {
          posts.push(p);
        }
      }
      totalPages = data.pagination?.total_pages || 1;
      page += 1;
    }
  } catch (err) {
    console.warn('Blog prerender skipped (network unavailable):', err.message);
    return;
  }

  let count = 0;
  for (const post of posts) {
    const safeSlug = String(post.slug).replace(/[^a-zA-Z0-9\-_]/g, '');
    if (!safeSlug) continue;

    const postDir = path.join(DIST_DIR, 'blog', safeSlug);
    fs.mkdirSync(postDir, { recursive: true });

    const canonical = `https://nizamy.com/blog/${safeSlug}`;
    const title = post.seo_title || `${post.title} | NIZAMY`;
    const description = post.seo_description || post.excerpt || stripTags(post.title);
    const image = post.featured_image_url || 'https://nizamy.com/images/logo_nizamy.png';
    const isOrgAuthor = /tim|nizamy|redaksi/i.test(post.author || '');

    const articleSchema = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.title,
      description,
      author: {
        '@type': isOrgAuthor ? 'Organization' : 'Person',
        name: post.author || 'Tim Nizamy',
      },
      datePublished: post.published_at || '',
      dateModified: post.updated_at || post.published_at || '',
      publisher: {
        '@type': 'Organization',
        name: 'NIZAMY',
        url: 'https://nizamy.com/',
        logo: { '@type': 'ImageObject', url: 'https://nizamy.com/images/apple-touch-icon.png' },
      },
      mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
      image,
    };

    let html = applyMeta(baseHtml, {
      title,
      description,
      canonical,
      image,
      ogType: 'article',
    });

    const bodyHtml = `<div style="max-width:760px;margin:0 auto;padding:48px 20px;font-family:'Inter',sans-serif;">
      <h1>${escapeHtmlAttr(post.title)}</h1>
      <p>${escapeHtmlAttr(description)}</p>
      <p><a href="/blog/">Kembali ke Daftar Artikel</a> | <a href="/">Beranda Nizamy</a></p>
      <script type="application/ld+json">${JSON.stringify(articleSchema)}</script>
    </div>`;

    html = replaceStaticRoot(html, bodyHtml);
    fs.writeFileSync(path.join(postDir, 'index.html'), html);
    count += 1;
  }

  console.log(`Prerendered ${count} blog post pages.`);
}

await prerenderBlogPosts();
console.log('SEO prerendering complete.');
