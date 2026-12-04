
import { API_BASE } from '../../../lib/config.ts';
import type { ScanResult } from "../../../types.ts";

const compressImage = async (base64Str: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    // Safety check for main thread blocking
    if (base64Str.length > 10 * 1024 * 1024) {
      return reject(new Error("Ukuran gambar terlalu besar (>10MB)."));
    }

    const img = new Image();
    img.crossOrigin = "Anonymous";

    // STRICT TIMEOUT to prevent main thread hanging forever on corrupt images
    const timer = setTimeout(() => {
      img.src = ""; // Cancel load
      reject(new Error("Timeout memproses gambar."));
    }, 5000);

    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1024;
        let width = img.width;
        let height = img.height;

        if (width > MAX_WIDTH) {
          height *= MAX_WIDTH / width;
          width = MAX_WIDTH;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);
          // Lower quality slightly to reduce payload size and speed up transfer
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          resolve(dataUrl.split(',')[1]);
        } else {
          reject(new Error("Gagal membuat canvas context."));
        }
      } catch (e) {
        reject(e);
      }
    };

    img.onerror = (e) => {
      console.error("Image load error:", e);
      reject(new Error("Format gambar tidak dikenali atau rusak."));
    };

    img.src = base64Str;
  });
};

export const analyzeBatch = async (images: string[]): Promise<ScanResult> => {
  if (images.length === 0) throw new Error("Tidak ada gambar.");

  try {
    const compressedImages = await Promise.all(images.map(img => compressImage(img)));

    // SECURITY: The Gemini API key lives ONLY on the server (api/.env) and
    // is never shipped in the JS bundle. The browser calls our own proxy
    // endpoint (api/gemini.php) instead of Google directly. Do NOT call
    // the Gemini SDK from the browser or reintroduce a VITE_API_KEY — a
    // key baked into the bundle leaked publicly before (Dec 2026) and
    // was deleted by Google.
    const res = await fetch(`${API_BASE}/gemini.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ images: compressedImages }),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const serverMessage = data && typeof data.error === 'string' ? data.error : '';
      if (serverMessage) throw new Error(serverMessage);
      if (res.status === 400) throw new Error("Permintaan tidak valid.");
      if (res.status === 403) throw new Error("Akses ditolak (Cek API Key).");
      if (res.status === 429) throw new Error("Terlalu banyak permintaan. Tunggu sebentar.");
      throw new Error("Server sedang sibuk.");
    }

    if (!data || typeof data !== 'object') {
      throw new Error("Format respon tidak valid (Bukan JSON).");
    }

    const result = data as ScanResult;
    result.timestamp = new Date().toISOString();

    if (!result.status) result.status = 'unknown';

    return result;

  } catch (error) {
    console.error("Scanner Error:", error);

    // Network failure reaching our own proxy (offline, server down)
    if (error instanceof TypeError) {
      throw new Error("Gagal menganalisa. Cek koneksi internet atau coba foto ulang.");
    }

    const errorMessage = error instanceof Error ? error.message : String(error);

    // Map specific errors to user friendly messages
    if (errorMessage.includes("Safety")) return Promise.reject(new Error("Konten diblokir oleh filter keamanan."));
    if (errorMessage.includes("400")) return Promise.reject(new Error("Permintaan tidak valid."));
    if (errorMessage.includes("403")) return Promise.reject(new Error("Akses ditolak (Cek API Key)."));
    if (errorMessage.includes("429")) return Promise.reject(new Error("Terlalu banyak permintaan. Tunggu sebentar."));
    if (errorMessage.includes("500")) return Promise.reject(new Error("Server sedang sibuk."));

    // Return known logic errors
    if (!errorMessage.includes("Gagal menganalisa")) return Promise.reject(error);

    throw new Error("Gagal menganalisa. Cek koneksi internet atau coba foto ulang.");
  }
};
