/**
 * NIZAMY Blog API — Cloudflare Worker (port of api/*.php, 12 Dec 2026).
 * Serves the same .php paths the frontend already calls, so the site and
 * admin app need no changes:
 *   GET    /api/posts.php?slug= | ?id= | ?page&per_page&category&status&search
 *   POST   /api/posts.php            (auth)
 *   PUT    /api/posts.php?id=        (auth)
 *   DELETE /api/posts.php?id=        (auth)
 *   GET    /api/categories.php
 *   POST   /api/auth.php             login
 *   GET    /api/auth.php             validate token (auth)
 *   GET    /api/sitemap.php          XML sitemap
 *   GET    /api/health.php           health check
 *
 * Bindings: DB (D1), RATE_LIMIT (KV). Secret: AUTH_SECRET (token signing).
 *
 * Auth change vs PHP: login still returns { token, username, message } and
 * the admin app still sends Authorization: Bearer <token>, but the token is
 * now HMAC-signed with a 7-day expiry instead of one static shared secret.
 * Passwords verify with PBKDF2 (WebCrypto, 100k iterations = runtime
 * ceiling). The existing admin password is preserved: it is rehashed
 * locally on Arief's Mac (hash-admin-password.mjs) and only the PBKDF2
 * hash is seeded into D1, so no bcrypt runs in the Worker (pure-JS bcrypt
 * exceeds the Workers Free CPU budget on login).
 */

const ALLOWED_ORIGINS = new Set([
  "https://nizamy.com",
  "https://www.nizamy.com",
]);
const TOKEN_TTL_SECONDS = 7 * 24 * 3600;
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_WINDOW_SECONDS = 900;

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : "https://nizamy.com";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
  };
}

function jsonResponse(request, body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(request),
      ...extraHeaders,
    },
  });
}

function isSafeHttpUrl(val) {
  if (val === null || val === undefined || val === "") return true;
  if (typeof val !== "string") return false;
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const VALID_STATUSES = ["published", "draft", "archived", "all"];
const DUMMY_PASSWORD_HASH =
  "pbkdf2:100000:AAAAAAAAAAAAAAAAAAAAAA==:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

function nowSql() {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

function generateSlug(title) {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200) || "post";
}

// ─── Auth tokens (HMAC-SHA256) ───────────────────────────────────
function base64urlEncode(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64urlDecode(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function issueToken(env, username) {
  const payload = {
    sub: username,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  };
  const payloadPart = base64urlEncode(
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const key = await hmacKey(env.AUTH_SECRET);
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payloadPart)
  );
  return payloadPart + "." + base64urlEncode(new Uint8Array(sig));
}

async function verifyToken(env, token) {
  try {
    if (!token || !env.AUTH_SECRET) return false;
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [payloadPart, sigPart] = parts;
    if (!payloadPart || !sigPart) return false;
    const key = await hmacKey(env.AUTH_SECRET);
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      base64urlDecode(sigPart),
      new TextEncoder().encode(payloadPart)
    );
    if (!ok) return false;
    const payload = JSON.parse(
      new TextDecoder().decode(base64urlDecode(payloadPart))
    );
    return payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

async function requireAuth(request, env) {
  const header = request.headers.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return verifyToken(env, token);
}

// ─── Passwords (PBKDF2-SHA256) ───────────────────────────────────
// Stored format: pbkdf2$<iterations>$<salt b64>$<hash b64>
async function verifyPassword(password, stored) {
  try {
    const parts = stored.split("$");
    if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
    const iterations = parseInt(parts[1], 10);
    const salt = Uint8Array.from(atob(parts[2]), (c) => c.charCodeAt(0));
    const expected = Uint8Array.from(atob(parts[3]), (c) => c.charCodeAt(0));
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
      keyMaterial,
      expected.length * 8
    );
    const actual = new Uint8Array(bits);
    if (actual.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
    return diff === 0;
  } catch {
    return false;
  }
}

// ─── Login rate limit (KV, fail-open) ────────────────────────────
async function loginAttempts(env, ip) {
  try {
    if (!env.RATE_LIMIT) return [];
    const raw = await env.RATE_LIMIT.get("login:" + ip);
    if (!raw) return [];
    const cutoff = Math.floor(Date.now() / 1000) - LOGIN_WINDOW_SECONDS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t) => t > cutoff) : [];
  } catch {
    return [];
  }
}

async function recordLoginFailure(env, ip, attempts) {
  try {
    if (!env.RATE_LIMIT) return;
    attempts.push(Math.floor(Date.now() / 1000));
    await env.RATE_LIMIT.put("login:" + ip, JSON.stringify(attempts), {
      expirationTtl: LOGIN_WINDOW_SECONDS,
    });
  } catch {}
}

async function clearLoginFailures(env, ip) {
  try {
    if (env.RATE_LIMIT) await env.RATE_LIMIT.delete("login:" + ip);
  } catch {}
}

// ─── Handlers ────────────────────────────────────────────────────
async function handleLogin(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const attempts = await loginAttempts(env, ip);
  if (attempts.length >= LOGIN_MAX_ATTEMPTS) {
    const retryAfter =
      Math.max(...attempts) +
      LOGIN_WINDOW_SECONDS -
      Math.floor(Date.now() / 1000);
    return jsonResponse(
      request,
      { error: "Terlalu banyak percobaan login. Coba lagi nanti." },
      429,
      { "Retry-After": String(Math.max(retryAfter, 1)) }
    );
  }

  let input;
  try {
    input = await request.json();
  } catch {
    input = null;
  }
  if (
    !input ||
    typeof input.username !== "string" ||
    typeof input.password !== "string" ||
    !input.username.trim() ||
    !input.password
  ) {
    return jsonResponse(
      request,
      { error: "Username dan password wajib diisi" },
      400,
      { "Cache-Control": "no-store" }
    );
  }
  if (!env.AUTH_SECRET) {
    console.error("AUTH_SECRET is not configured");
    return jsonResponse(request, { error: "Server error" }, 500, {
      "Cache-Control": "no-store",
    });
  }

  const user = await env.DB.prepare(
    "SELECT * FROM admin_users WHERE username = ?"
  )
    .bind(input.username.trim())
    .first();

  const hashToCheck = user ? user.password_hash : DUMMY_PASSWORD_HASH;
  const passwordValid = await verifyPassword(input.password, hashToCheck);
  if (!user || !passwordValid) {
    await recordLoginFailure(env, ip, attempts);
    return jsonResponse(
      request,
      { error: "Username atau password salah" },
      401,
      { "Cache-Control": "no-store" }
    );
  }

  await clearLoginFailures(env, ip);
  return jsonResponse(
    request,
    {
      token: await issueToken(env, user.username),
      username: user.username,
      message: "Login berhasil",
    },
    200,
    { "Cache-Control": "no-store" }
  );
}

function parseTags(post) {
  try {
    post.tags = JSON.parse(post.tags ?? "[]");
  } catch {
    post.tags = [];
  }
  return post;
}

async function handlePostsGet(request, env, url) {
  const slug = url.searchParams.get("slug");
  if (slug) {
    const post = await env.DB.prepare(
      "SELECT * FROM posts WHERE slug = ? AND status = 'published'"
    )
      .bind(slug)
      .first();
    if (!post) return jsonResponse(request, { error: "Post not found" }, 404);
    parseTags(post);
    const related = await env.DB.prepare(
      `SELECT id, slug, title, excerpt, category, featured_image_url,
              featured_image_alt, photographer_name, photographer_url,
              unsplash_url, published_at, reading_time
       FROM posts
       WHERE category = ? AND id != ? AND status = 'published'
       ORDER BY published_at DESC LIMIT 3`
    )
      .bind(post.category, post.id)
      .all();
    post.related = related.results;
    return jsonResponse(request, post);
  }

  const id = url.searchParams.get("id");
  if (id) {
    if (!(await requireAuth(request, env))) {
      return jsonResponse(request, { error: "Unauthorized" }, 401);
    }
    const post = await env.DB.prepare("SELECT * FROM posts WHERE id = ?")
      .bind(id)
      .first();
    if (!post) return jsonResponse(request, { error: "Post not found" }, 404);
    return jsonResponse(request, parseTags(post));
  }

  const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const perPage = Math.min(
    20,
    Math.max(1, parseInt(url.searchParams.get("per_page") ?? "9", 10) || 9)
  );
  const offset = (page - 1) * perPage;
  const category = url.searchParams.get("category");
  const status = url.searchParams.get("status") ?? "published";
  const search = url.searchParams.get("search");

  if (!VALID_STATUSES.includes(status)) {
    return jsonResponse(request, { error: "Invalid status filter" }, 400);
  }

  const where = [];
  const params = [];
  let isPrivateList = false;
  if (status === "published") {
    where.push("status = 'published'");
  } else {
    isPrivateList = true;
    if (!(await requireAuth(request, env))) {
      return jsonResponse(request, { error: "Unauthorized" }, 401, {
        "Cache-Control": "no-store",
      });
    }
    if (status !== "all") {
      where.push("status = ?");
      params.push(status);
    }
  }
  if (category) {
    where.push("category = ?");
    params.push(category);
  }
  if (search) {
    where.push("(title LIKE ? OR excerpt LIKE ? OR content LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  const whereClause = where.length ? "WHERE " + where.join(" AND ") : "";

  const countRow = await env.DB.prepare(
    `SELECT COUNT(*) AS total FROM posts ${whereClause}`
  )
    .bind(...params)
    .first();
  const total = countRow.total;

  const rows = await env.DB.prepare(
    `SELECT id, slug, title, excerpt, category, status, author,
            featured_image_url, featured_image_alt, photographer_name,
            photographer_url, unsplash_url, published_at, reading_time,
            source, created_at, updated_at
     FROM posts ${whereClause}
     ORDER BY published_at DESC LIMIT ? OFFSET ?`
  )
    .bind(...params, perPage, offset)
    .all();

  return jsonResponse(
    request,
    {
      posts: rows.results,
      pagination: {
        page,
        per_page: perPage,
        total,
        total_pages: perPage > 0 ? Math.ceil(total / perPage) : 0,
      },
    },
    200,
    isPrivateList ? { "Cache-Control": "no-store" } : {}
  );
}

async function handlePostsPost(request, env) {
  if (!(await requireAuth(request, env))) {
    return jsonResponse(request, { error: "Unauthorized" }, 401);
  }
  let input;
  try {
    input = await request.json();
  } catch {
    input = null;
  }
  if (!input || !input.title || !input.content) {
    return jsonResponse(
      request,
      { error: "Title and content are required" },
      400
    );
  }

  let slug = generateSlug(input.title);
  const check = await env.DB.prepare(
    "SELECT COUNT(*) AS c FROM posts WHERE slug = ?"
  )
    .bind(slug)
    .first();
  if (check.c > 0) slug += "-" + Math.floor(Date.now() / 1000);

  for (const urlField of ["featured_image_url", "photographer_url", "unsplash_url"]) {
    if (!isSafeHttpUrl(input[urlField])) {
      return jsonResponse(
        request,
        { error: `Invalid URL protocol for ${urlField}` },
        400
      );
    }
  }

  const status = input.status ?? "draft";
  const publishedAt =
    status === "published" ? input.published_at ?? nowSql() : null;

  const result = await env.DB.prepare(
    `INSERT INTO posts (slug, title, excerpt, content, category, tags, author,
       status, featured_image_url, featured_image_alt, photographer_name,
       photographer_url, unsplash_url, seo_title, seo_description,
       focus_keyphrase, reading_time, source, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      slug,
      input.title,
      input.excerpt ?? "",
      input.content,
      input.category ?? "Fiqh Waris",
      JSON.stringify(input.tags ?? []),
      input.author ?? "Arief",
      status,
      input.featured_image_url ?? null,
      input.featured_image_alt ?? null,
      input.photographer_name ?? null,
      input.photographer_url ?? null,
      input.unsplash_url ?? null,
      input.seo_title ?? input.title + " | NIZAMY",
      input.seo_description ?? input.excerpt ?? "",
      input.focus_keyphrase ?? "",
      input.reading_time ?? 5,
      input.source ?? "manual",
      publishedAt
    )
    .run();

  return jsonResponse(
    request,
    { id: result.meta.last_row_id, slug, message: "Post created" },
    201
  );
}

async function handlePostsPut(request, env, url) {
  if (!(await requireAuth(request, env))) {
    return jsonResponse(request, { error: "Unauthorized" }, 401);
  }
  const id = url.searchParams.get("id");
  if (!id) return jsonResponse(request, { error: "Post ID required" }, 400);

  let input;
  try {
    input = await request.json();
  } catch {
    input = null;
  }
  if (!input) return jsonResponse(request, { error: "Invalid input" }, 400);

  const allowed = [
    "title", "excerpt", "content", "category", "author", "status",
    "featured_image_url", "featured_image_alt", "photographer_name",
    "photographer_url", "unsplash_url", "seo_title", "seo_description",
    "focus_keyphrase", "reading_time",
  ];
  const fields = [];
  const params = [];
  for (const urlField of ["featured_image_url", "photographer_url", "unsplash_url"]) {
    if (input[urlField] !== undefined && !isSafeHttpUrl(input[urlField])) {
      return jsonResponse(
        request,
        { error: `Invalid URL protocol for ${urlField}` },
        400
      );
    }
  }
  for (const field of allowed) {
    if (input[field] !== undefined) {
      fields.push(`${field} = ?`);
      params.push(input[field]);
    }
  }
  if (input.tags !== undefined) {
    fields.push("tags = ?");
    params.push(JSON.stringify(input.tags));
  }
  // Keep slug immutable when title is edited so indexed URLs never break.
  if (input.status === "published") {
    const existing = await env.DB.prepare(
      "SELECT published_at FROM posts WHERE id = ?"
    )
      .bind(id)
      .first();
    if (existing && !existing.published_at) {
      fields.push("published_at = ?");
      params.push(nowSql());
    }
  }
  if (fields.length === 0) {
    return jsonResponse(request, { error: "No fields to update" }, 400);
  }
  fields.push("updated_at = ?");
  params.push(nowSql(), id);
  await env.DB.prepare(
    `UPDATE posts SET ${fields.join(", ")} WHERE id = ?`
  )
    .bind(...params)
    .run();
  return jsonResponse(request, { message: "Post updated" });
}

async function handlePostsDelete(request, env, url) {
  if (!(await requireAuth(request, env))) {
    return jsonResponse(request, { error: "Unauthorized" }, 401);
  }
  const id = url.searchParams.get("id");
  if (!id) return jsonResponse(request, { error: "Post ID required" }, 400);
  const result = await env.DB.prepare("DELETE FROM posts WHERE id = ?")
    .bind(id)
    .run();
  if (result.meta.changes === 0) {
    return jsonResponse(request, { error: "Post not found" }, 404);
  }
  return jsonResponse(request, { message: "Post deleted" });
}

async function handleCategories(request, env) {
  const rows = await env.DB.prepare(
    `SELECT c.*, COUNT(p.id) AS post_count
     FROM categories c
     LEFT JOIN posts p ON p.category = c.name AND p.status = 'published'
     GROUP BY c.id
     ORDER BY c.name ASC`
  ).all();
  return jsonResponse(request, rows.results);
}

async function handleSitemap(env) {
  const rows = await env.DB.prepare(
    `SELECT slug, updated_at FROM posts
     WHERE status = 'published' ORDER BY published_at DESC`
  ).all();
  const baseUrl = "https://nizamy.com";
  const staticPages = [
    ["/", "1.0", "weekly"],
    ["/faraidh/", "0.9", "weekly"],
    ["/zakat/", "0.9", "weekly"],
    ["/hafalan/", "0.8", "weekly"],
    ["/mushaf/", "0.8", "weekly"],
    ["/sholat/", "0.7", "daily"],
    ["/hede/", "0.7", "weekly"],
    ["/amal/", "0.6", "weekly"],
    ["/blog/", "0.8", "daily"],
  ];
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  for (const [loc, priority, changefreq] of staticPages) {
    xml += "  <url>\n";
    xml += `    <loc>${escapeXml(baseUrl + loc)}</loc>\n`;
    xml += `    <priority>${priority}</priority>\n`;
    xml += `    <changefreq>${changefreq}</changefreq>\n`;
    xml += "  </url>\n";
  }
  for (const post of rows.results) {
    const lastmod = String(post.updated_at).slice(0, 10);
    xml += "  <url>\n";
    xml += `    <loc>${escapeXml(`${baseUrl}/blog/${post.slug}`)}</loc>\n`;
    xml += `    <lastmod>${escapeXml(lastmod)}</lastmod>\n`;
    xml += "    <priority>0.6</priority>\n";
    xml += "  </url>\n";
  }
  xml += "</urlset>\n";
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    try {
      if (path.endsWith("/api/health.php")) {
        return jsonResponse(
          request,
          { status: "ok", time: new Date().toISOString() },
          200,
          { "Cache-Control": "no-cache" }
        );
      }
      if (path.endsWith("/api/sitemap.php")) {
        if (method !== "GET") {
          return jsonResponse(request, { error: "Method not allowed" }, 405);
        }
        return handleSitemap(env);
      }
      if (path.endsWith("/api/categories.php")) {
        if (method !== "GET") {
          return jsonResponse(request, { error: "Method not allowed" }, 405);
        }
        return handleCategories(request, env);
      }
      if (path.endsWith("/api/auth.php")) {
        if (method === "POST") return handleLogin(request, env);
        if (method === "GET") {
          if (!(await requireAuth(request, env))) {
            return jsonResponse(request, { error: "Unauthorized" }, 401, {
              "Cache-Control": "no-store",
            });
          }
          return jsonResponse(
            request,
            { valid: true, message: "Token valid" },
            200,
            { "Cache-Control": "no-store" }
          );
        }
        return jsonResponse(request, { error: "Method not allowed" }, 405);
      }
      if (path.endsWith("/api/posts.php")) {
        if (method === "GET") return handlePostsGet(request, env, url);
        if (method === "POST") return handlePostsPost(request, env);
        if (method === "PUT") return handlePostsPut(request, env, url);
        if (method === "DELETE") return handlePostsDelete(request, env, url);
        return jsonResponse(request, { error: "Method not allowed" }, 405);
      }
      return jsonResponse(request, { error: "Not found" }, 404);
    } catch (err) {
      console.error("API Worker error:", err);
      return jsonResponse(request, { error: "Server error" }, 500, {
        "Cache-Control": "no-store",
      });
    }
  },
};
