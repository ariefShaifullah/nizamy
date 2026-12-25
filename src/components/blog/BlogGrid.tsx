import React from 'react';
import { FaSearch } from 'react-icons/fa';
import BlogCard from './BlogCard';

interface BlogGridProps {
  posts: any[];
  featuredPost: any;
  loading: boolean;
  error: string | null;
  searchQuery: string;
}

export default function BlogGrid({ posts, featuredPost, loading, error }: BlogGridProps) {
  const gridPosts = featuredPost ? posts.slice(1) : posts;

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            aria-busy="true"
          >
            <div className="aspect-[16/10] bg-slate-200 dark:bg-slate-800" />
            <div className="space-y-3 p-5">
              <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-5 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="mx-auto max-w-6xl px-4 mt-10 rounded-2xl border border-red-200 bg-red-50 py-14 text-center dark:border-red-900/50 dark:bg-red-950/30"
        role="alert"
      >
        <h2 className="mb-1 text-lg font-bold text-slate-900 dark:text-slate-100">
          Gagal Memuat Artikel
        </h2>
        <p className="mx-auto max-w-md text-sm text-slate-700 dark:text-slate-300">{error}</p>
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-4 mt-10 rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center dark:border-slate-700 dark:bg-slate-900">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300" aria-hidden="true">
          <FaSearch />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Artikel Tidak Ditemukan
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Silakan coba kata kunci lain atau pilih kategori yang berbeda.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 mt-10 space-y-10">
      {featuredPost && (
        <section aria-labelledby="featured-article-heading" className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/60 md:p-6">
          <div className="mb-4">
            <h2
              id="featured-article-heading"
              className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400"
            >
              Artikel Unggulan
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Rekomendasi bacaan terbaru
            </p>
          </div>
          <BlogCard post={featuredPost} featured />
        </section>
      )}

      <section aria-label="Daftar artikel" className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {gridPosts.map((post) => (
          <BlogCard key={post.id} post={post} />
        ))}
      </section>
    </div>
  );
}
