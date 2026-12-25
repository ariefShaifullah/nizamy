<?php
/**
 * NIZAMY Blog — Auth API
 * POST /api/auth.php → Login
 * GET /api/auth.php → Validate token
 */

ini_set('display_errors', 0);
ini_set('display_startup_errors', 0);
error_reporting(E_ALL);

require_once __DIR__ . '/config.php';
setCorsHeaders();
header('Cache-Control: no-store');

$method = $_SERVER['REQUEST_METHOD'];

try {
    $db = getDB();
    if (!$db) {
        throw new Exception('Database handle unavailable.');
    }
} catch (Exception $e) {
    error_log('auth.php DB error: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Database connection error']);
    exit;
}

switch ($method) {
    case 'POST':
        handleLogin($db);
        break;
    case 'GET':
        handleValidate();
        break;
    default:
        jsonResponse(['error' => 'Method not allowed'], 405);
}

function handleLogin($db)
{
    // Rate limiting: 5 attempts per 15 minutes per IP
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $rateLimitFile = sys_get_temp_dir() . '/nizamy_login_' . md5($ip) . '.json';
    $maxAttempts = 5;
    $windowSeconds = 900;

    $attempts = [];
    $fp = @fopen($rateLimitFile, 'c+');
    if ($fp && flock($fp, LOCK_EX)) {
        $raw = stream_get_contents($fp);
        $attempts = json_decode($raw ?: '[]', true) ?: [];
        $attempts = array_values(array_filter($attempts, fn($t) => $t > time() - $windowSeconds));
        flock($fp, LOCK_UN);
    }
    if ($fp) fclose($fp);

    if (count($attempts) >= $maxAttempts) {
        $retryAfter = max($attempts) + $windowSeconds - time();
        header("Retry-After: $retryAfter");
        jsonResponse(['error' => 'Terlalu banyak percobaan login. Coba lagi nanti.'], 429);
    }

    $input = json_decode(file_get_contents('php://input'), true);
    if (
        !is_array($input) ||
        !is_string($input['username'] ?? null) ||
        !is_string($input['password'] ?? null) ||
        trim($input['username']) === '' ||
        $input['password'] === ''
    ) {
        jsonResponse(['error' => 'Username dan password wajib diisi'], 400);
    }

    $stmt = $db->prepare("SELECT * FROM admin_users WHERE username = ?");
    $stmt->execute([trim($input['username'])]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    $dummyHash = '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG';
    $db_password_hash = $dummyHash;
    if ($user) {
        if (isset($user['password_hash'])) {
            $db_password_hash = $user['password_hash'];
        } elseif (isset($user['password'])) {
            $db_password_hash = $user['password'];
        } else {
            error_log('auth.php: missing password column in admin_users');
            jsonResponse(['error' => 'Server error'], 500);
        }
    }

    $passwordOk = password_verify($input['password'], $db_password_hash);
    if (!$user || !$passwordOk) {
        $fp = @fopen($rateLimitFile, 'c+');
        if ($fp && flock($fp, LOCK_EX)) {
            $raw = stream_get_contents($fp);
            $latest = json_decode($raw ?: '[]', true) ?: [];
            $latest = array_values(array_filter($latest, fn($t) => $t > time() - $windowSeconds));
            $latest[] = time();
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, json_encode($latest));
            flock($fp, LOCK_UN);
        }
        if ($fp) fclose($fp);
        jsonResponse(['error' => 'Username atau password salah'], 401);
    }

    if (API_SECRET === '') {
        error_log('auth.php: API_SECRET is not configured');
        jsonResponse(['error' => 'Server error'], 500);
    }

    // Clear rate limit on success
    if (file_exists($rateLimitFile))
        unlink($rateLimitFile);

    jsonResponse([
        'token' => API_SECRET,
        'username' => $user['username'],
        'message' => 'Login berhasil',
    ]);
}

function handleValidate()
{
    requireAuth();
    jsonResponse(['valid' => true, 'message' => 'Token valid']);
}

// Ensure clean JSON helper outputs if not already globally defined
if (!function_exists('jsonResponse')) {
    function jsonResponse($data, $code = 200)
    {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($code);
        echo json_encode($data);
        exit;
    }
}
