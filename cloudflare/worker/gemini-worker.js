/**
 * NIZAMY — Gemini Proxy (Halal Scanner), Cloudflare Worker.
 * Faithful port of api/gemini.php (12 Dec 2026). Same model, prompt,
 * system instruction, validation, rate limit, and Indonesian error
 * messages, so scanner behaviour does not change in the move.
 *
 * SECURITY: The Gemini API key lives ONLY as a Worker secret
 * (GEMINI_API_KEY). It is never sent to the browser and never in code.
 * Set it with:  wrangler secret put GEMINI_API_KEY
 *
 * Request (JSON):  { "images": ["<base64 jpeg>", ...] }  (1-4 images,
 *   already compressed client-side to max 1024px JPEG)
 * Response (JSON): ScanResult { productName, status, confidence,
 *   ingredients, reasoning, detectedLogos, timestamp }
 * Errors (JSON):   { "error": "<pesan Bahasa Indonesia>" }
 *
 * Rate limit: 10 analyses per IP per hour via KV (binding RATE_LIMIT),
 * fail-open on any storage error, matching the PHP file-based limiter.
 */

const GEMINI_MODEL = "gemini-2.5-flash-lite";
const GEMINI_MAX_IMAGES = 4;
const GEMINI_MAX_IMAGE_CHARS = 3000000; // ~2.2 MB decoded per image
const GEMINI_RATE_LIMIT_PER_HOUR = 10; // analyses per IP per hour
const MAX_BODY_BYTES = 12 * 1024 * 1024;
const GEMINI_ANALYSE_PROMPT = "Analisa status halal produk ini. Keluarkan JSON saja.";
const GEMINI_SYSTEM_INSTRUCTION = `Anda adalah pakar audit Halal digital kelas dunia.
Tugas: Analisa gambar produk (kemasan, label bahan, logo) untuk status kehalalan.
Output WAJIB berupa JSON valid. Jangan tambahkan teks lain di luar JSON.

Format JSON:
{
  "productName": "Nama Produk",
  "status": "halal" | "syubhat" | "haram" | "unknown",
  "confidence": "High" | "Medium" | "Low",
  "ingredients": [
    { "name": "nama bahan", "status": "safe" | "warning" | "critical", "reason": "penjelasan singkat" }
  ],
  "reasoning": "Kesimpulan audit dalam Bahasa Indonesia",
  "detectedLogos": ["MUI", "BPJPH", "dll"]
}

Kaidah Analisis:
1. Haram: Babi (Pork, Lard), Alkohol/Khamr, Gelatin non-halal.
2. Syubhat: E471, E120, bahan hewani tanpa logo halal.
3. Halal: Ada logo halal resmi atau komposisi nabati 100%.
4. Unknown: Teks tidak terbaca.`;

const ALLOWED_ORIGINS = new Set([
  "https://nizamy.com",
  "https://www.nizamy.com",
]);

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : "https://nizamy.com";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function jsonResponse(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(request),
    },
  });
}

/**
 * Max GEMINI_RATE_LIMIT_PER_HOUR analyses per IP per hour, tracked in KV.
 * Fail-open: any storage problem lets the request through instead of
 * breaking the scanner (same policy as the PHP limiter).
 */
async function checkRateLimit(env, ip) {
  try {
    if (!env.RATE_LIMIT) return true;
    const now = Math.floor(Date.now() / 1000);
    const cutoff = now - 3600;
    const raw = await env.RATE_LIMIT.get(ip);
    let times = [];
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) times = parsed.filter((t) => t > cutoff);
    }
    if (times.length >= GEMINI_RATE_LIMIT_PER_HOUR) return false;
    times.push(now);
    await env.RATE_LIMIT.put(ip, JSON.stringify(times), { expirationTtl: 3600 });
    return true;
  } catch {
    return true;
  }
}

/**
 * Call the Gemini REST API and return { ok, result } or { ok:false, status, error }.
 * The upstream response body is never echoed back to the client.
 */
async function callGemini(apiKey, payload) {
  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    GEMINI_MODEL +
    ":generateContent";

  let response;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
  } catch {
    return { ok: false, status: 502, error: "Server sedang sibuk." };
  }

  const httpCode = response.status;
  let decoded = null;
  try {
    decoded = await response.json();
  } catch {
    decoded = null;
  }

  if (httpCode === 429) {
    return { ok: false, status: 429, error: "Terlalu banyak permintaan. Tunggu sebentar." };
  }
  if (httpCode === 400) {
    return { ok: false, status: 400, error: "Permintaan tidak valid." };
  }
  if (httpCode === 401 || httpCode === 403) {
    return { ok: false, status: 403, error: "Akses ditolak (Cek API Key)." };
  }
  if (httpCode < 200 || httpCode >= 300 || !decoded || typeof decoded !== "object") {
    return { ok: false, status: 502, error: "Server sedang sibuk." };
  }

  const text =
    decoded?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text) {
    const blockReason = decoded?.promptFeedback?.blockReason ?? "";
    if (blockReason) {
      return { ok: false, status: 400, error: "Konten diblokir oleh filter keamanan (Safety)." };
    }
    return { ok: false, status: 502, error: "Respon AI kosong. Silakan coba lagi." };
  }

  // Strip ```json fences, then extract the JSON object.
  let clean = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return { ok: false, status: 502, error: "Format respon tidak valid (Bukan JSON)." };
  }
  clean = clean.slice(start, end + 1);

  let result;
  try {
    result = JSON.parse(clean);
  } catch {
    return { ok: false, status: 502, error: "Format respon tidak valid (Bukan JSON)." };
  }
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return { ok: false, status: 502, error: "Format respon tidak valid (Bukan JSON)." };
  }

  const allowed = ["halal", "syubhat", "haram", "unknown"];
  if (!allowed.includes(result.status)) {
    result.status = "unknown";
  }
  result.timestamp = new Date().toISOString();
  return { ok: true, result };
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (request.method !== "POST") {
      return jsonResponse(request, { error: "Method not allowed" }, 405);
    }

    const apiKey = env.GEMINI_API_KEY || "";
    if (!apiKey) {
      return jsonResponse(request, { error: "Layanan AI belum dikonfigurasi." }, 500);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
    if (!(await checkRateLimit(env, clientIp))) {
      return jsonResponse(
        request,
        { error: "Terlalu banyak permintaan. Tunggu sebentar." },
        429
      );
    }

    const raw = await request.text();
    if (!raw || raw.length > MAX_BODY_BYTES) {
      return jsonResponse(request, { error: "Permintaan tidak valid." }, 400);
    }
    let input;
    try {
      input = JSON.parse(raw);
    } catch {
      return jsonResponse(request, { error: "Permintaan tidak valid." }, 400);
    }
    if (!input || !Array.isArray(input.images)) {
      return jsonResponse(request, { error: "Permintaan tidak valid." }, 400);
    }
    const images = input.images;
    if (images.length < 1 || images.length > GEMINI_MAX_IMAGES) {
      return jsonResponse(request, { error: "Permintaan tidak valid." }, 400);
    }
    for (const img of images) {
      if (
        typeof img !== "string" ||
        img === "" ||
        img.length > GEMINI_MAX_IMAGE_CHARS ||
        !/^[A-Za-z0-9+/=]+$/.test(img)
      ) {
        return jsonResponse(request, { error: "Permintaan tidak valid." }, 400);
      }
    }

    const parts = images.map((img) => ({
      inlineData: { mimeType: "image/jpeg", data: img },
    }));
    parts.push({ text: GEMINI_ANALYSE_PROMPT });

    const payload = {
      system_instruction: { parts: [{ text: GEMINI_SYSTEM_INSTRUCTION }] },
      contents: [{ parts }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    };

    const outcome = await callGemini(apiKey, payload);
    if (!outcome.ok) {
      return jsonResponse(request, { error: outcome.error }, outcome.status);
    }
    return jsonResponse(request, outcome.result, 200);
  },
};
