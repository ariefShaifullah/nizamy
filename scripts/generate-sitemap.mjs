import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DIST_DIR = path.resolve(__dirname, '../dist');
const SITEMAP_PATH = path.join(DIST_DIR, 'sitemap.xml');

const escapeXml = (str) =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const formatLastmod = (raw, fallback) => {
  if (!raw) return fallback;
  const s = String(raw).trim();
  const datePart = s.includes('T') ? s.split('T')[0] : s.split(' ')[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : fallback;
};

const staticRoutes = [
  { path: '/', priority: 1.0, changefreq: 'weekly' },
  { path: '/faraidh/', priority: 0.9, changefreq: 'weekly' },
  { path: '/zakat/', priority: 0.9, changefreq: 'weekly' },
  { path: '/hafalan/', priority: 0.8, changefreq: 'weekly' },
  { path: '/mushaf/', priority: 0.8, changefreq: 'weekly' },
  { path: '/sholat/', priority: 0.7, changefreq: 'daily' },
  { path: '/hede/', priority: 0.7, changefreq: 'weekly' },
  { path: '/amal/', priority: 0.6, changefreq: 'weekly' },
  { path: '/blog/', priority: 0.8, changefreq: 'daily' },
];

async function fetchAllPublishedPosts() {
  const collected = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= 50) {
    const res = await fetch(`https://nizamy.com/api/posts.php?page=${page}&per_page=20`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} on page ${page}`);
    }
    const data = await res.json();
    if (!data || !Array.isArray(data.posts) || data.posts.length === 0) break;
    for (const post of data.posts) {
      if (post.status !== 'draft' && post.status !== 'archived' && post.slug) {
        collected.push(post);
      }
    }
    totalPages = data.pagination?.total_pages || 1;
    page += 1;
  }

  return collected;
}

async function generateSitemap() {
  console.log('Generating full sitemap...');
  const today = new Date().toISOString().split('T')[0];

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';

  for (const route of staticRoutes) {
    xml += `
  <url>
    <loc>${escapeXml(`https://nizamy.com${route.path}`)}</loc>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`;
  }

  try {
    const posts = await fetchAllPublishedPosts();
    console.log(`Fetched ${posts.length} published blog posts for sitemap.`);
    const seen = new Set();

    for (const post of posts) {
      if (seen.has(post.slug)) continue;
      seen.add(post.slug);
      const lastmod = formatLastmod(post.updated_at || post.published_at, today);

      xml += `
  <url>
    <loc>${escapeXml(`https://nizamy.com/blog/${post.slug}`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`;
    }
  } catch (error) {
    console.error('Error fetching blog posts for sitemap:', error.message);
    console.log('Continuing with static routes only.');
  }

  xml += '\n</urlset>\n';

  if (!fs.existsSync(DIST_DIR)) {
    fs.mkdirSync(DIST_DIR, { recursive: true });
  }

  fs.writeFileSync(SITEMAP_PATH, xml);
  console.log('Sitemap generated at dist/sitemap.xml');
}

generateSitemap();
