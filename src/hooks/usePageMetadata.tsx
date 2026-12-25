import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useTheme } from '../context/ThemeContext.tsx';
import { generateFAQSchema, generateSoftwareSchema, generateBreadcrumbSchema } from '../lib/seo.ts';
import { FARAIDH_FAQ } from '../features/faraidh/constants.ts';
import { ZAKAT_FAQ } from '../features/zakat/constants.ts';

const SITE_URL = 'https://nizamy.com';
const TEAL_LIGHT = '#0d9488';
const DARK_THEME = '#0f172a';

interface PageMeta {
  title: string;
  description: string;
  brandColorLight: string;
  label: string;
  noindex?: boolean;
}

const PAGE_META: Record<string, PageMeta> = {
  '/faraidh': {
    title: 'Kalkulator Waris Islam (Faraidh) | NIZAMY',
    description:
      'Hitung pembagian harta waris sesuai kaidah Faraidh secara deterministik, transparan, dan dilengkapi rujukan dalil. Gratis dan tersimpan lokal di perangkat Anda.',
    brandColorLight: TEAL_LIGHT,
    label: 'Kalkulator Waris',
  },
  '/zakat': {
    title: 'Kalkulator Zakat Fitrah, Maal & Penghasilan | NIZAMY',
    description:
      'Hitung zakat fitrah, maal, penghasilan, emas, perak, niaga, tani, dan ternak sesuai rujukan BAZNAS dan fikih arus utama Indonesia. Privat di perangkat Anda.',
    brandColorLight: TEAL_LIGHT,
    label: 'Kalkulator Zakat',
  },
  '/hafalan': {
    title: 'Hafalan Quran Tracker (SRS) & Murajaah | NIZAMY',
    description:
      'Jaga hafalan Al-Quran Anda dengan jadwal murajaah otomatis berbasis pengulangan terjadwal (SRS), empat mode sembunyi teks, dan multi-profil keluarga lokal.',
    brandColorLight: TEAL_LIGHT,
    label: 'Hafalan Quran',
  },
  '/mushaf': {
    title: 'Mushaf Digital Al-Quran & Tajwid | NIZAMY',
    description:
      'Baca Al-Quran digital dengan pewarnaan tajwid, arti per kata, audio murottal, tafsir Kemenag RI, dan lanjut baca cepat dalam satu tampilan yang tenang.',
    brandColorLight: TEAL_LIGHT,
    label: 'Mushaf Al-Quran',
  },
  '/hede': {
    title: 'Cek Finansial Syariah & Kalkulator Tathhir | NIZAMY',
    description:
      'Refleksi mandiri titik rawan riba, gharar, dan maysir secara privat di perangkat Anda, lengkap dengan kalkulator tathhirul mal dan contoh draf akad syariah.',
    brandColorLight: TEAL_LIGHT,
    label: 'Cek Finansial',
  },
  '/amal': {
    title: 'Amal Yaumi: Catatan Ibadah Harian | NIZAMY',
    description:
      'Catat ibadah wajib, sunnah, dan sosial harian Anda secara cepat dan privat di perangkat. Pantau konsistensi ibadah melalui peta panas 150 hari terakhir.',
    brandColorLight: TEAL_LIGHT,
    label: 'Amal Yaumi',
  },
  '/sholat': {
    title: 'Jadwal Sholat Kemenag & Arah Kiblat | NIZAMY',
    description:
      'Lihat jadwal sholat harian dan bulanan standar Kemenag RI sesuai lokasi Anda, lengkapi dengan penunjuk arah kiblat berbasis sensor kompas perangkat.',
    brandColorLight: TEAL_LIGHT,
    label: 'Jadwal Sholat',
  },
  '/scanner': {
    title: 'Cek Komposisi Bahan (Eksperimental) | NIZAMY',
    description:
      'Alat eksperimental untuk membaca teks komposisi kemasan. Bukan sertifikasi halal resmi; selalu rujuk logo halal dan situs resmi BPJPH.',
    brandColorLight: TEAL_LIGHT,
    label: 'Cek Komposisi',
    noindex: true,
  },
  '/blog': {
    title: 'Artikel Waris, Zakat & Keuangan Syariah | NIZAMY',
    description:
      'Panduan praktis mengenai waris faraidh, zakat, hafalan Al-Quran, dan keuangan syariah berdasarkan rujukan arus utama Indonesia dan dalil yang jelas.',
    brandColorLight: TEAL_LIGHT,
    label: 'Artikel',
  },
};

const DEFAULT_META: PageMeta = {
  title: 'Nizamy: Aplikasi Ibadah, Waris, Zakat & Hafalan Quran',
  description:
    'Pendamping ibadah harian dan kalkulator syariah lokal: Mushaf, Hafalan Quran SRS, jadwal sholat, waris faraidh, dan zakat. Gratis dan privat di perangkat Anda.',
  brandColorLight: TEAL_LIGHT,
  label: 'Beranda',
};

const normalizeCanonicalPath = (pathname: string): string => {
  if (!pathname || pathname === '/') return '/';
  if (pathname.startsWith('/blog/') && pathname !== '/blog/') {
    return pathname.replace(/\/+$/, '');
  }
  const trimmed = pathname.replace(/\/+$/, '');
  return `${trimmed}/`;
};

const resolveRouteKey = (pathname: string): string | null => {
  const clean = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  if (clean === '/') return '/';
  if (PAGE_META[clean]) return clean;
  for (const route of Object.keys(PAGE_META)) {
    if (clean.startsWith(`${route}/`)) return route;
  }
  return null;
};

export const usePageMetadata = () => {
  const location = useLocation();
  const { isDark } = useTheme();

  const routeKey = resolveRouteKey(location.pathname);
  const meta = routeKey && routeKey !== '/' ? PAGE_META[routeKey] : DEFAULT_META;
  const canonicalUrl = `${SITE_URL}${normalizeCanonicalPath(location.pathname)}`;
  const themeColor = isDark ? DARK_THEME : meta.brandColorLight;

  useEffect(() => {
    const el = document.querySelector('meta[name=theme-color]');
    if (el) el.setAttribute('content', themeColor);
  }, [themeColor]);

  return { meta, canonicalUrl, themeColor, routeKey };
};

/** Render once inside AppContent. Skips /blog and unknown 404 routes so each owns its Helmet. */
export const PageHead = () => {
  const { meta, canonicalUrl, routeKey } = usePageMetadata();
  const location = useLocation();

  const isBlogRoute = location.pathname === '/blog' || location.pathname.startsWith('/blog/');
  const isNotFound = routeKey === null;

  if (isBlogRoute || isNotFound) {
    return null;
  }

  const isHome = routeKey === '/';

  const breadcrumbItems = !isHome
    ? [
        { name: 'Beranda', url: `${SITE_URL}/` },
        { name: meta.label, url: canonicalUrl },
      ]
    : [];

  return (
    <Helmet>
      <title>{meta.title}</title>
      <meta name="description" content={meta.description} />
      {meta.noindex && <meta name="robots" content="noindex, follow" />}
      <link rel="canonical" href={canonicalUrl} />

      <meta property="og:title" content={meta.title} />
      <meta property="og:description" content={meta.description} />
      <meta property="og:url" content={canonicalUrl} />

      <meta name="twitter:title" content={meta.title} />
      <meta name="twitter:description" content={meta.description} />
      <meta name="twitter:url" content={canonicalUrl} />

      {isHome && (
        <script type="application/ld+json">
          {JSON.stringify(generateSoftwareSchema(meta.title, meta.description, canonicalUrl))}
        </script>
      )}
      {!isHome && breadcrumbItems.length > 0 && (
        <script type="application/ld+json">
          {JSON.stringify(generateBreadcrumbSchema(breadcrumbItems))}
        </script>
      )}
      {routeKey === '/faraidh' && (
        <script type="application/ld+json">
          {JSON.stringify(generateFAQSchema(FARAIDH_FAQ))}
        </script>
      )}
      {routeKey === '/zakat' && (
        <script type="application/ld+json">
          {JSON.stringify(generateFAQSchema(ZAKAT_FAQ))}
        </script>
      )}
    </Helmet>
  );
};
