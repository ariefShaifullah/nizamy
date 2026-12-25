import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

const QUICK_LINKS = [
  { to: '/mushaf/', label: 'Mushaf Al-Quran' },
  { to: '/hafalan/', label: 'Hafalan Quran' },
  { to: '/sholat/', label: 'Jadwal Sholat' },
  { to: '/faraidh/', label: 'Kalkulator Waris' },
  { to: '/zakat/', label: 'Kalkulator Zakat' },
  { to: '/blog/', label: 'Artikel' },
];

export const NotFoundPage: React.FC = () => {
  return (
    <>
      <Helmet>
        <title>Halaman Tidak Ditemukan | NIZAMY</title>
        <meta name="robots" content="noindex, follow" />
        <meta
          name="description"
          content="Halaman yang Anda cari tidak tersedia di Nizamy. Silakan kembali ke beranda atau pilih fitur ibadah yang tersedia."
        />
      </Helmet>

      <div className="min-h-[65vh] flex items-center justify-center px-4 py-16">
        <div className="max-w-lg w-full text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-2">
            404
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 mb-3">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-sm md:text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
            Alamat yang Anda buka tidak tersedia atau sudah dipindahkan. Anda dapat kembali ke beranda atau langsung membuka fitur berikut.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center min-h-11 px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors mb-6"
          >
            Kembali ke Beranda
          </Link>
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
            <div className="flex flex-wrap justify-center gap-2">
              {QUICK_LINKS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="inline-flex items-center min-h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-200 hover:border-teal-600 hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default NotFoundPage;
