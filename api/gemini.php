<?php
/**
 * NIZAMY — Gemini Proxy (Halal Scanner)
 * POST /api/gemini.php → Analyse product images for halal status via Gemini.
 *
 * SECURITY: The Gemini API key lives ONLY on the server, in api/.env as
 * GEMINI_API_KEY (loaded into $_ENV by config.php). It is NEVER sent to
 * the browser. The frontend calls this endpoint instead of Google
 * directly. A key baked into frontend JS (VITE_API_KEY) leaked publicly
 * before and was deleted by Google — do not reintroduce any VITE_* key.
 *
 * Request (JSON):  { "images": ["<base64 jpeg>", ...] }  (1–4 images,
 *   already compressed client-side to max 1024px JPEG)
 * Response (JSON): ScanResult { productName, status, confidence,
 *   ingredients, reasoning, detectedLogos, timestamp }
 * Errors (JSON):   { "error": "<pesan Bahasa Indonesia>" }
 */

// Top-level error handler — ensures we ALWAYS return JSON, never empty HTML 500
set_error_handler(function ($severity, $message, $file, $line) {
	if (!(error_reporting() & $severity)) {
		return false;
	}
	error_log("gemini.php error [$severity] $message in $file:$line");
	header('Content-Type: application/json; charset=utf-8');
	http_response_code(500);
	echo json_encode(['error' => 'Server error']);
	exit;
});
set_exception_handler(function ($e) {
	error_log('gemini.php exception: ' . $e->getMessage());
	header('Content-Type: application/json; charset=utf-8');
	http_response_code(500);
	echo json_encode(['error' => 'Server error']);
	exit;
});

// Loads api/.env into $_ENV, CORS headers, jsonResponse().
// NOTE: config.php also fails fast when the DB is not configured; this
// endpoint does not use the DB, but it shares the same env/CORS setup.
require_once __DIR__ . '/config.php';
setCorsHeaders();

// ─── Constants ───────────────────────────────────────────────────
define('GEMINI_MODEL', 'gemini-3.5-flash-lite');
define('GEMINI_MAX_IMAGES', 4);
define('GEMINI_MAX_IMAGE_CHARS', 3000000); // ~2.2 MB decoded per image
define('GEMINI_RATE_LIMIT_PER_HOUR', 10); // analyses per IP per hour
define('GEMINI_ANALYSE_PROMPT', 'Analisa status halal produk ini. Keluarkan JSON saja.');
define('GEMINI_SYSTEM_INSTRUCTION', <<<'TXT'
Anda adalah pakar audit Halal digital kelas dunia.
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
4. Unknown: Teks tidak terbaca.
TXT);

// ─── Method ──────────────────────────────────────────────────────
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
	jsonResponse(['error' => 'Method not allowed'], 405);
}

// ─── API key (server-side only — never leaves this server) ──────
$apiKey = $_ENV['GEMINI_API_KEY'] ?? '';
if ($apiKey === '') {
	jsonResponse(['error' => 'Layanan AI belum dikonfigurasi.'], 500);
}

// ─── Rate limit (per IP, fail-open) ──────────────────────────────
$clientIp = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
if (!checkRateLimit($clientIp)) {
	jsonResponse(['error' => 'Terlalu banyak permintaan. Tunggu sebentar.'], 429);
}

// ─── Parse + validate input ──────────────────────────────────────
$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 12 * 1024 * 1024) {
	jsonResponse(['error' => 'Permintaan tidak valid.'], 400);
}
$input = json_decode($raw, true);
if (!is_array($input) || !isset($input['images']) || !is_array($input['images'])) {
	jsonResponse(['error' => 'Permintaan tidak valid.'], 400);
}
$images = $input['images'];
if (count($images) < 1 || count($images) > GEMINI_MAX_IMAGES) {
	jsonResponse(['error' => 'Permintaan tidak valid.'], 400);
}
foreach ($images as $img) {
	if (!is_string($img) || $img === '' || strlen($img) > GEMINI_MAX_IMAGE_CHARS || !preg_match('/^[A-Za-z0-9+\/=]+$/', $img)) {
		jsonResponse(['error' => 'Permintaan tidak valid.'], 400);
	}
}

// ─── Build Gemini request (same model + shape as the old SDK call) ─
$parts = [];
foreach ($images as $img) {
	$parts[] = ['inlineData' => ['mimeType' => 'image/jpeg', 'data' => $img]];
}
$parts[] = ['text' => GEMINI_ANALYSE_PROMPT];

$payload = [
	'system_instruction' => ['parts' => [['text' => GEMINI_SYSTEM_INSTRUCTION]]],
	'contents' => [['parts' => $parts]],
	'generationConfig' => [
		'responseMimeType' => 'application/json',
		'temperature' => 0.1,
	],
];

$result = callGemini($apiKey, $payload);
jsonResponse($result);

// ─── Helpers ─────────────────────────────────────────────────────

/**
 * Call the Gemini REST API and return the parsed ScanResult array.
 * On any failure it answers with jsonResponse() (which exits).
 * The upstream response body is never echoed back to the client.
 */
function callGemini(string $apiKey, array $payload): array
{
	$url = 'https://generativelanguage.googleapis.com/v1beta/models/' . GEMINI_MODEL . ':generateContent';

	if (!function_exists('curl_init')) {
		jsonResponse(['error' => 'Server sedang sibuk.'], 502);
	}

	$ch = curl_init($url);
	curl_setopt_array($ch, [
		CURLOPT_RETURNTRANSFER => true,
		CURLOPT_POST => true,
		CURLOPT_POSTFIELDS => json_encode($payload),
		CURLOPT_HTTPHEADER => [
			'Content-Type: application/json',
			'x-goog-api-key: ' . $apiKey,
		],
		CURLOPT_TIMEOUT => 60,
		CURLOPT_CONNECTTIMEOUT => 10,
	]);
	$body = curl_exec($ch);
	$httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
	$curlError = curl_error($ch);
	curl_close($ch);

	if ($body === false || $curlError !== '') {
		jsonResponse(['error' => 'Server sedang sibuk.'], 502);
	}

	$decoded = json_decode($body, true);

	if ($httpCode === 429) {
		jsonResponse(['error' => 'Terlalu banyak permintaan. Tunggu sebentar.'], 429);
	}
	if ($httpCode === 400) {
		jsonResponse(['error' => 'Permintaan tidak valid.'], 400);
	}
	if ($httpCode === 401 || $httpCode === 403) {
		jsonResponse(['error' => 'Akses ditolak (Cek API Key).'], 403);
	}
	if ($httpCode < 200 || $httpCode >= 300 || !is_array($decoded)) {
		jsonResponse(['error' => 'Server sedang sibuk.'], 502);
	}

	$text = $decoded['candidates'][0]['content']['parts'][0]['text'] ?? '';
	if ($text === '') {
		$blockReason = $decoded['promptFeedback']['blockReason'] ?? '';
		if ($blockReason !== '') {
			jsonResponse(['error' => 'Konten diblokir oleh filter keamanan (Safety).'], 400);
		}
		jsonResponse(['error' => 'Respon AI kosong. Silakan coba lagi.'], 502);
	}

	// Strip ```json fences, then extract the JSON object
	$clean = preg_replace('/```json/i', '', $text);
	$clean = str_replace('```', '', $clean ?? '');
	$clean = trim($clean ?? '');
	$start = strpos($clean, '{');
	$end = strrpos($clean, '}');
	if ($start === false || $end === false || $end <= $start) {
		jsonResponse(['error' => 'Format respon tidak valid (Bukan JSON).'], 502);
	}
	$clean = substr($clean, $start, $end - $start + 1);

	$result = json_decode($clean, true);
	if (!is_array($result)) {
		jsonResponse(['error' => 'Format respon tidak valid (Bukan JSON).'], 502);
	}

	$allowed = ['halal', 'syubhat', 'haram', 'unknown'];
	if (!in_array($result['status'] ?? '', $allowed, true)) {
		$result['status'] = 'unknown';
	}
	$result['timestamp'] = gmdate('c');
	return $result;
}

/**
 * Max GEMINI_RATE_LIMIT_PER_HOUR analyses per IP per hour, tracked in a
 * JSON file under the system temp dir. Fail-open: any storage problem lets
 * the request through instead of breaking the scanner.
 */
function checkRateLimit(string $ip): bool
{
	try {
		$dir = sys_get_temp_dir() . '/nizamy_gemini_rl';
		if (!is_dir($dir) && !@mkdir($dir, 0700, true))
			return true;
		$file = $dir . '/ratelimit.json';
		$fp = @fopen($file, 'c+');
		if ($fp === false)
			return true;
		if (!flock($fp, LOCK_EX)) {
			fclose($fp);
			return true;
		}

		$raw = stream_get_contents($fp);
		$store = ($raw !== '' && $raw !== false) ? json_decode($raw, true) : null;
		if (!is_array($store))
			$store = [];

		$now = time();
		$cutoff = $now - 3600;
		foreach ($store as $key => $times) {
			$store[$key] = array_values(array_filter((array) $times, fn($t) => $t > $cutoff));
			if (empty($store[$key]))
				unset($store[$key]);
		}

		$times = $store[$ip] ?? [];
		if (count($times) >= GEMINI_RATE_LIMIT_PER_HOUR) {
			flock($fp, LOCK_UN);
			fclose($fp);
			return false;
		}
		$times[] = $now;
		$store[$ip] = $times;

		ftruncate($fp, 0);
		rewind($fp);
		fwrite($fp, json_encode($store));
		flock($fp, LOCK_UN);
		fclose($fp);
		return true;
	} catch (Throwable) {
		return true;
	}
}
