<?php
/**
 * NIZAMY — Auto Blog Generator
 * Generates SEO-optimized Islamic finance/inheritance articles using Gemini AI + Unsplash photos
 * 
 * Cron: 0 8 * * 2,5 /usr/local/bin/php /home/darilote/nizamy.com/scripts/auto-blog-nizamy.php >> /home/darilote/logs/blog-gen.log 2>&1
 * 
 * Setup:
 * 1. Add GEMINI_API_KEY and UNSPLASH_KEY to /api/.env
 * 2. Run schema additions in phpMyAdmin (see bottom of this file)
 * 3. Add cron job in cPanel → Cron Jobs
 */

// // Force error display for CLI debugging
// ini_set('display_errors', 1);
// ini_set('display_startup_errors', 1);
// error_reporting(E_ALL);

// // Prevent web access — this script is CLI only
// if (php_sapi_name() !== 'cli' && !defined('STDIN')) {
// 	http_response_code(403);
// 	echo "Forbidden";
// 	exit(1);
// }

require_once __DIR__ . '/../api/config.php';

// API Keys (loaded from api/.env via config.php)
define('GEMINI_API_KEY', $_ENV['GEMINI_API_KEY'] ?? '');
define('UNSPLASH_KEY', $_ENV['UNSPLASH_KEY'] ?? '');

if (empty(GEMINI_API_KEY)) {
	echo "❌ GEMINI_API_KEY not set in api/.env\n";
	exit(1);
}

// Internal links for SEO — expanded for deeper cross-linking
// Note: URLs include trailing slashes to match sitemap and canonical URLs
$internalLinks = [
	// Faraidh / Waris
	'kalkulator waris' => 'https://nizamy.com/faraidh/',
	'waris islam' => 'https://nizamy.com/faraidh/',
	'faraidh' => 'https://nizamy.com/faraidh/',
	'pembagian harta' => 'https://nizamy.com/faraidh/',
	'hukum waris' => 'https://nizamy.com/faraidh/',
	'fiqh waris' => 'https://nizamy.com/faraidh/',
	'ahli waris' => 'https://nizamy.com/faraidh/',
	'harta warisan' => 'https://nizamy.com/faraidh/',
	'bagian waris' => 'https://nizamy.com/faraidh/',
	// Zakat
	'kalkulator zakat' => 'https://nizamy.com/zakat/',
	'zakat maal' => 'https://nizamy.com/zakat/',
	'zakat fitrah' => 'https://nizamy.com/zakat/',
	'zakat penghasilan' => 'https://nizamy.com/zakat/',
	'zakat emas' => 'https://nizamy.com/zakat/',
	'zakat' => 'https://nizamy.com/zakat/',
	// Hafalan
	'hafalan quran' => 'https://nizamy.com/hafalan/',
	'menghafal al-quran' => 'https://nizamy.com/hafalan/',
	'muroja\'ah' => 'https://nizamy.com/hafalan/',
	// Other features
	'ekonomi syariah' => 'https://nizamy.com/hede/',
	'audit halal' => 'https://nizamy.com/hede/',
	'cek riba' => 'https://nizamy.com/hede/',
	// Blog cross-link (links to the blog index for topical authority)
	'blog NIZAMY' => 'https://nizamy.com/blog/',
	'NIZAMY' => 'https://nizamy.com',
];

// Topic pool — rotating across all NIZAMY categories
$topics = [
	// Fiqh Waris
	['title' => 'Panduan Lengkap Pembagian Waris dalam Islam Menurut KHI', 'category' => 'Fiqh Waris', 'image_query' => 'Islamic inheritance law book'],
	['title' => 'Menghitung Harta Warisan: Langkah demi Langkah Sesuai Syariah', 'category' => 'Fiqh Waris', 'image_query' => 'Islamic family counsel'],
	['title' => 'Hak Waris Anak Angkat Menurut Hukum Islam dan KHI', 'category' => 'Fiqh Waris', 'image_query' => 'Muslim family home'],
	['title' => 'Perbedaan Faraidh antara Laki-laki dan Perempuan dalam Islam', 'category' => 'Fiqh Waris', 'image_query' => 'Islamic justice scale'],
	['title' => 'Solusi Sengketa Waris Kelarga: Mediasi Syariah dan Pengadilan Agama', 'category' => 'Fiqh Waris', 'image_query' => 'Islamic court mediation'],
	['title' => 'Wasiat Wajibah: Hak Ahli Waris yang Tidak Termasuk Golongan Faraidh', 'category' => 'Fiqh Waris', 'image_query' => 'Islamic will document'],
	['title' => 'Membagi Waris untuk Ibu dan Ayah: Panduan Lengkap', 'category' => 'Fiqh Waris', 'image_query' => 'elderly Muslim parents'],
	['title' => 'Kalkulator Waris Online: Cara Mudah Menghitung Pembagian Harta', 'category' => 'Fiqh Waris', 'image_query' => 'Islamic finance calculator'],

	// Zakat
	['title' => 'Panduan Menghitung Zakat Maal: Simpanan, Emas, dan Investasi', 'category' => 'Zakat', 'image_query' => 'Islamic charity gold'],
	['title' => 'Zakat Fitrah 2026: Nisab, Harga, dan Cara Menghitungnya', 'category' => 'Zakat', 'image_query' => 'Ramadan zakat food'],
	['title' => 'Zakat Penghasilan: Berapa yang Harus Dikeluarkan dari Gaji Anda?', 'category' => 'Zakat', 'image_query' => 'Muslim salary income'],
	['title' => 'Zakat Hewan Ternak: Panduan Lengkap untuk Peternak Muslim', 'category' => 'Zakat', 'image_query' => 'Muslim livestock farming'],
	['title' => 'Zakat Emas dan Perak: Nisab Terbaru dan Cara Perhitungannya', 'category' => 'Zakat', 'image_query' => 'gold bars Islamic'],
	['title' => 'Bedanya Zakat, Infaq, dan Sedekah: Penjelasan Lengkap', 'category' => 'Zakat', 'image_query' => 'Islamic giving charity'],

	// Hafalan Quran
	['title' => 'Metode Menghafal Quran Paling Efektif untuk Sibuk Bekerja', 'category' => 'Hafalan Quran', 'image_query' => 'Muslim reading Quran'],
	['title' => 'Tips Muroja\'ah agar Hafalan Tidak Cepat Lupa', 'category' => 'Hafalan Quran', 'image_query' => 'Quran memorization study'],
	['title' => 'Jadwal Hafalan Quran Harian untuk Para Profesional', 'category' => 'Hafalan Quran', 'image_query' => 'daily Quran schedule'],
	['title' => 'Kesalahan Umum dalam Menghafal Al-Quran dan Cara Mengatasinya', 'category' => 'Hafalan Quran', 'image_query' => 'Quran learning mistakes'],
	['title' => 'Manfaat Menghafal Quran untuk Kesehatan Mental dan Spiritual', 'category' => 'Hafalan Quran', 'image_query' => 'peaceful Quran reflection'],

	// Ekonomi Syariah
	['title' => 'Prinsip Ekonomi Syariah yang Wajib Dipahami Setiap Muslim', 'category' => 'Ekonomi Syariah', 'image_query' => 'Islamic banking finance'],
	['title' => 'Bedanya Bank Syariah dan Bank Konvensional: Panduan Lengkap', 'category' => 'Ekonomi Syariah', 'image_query' => 'Islamic bank building'],
	['title' => 'Investasi Syariah: Saham, Reksadana, dan Sukuk untuk Muslim', 'category' => 'Ekonomi Syariah', 'image_query' => 'Islamic investment growth'],
	['title' => 'Riba dalam Transaksi Sehari-hari: Waspadai yang Sering Terabaikan', 'category' => 'Ekonomi Syariah', 'image_query' => 'Islamic finance avoid riba'],
	['title' => 'Wakaf Produktif: Cara Berinvestasi untuk Akhirat', 'category' => 'Ekonomi Syariah', 'image_query' => 'Islamic endowment waqf'],
	['title' => 'Asuransi Syariah vs Konvensional: Mana yang Lebih Menguntungkan?', 'category' => 'Ekonomi Syariah', 'image_query' => 'Islamic insurance protection'],

	// Amal & Ibadah
	['title' => 'Amal Yaumi: 20 Ibadah Harian yang Mudah Dilakukan', 'category' => 'Amal & Ibadah', 'image_query' => 'Muslim daily prayer'],
	['title' => 'Keutamaan Shalat Dhuha dan Cara Mengamalkannya Setiap Hari', 'category' => 'Amal & Ibadah', 'image_query' => 'morning prayer dhikr'],
	['title' => 'Sedekah Paling Utama: Bukan Hanya Uang, Tapi Juga Waktu dan Ilmu', 'category' => 'Amal & Ibadah', 'image_query' => 'Islamic charity giving'],
	['title' => 'Puasa Sunnah Sepanjang Tahun: Panduan Lengkap', 'category' => 'Amal & Ibadah', 'image_query' => 'Islamic fasting sunnah'],
	['title' => 'Doa dan Dzikir Setelah Shalat Fardhu yang Shahih', 'category' => 'Amal & Ibadah', 'image_query' => 'Muslim prayer dhikr beads'],

	// Klinik Finansial
	['title' => 'Cek Riba dalam Keuangan Anda: Panduan Audit Halal Pribadi', 'category' => 'Klinik Finansial', 'image_query' => 'Islamic financial audit'],
	['title' => 'Cara Keluar dari Utang Riba: Langkah Praktis Syariah', 'category' => 'Klinik Finansial', 'image_query' => 'debt free Islamic'],
	['title' => 'Nabung Syariah: Tips Mengelola Keuangan Tanpa Riba', 'category' => 'Klinik Finansial', 'image_query' => 'Islamic savings halal'],
	['title' => 'KPR Syariah vs Konvensional: Mana yang Lebih Aman?', 'category' => 'Klinik Finansial', 'image_query' => 'Islamic mortgage home'],
	['title' => 'Pinjaman Online Haram: Kenali Ciri-ciri dan Bahayanya', 'category' => 'Klinik Finansial', 'image_query' => 'online loan danger'],
	['title' => 'Konsultasi Keuangan Syariah: Kapan Anda Perlu Minta Bantuan?', 'category' => 'Klinik Finansial', 'image_query' => 'Islamic financial consultation'],
];

// ============================================================
// FUNCTIONS
// ============================================================

function callGeminiAPI($prompt)
{
	$model = 'gemini-3.8-flash';
	$maxRetries = 3;
	$retryDelay = 30;
	$attempt = 0;

	while ($attempt < $maxRetries) {
		$ch = curl_init("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key=" . GEMINI_API_KEY);
		curl_setopt_array($ch, [
			CURLOPT_RETURNTRANSFER => true,
			CURLOPT_POST => true,
			CURLOPT_POSTFIELDS => json_encode([
				'contents' => [['parts' => [['text' => $prompt]]]],
				'generationConfig' => ['response_mime_type' => 'application/json']
			]),
			CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
			CURLOPT_SSL_VERIFYPEER => false,
			CURLOPT_TIMEOUT => 90
		]);

		$response = curl_exec($ch);
		$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);

		if ($httpCode === 200) {
			$result = json_decode($response, true);
			$text = $result['candidates'][0]['content']['parts'][0]['text'] ?? null;
			return $text ? json_decode($text, true) : null;
		}

		if ($httpCode === 429) {
			$attempt++;
			echo "⚠️ Rate limit (429). Menunggu {$retryDelay} detik (Attempt $attempt/$maxRetries)...\n";
			sleep($retryDelay);
			continue;
		}

		echo "❌ Gemini API Error ($httpCode)\n";
		if ($response)
			echo "📝 Response: $response\n";
		return null;
	}

	return null;
}

function getUnsplashImage($query, $db)
{
	$usedIds = $db->query("SELECT photo_id FROM unsplash_history ORDER BY used_at DESC LIMIT 50")->fetchAll(PDO::FETCH_COLUMN);

	$ch = curl_init('https://api.unsplash.com/search/photos?query=' . urlencode($query) . '&per_page=10&orientation=landscape');
	curl_setopt_array($ch, [
		CURLOPT_RETURNTRANSFER => true,
		CURLOPT_HTTPHEADER => ['Authorization: Client-ID ' . UNSPLASH_KEY],
		CURLOPT_USERAGENT => 'NIZAMY-Blog/1.0',
		CURLOPT_SSL_VERIFYPEER => false,
		CURLOPT_TIMEOUT => 30
	]);

	$response = curl_exec($ch);
	$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);

	if ($httpCode !== 200) {
		echo "❌ Unsplash API Error ($httpCode)\n";
		return null;
	}

	$data = json_decode($response, true);
	if (empty($data['results'])) {
		echo "⚠️ No images found for: $query\n";
		return null;
	}

	$available = array_filter($data['results'], fn($p) => !in_array($p['id'], $usedIds));
	if (empty($available))
		$available = $data['results'];

	$photo = $available[array_rand($available)];

	$db->prepare("INSERT INTO unsplash_history (photo_id) VALUES (?)")->execute([$photo['id']]);

	// Trigger download tracking (REQUIRED by Unsplash API Guidelines)
	if (!empty($photo['links']['download_location'])) {
		$ch = curl_init($photo['links']['download_location']);
		curl_setopt_array($ch, [
			CURLOPT_RETURNTRANSFER => true,
			CURLOPT_HTTPHEADER => ['Authorization: Client-ID ' . UNSPLASH_KEY],
			CURLOPT_SSL_VERIFYPEER => false
		]);
		curl_exec($ch);
	}

	return [
		'url' => $photo['urls']['regular'],
		'alt' => $photo['alt_description'] ?? $query,
		'photographer' => $photo['user']['name'] ?? 'Unknown',
		'photographer_url' => $photo['user']['links']['html'] ?? '',
		'unsplash_url' => $photo['links']['html'] ?? ''
	];
}

function addInternalLinks($content, $links)
{
	$linked = [];
	$maxLinks = 8; // Cap internal links per article for SEO best practice
	$count = 0;
	foreach ($links as $keyword => $url) {
		if ($count >= $maxLinks)
			break;
		if (in_array($keyword, $linked))
			continue;
		// Match keyword not already inside an HTML tag or anchor
		$pattern = '/\b(' . preg_quote($keyword, '/') . ')\b(?![^<]*>)(?![^<]*<\/a>)/iu';
		if (preg_match($pattern, $content)) {
			$content = preg_replace($pattern, '<a href="' . $url . '" rel="noopener">${1}</a>', $content, 1);
			$linked[] = $keyword;
			$count++;
		}
	}
	return $content;
}

/**
 * Sanitize AI-generated HTML content.
 * Fixes common Gemini quirks: &nbsp; flooding, stray markdown, etc.
 */
function sanitizeContent($content)
{
	// Fix Gemini's habit of encoding all spaces as &nbsp;
	$content = str_replace('&nbsp;', ' ', $content);
	// Fix stray markdown bold/italic inside HTML
	$content = preg_replace('/\*\*([^*]+)\*\*/', '<strong>$1</strong>', $content);
	$content = preg_replace('/\*([^*]+)\*/', '<em>$1</em>', $content);
	// Remove empty paragraphs
	$content = preg_replace('/<p>\s*<\/p>/', '', $content);
	// Trim excessive whitespace between tags
	$content = preg_replace('/>(\s{2,})</', '> <', $content);
	return trim($content);
}

/**
 * Scraping / Fetching konten dari URL web eksternal
 * Digunakan jika artikel ingin digenerate dari sumber artikel / web tertentu
 */
function scrapeWebPage($url)
{
	if (!filter_var($url, FILTER_VALIDATE_URL)) {
		return null;
	}

	$ch = curl_init($url);
	curl_setopt_array($ch, [
		CURLOPT_RETURNTRANSFER => true,
		CURLOPT_FOLLOWLOCATION => true,
		CURLOPT_MAXREDIRS => 5,
		CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 NIZAMY-Blog/1.0',
		CURLOPT_SSL_VERIFYPEER => false,
		CURLOPT_TIMEOUT => 25
	]);

	$html = curl_exec($ch);
	$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);

	if ($httpCode !== 200 || empty($html)) {
		return null;
	}

	// Ekstrak title halaman web
	$title = '';
	if (preg_match('/<title[^>]*>(.*?)<\/title>/is', $html, $m)) {
		$title = trim(html_entity_decode(strip_tags($m[1])));
		// Bersihkan suffix umum seperti "| Nama Web"
		$title = preg_replace('/\s*[-|–]\s*.*$/', '', $title);
	}

	// Bersihkan script, style, nav, footer, iklan agar hanya tersisa konten teks
	$clean = preg_replace('/<(script|style|nav|footer|header|aside|noscript|form)[^>]*>.*?<\/\1>/is', '', $html);
	$clean = strip_tags($clean);
	$clean = html_entity_decode($clean);
	$clean = preg_replace('/\s+/', ' ', $clean);
	$clean = trim($clean);

	// Batasi panjang rangkuman teks agar optimal untuk konteks AI (~3500 karakter)
	if (mb_strlen($clean) > 3500) {
		$clean = mb_substr($clean, 0, 3500) . '...';
	}

	$parsedUrl = parse_url($url);
	$domain = $parsedUrl['host'] ?? $url;

	return [
		'url' => $url,
		'title' => $title ?: "Kajian & Referensi ($domain)",
		'domain' => $domain,
		'text' => $clean
	];
}

/**
 * Standar Rujukan Syariah Fallback berdasarkan Kategori
 * Digunakan untuk menjamin artikel selalu memiliki rujukan syariah dan sumber web resmi yang valid.
 */
function getFallbackReferences($category)
{
	$categoryReferences = [
		'Fiqh Waris' => [
			'Al-Qur\'an Al-Karim: QS. An-Nisa [4] ayat 11, 12, dan 176 (Ayat pokok penetapan bagian faraidh dan ketentuan ashabah).',
			'Hadits Shahih: HR. Al-Bukhari (No. 6732) & HR. Muslim (No. 1614) dari Ibnu Abbas ra: "Berikanlah bagian-bagian warisan itu kepada yang berhak, dan apa yang tersisa maka untuk laki-laki yang paling dekat nasabnya."',
			'Kompilasi Hukum Islam (KHI) di Indonesia (Instruksi Presiden RI No. 1 Tahun 1991), Buku II tentang Hukum Kewarisan (Pasal 171 – 214).',
			'Dr. Wahbah Az-Zuhaili. Al-Fiqh Al-Islami wa Adillatuhu, Jilid 10 (Ahkamul Mawarits wal Washaya). Damaskus: Darul Fikr.',
			'Portal Resmi Kemenag RI: <a href="https://bimasislam.kemenag.go.id" target="_blank" rel="noopener noreferrer">Bimas Islam Kemenag RI — Panduan Faraidh & Kompilasi Hukum Islam</a>',
			'Mahkamah Agung RI: <a href="https://jdih.mahkamahagung.go.id" target="_blank" rel="noopener noreferrer">JDIH Mahkamah Agung RI — Kaidah Hukum Kewarisan Peradilan Agama</a>'
		],
		'Zakat' => [
			'Al-Qur\'an Al-Karim: QS. At-Taubah [9] ayat 60 (Delapan golongan mustahik zakat) & QS. Al-Baqarah [2] ayat 267 (Kewajiban mengeluarkan zakat dari penghasilan yang baik).',
			'Hadits Shahih: HR. Al-Bukhari (No. 1395) & HR. Muslim (No. 19) dari Mu\'adz bin Jabal ra tentang pokok kewajiban zakat bagi umat Islam.',
			'Undang-Undang Republik Indonesia Nomor 23 Tahun 2011 tentang Pengelolaan Zakat.',
			'Peraturan Badan Amil Zakat Nasional (BAZNAS) Republik Indonesia No. 1 Tahun 2024 tentang Nilai Nisab Zakat Pendapatan dan Emas.',
			'Dr. Yusuf Al-Qardhawi. Fiqhuz Zakat: Dirasah Muqaranah li Ahkamiha wa Falsafatiha. Kairo: Maktabah Wahbah.',
			'Badan Amil Zakat Nasional: <a href="https://baznas.go.id" target="_blank" rel="noopener noreferrer">BAZNAS RI — Panduan Resmi Perhitungan Zakat & Standar Nisab Nasional</a>'
		],
		'Ekonomi Syariah' => [
			'Al-Qur\'an Al-Karim: QS. Al-Baqarah [2] ayat 275 (Halalnya jual beli dan haramnya riba) & QS. An-Nisa [4] ayat 29 (Larangan memakan harta sesama dengan jalan batil).',
			'Hadits Shahih: HR. Muslim (No. 1598) dari Jabir ra tentang laknat bagi pemakan riba, penyetor, pencatat, dan saksi-saksinya.',
			'Himpunan Fatwa Dewan Syariah Nasional Majelis Ulama Indonesia (DSN-MUI) tentang Prinsip Muamalah, Pembiayaan, dan Perbankan Syariah.',
			'Undang-Undang Republik Indonesia Nomor 21 Tahun 2008 tentang Perbankan Syariah.',
			'Dr. Wahbah Az-Zuhaili. Al-Mu\'amalat Al-Maliyyah Al-Mu\'ashirah. Damaskus: Darul Fikr.',
			'Dewan Syariah Nasional MUI: <a href="https://dsnmui.or.id" target="_blank" rel="noopener noreferrer">DSN-MUI — Himpunan Fatwa Keuangan & Perbankan Syariah</a>',
			'Otoritas Jasa Keuangan: <a href="https://ojk.go.id" target="_blank" rel="noopener noreferrer">OJK RI — Kanal Edukasi Perbankan & Pasar Modal Syariah</a>'
		],
		'Hafalan Quran' => [
			'Al-Qur\'an Al-Karim: QS. Al-Qamar [54] ayat 17, 22, 32, 40 ("Dan sungguh, telah Kami mudahkan Al-Qur\'an untuk peringatan, maka adakah orang yang mau mengambil pelajaran?").',
			'Hadits Shahih: HR. Al-Bukhari (No. 5027) dari Utsman bin Affan ra: "Sebaik-baik kalian adalah orang yang belajar Al-Qur\'an dan mengajarkannya."',
			'Hadits Shahih: HR. Abu Dawud (No. 1464) & HR. At-Tirmidzi (No. 2914): "Dikatakan kepada penghafal Al-Qur\'an: Bacalah, naiklah, dan tartilkanlah sebagaimana engkau mentartilkannya di dunia."',
			'Imam An-Nawawi (Abu Zakariya Yahya bin Syaraf). At-Tibyan fi Adabi Hamalatil Qur\'an. Beirut: Darul Minhaaj.',
			'Kementerian Agama RI: <a href="https://quran.kemenag.go.id" target="_blank" rel="noopener noreferrer">Lajnah Pentashihan Mushaf Al-Qur\'an (LPMQ) Kemenag RI</a>'
		],
		'Amal & Ibadah' => [
			'Al-Qur\'an Al-Karim: QS. Al-Baqarah [2] ayat 43, 110, dan QS. Al-Insan [76] ayat 8-9 tentang keutamaan ibadah dan amal kebajikan.',
			'Hadits Shahih: HR. Al-Bukhari (No. 6464) & HR. Muslim (No. 782) dari Aisyah ra: "Amalan yang paling dicintai oleh Allah adalah yang konsisten (dawam) meskipun sedikit."',
			'Imam An-Nawawi. Riyadhus Shalihin min Kalami Sayyidil Mursalin. Beirut: Dar Ibnu Katsir.',
			'Sayyid Sabiq. Fiqhus Sunnah. Kairo: Darul Fath li I\'lamil Araby.',
			'Majelis Ulama Indonesia: <a href="https://mui.or.id" target="_blank" rel="noopener noreferrer">MUI — Kumpulan Fatwa & Bimbingan Ibadah Kaum Muslimin</a>'
		],
		'Klinik Finansial' => [
			'Al-Qur\'an Al-Karim: QS. Al-Baqarah [2] ayat 278-280 (Perintah bertakwa, meninggalkan sisa riba, dan memberi kelonggaran bagi yang berutang).',
			'Hadits Shahih: HR. Muslim (No. 1584) dari Abu Hurairah ra tentang larangan transaksi jual beli gharar (ketidakjelasan/spekulasi merugikan).',
			'Kompilasi Hukum Islam (KHI) dan Fatwa Dewan Syariah Nasional Majelis Ulama Indonesia (DSN-MUI) terkait Pembiayaan dan Penyelesaian Utang Piutang Syariah.',
			'Otoritas Jasa Keuangan: <a href="https://ojk.go.id" target="_blank" rel="noopener noreferrer">Satgas PASTI / OJK RI — Literasi Keuangan & Waspada Pinjol Ilegal</a>',
			'DSN-MUI: <a href="https://dsnmui.or.id" target="_blank" rel="noopener noreferrer">DSN-MUI — Pedoman Penyelesaian Piutang & Pembiayaan Syariah</a>'
		]
	];

	return $categoryReferences[$category] ?? [
		'Al-Qur\'an Al-Karim dan Terjemahan Kementerian Agama Republik Indonesia.',
		'Kutubus Sittah (Shahih Al-Bukhari, Shahih Muslim, Sunan Abu Dawud, Sunan At-Tirmidzi, Sunan An-Nasa\'i, Sunan Ibnu Majah).',
		'Kompilasi Hukum Islam (KHI) di Indonesia (Inpres No. 1 Tahun 1991).',
		'Himpunan Fatwa Dewan Syariah Nasional Majelis Ulama Indonesia (DSN-MUI).',
		'Kementerian Agama RI: <a href="https://kemenag.go.id" target="_blank" rel="noopener noreferrer">Portal Resmi Kementerian Agama Republik Indonesia</a>'
	];
}

// ============================================================
// MAIN EXECUTION
// ============================================================

echo "🚀 NIZAMY Blog Generator — " . date('Y-m-d H:i:s') . "\n\n";

$db = getDB();

// CLI options parser: e.g. php scripts/auto-blog-nizamy.php --url="https://..."
$scrapedSource = null;
global $argv;
if (!empty($argv)) {
	foreach ($argv as $arg) {
		if (str_starts_with($arg, '--url=')) {
			$rawUrl = trim(substr($arg, 6), "'\"");
			echo "🌐 Parameter scraping web terdeteksi: $rawUrl\n";
			echo "⏳ Mengambil konten dari sumber web...\n";
			$scrapedSource = scrapeWebPage($rawUrl);
			if ($scrapedSource) {
				echo "✅ Berhasil scrape web: \"{$scrapedSource['title']}\" ({$scrapedSource['domain']})\n\n";
			} else {
				echo "⚠️ Gagal scrape URL tersebut, beralih ke generator topik standar...\n\n";
			}
		}
	}
}

if ($scrapedSource) {
	// Kategori otomatis berdasarkan isi halaman hasil scraping
	$detectedCategory = 'Fiqh Waris';
	$haystack = strtolower($scrapedSource['title'] . ' ' . $scrapedSource['text']);
	if (str_contains($haystack, 'zakat') || str_contains($haystack, 'fitrah') || str_contains($haystack, 'nisab')) {
		$detectedCategory = 'Zakat';
	} elseif (str_contains($haystack, 'bank') || str_contains($haystack, 'finansial') || str_contains($haystack, 'investasi') || str_contains($haystack, 'riba') || str_contains($haystack, 'utang')) {
		$detectedCategory = 'Klinik Finansial';
	} elseif (str_contains($haystack, 'syariah') || str_contains($haystack, 'ekonomi') || str_contains($haystack, 'sukuk') || str_contains($haystack, 'wakaf')) {
		$detectedCategory = 'Ekonomi Syariah';
	} elseif (str_contains($haystack, 'quran') || str_contains($haystack, 'tahfidz') || str_contains($haystack, 'muroja')) {
		$detectedCategory = 'Hafalan Quran';
	} elseif (str_contains($haystack, 'ibadah') || str_contains($haystack, 'puasa') || str_contains($haystack, 'shalat') || str_contains($haystack, 'doa') || str_contains($haystack, 'sedekah')) {
		$detectedCategory = 'Amal & Ibadah';
	}

	$topicData = [
		'title' => $scrapedSource['title'],
		'category' => $detectedCategory,
		'image_query' => 'Islamic ' . strtolower($detectedCategory)
	];
} else {
	// Topic deduplication
	$usedTopics = $db->query("SELECT topic_title FROM topic_history ORDER BY used_at DESC LIMIT 30")->fetchAll(PDO::FETCH_COLUMN);
	$availableTopics = array_filter($topics, fn($t) => !in_array($t['title'], $usedTopics));

	if (empty($availableTopics)) {
		$db->exec("DELETE FROM topic_history WHERE used_at < DATE_SUB(NOW(), INTERVAL 60 DAY)");
		$availableTopics = $topics;
		echo "♻️ Topic pool reset\n";
	}

	$topicData = $availableTopics[array_rand($availableTopics)];
	$db->prepare("INSERT INTO topic_history (topic_title) VALUES (?)")->execute([$topicData['title']]);
}

echo "📝 Topic: {$topicData['title']}\n";
echo "📁 Category: {$topicData['category']}\n\n";

// Konteks tambahan jika ada sumber web dari hasil scraping
$scrapedInstruction = "";
if ($scrapedSource) {
	$scrapedInstruction = "
SUMBER UTAMA DARI HASIL SCRAPING WEB EKSTERNAL:
- URL Halaman: {$scrapedSource['url']}
- Judul Laman Asli: {$scrapedSource['title']}
- Domain/Media: {$scrapedSource['domain']}
- Ringkasan Materi Web yang Di-scrape:
  \"{$scrapedSource['text']}\"

INSTRUKSI WAJIB PENGGUNAAN KONTEN SCRAPING:
- Kembangkan data dan kajian syariah dari sumber web di atas menjadi artikel lengkap yang edukatif dan berbobot.
- WAJIB memberikan atribusi di dalam badan artikel (misal: 'sebagaimana dilansir dari publikasi {$scrapedSource['domain']}...').
- WAJIB mencantumkan tautan aktif ke sumber asli web ini di dalam 'Daftar Referensi & Landasan Syariah' pada urutan pertama dengan tag:
  <li><strong>Sumber Web / Artikel Rujukan:</strong> <a href=\"{$scrapedSource['url']}\" target=\"_blank\" rel=\"noopener noreferrer\">{$scrapedSource['title']} ({$scrapedSource['domain']})</a></li>
";
}

// Generate article with Gemini
$article = callGeminiAPI(
	"Kamu adalah pakar syariah Islam sekaligus SEO content writer AHLI untuk blog \"NIZAMY\" — platform kalkulator waris Islam (faraidh) dan keuangan syariah terpercaya di Indonesia. Kamu memahami metodologi hukum Islam (ushul fiqh), amanah ilmiah (isnad dan validitas dalil), serta kaidah Google E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness) dan algoritma ranking terbaru Google.

Tulis artikel blog dalam bahasa Indonesia yang profesional, mendalam, akurat secara syariat, dan bermanfaat tentang: \"{$topicData['title']}\"
Kategori Topik: \"{$topicData['category']}\"
{$scrapedInstruction}
KONTEKS NIZAMY:
- Platform kalkulator waris Islam berbasis KHI (Kompilasi Hukum Islam) dan kaidah fiqh faraidh 4 madzhab
- Fitur: kalkulator waris (faraidh), kalkulator zakat, hafalan Quran, audit keuangan syariah (cek riba/halal)
- URL fitur utama: nizamy.com/faraidh, nizamy.com/zakat, nizamy.com/hafalan
- Target audience: Muslim Indonesia — pasangan muda, keluarga, profesional yang ingin mengelola keuangan & hak keluarga sesuai syariah
- Tone: santun, edukatif, berbobot, otoritatif dalam ranah fiqh, namun tetap mudah dipahami masyarakat awam
- USP: gratis, privasi terjaga (data kalkulasi tidak disimpan di server), akurat sesuai dalil shahih dan perundang-undangan Indonesia

PRINSIP UTAMA — AMANAH ILMIAH & KEHATI-HATIAN SYARIAH (SANGAT KRUSIAL):
Karena artikel ini berada di RANAH AGAMA ISLAM yang sangat sensitif dan menyangkut hukum syariah serta pertanggungjawaban ibadah:
1. Validitas Dalil & Sanad:
   - DILARANG membuat opini hukum atau kesimpulan syariah spekulatif tanpa landasan dalil yang jelas.
   - Setiap ketentuan hukum syariat (pembagian waris/faraidh, nisab zakat, akad muamalah, amalan ibadah) WAJIB bersandar pada dalil yang muktamad.
   - Cantumkan ayat Al-Qur'an secara spesifik: sebutkan nama surah dan nomor ayat (contoh: QS. An-Nisa: 11-12, QS. Al-Baqarah: 275, QS. At-Taubah: 60).
   - Hadits Nabawi WAJIB berstatus shahih/hasan dengan menyebutkan mukharrij/perawi resminya (contoh: HR. Al-Bukhari no. 6732, HR. Muslim no. 1614, HR. Abu Dawud no. 1464). DILARANG mengutip hadits palsu (maudhu') atau dha'if tanpa penjelasan.
2. Rujukan Kitab Fiqh & Ulama Mu'tabar:
   - Sertakan rujukan pendapat ulama mu'tabar (terutama Madzhab Syafi'i sebagai mazhab mayoritas di Indonesia, dan perbandingan 4 mazhab jika terdapat khilafiyah yang relevan).
   - Sebutkan rujukan kitab fiqh klasik maupun kontemporer yang diakui (misal: Al-Majmu' Syarah Al-Muhadzdzab karya Imam An-Nawawi, Bidayatul Mujtahid karya Ibnu Rusyd, Al-Fiqh Al-Islami wa Adillatuhu karya Dr. Wahbah Az-Zuhaili, Fathul Mu'in karya Syaikh Zainuddin Al-Malibari).
3. Landasan Hukum Positif & Fatwa Resmi di Indonesia:
   - Topik Fiqh Waris / Faraidh: WAJIB merujuk pada Kompilasi Hukum Islam (KHI) di Indonesia (Instruksi Presiden No. 1 Tahun 1991), sebutkan nomor pasal yang relevan (misal Pasal 171-193 KHI).
   - Topik Zakat: Merujuk pada UU No. 23 Tahun 2011 tentang Pengelolaan Zakat dan Peraturan/Ketetapan BAZNAS terbaru.
   - Topik Ekonomi Syariah / Klinik Finansial: Merujuk pada Fatwa Dewan Syariah Nasional Majelis Ulama Indonesia (DSN-MUI) beserta nomor fatwa dan regulasi OJK/BI terkait.
4. Rujukan Web / Hasil Scraping Web & Portal Resmi (Online References):
   - Jika artikel menggunakan kutipan data, kajian, fatwa, atau materi dari website/portal internet (seperti kemenag.go.id, baznas.go.id, mui.or.id, jdih.mahkamahagung.go.id, nu.or.id, ojk.go.id, atau website rujukan Islam kredibel lainnya):
   - WAJIB menyebutkan nama situs/portal dan judul artikel/laman aslinya.
   - WAJIB menyertakan tautan URL aktif yang dapat diklik langsung oleh pembaca dengan format HTML: <a href=\"https://...\" target=\"_blank\" rel=\"noopener noreferrer\">Nama Portal / Judul Laman</a> agar pembaca dapat melakukan tabayyun (verifikasi langsung ke sumber asli).
   - Di dalam badan teks paragraf, berikan atribusi secara jelas dan wajar (misal: 'Berdasarkan publikasi resmi BAZNAS RI...', 'Sebagaimana dirilis Ditjen Bimas Islam Kemenag RI...').
5. In-Text Citations (Sitasi Langsung di Dalam Paragraf):
   - Setiap kali menjelaskan kaidah syariah, porsi waris, nisab, atau akad, sertakan sitasi langsung di dalam tanda kurung, contoh: (QS. An-Nisa: 11), (HR. Al-Bukhari no. 6732), (Pasal 176 KHI), (Fatwa DSN-MUI No. 115/DSN-MUI/IX/2017).

PENTING - JUDUL (SEO TITLE):
- Buat judul yang UNIK, menarik, dan SEO-friendly
- Variasikan dari judul topik yang diberikan — JANGAN copy paste
- Max 60 karakter (optimal untuk SERP, Google truncate di 60 karakter)
- Awali atau sisipkan focus keyphrase di awal judul
- Gunakan power words: Panduan, Cara, Langkah, Rahasia, Kunci, Solusi, Tips, Lengkap
- Contoh pola efektif: \"[Focus Keyphrase]: [Benefit/Janji]\" atau \"Cara [Verb] [Keyphrase] [Modifier]\"

PENTING - KONTEN (E-E-A-T OPTIMIZED):
- Bahasa Indonesia yang baik dan benar, profesional tapi friendly
- Panjang 1200-1800 kata (long-form content ranks better)
- Paragraf pertama WAJIB mengandung focus keyphrase dan langsung menjawab search intent
- Struktur:
  1. Hook opening yang menjawab search intent langsung (2-3 kalimat)
  2. 5-7 subheading (H2) yang mengandung variasi keyword
  3. Setiap H2 punya 2-3 paragraf substansial dengan penjelasan komprehensif dan sitasi dalil di dalam teks
  4. Sertakan data/statistik jika relevan (e.g., \"Menurut data BAZNAS 2024...\", \"Berdasarkan KHI...\")
  5. FAQ section (4-5 pertanyaan dalam format yang Google bisa extract sebagai FAQ rich snippet)
  6. Kesimpulan + CTA natural ke fitur NIZAMY yang relevan
  7. DAFTAR REFERENSI & LANDASAN SYARIAH (WAJIB ADA di bagian akhir artikel dengan heading <h2>...</h2>)
  8. Catatan Disclaimer Edukasi Syariah dalam <blockquote>...</blockquote>
- Tips praktis dan actionable — pembaca harus bisa langsung menerapkan
- Sebutkan manfaat menggunakan fitur NIZAMY secara natural (JANGAN hard-sell, jadikan bagian dari solusi)
- Gunakan transition words antar paragraf (Selain itu, Di sisi lain, Oleh karena itu, Menariknya)

PENTING - BAGIAN DAFTAR REFERENSI (WAJIB DI AKHIR CONTENT):
Di akhir artikel, WAJIB sertakan section:
<h2>Daftar Referensi & Landasan Syariah</h2>
Gunakan ordered list (<ol><li>...</li></ol>) yang memuat minimal 4-6 rujukan otoritatif yang benar-benar digunakan dalam artikel:
1. Al-Qur'an Al-Karim: Sebutkan surah, ayat, dan topik hukumnya.
2. Hadits Shahih: Sebutkan nama kitab (Shahih Bukhari/Muslim dll), nomor hadits, dan nama perawi sahabat.
3. Kitab Fiqh Mu'tamad: Sebutkan nama ulama/pengarang dan judul kitab fiqh.
4. Peraturan & Fatwa Indonesia: Sebutkan pasal Kompilasi Hukum Islam (KHI), nomor Fatwa DSN-MUI, atau aturan BAZNAS.
5. Sumber Web / Hasil Scraping Web Resmi: Nama portal, judul artikel, dan tautan URL aktif (<a href=\"...\" target=\"_blank\" rel=\"noopener noreferrer\">...</a>).

Setelah daftar rujukan, WAJIB sertakan disclaimer syariah dalam tag <blockquote>:
<blockquote><strong>Catatan Syariah:</strong> Artikel ini disusun sebagai sarana edukasi syariah dan informasi umum. Untuk penetapan waris keluarga, sengketa hak, atau persoalan hukum yang memerlukan penetapan yuridis berkekuatan tetap, masyarakat dianjurkan berkonsultasi langsung dengan ahli faraidh resmi, Kantor Urusan Agama (KUA), atau Pengadilan Agama setempat.</blockquote>

PENTING - SEO ON-PAGE:
- 1 focus keyphrase utama (2-4 kata, harus sesuai search intent Indonesia)
- Keyphrase density: 1-2% (muncul natural, JANGAN keyword stuffing)
- Distribusi keyphrase: judul, paragraf pertama, minimal 2 subheading H2, 1 subheading H3, paragraf terakhir/kesimpulan
- Sertakan 5-8 LSI keywords (semantically related terms) yang tersebar natural di seluruh artikel
- Gunakan numbered lists (<ol>) dan bullet points (<ul>) — Google loves structured content
- FAQ section WAJIB menggunakan format:
  <h3>Pertanyaan lengkap dengan tanda tanya?</h3>
  <p>Jawaban lengkap dan informatif minimal 2-3 kalimat.</p>
  (Format ini memungkinkan Google mengekstrak FAQ rich snippets)
- Featured snippet optimization: buat 1 paragraf ringkas (40-60 kata) yang langsung menjawab pertanyaan utama artikel. Letakkan setelah H2 pertama.
- Buat seo_title yang BERBEDA dari judul artikel (lebih panjang, max 60 char, include brand \"NIZAMY\")
- Buat seo_description yang compelling dengan CTA implicit (max 155 char)

PENTING - FORMAT HTML (WAJIB PATUHI):
- Setiap paragraf WAJIB dibungkus tag <p>...</p>, JANGAN pernah tulis teks langsung di dalam <div>
- Setiap subheading WAJIB menggunakan <h2>...</h2> atau <h3>...</h3>
- Jarak antar paragraf dan heading SUDAH DIATUR oleh CSS — jangan tambahkan <br> atau style='margin'
- Numbered list: gunakan <ol><li>...</li></ol>
- Bullet list: gunakan <ul><li>...</li></ul>
- Bold: <strong>...</strong> (gunakan untuk highlight focus keyphrase 1-2x secara natural)
- Italic: <em>...</em>
- Tautan rujukan web: gunakan <a href=\"https://...\" target=\"_blank\" rel=\"noopener noreferrer\">...</a>
- Quote/ayat/disclaimer: <blockquote>...</blockquote>
- JANGAN tambahkan inline style pada tag HTML manapun
- JANGAN tulis \n atau raw text tanpa tag HTML pembungkus
- JANGAN gunakan &amp;nbsp; — gunakan spasi biasa
- JANGAN gunakan markdown (*bold*, _italic_) — gunakan tag HTML
- Foto kredit JANGAN dimasukkan di content — sudah ditangani terpisah
- JANGAN GUNAKAN tag <table>! Gunakan <ul> berjenjang sebagai gantinya.

CONTOH STRUKTUR HTML YANG BENAR:
<h2>Subheading dengan Keyphrase Pertama</h2>
<p>Paragraf pembahasan yang informatif dengan sitasi syariah (QS. An-Nisa: 11). Penjelasan mendalam yang menunjukkan otoritas dan keahlian penulis.</p>
<p>Paragraf lanjutan dengan data pendukung atau dalil hadits shahih (HR. Al-Bukhari no. 6732) serta rujukan resmi.</p>
<h3>Sub-subheading untuk detail</h3>
<ul><li><strong>Poin utama:</strong> Penjelasan detail yang actionable</li><li><strong>Poin kedua:</strong> Tips praktis yang bisa langsung diterapkan</li></ul>
<h2>FAQ Seputar [Topik]</h2>
<h3>Apa itu [topik] dalam Islam?</h3>
<p>Jawaban informatif minimal 2-3 kalimat yang bisa diambil Google sebagai featured snippet.</p>
<h3>Bagaimana cara menghitung [topik]?</h3>
<p>Penjelasan step-by-step yang jelas dan mudah dipahami sesuai syariah.</p>
<h2>Daftar Referensi & Landasan Syariah</h2>
<ol>
  <li><strong>Al-Qur'an Al-Karim:</strong> QS. [Nama Surah] [[Nomor Surah]]: [Nomor Ayat] tentang [Topik]</li>
  <li><strong>Hadits Shahih:</strong> HR. [Perawi] (No. [Nomor Hadits]) tentang [Topik Hadits]</li>
  <li><strong>Rujukan Fiqh Mu'tamad:</strong> [Nama Ulama], <em>[Nama Kitab]</em>, [Jilid/Bab]</li>
  <li><strong>Regulasi / Fatwa Resmi di Indonesia:</strong> Kompilasi Hukum Islam (KHI) Pasal [Nomor] / Fatwa DSN-MUI No. [Nomor] / Peraturan BAZNAS</li>
  <li><strong>Sumber Web Resmi:</strong> <a href=\"https://kemenag.go.id\" target=\"_blank\" rel=\"noopener noreferrer\">Kementerian Agama RI — Panduan Faraidh & Hukum Islam</a></li>
</ol>
<blockquote><strong>Catatan Syariah:</strong> Artikel ini disusun sebagai sarana edukasi syariah dan informasi umum. Untuk penetapan waris keluarga, sengketa hak, atau persoalan hukum yang memerlukan penetapan yuridis berkekuatan tetap, masyarakat dianjurkan berkonsultasi langsung dengan ahli faraidh resmi, Kantor Urusan Agama (KUA), atau Pengadilan Agama setempat.</blockquote>

Format output JSON:
{
  \"title\": \"Judul artikel SEO (max 60 karakter, keyphrase di depan)\",
  \"seoTitle\": \"SEO Title untuk tag <title> — bisa berbeda dari judul, max 60 char, include NIZAMY\",
  \"content\": \"Konten HTML lengkap (WAJIB: semua teks dalam <p>, <h2>, <h3>, <li>, <blockquote>. JANGAN teks tanpa tag. WAJIB memuat <h2>Daftar Referensi & Landasan Syariah</h2> dan disclaimer blockquote di akhir artikel)\",
  \"excerpt\": \"Meta description compelling dengan CTA implicit (max 155 karakter)\",
  \"focusKeyphrase\": \"frasa kunci utama 2-4 kata\",
  \"lsiKeywords\": [\"lsi1\", \"lsi2\", \"lsi3\", \"lsi4\", \"lsi5\"],
  \"tags\": [\"tag1\", \"tag2\", \"tag3\", \"tag4\", \"tag5\"],
  \"imageKeywords\": \"2-3 simple English words for Unsplash (e.g. 'mosque', 'prayer', 'quran')\",
  \"references\": [
    \"Al-Qur'an: QS. [Nama Surah] ayat [Nomor]\",
    \"Hadits: HR. [Perawi] no. [Nomor]\",
    \"Kitab Fiqh: [Nama Pengarang], [Nama Kitab]\",
    \"Regulasi: Kompilasi Hukum Islam (KHI) Pasal [Nomor] / Fatwa DSN-MUI No. [Nomor]\",
    \"Sumber Web: <a href=\\\"https://kemenag.go.id\\\" target=\\\"_blank\\\" rel=\\\"noopener noreferrer\\\">Kementerian Agama RI</a>\"
  ]
}"
);

if (!$article) {
	echo "❌ Gemini generation failed\n";
	exit(1);
}

echo "✅ Generated: {$article['title']}\n";
echo "🎯 Focus keyphrase: {$article['focusKeyphrase']}\n\n";

// Fetch Unsplash image
$imageData = null;
$imageQuery = $article['imageKeywords'] ?? $topicData['image_query'];
echo "🖼️ Fetching image: $imageQuery\n";
$imageData = getUnsplashImage($imageQuery, $db);

if (!$imageData && $imageQuery !== 'Islamic mosque') {
	echo "🔄 Fallback: 'Islamic mosque'\n";
	$imageData = getUnsplashImage('Islamic mosque', $db);
}

if ($imageData) {
	echo "📸 Photo by {$imageData['photographer']}\n\n";
} else {
	echo "⚠️ No image fetched, proceeding without\n\n";
}

// Sanitize AI-generated content (fix &nbsp;, stray markdown, empty tags)
$content = sanitizeContent($article['content']);

// Verify and enforce religious references section
$hasRefSection = preg_match('/<h2[^>]*>.*?(referensi|rujukan|landasan syariah|dasar hukum|daftar pustaka).*?<\/h2>/iu', $content);

if (!$hasRefSection) {
	echo "⚠️ Bagian referensi eksplisit belum ada di content HTML, menyusun secara otomatis dari metadata...\n";
	$refList = $article['references'] ?? [];
	if (empty($refList)) {
		$refList = getFallbackReferences($topicData['category']);
	}

	$refHtml = "\n<h2>Daftar Referensi & Landasan Syariah</h2>\n<ol>\n";
	foreach ($refList as $ref) {
		$refHtml .= '<li>' . strip_tags($ref, '<a><strong><em>') . "</li>\n";
	}
	$refHtml .= "</ol>\n";
	$content .= $refHtml;
}

// Jika artikel di-generate dari scraping URL eksternal, pastikan tautan sumbernya ada di daftar referensi
if ($scrapedSource && !str_contains($content, $scrapedSource['url'])) {
	$scrapedRef = '<li><strong>Sumber Web / Artikel Rujukan:</strong> <a href="' . htmlspecialchars($scrapedSource['url']) . '" target="_blank" rel="noopener noreferrer">' . htmlspecialchars($scrapedSource['title']) . ' (' . htmlspecialchars($scrapedSource['domain']) . ')</a></li>';
	if (preg_match('/(<ol[^>]*>)/i', $content)) {
		$content = preg_replace('/(<ol[^>]*>)/i', '$1' . "\n" . $scrapedRef, $content, 1);
	}
}

// Ensure educational disclaimer is present
if (!str_contains(strtolower($content), 'catatan syariah') && !str_contains(strtolower($content), 'disclaimer')) {
	$content .= "\n<blockquote><strong>Catatan Syariah:</strong> Artikel ini disusun sebagai sarana edukasi syariah dan panduan umum. Untuk penyelesaian kasus waris spesifik yang mengikat secara yuridis atau sengketa keluarga, disarankan berkonsultasi langsung dengan ahli faraidh, KUA, atau Pengadilan Agama setempat.</blockquote>\n";
}

// Add internal links for SEO cross-linking
$content = addInternalLinks($content, $internalLinks);

// Photo credit is handled by BlogPostPage.tsx via photographer_name/photographer_url fields
// No need to append it to content HTML

// Generate slug
$slug = generateSlug($article['title']);
$checkSlug = $db->prepare("SELECT COUNT(*) FROM posts WHERE slug = ?");
$checkSlug->execute([$slug]);
if ($checkSlug->fetchColumn() > 0) {
	$slug .= '-' . date('Ymd');
}

// Calculate reading time
$wordCount = str_word_count(strip_tags($content));
$readingTime = max(1, ceil($wordCount / 200));

// Insert into database
echo "📤 Publishing to database...\n";

$stmt = $db->prepare("
	INSERT INTO posts (slug, title, excerpt, content, category, tags, author, status,
	featured_image_url, featured_image_alt, photographer_name, photographer_url, unsplash_url,
	seo_title, seo_description, focus_keyphrase, reading_time, source, published_at)
	VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'auto-generated', NOW())
");

$stmt->execute([
	$slug,
	$article['title'],
	$article['excerpt'],
	$content,
	$topicData['category'],
	json_encode($article['tags'] ?? []),
	'Tim Nizamy',
	$imageData['url'] ?? null,
	$imageData['alt'] ?? null,
	$imageData['photographer'] ?? null,
	$imageData['photographer_url'] ?? null,
	$imageData['unsplash_url'] ?? null,
	$article['seoTitle'] ?? ($article['title'] . ' | NIZAMY'),
	$article['excerpt'],
	$article['focusKeyphrase'],
	$readingTime,
]);

$postId = $db->lastInsertId();

echo "✅ Published! Post ID: $postId\n";
echo "🔗 https://nizamy.com/blog/$slug\n";
echo "🎯 Focus Keyphrase: {$article['focusKeyphrase']}\n";
echo "📊 LSI Keywords: " . implode(', ', $article['lsiKeywords'] ?? []) . "\n";
if ($scrapedSource) {
	echo "🌐 Sumber Web Scraping: {$scrapedSource['url']}\n";
}
if (!empty($article['references'])) {
	echo "📚 Referensi Syariah (" . count($article['references']) . " rujukan disertakan):\n";
	foreach ($article['references'] as $idx => $ref) {
		echo "   " . ($idx + 1) . ". " . strip_tags($ref) . "\n";
	}
}
echo "📏 Word Count: $wordCount | Reading Time: {$readingTime} min\n";
echo "\n✨ Done! " . date('Y-m-d H:i:s') . "\n";

/*

============================================================
SCHEMA ADDITIONS — Run in phpMyAdmin before first use:
============================================================

CREATE TABLE IF NOT EXISTS topic_history (
	id INT AUTO_INCREMENT PRIMARY KEY,
	topic_title VARCHAR(500) NOT NULL,
	used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
	INDEX idx_topic (topic_title(191)),
	INDEX idx_used (used_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS unsplash_history (
	id INT AUTO_INCREMENT PRIMARY KEY,
	photo_id VARCHAR(50) NOT NULL UNIQUE,
	used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
	INDEX idx_photo (photo_id),
	INDEX idx_used (used_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

============================================================
CRON SETUP — cPanel → Cron Jobs:
============================================================

0 8 * * 2,5 /usr/local/bin/php /home/darilote/nizamy.com/scripts/auto-blog-nizamy.php >> /home/darilote/logs/blog-gen.log 2>&1

(Runs every Tuesday & Friday at 08:00 server time)

Create the log directory first:
  mkdir -p /home/darilote/logs && touch /home/darilote/logs/blog-gen.log

============================================================
ENV ADDITIONS — Add to /api/.env:
============================================================

GEMINI_API_KEY=your_gemini_api_key_here
UNSPLASH_KEY=your_unsplash_access_key_here

*/
