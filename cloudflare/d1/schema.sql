-- NIZAMY Blog — Cloudflare D1 schema (port of api/schema.sql MySQL, 12 Dec 2026).
-- Apply:  wrangler d1 execute nizamy-db --file=./schema.sql
-- Data (posts, categories, admin) is imported separately after MySQL export.
-- No default admin password is seeded here; the admin row migrates from
-- MySQL, or a fresh admin is created at cutover.

CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO categories (name, slug, description) VALUES
    ('Fiqh Waris', 'fiqh-waris', 'Hukum waris Islam, faraidh, dan pembagian harta'),
    ('Zakat', 'zakat', 'Zakat fitrah, maal, dan perhitungan syariah'),
    ('Hafalan Quran', 'hafalan-quran', 'Tips dan metode menghafal Al-Quran'),
    ('Ekonomi Syariah', 'ekonomi-syariah', 'Prinsip ekonomi dan keuangan Islam'),
    ('Amal & Ibadah', 'amal-ibadah', 'Amal yaumi dan ibadah harian'),
    ('Klinik Finansial', 'klinik-finansial', 'Audit halal, cek riba, dan konsultasi syariah');

CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    excerpt TEXT DEFAULT '',
    content TEXT NOT NULL,
    category TEXT DEFAULT 'Fiqh Waris',
    tags TEXT DEFAULT '[]',
    author TEXT DEFAULT 'Tim NIZAMY',
    status TEXT DEFAULT 'draft' CHECK (status IN ('published', 'draft', 'archived')),
    featured_image_url TEXT DEFAULT NULL,
    featured_image_alt TEXT DEFAULT NULL,
    photographer_name TEXT DEFAULT NULL,
    photographer_url TEXT DEFAULT NULL,
    unsplash_url TEXT DEFAULT NULL,
    seo_title TEXT DEFAULT '',
    seo_description TEXT DEFAULT '',
    focus_keyphrase TEXT DEFAULT '',
    reading_time INTEGER DEFAULT 5,
    source TEXT DEFAULT 'manual' CHECK (source IN ('manual', 'auto-generated')),
    published_at TEXT DEFAULT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_posts_slug ON posts (slug);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts (status);
CREATE INDEX IF NOT EXISTS idx_posts_category ON posts (category);
CREATE INDEX IF NOT EXISTS idx_posts_published ON posts (published_at DESC);

CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
);

-- Auto-blog history (port of schema additions in scripts/auto-blog-nizamy.php).
CREATE TABLE IF NOT EXISTS topic_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic_title TEXT NOT NULL,
    used_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_topic_history_title ON topic_history (topic_title);
CREATE INDEX IF NOT EXISTS idx_topic_history_used ON topic_history (used_at);

CREATE TABLE IF NOT EXISTS unsplash_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    photo_id TEXT NOT NULL UNIQUE,
    used_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_unsplash_history_photo ON unsplash_history (photo_id);
CREATE INDEX IF NOT EXISTS idx_unsplash_history_used ON unsplash_history (used_at);
