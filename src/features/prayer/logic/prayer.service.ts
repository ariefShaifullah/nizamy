import type { PrayerData, PrayerTimes } from "../../../types.ts";

export const PRAYER_CACHE_KEY = 'nizamy_prayer_cache';
export const CALENDAR_CACHE_KEY = 'nizamy_prayer_calendar_cache';

interface CachedPrayerData {
    data: PrayerData;
    date: string; // YYYY-MM-DD
    city: string;
}

interface CachedCalendarData {
    data: PrayerData[];
    month: string; // MM-YYYY
    city: string;
}

// KAABA COORDINATES
const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

export const getCoordinates = (): Promise<{ latitude: number; longitude: number }> => {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error("Geolocation not supported"));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude
                });
            },
            (error) => {
                reject(error);
            },
            { timeout: 10000, maximumAge: 60000 } // Wait max 10s, allow cached pos
        );
    });
};

// Reverse Geocoding using BigDataCloud (Free, Client-side)
export const fetchCityName = async (lat: number, lng: number): Promise<string> => {
    try {
        const response = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=id`
        );
        
        if (!response.ok) return "Lokasi Anda";

        const data = await response.json();
        return data.locality || data.city || data.principalSubdivision || "Lokasi Terdeteksi";
    } catch (error) {
        console.error("Reverse geocoding failed:", error);
        return "Lokasi Anda";
    }
};

const getLocalTodayYYYYMMDD = (): string => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const parseHourMinute = (timeStr: string | undefined): [number, number] | null => {
    if (!timeStr) return null;
    const match = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})/);
    if (!match) return null;
    return [Number(match[1]), Number(match[2])];
};

export const fetchPrayerTimes = async (lat: number, lng: number): Promise<PrayerData | null> => {
    try {
        const today = new Date();
        const dateStr = `${today.getDate()}-${today.getMonth() + 1}-${today.getFullYear()}`;
        
        // METHOD 20: Kemenag Indonesia
        const url = `https://api.aladhan.com/v1/timings/${dateStr}?latitude=${lat}&longitude=${lng}&method=20`;
        
        const response = await fetch(url);
        if (!response.ok) return null;
        const json = await response.json();
        
        if (json.code === 200 && json.data) {
            return json.data as PrayerData;
        }
        return null;
    } catch (error) {
        console.error("Error fetching prayer times:", error);
        return null;
    }
};

export const fetchPrayerCalendar = async (lat: number, lng: number, month: number, year: number): Promise<PrayerData[]> => {
    const cacheKey = `${CALENDAR_CACHE_KEY}_${month}_${year}`;

    try {
        const url = `https://api.aladhan.com/v1/calendar/${year}/${month}?latitude=${lat}&longitude=${lng}&method=20`;
        const response = await fetch(url);
        if (!response.ok) return [];
        const json = await response.json();

        if (json.code === 200 && Array.isArray(json.data)) {
            const data = json.data as PrayerData[];
            
            const cacheObj: CachedCalendarData = {
                data,
                month: `${month}-${year}`,
                city: 'Unknown'
            };
            try {
                localStorage.setItem(cacheKey, JSON.stringify(cacheObj));
            } catch {
                // Ignore storage quota errors
            }
            
            return data;
        }
        return [];
    } catch (error) {
        console.error("Error fetching calendar:", error);
        return [];
    }
};

export const getCachedPrayerData = (): CachedPrayerData | null => {
    try {
        const cached = localStorage.getItem(PRAYER_CACHE_KEY);
        if (!cached) return null;
        const parsed = JSON.parse(cached) as CachedPrayerData;
        if (parsed.date === getLocalTodayYYYYMMDD()) {
            return parsed;
        }
    } catch {
        return null;
    }
    return null;
};

export const getCalendarCache = (month: number, year: number): PrayerData[] | null => {
    const cacheKey = `${CALENDAR_CACHE_KEY}_${month}_${year}`;
    try {
        const cached = localStorage.getItem(cacheKey);
        if (!cached) return null;
        const parsed = JSON.parse(cached) as CachedCalendarData;
        return parsed.data;
    } catch {
        return null;
    }
};

export const savePrayerCache = (data: PrayerData, city: string) => {
    const cache: CachedPrayerData = {
        data,
        date: getLocalTodayYYYYMMDD(),
        city
    };
    try {
        localStorage.setItem(PRAYER_CACHE_KEY, JSON.stringify(cache));
    } catch {
        // Ignore storage quota errors
    }
};

// --- QIBLA CALCULATION ---
// Calculate bearing from coordinate A to coordinate B
export const calculateQiblaDirection = (lat: number, lng: number): number => {
    const toRad = (deg: number) => deg * (Math.PI / 180);
    const toDeg = (rad: number) => rad * (180 / Math.PI);

    const lat1 = toRad(lat);
    const lon1 = toRad(lng);
    const lat2 = toRad(KAABA_LAT);
    const lon2 = toRad(KAABA_LNG);

    const dLon = lon2 - lon1;

    const y = Math.sin(dLon) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

    let bearing = toDeg(Math.atan2(y, x));
    // Normalize to 0-360
    return (bearing + 360) % 360;
};

// --- UTILS FOR COUNTDOWN ---

export const getNextPrayer = (timings: PrayerTimes): { name: string; time: string; diffMs: number, isTomorrow: boolean } => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    
    const prayerNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    // Map readable names
    const displayNames: Record<string, string> = {
        'Fajr': 'Subuh',
        'Dhuhr': 'Dzuhur',
        'Asr': 'Ashar',
        'Maghrib': 'Maghrib',
        'Isha': 'Isya'
    };

    let nextPrayerName = '';
    let nextPrayerTimeStr = '';
    let minDiff = Infinity;
    let foundToday = false;

    for (const p of prayerNames) {
        const timeStr = timings[p];
        const hm = parseHourMinute(timeStr);
        if (!hm) continue;
        
        const prayerMinutes = hm[0] * 60 + hm[1];
        
        if (prayerMinutes > currentMinutes) {
            nextPrayerName = p;
            nextPrayerTimeStr = `${String(hm[0]).padStart(2, '0')}:${String(hm[1]).padStart(2, '0')}`;
            minDiff = prayerMinutes - currentMinutes;
            foundToday = true;
            break;
        }
    }

    if (!foundToday) {
        nextPrayerName = 'Fajr';
        const hm = parseHourMinute(timings['Fajr']) || [4, 30];
        nextPrayerTimeStr = `${String(hm[0]).padStart(2, '0')}:${String(hm[1]).padStart(2, '0')}`;
        const prayerMinutes = hm[0] * 60 + hm[1];
        const minutesUntilMidnight = (24 * 60) - currentMinutes;
        minDiff = minutesUntilMidnight + prayerMinutes;
    }

    return {
        name: displayNames[nextPrayerName] || nextPrayerName,
        time: nextPrayerTimeStr,
        diffMs: minDiff * 60 * 1000 - (now.getSeconds() * 1000), // Rough estimate including seconds
        isTomorrow: !foundToday
    };
};

export const formatTimeLeft = (ms: number): string => {
    if (ms <= 0) return "00:00:00";
    
    const h = Math.floor(ms / (1000 * 60 * 60));
    const m = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    const s = Math.floor((ms % (1000 * 60)) / 1000);

    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
};