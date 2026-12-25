import React from 'react';
import { FaCalendarAlt, FaClock } from 'react-icons/fa';
import { formatDate } from '../../utils/blog';
import UnsplashCredit from './UnsplashCredit';

interface BlogArticleHeaderProps {
  post: any;
}

export default function BlogArticleHeader({ post }: BlogArticleHeaderProps) {
  return (
    <>
      <div className="mb-4">
        <span className="inline-block px-2.5 py-1 text-[11px] uppercase tracking-wider font-semibold rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-900">
          {post.category}
        </span>
      </div>

      <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-slate-900 dark:text-white leading-tight mb-4">
        {post.title}
      </h1>

      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400 mb-8" aria-label="Informasi Artikel">
        <span className="flex items-center gap-1.5">
          <FaCalendarAlt className="w-3.5 h-3.5" aria-hidden="true" /> {formatDate(post.published_at)}
        </span>
        <span className="flex items-center gap-1.5">
          <FaClock className="w-3.5 h-3.5" aria-hidden="true" /> {post.reading_time} menit baca
        </span>
        <span>{post.author}</span>
      </div>

      {post.featured_image_url && (
        <div className="mb-10">
          <div className="aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
            <img
              src={post.featured_image_url}
              alt={post.featured_image_alt || post.title}
              width={1200}
              height={675}
              fetchPriority="high"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
          {post.photographer_name && (
            <UnsplashCredit
              photographer={post.photographer_name}
              photographerUrl={post.photographer_url || ''}
            />
          )}
        </div>
      )}
    </>
  );
}
