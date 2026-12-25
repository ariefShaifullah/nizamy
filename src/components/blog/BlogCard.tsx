import { Link } from 'react-router-dom';
import { formatDate, type BlogPost } from '../../utils/blog';
import UnsplashCredit from './UnsplashCredit';

interface BlogCardProps {
  post: BlogPost;
  featured?: boolean;
}

export default function BlogCard({ post, featured = false }: BlogCardProps) {
  return (
    <article
      className={`group relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-600/50 dark:hover:border-teal-500/50 transition-colors ${
        featured ? 'md:col-span-2 md:grid md:grid-cols-2' : ''
      }`}
    >
      {post.featured_image_url && (
        <div className={`relative overflow-hidden ${featured ? 'aspect-[16/10] md:aspect-auto' : 'aspect-[16/10]'}`}>
          <img
            src={post.featured_image_url}
            alt={post.featured_image_alt || post.title}
            loading={featured ? 'eager' : 'lazy'}
            width={640}
            height={400}
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent pointer-events-none" />

          {post.photographer_name && (
            <div className="absolute bottom-2 right-2 z-10">
              <UnsplashCredit
                photographer={post.photographer_name}
                photographerUrl={post.photographer_url || ''}
                compact
              />
            </div>
          )}
        </div>
      )}

      <div className={`p-5 ${featured ? 'flex flex-col justify-center' : ''}`}>
        <div className="mb-3">
          <span className="inline-block px-2.5 py-0.5 text-[11px] uppercase tracking-wider font-semibold rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-900">
            {post.category}
          </span>
        </div>

        <h3
          className={`font-bold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors mb-2 leading-snug ${
            featured ? 'text-xl md:text-2xl' : 'text-base md:text-lg'
          }`}
        >
          <Link
            to={`/blog/${post.slug}`}
            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
          >
            {post.title}
          </Link>
        </h3>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3 line-clamp-2">
          {post.excerpt}
        </p>

        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>{formatDate(post.published_at)}</span>
          <span className="w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-600" aria-hidden="true" />
          <span>{post.reading_time} menit baca</span>
        </div>
      </div>
    </article>
  );
}
