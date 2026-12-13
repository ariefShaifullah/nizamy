
import { useState, useCallback, useEffect, useRef } from 'react';
// @ts-ignore
import { useNavigate } from 'react-router-dom';
import { voiceService } from '../services/voice.service.ts';
import { SURAH_DATA } from '../constants.ts';
import { audioService } from '../services/audio.service.ts';

// --- UTILS: FUZZY MATCHING & PARSING (Tidak berubah) ---
const levenshteinDistance = (a: string, b: string): number => {
    const matrix = [];
    for (let i = 0; i <= b.length; i++) matrix[i] = [i];
    for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1));
            }
        }
    }
    return matrix[b.length][a.length];
};

const normalizeText = (text: string): string => {
    return text.toLowerCase()
        .replace(/['`’]/g, '')
        .replace(/[^a-z0-9]/g, '')
        .replace(/aa/g, 'a').replace(/ii/g, 'i').replace(/uu/g, 'u')
        .replace(/sh|sy|th|ts/g, 's').replace(/dz|zh|z/g, 'z')
        .replace(/dh/g, 'd').replace(/kh/g, 'h').replace(/q/g, 'k').replace(/f/g, 'p')
        .trim();
};

const SPECIAL_ALIASES: Record<string, number> = {
    'kursi': 2, 'seribu dinar': 65, 'sapu jagat': 2,
    'duha': 93, 'dhuha': 93, 'adduha': 93, 'wadduha': 93,
    'yasin': 36, 'yasiin': 36, 'alkahfi': 18, 'kahfi': 18,
    'amma': 78, 'annaba': 78, 'naba': 78, 'qulhu': 112, 'ikhlas': 112,
    'fatihah': 1, 'alfatihah': 1, 'ummul kitab': 1, 'mudasir': 74,
    'mulk': 67, 'almulk': 67, 'tabarak': 67, 'waqiah': 56, 'alwaqiah': 56,
    'rahman': 55, 'arrahman': 55, 'syura': 42, 'asysyura': 42, 'syuara': 26
};

const SURAH_SEARCH_INDEX = SURAH_DATA.map(surah => {
    const rawName = normalizeText(surah.name);
    return { surah, tokens: [rawName, rawName.replace(/^(al|as|at|an|ad|ar|az|ash|aw|ay)/, ''), normalizeText(surah.arti)] };
});

const parseIndonesianNumber = (text: string): number | null => {
    let clean = text.toLowerCase().replace(/rp|rupiah|uang|harta|nilai|sebesar|nomor|ke|juz/g, '').trim();
    const multipliers: Record<string, number> = { 'triliun': 1000000000000, 'milyar': 1000000000, 'miliar': 1000000000, 'juta': 1000000, 'ribu': 1000, 'ratus': 100 };
    
    for (const [key, val] of Object.entries(multipliers)) {
        if (clean.includes(key)) {
            const parts = clean.split(key);
            const prefix = parts[0].trim();
            const digitMatch = prefix.match(/[\d\.,]+/);
            if (digitMatch) {
                const num = parseFloat(digitMatch[0].replace(',', '.'));
                if (!isNaN(num)) return num * val;
            }
            let base = 1;
            if (prefix.includes('setengah')) return 0.5 * val;
            const wordToNum: Record<string, number> = { 'satu': 1, 'se': 1, 'dua': 2, 'tiga': 3, 'empat': 4, 'lima': 5, 'enam': 6, 'tujuh': 7, 'delapan': 8, 'sembilan': 9, 'sepuluh': 10 };
            for (const [word, wordVal] of Object.entries(wordToNum)) {
                if (prefix.includes(word)) {
                    base = wordVal;
                    if (prefix.includes('ratus') && key !== 'ratus') base = base * 100;
                    break;
                }
            }
            return base * val;
        }
    }
    const rawMatch = clean.replace(/\./g, '').match(/\d+/);
    if (rawMatch) return parseInt(rawMatch[0], 10);
    return null;
};

const parseHeirs = (text: string): string => {
    const lower = text.toLowerCase();
    const heirMappings = [
        { keys: ['suami'], id: 'husband' }, { keys: ['istri', 'bini'], id: 'wife' },
        { keys: ['anak laki', 'putra', 'cowok'], id: 'son' }, { keys: ['anak perempuan', 'putri', 'cewek'], id: 'daughter' },
        { keys: ['ayah', 'bapak'], id: 'father' }, { keys: ['ibu', 'mamah', 'mama', 'bunda'], id: 'mother' },
        { keys: ['saudara laki', 'abang', 'kakak laki'], id: 'fullBrother' }, { keys: ['saudara perempuan', 'kakak perempuan'], id: 'fullSister' },
        { keys: ['kakek'], id: 'grandfather' }, { keys: ['nenek'], id: 'paternalGrandmother' },
        { keys: ['cucu laki'], id: 'grandson' }, { keys: ['cucu perempuan'], id: 'granddaughter' }
    ];
    const result: string[] = [];
    heirMappings.forEach(map => {
        const matchedKey = map.keys.find(k => lower.includes(k));
        if (matchedKey) {
            let count = 1;
            if (lower.includes(`dua ${matchedKey}`)) count = 2;
            else if (lower.includes(`tiga ${matchedKey}`)) count = 3;
            else if (lower.includes(`empat ${matchedKey}`)) count = 4;
            result.push(`${map.id}:${count}`);
        }
    });
    return result.join(',');
};

export type VoiceStatus = 'idle' | 'listening' | 'processing' | 'success' | 'error' | 'standby';

/**
 * Pesan error bahasa Indonesia untuk setiap kode error Web Speech API.
 * State suara hanya hidup di memori komponen ini. Tidak ada yang ditulis
 * ke localStorage, sessionStorage, atau IndexedDB, jadi reload halaman
 * dan Reset Total selalu mengembalikan asisten ke state mati.
 */
const VOICE_ERROR_MESSAGES: Record<string, string> = {
  'not-supported':
    'Peramban ini tidak mendukung pengenalan suara, jadi Asisten Suara tidak dapat mendengarkan. Coba gunakan Chrome atau Edge versi terbaru.',
  'not-allowed':
    'Izin mikrofon ditolak, jadi Asisten Suara tidak dapat mendengarkan. Izinkan mikrofon untuk situs ini lewat pengaturan peramban, lalu coba lagi.',
  'service-not-allowed':
    'Layanan pengenalan suara diblokir oleh peramban. Periksa izin mikrofon untuk situs ini, lalu coba lagi.',
  'audio-capture':
    'Mikrofon tidak ditemukan atau sedang dipakai aplikasi lain. Periksa mikrofon Anda, lalu coba lagi.',
  network:
    'Koneksi ke layanan pengenalan suara gagal. Periksa koneksi internet Anda, lalu coba lagi.',
  'start-failed':
    'Asisten Suara gagal mulai mendengarkan. Tunggu sebentar, lalu coba lagi.',
};

export const useNizamyVoice = () => {
  const navigate = useNavigate();

  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Ref cermin status supaya callback layanan suara tidak membaca
  // closure lama. Closure lama inilah yang dulu membuat state macet:
  // handler error memeriksa status saat tombol diklik (idle), bukan
  // status terkini, sehingga state mendengarkan tidak pernah dilepas.
  const statusRef = useRef<VoiceStatus>('idle');
  const processedTextRef = useRef<string>('');
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  // Nomor generasi sesi. Setiap mulai dan berhenti menaikkan nomor ini,
  // sehingga callback atau timer dari sesi lama tidak dapat
  // menghidupkan kembali panel setelah pengguna menekan Berhenti.
  const sessionRef = useRef(0);

  const isSupported = voiceService.checkSupport();

  const updateStatus = useCallback((next: VoiceStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, delayMs: number, session: number) => {
    const timer = setTimeout(() => {
      if (sessionRef.current === session) fn();
    }, delayMs);
    timersRef.current.push(timer);
  }, []);

  const stopListening = useCallback(() => {
    sessionRef.current += 1;
    clearTimers();
    voiceService.stop();
    updateStatus('idle');
    setInterimTranscript('');
    setFinalTranscript('');
    setFeedback(null);
    setErrorMessage(null);
    processedTextRef.current = '';
  }, [clearTimers, updateStatus]);

  // Komponen lepas dari layar berarti mikrofon dan timer ikut mati.
  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      clearTimers();
      voiceService.stop();
    };
  }, [clearTimers]);

  const findSurahByFuzzy = (input: string) => {
      const normalizedInput = normalizeText(input);
      for (const [alias, number] of Object.entries(SPECIAL_ALIASES)) {
          if (normalizedInput.includes(normalizeText(alias))) return SURAH_DATA.find(s => s.number === number)!;
      }
      let bestMatch = null;
      let minDistance = Infinity;
      for (const item of SURAH_SEARCH_INDEX) {
          for (const token of item.tokens) {
              if (normalizedInput.includes(token) || token.includes(normalizedInput)) {
                  if (token.length > 3 || normalizedInput === token) {
                      const dist = Math.abs(normalizedInput.length - token.length);
                      if (dist < minDistance) { minDistance = dist; bestMatch = item.surah; }
                      continue;
                  }
              }
              if (normalizedInput.length > 3) {
                  const dist = levenshteinDistance(normalizedInput, token);
                  if (dist <= Math.max(1, Math.floor(token.length * 0.35)) && dist < minDistance) {
                      minDistance = dist;
                      bestMatch = item.surah;
                  }
              }
          }
      }
      return bestMatch;
  };

  const processCommand = (text: string) => {
    const lowerText = text.toLowerCase().trim();
    if (!lowerText || lowerText.length < 2) return null;

    let targetUrl = '';
    let responseText = '';

    // 1. GLOBAL SEARCH INTENT (Explicit "Cari ...")
    if (lowerText.startsWith('cari') || lowerText.startsWith('temukan')) {
        const query = lowerText.replace(/^(cari|temukan)\s+/, '').trim();
        if (query.length > 2) {
            targetUrl = `/mushaf?q=${encodeURIComponent(query)}`;
            responseText = `Mencari "${query}" di Al-Quran`;
            return { url: targetUrl, text: responseText };
        }
    }

    // 2. Zakat
    if (lowerText.includes('zakat') || lowerText.includes('jakat')) {
        const numVal = parseIndonesianNumber(lowerText);
        let type = 'maal';
        if (lowerText.match(/fitrah|beras|jiwa/)) type = 'fitrah';
        else if (lowerText.match(/emas|logam|perak/)) type = 'gold';
        else if (lowerText.match(/dagang|niaga|bisnis/)) type = 'business';
        else if (lowerText.match(/tani|panen|sawah/)) type = 'agri';
        else if (lowerText.match(/ternak|sapi|kambing/)) type = 'livestock';

        if (numVal && lowerText.includes('hitung')) {
            targetUrl = `/zakat?action=calculate&type=${type}&amount=${numVal}`;
            responseText = `Menghitung Zakat ${type === 'gold' ? 'Emas' : type === 'fitrah' ? 'Fitrah' : 'Maal'}...`;
        } else {
            targetUrl = `/zakat?tab=${type}`;
            responseText = `Membuka Zakat ${type === 'gold' ? 'Emas' : type === 'fitrah' ? 'Fitrah' : 'Maal'}`;
        }
    }
    // 3. Waris
    else if (lowerText.includes('waris') || lowerText.includes('faraidh')) {
        const numVal = parseIndonesianNumber(lowerText);
        if (lowerText.includes('hitung') || numVal || lowerText.includes('anak')) {
             const params = new URLSearchParams();
             if (numVal) params.append('estate', String(numVal));
             const heirs = parseHeirs(lowerText);
             if (heirs) params.append('heirs', heirs);
             targetUrl = `/faraidh?${params.toString()}`;
             responseText = numVal ? 'Menghitung Waris...' : 'Menyiapkan formulir waris';
        } else {
             targetUrl = '/faraidh';
             responseText = 'Membuka Waris';
        }
    }
    // 4. Hafalan
    else if (lowerText.match(/hafalan|murajaah|hafal|srs/)) {
        targetUrl = '/hafalan';
        responseText = 'Membuka Hafalan';
    }
    // 5. Amal Yaumi
    else if (lowerText.match(/amal|yaumi|ibadah|harian|daily/)) {
        targetUrl = '/amal';
        responseText = 'Membuka Amal Yaumi';
    }
    // 6. HEDE / Financial
    else if (lowerText.match(/halal|audit|ekonomi|klinik|hede/)) {
        targetUrl = '/hede';
        responseText = 'Membuka Klinik Finansial';
    }
    // 7. Sholat & Kiblat
    else if (lowerText.match(/kiblat|arah|kompas|qibla/)) {
         targetUrl = '/sholat?tab=qibla';
         responseText = 'Membuka Kompas Kiblat';
    }
    else if (lowerText.match(/sholat|solat|jadwal|waktu/)) {
         targetUrl = '/sholat?tab=calendar';
         responseText = 'Membuka Jadwal Sholat';
    }
    // 8. Beranda
    else if (lowerText.match(/beranda|home|depan|menu utama/)) {
        targetUrl = '/';
        responseText = 'Ke Beranda';
    }
    // 9. Mushaf (Open Specific Surah/Ayah)
    else {
        let rawQuery = lowerText.replace(/\b(buka|baca|surat|surah|ayat|qs|ke|yang|namanya)\b/g, '').trim();

        let ayahNumber: number | null = null;

        const numberMatch = rawQuery.match(/\d+/);
        if (numberMatch) {
            if (lowerText.includes('ayat')) {
                 const parts = lowerText.split('ayat');
                 if (parts[1]) ayahNumber = parseIndonesianNumber(parts[1]);
                 rawQuery = rawQuery.replace(numberMatch[0], '').trim();
            } else {
                 ayahNumber = parseInt(numberMatch[0]);
                 rawQuery = rawQuery.replace(numberMatch[0], '').trim();
            }
        }

        const surah = findSurahByFuzzy(rawQuery);
        if (surah) {
            if (!ayahNumber) {
                const aliasKey = normalizeText(rawQuery);
                if (aliasKey.includes('kursi')) ayahNumber = 255;
                else if (aliasKey.includes('seribu dinar')) ayahNumber = 2;
            }
            targetUrl = `/mushaf?surah=${surah.number}${ayahNumber ? `&ayah=${ayahNumber}` : ''}`;
            responseText = `Membuka ${surah.name} ${ayahNumber ? `Ayat ${ayahNumber}` : ''}`;
        }
    }

    if (targetUrl && responseText) {
        return { url: targetUrl, text: responseText };
    }
    return null;
  };

  const startListening = useCallback(() => {
    // Jujur bila Web Speech API tidak ada: panel menjelaskan, tombol
    // tetap mati, tidak ada pura-pura mendengarkan.
    if (!isSupported) {
      clearTimers();
      updateStatus('error');
      setInterimTranscript('');
      setFinalTranscript('');
      setFeedback(null);
      setErrorMessage(VOICE_ERROR_MESSAGES['not-supported']);
      return;
    }

    sessionRef.current += 1;
    const session = sessionRef.current;
    clearTimers();
    setFeedback(null);
    setErrorMessage(null);
    setInterimTranscript('');
    setFinalTranscript('');
    processedTextRef.current = '';
    updateStatus('listening');
    audioService.playClick();

    voiceService.start(
        (text, isFinal) => {
            if (sessionRef.current !== session) return;

            if (!isFinal) {
                setInterimTranscript(text);
                return;
            }

            // Cegah perintah yang sama diproses dua kali. Layanan suara
            // mengirim transkrip akhir sekali lagi saat sesi berakhir.
            if (text === processedTextRef.current) return;
            processedTextRef.current = text;
            setFinalTranscript(text);
            setInterimTranscript('');
            updateStatus('processing');

            schedule(() => {
                const result = processCommand(text);
                if (result) {
                    updateStatus('success');
                    setFeedback(result.text);
                    audioService.playSuccess();

                    schedule(() => {
                        stopListening();
                        navigate(result.url);
                    }, 1500, session);
                } else {
                    // Tetap di state error sampai pengguna menutup atau
                    // mencoba lagi, supaya pesan sempat dibaca.
                    updateStatus('error');
                    setErrorMessage(
                      'Perintah tidak dikenali. Coba ucapkan contoh perintah di bawah ini.'
                    );
                    audioService.playFail();
                }
            }, 500, session);
        },
        (error) => {
            if (sessionRef.current !== session) return;
            // 'aborted' dan 'no-speech' bukan kegagalan pengguna.
            // Keduanya ditangani handler akhir sesi di bawah.
            if (error === 'aborted' || error === 'no-speech') return;

            updateStatus('error');
            setErrorMessage(
              VOICE_ERROR_MESSAGES[error] ??
                'Asisten Suara mengalami kendala. Coba lagi sebentar lagi.'
            );
            audioService.playFail();
        },
        () => {
            if (sessionRef.current !== session) return;
            // Mikrofon mati tanpa transkrip akhir, biasanya karena
            // hening terlalu lama. Masuk siaga dengan penjelasan,
            // bukan diam-diam kembali mati atau macet mendengarkan.
            schedule(() => {
                if (statusRef.current === 'listening' && !processedTextRef.current) {
                    updateStatus('standby');
                }
            }, 300, session);
        }
    );
    // processCommand hanya memakai fungsi murni dan data statis.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, isSupported, clearTimers, schedule, stopListening, updateStatus]);

  return {
    // Panel tampil untuk semua state selain mati. Nama lama dipertahankan
    // supaya pemanggil yang ada tidak berubah arti.
    isListening: status !== 'idle',
    // Mikrofon benar-benar aktif hanya pada dua state ini. Inilah yang
    // menentukan aria-pressed pada tombol header.
    isActive: status === 'listening' || status === 'processing',
    status,
    transcript: finalTranscript || interimTranscript,
    interimTranscript,
    finalTranscript,
    feedback,
    errorMessage,
    startListening,
    stopListening,
    isSupported,
  };
};
