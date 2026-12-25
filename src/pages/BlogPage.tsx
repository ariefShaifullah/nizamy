import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useBlogPosts, useCategories } from '../hooks/useBlogPosts';
import { useDebounce } from '../hooks/useDebounce';
import BlogHero from '../components/blog/BlogHero';
import BlogCategoryFilter from '../components/blog/BlogCategoryFilter';
import BlogGrid from '../components/blog/BlogGrid';
import BlogPagination from '../components/blog/BlogPagination';

export default function BlogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get('category') || null;
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  const { posts, pagination, loading, error } = useBlogPosts({
    page,
    per_page: 9,
    category: activeCategory || undefined,
    search: debouncedSearch || undefined,
  });

  const { categories } = useCategories();

  const featuredPost = useMemo(
    () => (page === 1 && !activeCategory && !searchQuery ? posts[0] : null),
    [page, activeCategory, searchQuery, posts]
  );

  const updateParams = (next: { page?: number; category?: string | null }) => {
    const params = new URLSearchParams();
    const cat = next.category !== undefined ? next.category : activeCategory;
    const pg = next.page !== undefined ? next.page : page;
    if (cat) params.set('category', cat);
    if (pg > 1) params.set('page', String(pg));
    setSearchParams(params);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSearchParams(new URLSearchParams());
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (page !== 1) updateParams({ page: 1 });
  };

  const handleCategoryChange = (category: string | null) => {
    updateParams({ category, page: 1 });
  };

  const handlePageChange = (newPage: number) => {
    updateParams({ page: newPage });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const canonicalUrl =
    page > 1 && !activeCategory
      ? `https://nizamy.com/blog/?page=${page}`
      : 'https://nizamy.com/blog/';

  const pageTitle =
    page > 1
      ? `Artikel Islam (Halaman ${page}) | NIZAMY`
      : 'Artikel Waris, Zakat & Keuangan Syariah | NIZAMY';

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta
          name="description"
          content="Panduan praktis mengenai waris faraidh, zakat, hafalan Al-Quran, dan keuangan syariah berdasarkan rujukan arus utama Indonesia dan dalil yang jelas."
        />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={pageTitle} />
        <meta
          property="og:description"
          content="Panduan praktis mengenai waris faraidh, zakat, hafalan Al-Quran, dan keuangan syariah berdasarkan rujukan arus utama Indonesia."
        />
        <meta property="og:url" content={canonicalUrl} />
        <meta name="twitter:title" content={pageTitle} />
        <meta
          name="twitter:description"
          content="Panduan praktis mengenai waris faraidh, zakat, hafalan Al-Quran, dan keuangan syariah."
        />
        <meta name="twitter:url" content={canonicalUrl} />
      </Helmet>

      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <BlogHero />

        <div className="pb-24">
          <BlogCategoryFilter
            categories={categories}
            activeCategory={activeCategory}
            searchQuery={searchQuery}
            pagination={pagination}
            onSearchChange={handleSearchChange}
            onCategoryChange={handleCategoryChange}
            onReset={resetFilters}
          />

          <BlogGrid
            posts={posts}
            featuredPost={featuredPost}
            loading={loading}
            error={error}
            searchQuery={searchQuery}
          />

          <BlogPagination
            pagination={pagination}
            page={page}
            category={activeCategory}
            onPageChange={handlePageChange}
            loading={loading}
          />
        </div>
      </div>
    </>
  );
}
