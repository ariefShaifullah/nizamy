import React, { useState, useEffect } from 'react';
import { FaWifi } from 'react-icons/fa';

export const OfflineBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      className="bg-slate-800 dark:bg-slate-900 text-white px-4 py-2 text-xs md:text-sm font-medium text-center fixed top-[calc(var(--app-header-height)+env(safe-area-inset-top))] left-0 right-0 z-sticky shadow-sm border-b border-slate-700 flex items-center justify-center gap-2"
    >
      <span className="h-4 w-4 text-amber-400 flex items-center justify-center" aria-hidden="true">
        <FaWifi />
      </span>
      <span>Anda sedang offline. Sebagian audio dan data online memerlukan koneksi internet.</span>
    </div>
  );
};
