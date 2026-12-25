import React, { useEffect, Suspense, useMemo } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Home } from './features/home/Home.tsx';
import { Header, Footer } from './components/layout/Layout.tsx';
import { BottomNav } from './components/layout/BottomNav.tsx';
import { useToast } from './components/ui/Toast.tsx';
import { OfflineBanner } from './components/ui/OfflineBanner.tsx';
import { PageLoader } from './components/ui/PageLoader.tsx';
import { useAppInitialization } from './hooks/useAppInitialization.ts';
import { PageHead } from './hooks/usePageMetadata.tsx';
import BlogPage from './pages/BlogPage.tsx';
import BlogPostPage from './pages/BlogPostPage.tsx';
import NotFoundPage from './pages/NotFoundPage.tsx';

const FaraidhCalculator = React.lazy(() => import('./features/faraidh/FaraidhCalculator.tsx'));
const ZakatCalculator = React.lazy(() => import('./features/zakat/ZakatCalculator.tsx'));
const HafalanTracker = React.lazy(() => import('./features/hafalan/HafalanTracker.tsx'));
const MushafApp = React.lazy(() => import('./features/mushaf/MushafApp.tsx'));
const HedeApp = React.lazy(() => import('./features/hede/HedeApp.tsx'));
const AmalYaumiApp = React.lazy(() => import('./features/amal/AmalYaumiApp.tsx'));
const PrayerApp = React.lazy(() => import('./features/prayer/PrayerApp.tsx'));
const HalalScanner = React.lazy(() => import('./features/scanner/HalalScanner.tsx').then(module => ({ default: module.HalalScanner })));

const AppContent = () => {
  const location = useLocation();
  const { showToast } = useToast();
  const { needRefresh, updateServiceWorker } = useAppInitialization();

  useEffect(() => {
    const handleOnline = () => showToast('Koneksi internet terhubung kembali.', 'success');
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [showToast]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname]);

  const layoutClass = useMemo(() => {
    const path = location.pathname;
    const base = 'min-h-screen font-sans flex flex-col text-slate-800 dark:text-slate-100 transition-colors duration-300 selection:bg-teal-200 selection:text-teal-900 dark:selection:bg-teal-900/50 dark:selection:text-teal-100';
    if (path.startsWith('/scanner')) return `${base} bg-slate-950 text-white`;
    return base;
  }, [location.pathname]);

  const isScanner = location.pathname.startsWith('/scanner');
  const isBlogPost = location.pathname.startsWith('/blog/');
  const isBlog = location.pathname.startsWith('/blog');
  const mainPaddingClass = (location.pathname === '/' || isScanner || isBlog)
    ? 'flex-grow'
    : 'container mx-auto px-4 py-4 md:py-8 flex-grow pt-[calc(5rem+env(safe-area-inset-top))] md:pt-[calc(5rem+env(safe-area-inset-top))]';

  return (
    <div className={layoutClass}>
      <PageHead />
      {!isScanner && <Header />}
      {!isScanner && <OfflineBanner />}

      {needRefresh && !isScanner && import.meta.env.PROD && (
        <div className="fixed bottom-20 md:bottom-6 left-4 right-4 z-notification flex justify-center pointer-events-none">
          <div className="pointer-events-auto bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3 max-w-lg w-full">
            <p className="text-sm font-medium text-center sm:text-left">
              Versi baru Nizamy tersedia. Perbarui untuk mendapatkan perbaikan terbaru.
            </p>
            <button
              type="button"
              onClick={() => updateServiceWorker()}
              className="bg-teal-600 hover:bg-teal-500 text-white px-4 min-h-11 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Perbarui
            </button>
          </div>
        </div>
      )}

      <main className={mainPaddingClass}>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/faraidh/*" element={<FaraidhCalculator />} />
            <Route path="/zakat/*" element={<ZakatCalculator />} />
            <Route path="/hafalan/*" element={<HafalanTracker />} />
            <Route path="/mushaf/*" element={<MushafApp />} />
            <Route path="/hede/*" element={<HedeApp />} />
            <Route path="/amal/*" element={<AmalYaumiApp />} />
            <Route path="/sholat/*" element={<PrayerApp />} />
            <Route path="/scanner/*" element={<HalalScanner />} />
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/blog/" element={<BlogPage />} />
            <Route path="/blog/:slug" element={<BlogPostPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>

      {!isScanner && !isBlogPost && <BottomNav />}
      {!isScanner && <Footer />}
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
