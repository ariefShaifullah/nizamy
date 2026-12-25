import React from 'react';

interface PageLoaderProps {
  message?: string;
  isFullScreen?: boolean;
}

export const PageLoader: React.FC<PageLoaderProps> = ({
  message = 'Memuat modul...',
  isFullScreen = false,
}) => {
  const containerClasses = isFullScreen
    ? 'fixed inset-0 z-loading bg-white dark:bg-slate-950 flex flex-col items-center justify-center'
    : 'min-h-[50vh] flex flex-col items-center justify-center space-y-4';

  return (
    <div className={containerClasses} role="status" aria-live="polite">
      <div className="relative w-16 h-16 flex items-center justify-center">
        <div className="absolute inset-0 border-4 border-slate-200 dark:border-slate-800 rounded-full" />
        <div className="absolute inset-0 border-4 border-teal-700 dark:border-teal-400 rounded-full border-t-transparent animate-spin motion-reduce:animate-none" />
        <img
          src="/images/logo_nizamy.png?v=6"
          alt=""
          width={32}
          height={32}
          aria-hidden="true"
          className="w-8 h-8 object-contain"
        />
      </div>
      <p className="text-slate-600 dark:text-slate-300 font-medium text-sm mt-3">
        {message}
      </p>
    </div>
  );
};
