import React, { useState, useSyncExternalStore } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext.tsx';
import { GlobalSettings } from '../../features/settings/components/GlobalSettings.tsx';
import { LegalModal, type LegalType } from '../../features/settings/components/LegalModal.tsx';
import {
  getHeaderBackOverride,
  subscribeHeaderBackOverride,
} from './headerBack.ts';
import { FaSun, FaMoon, FaCog, FaArrowLeft, FaShieldAlt, FaFileContract } from 'react-icons/fa';

export const Header: React.FC = () => {
  const { toggleTheme, isDark } = useTheme();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const location = useLocation();
  const isHome = location.pathname === '/';
  const registeredBackOverride = useSyncExternalStore(
    subscribeHeaderBackOverride,
    getHeaderBackOverride,
    getHeaderBackOverride,
  );
  const backOverride = location.pathname.startsWith('/hafalan')
    ? registeredBackOverride
    : null;

  const titleColor = 'text-teal-700 dark:text-teal-400';

  const subtitleMap: Record<string, string> = {
    '/zakat': 'Kalkulator Zakat',
    '/faraidh': 'Kalkulator Waris',
    '/hafalan': 'Hafalan Quran',
    '/mushaf': 'Al-Quran',
    '/hede': 'Cek Finansial',
    '/amal': 'Amal Yaumi',
    '/sholat': 'Jadwal Sholat',
    '/scanner': 'Cek Komposisi',
    '/blog': 'Artikel',
  };
  const subtitle = Object.entries(subtitleMap).find(([path]) => location.pathname.startsWith(path))?.[1] || '';

  const logoStyle = {
    maskImage: 'url("/images/logo_nizamy.png?v=6")',
    WebkitMaskImage: 'url("/images/logo_nizamy.png?v=6")',
    maskSize: 'contain',
    WebkitMaskSize: 'contain',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
    maskPosition: 'center',
    WebkitMaskPosition: 'center',
  };

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleTheme();
  };

  return (
    <>
      <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md fixed top-0 left-0 right-0 z-header border-b border-slate-200 dark:border-slate-800 transition-colors duration-200 pt-[env(safe-area-inset-top)]">
        <div className="container mx-auto px-4 py-2.5 md:py-3 flex justify-between items-center">
          <Link
            to={backOverride ? '/hafalan/' : '/'}
            aria-label={backOverride ? backOverride.label : 'NIZAMY, kembali ke Beranda'}
            onClick={backOverride ? (event) => {
              event.preventDefault();
              backOverride.onBack();
            } : undefined}
            className="flex items-center space-x-2.5 hover:opacity-80 transition-opacity min-w-0 min-h-11 rounded-xl"
          >
            <div className="md:hidden shrink-0">
              {isHome ? (
                <div
                  className="w-9 h-9 bg-teal-700 dark:bg-teal-400 transition-colors"
                  style={logoStyle}
                  aria-hidden="true"
                />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                  <span className="icon-wrapper w-3.5 h-3.5 flex items-center justify-center" aria-hidden="true"><FaArrowLeft /></span>
                </div>
              )}
            </div>

            <div
              className="hidden md:block w-10 h-10 bg-teal-700 dark:bg-teal-400 transition-colors"
              style={logoStyle}
              aria-hidden="true"
            />

            <div className="text-left min-w-0">
              <p className={`text-base md:text-xl font-extrabold tracking-tight leading-none ${titleColor}`}>NIZAMY</p>
              {!isHome && subtitle && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 uppercase tracking-wider font-semibold mt-0.5 truncate max-w-[160px] md:max-w-none">
                  {subtitle}
                </p>
              )}
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggle}
              className="w-11 h-11 flex rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors items-center justify-center active:scale-95"
              aria-label={isDark ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}
            >
              {isDark ? (
                <span className="text-amber-400 icon-wrapper w-4 h-4 flex items-center justify-center" aria-hidden="true"><FaSun /></span>
              ) : (
                <span className="text-slate-700 icon-wrapper w-4 h-4 flex items-center justify-center" aria-hidden="true"><FaMoon /></span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center active:scale-95"
              aria-label="Pengaturan Aplikasi"
            >
              <span className="icon-wrapper w-4 h-4 flex items-center justify-center" aria-hidden="true"><FaCog /></span>
            </button>
          </div>
        </div>
      </header>

      {isSettingsOpen && <GlobalSettings isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />}
    </>
  );
};

const FOOTER_LINKS = [
  { to: '/mushaf/', label: 'Mushaf' },
  { to: '/hafalan/', label: 'Hafalan' },
  { to: '/sholat/', label: 'Jadwal Sholat' },
  { to: '/amal/', label: 'Amal Yaumi' },
  { to: '/faraidh/', label: 'Waris' },
  { to: '/zakat/', label: 'Zakat' },
  { to: '/hede/', label: 'Cek Finansial' },
  { to: '/blog/', label: 'Artikel' },
];

export const Footer: React.FC = () => {
  const [legalType, setLegalType] = useState<LegalType>(null);

  return (
    <>
      <footer className="hidden md:block text-center py-8 mt-12 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors duration-200">
        <div className="container mx-auto px-4 max-w-5xl">
          <nav aria-label="Tautan fitur Nizamy" className="flex flex-wrap justify-center gap-x-5 gap-y-2 mb-4 text-sm text-slate-600 dark:text-slate-300">
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="min-h-11 inline-flex items-center hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex justify-center gap-2 mb-2 text-[13px] font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setLegalType('terms')}
              className="min-h-11 px-3 rounded-lg hover:text-teal-700 dark:hover:text-teal-300 transition-colors inline-flex items-center gap-1.5"
            >
              <span className="icon-wrapper w-3 h-3" aria-hidden="true"><FaFileContract /></span> Syarat &amp; Ketentuan
            </button>
            <button
              type="button"
              onClick={() => setLegalType('privacy')}
              className="min-h-11 px-3 rounded-lg hover:text-teal-700 dark:hover:text-teal-300 transition-colors inline-flex items-center gap-1.5"
            >
              <span className="icon-wrapper w-3 h-3" aria-hidden="true"><FaShieldAlt /></span> Kebijakan Privasi
            </button>
          </div>
          <p className="text-slate-600 dark:text-slate-400 text-[13px]">
            &copy; {new Date().getFullYear()} NIZAMY · Pendamping Ibadah &amp; Utilitas Syariah Lokal
          </p>
        </div>
      </footer>

      <LegalModal type={legalType} onClose={() => setLegalType(null)} />
    </>
  );
};
