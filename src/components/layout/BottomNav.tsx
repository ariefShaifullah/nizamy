import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  FaHome,
  FaQuran,
  FaBookmark,
  FaMosque,
} from 'react-icons/fa';

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  matchPrefix: string;
}

const NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'Beranda', icon: <FaHome />, matchPrefix: '/' },
  { path: '/mushaf/', label: 'Al-Quran', icon: <FaQuran />, matchPrefix: '/mushaf' },
  { path: '/hafalan/', label: 'Hafalan', icon: <FaBookmark />, matchPrefix: '/hafalan' },
  { path: '/sholat/', label: 'Sholat', icon: <FaMosque />, matchPrefix: '/sholat' },
];

const HIDDEN_ON_ROUTES = ['/scanner', '/mushaf', '/zakat', '/faraidh', '/hede', '/hafalan'];

export const BottomNav: React.FC = () => {
  const location = useLocation();
  const currentPath = location.pathname;

  if (HIDDEN_ON_ROUTES.some(route => currentPath.startsWith(route))) {
    return null;
  }

  const isActive = (item: NavItem) => {
    if (item.matchPrefix === '/') return currentPath === '/';
    return currentPath.startsWith(item.matchPrefix);
  };

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-header bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)] transition-colors duration-200"
      aria-label="Navigasi utama"
    >
      <div className="container mx-auto max-w-lg">
        <div className="flex items-center justify-around h-14">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center justify-center gap-0.5 min-w-16 min-h-11 h-full px-2 rounded-xl transition-colors duration-150 ${
                  active
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="icon-wrapper w-5 h-5 flex items-center justify-center" aria-hidden="true">
                  {item.icon}
                </span>
                <span className={`text-[11px] leading-none ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
