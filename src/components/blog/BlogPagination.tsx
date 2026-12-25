import React from 'react';
import { Link } from 'react-router-dom';

interface BlogPaginationProps {
  pagination: any;
  page: number;
  category?: string | null;
  onPageChange: (newPage: number) => void;
  loading?: boolean;
}

const buildPageUrl = (page: number, category?: string | null) => {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `/blog/?${qs}` : '/blog/';
};

export default function BlogPagination({ pagination, page, category, onPageChange, loading }: BlogPaginationProps) {
  if (!pagination || pagination.total_pages <= 1) {
    return null;
  }

  const totalPages = pagination.total_pages as number;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav
      aria-label="Halaman artikel"
      className="mx-auto max-w-6xl px-4 mt-14 flex flex-wrap items-center justify-center gap-2 border-t border-slate-200 pt-8 dark:border-slate-800"
    >
      {page > 1 && (
        <Link
          to={buildPageUrl(page - 1, category)}
          onClick={(e) => {
            e.preventDefault();
            onPageChange(page - 1);
          }}
          className="inline-flex items-center justify-center min-h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-teal-600 hover:text-teal-700 transition-colors"
        >
          Sebelumnya
        </Link>
      )}

      {pages.map((p) => {
        const isCurrent = p === page;
        return (
          <Link
            key={p}
            to={buildPageUrl(p, category)}
            onClick={(e) => {
              e.preventDefault();
              if (!loading && p !== page) onPageChange(p);
            }}
            aria-current={isCurrent ? 'page' : undefined}
            className={`inline-flex items-center justify-center min-w-11 min-h-11 px-3 rounded-xl text-sm font-semibold border transition-colors ${
              isCurrent
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-teal-600 hover:text-teal-700'
            }`}
          >
            {p}
          </Link>
        );
      })}

      {page < totalPages && (
        <Link
          to={buildPageUrl(page + 1, category)}
          onClick={(e) => {
            e.preventDefault();
            onPageChange(page + 1);
          }}
          className="inline-flex items-center justify-center min-h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-teal-600 hover:text-teal-700 transition-colors"
        >
          Berikutnya
        </Link>
      )}
    </nav>
  );
}
