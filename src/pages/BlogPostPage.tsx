import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { FaArrowLeft, FaArrowRight } from 'react-icons/fa';
import ReadingProgress from '../components/blog/ReadingProgress';
import BlogCard from '../components/blog/BlogCard';
import BlogArticleHeader from '../components/blog/BlogArticleHeader';
import BlogArticleContent from '../components/blog/BlogArticleContent';
import { useBlogPost } from '../hooks/useBlogPosts';
import { generateBreadcrumbSchema } from '../lib/seo.ts';

function contentToHtml(content: string): string {
  let processed = content || '';
  processed = processed.replace(/&nbsp;/g, ' ');
  processed = processed.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  processed = processed.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  const looksLikeHtml = /<[a-z][\s\S]*>/i.test(processed);
  if (looksLikeHtml) {
    return processed;
  }
  return marked.parse(processed, { async: false }) as string;
}

function getContextualToolCta(category: string): {
  title: string;
  description: string;
  to: string;
  label: string;
} {
  const lower = (category || '').toLowerCase();
  if (lower.includes('waris') || lower.includes('faraidh')) {
    return {
      title: 'Perlu menghitung simulasi pembagian waris?',
      description:
        'Gunakan Kalkulator Waris (Faraidh) Nizamy yang berjalan deterministik dengan rincian langkah, rujukan dalil, dan ekspor PDF privat di perangkat Anda.',
      to: '/faraidh/',
      label: 'Buka Kalkulator Waris',
    };
  }
  if (lower.includes('zakat')) {
    return {
      title: 'Siap menghitung kewajiban zakat Anda?',
      description:
        'Hitung zakat fitrah, maal, penghasilan, emas, niaga, dan tani secara privat di perangkat Anda lengkap dengan progres nisab.',
      to: '/zakat/',
      label: 'Buka Kalkulator Zakat',
    };
  }
  if (lower.includes('hafalan') || lower.includes('quran')) {
    return {
      title: 'Ingin menjaga hafalan tetap kuat setiap hari?',
      description:
        'Atur jadwal murajaah otomatis dengan Hafalan Quran (SRS) multi-profil lokal atau baca langsung di Mushaf Digital Nizamy.',
      to: '/hafalan/',
      label: 'Buka Hafalan Quran',
    };
  }
  if (lower.includes('ekonomi') || lower.includes('finansial') || lower.includes('klinik')) {
    return {
      title: 'Ingin merefleksikan kondisi keuangan syariah Anda?',
      description:
        'Gunakan Cek Finansial untuk refleksi mandiri secara privat, menghitung dana tathhirul mal, dan mengunduh contoh draf akad syariah.',
      to: '/hede/',
      label: 'Buka Cek Finansial',
    };
  }
  return {
    title: 'Lanjutkan dengan ibadah harian Anda',
    description:
      'Baca Al-Quran dengan tajwid dan tafsir Kemenag RI di Mushaf Digital, atau pantau konsistensi ibadah harian di Amal Yaumi.',
    to: '/mushaf/',
    label: 'Buka Mushaf Digital',
  };
}

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const { post, loading, error } = useBlogPost(slug || '');

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="max-w-3xl mx-auto px-4 pt-24 pb-20 animate-pulse" aria-busy="true">
          <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/4 mb-8" />
          <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded w-3/4 mb-4" />
          <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-12" />
          <div className="aspect-[16/9] bg-slate-200 dark:bg-slate-800 rounded-xl mb-12" />
          <div className="space-y-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-4 bg-slate-200 dark:bg-slate-800 rounded" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <>
        <Helmet>
          <title>Artikel Tidak Ditemukan | NIZAMY</title>
          <meta name="robots" content="noindex, follow" />
        </Helmet>
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center px-4">
          <div className="text-center max-w-md" role="alert">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
              Artikel Tidak Ditemukan
            </h1>
            <p className="text-slate-600 dark:text-slate-400 mb-6">
              {error || 'Artikel yang Anda cari tidak tersedia atau telah dipindahkan.'}
            </p>
            <Link
              to="/blog/"
              className="inline-flex items-center gap-2 min-h-11 px-5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 transition-colors"
            >
              <FaArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Kembali ke Artikel
            </Link>
          </div>
        </div>
      </>
    );
  }

  const rawHtml = contentToHtml(post.content);
  const cleanContent = DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS: [
      'h2', 'h3', 'h4', 'h5', 'h6',
      'p', 'br', 'b', 'i', 'strong', 'em', 'u',
      'a', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code',
      'img', 'figure', 'figcaption',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'div', 'span',
    ],
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'class', 'id', 'target', 'rel'],
  });

  const canonicalUrl = `https://nizamy.com/blog/${post.slug}`;
  const ogImage = post.featured_image_url || 'https://nizamy.com/images/logo_nizamy.png';
  const isOrgAuthor = /tim|nizamy|redaksi/i.test(post.author || '');
  const cta = getContextualToolCta(post.category);

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.seo_description || post.excerpt,
    author: {
      '@type': isOrgAuthor ? 'Organization' : 'Person',
      name: post.author || 'Tim Nizamy',
    },
    datePublished: post.published_at,
    dateModified: post.updated_at || post.published_at,
    publisher: {
      '@type': 'Organization',
      name: 'NIZAMY',
      url: 'https://nizamy.com/',
      logo: {
        '@type': 'ImageObject',
        url: 'https://nizamy.com/images/apple-touch-icon.png',
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    image: ogImage,
  };

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: 'Beranda', url: 'https://nizamy.com/' },
    { name: 'Artikel', url: 'https://nizamy.com/blog/' },
    { name: post.title, url: canonicalUrl },
  ]);

  return (
    <>
      <Helmet>
        <title>{post.seo_title || `${post.title} | NIZAMY`}</title>
        <meta name="description" content={post.seo_description || post.excerpt} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={post.seo_title || post.title} />
        <meta property="og:description" content={post.seo_description || post.excerpt} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={ogImage} />
        <meta property="og:type" content="article" />
        <meta property="article:published_time" content={post.published_at} />
        <meta property="article:author" content={post.author} />
        <meta property="article:section" content={post.category} />
        {post.tags.map((tag) => (
          <meta key={tag} property="article:tag" content={tag} />
        ))}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={post.seo_title || post.title} />
        <meta name="twitter:description" content={post.seo_description || post.excerpt} />
        <meta name="twitter:url" content={canonicalUrl} />
        <meta name="twitter:image" content={ogImage} />
        <script type="application/ld+json">{JSON.stringify(articleSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
      </Helmet>

      <ReadingProgress />

      <article className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="max-w-3xl mx-auto px-4 pt-24 pb-20">
          <Link
            to="/blog/"
            className="inline-flex items-center gap-2 min-h-11 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 transition-colors mb-6"
            aria-label="Kembali ke daftar artikel"
          >
            <FaArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Kembali ke Artikel
          </Link>

          <BlogArticleHeader post={post} />

          <BlogArticleContent cleanContent={cleanContent} tags={post.tags} />

          <aside
            aria-label="Alat terkait"
            className="mt-12 rounded-2xl border border-teal-200 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/40 p-6"
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-2">
              {cta.title}
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mb-4">
              {cta.description}
            </p>
            <Link
              to={cta.to}
              className="inline-flex items-center gap-2 min-h-11 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors"
            >
              <span>{cta.label}</span>
              <FaArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </aside>

          {post.related && post.related.length > 0 && (
            <section className="mt-14 pt-8 border-t border-slate-200 dark:border-slate-800">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">
                Artikel Terkait
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {post.related.map((r) => (
                  <BlogCard key={r.id} post={r} />
                ))}
              </div>
            </section>
          )}
        </div>
      </article>
    </>
  );
}
