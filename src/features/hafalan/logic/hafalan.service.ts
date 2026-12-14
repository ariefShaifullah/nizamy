
import type {
  HafalanItem,
  HafalanState,
  GamificationState,
  HafalanProfile,
  HafalanSkillLevel,
  HafalanVerse,
  ReviewSubmissionDetail,
  SavedHafalanSession,
  UserSummary,
  XpBreakdownEntry,
} from "../../../types.ts";
import {
  HEAVY_VERSES,
  PROFILE_NAME_MAX_LENGTH,
  SRS_INTERVALS,
  WEEKLY_CHALLENGE_TARGET,
} from "../constants.ts";
import { SURAH_DATA } from "../../../constants.ts";
import {
  dbGet,
  dbSet,
  dbDel,
  dbKeys,
  migrateFromLocalStorage,
} from "../../../services/db.service.ts";

const STORAGE_KEY_USERS = "nizamy_hafalan_users";
const STORAGE_PREFIX_DATA = "nizamy_hafalan_data_";
const OLD_STORAGE_KEY = "hafalanState"; // For migration
const API_TIMEOUT_MS = 10000; // 10 seconds timeout
// Verse cache keys carry a version. v2 entries include translation and
// transliteration; older entries without them must never be reused.
const CACHE_PREFIX_VERSE = "nizamy_quran_verse_v2_"; // Key prefix for IDB
const SESSION_STORAGE_KEY = "nizamy_hafalan_active_session";
const LAST_USER_STORAGE_KEY = "nizamy_hafalan_last_user";

// --- TYPE DEFINITIONS FOR API ---
interface QuranApiResponse {
  code: number;
  status: string;
  data: {
    number: number;
    name: string;
    englishName: string;
    englishNameTranslation: string;
    revelationType: string;
    numberOfAyahs: number;
    edition?: { identifier: string };
    ayahs: {
      number: number;
      text: string;
      numberInSurah: number;
      juz: number;
      manzil: number;
      page: number;
      ruku: number;
      hizbQuarter: number;
      sajda: boolean;
    }[];
  }[];
}

// L1 Cache: In-memory (Fastest, Volatile)
const versesMemoryCache: Record<string, HafalanVerse[]> = {};

// --- HELPER: FETCH WITH TIMEOUT ---
const fetchWithTimeout = async (resource: string, options: RequestInit = {}) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  const response = await fetch(resource, {
    ...options,
    signal: controller.signal,
  });
  clearTimeout(id);
  return response;
};

const getVerseWeight = (surah: number, ayah: number): number => {
  return HEAVY_VERSES[`${surah}:${ayah}`] || 1;
};

// Helper to calculate total weight of an item (sum of all verses in the range)
export const getItemWeight = (
  surahNo: number,
  start: number,
  end: number
): number => {
  let totalWeight = 0;
  for (let i = start; i <= end; i++) {
    totalWeight += getVerseWeight(surahNo, i);
  }
  return totalWeight;
};

// --- UTILS ---

// Semua tanggal jadwal adalah tanggal lokal pengguna dalam bentuk
// YYYY-MM-DD, bukan tanggal UTC. Di WIB pukul 00.30 tanggal 14, UTC
// masih tanggal 13, jadi toISOString tidak boleh dipakai untuk jadwal.
export const getLocalYYYYMMDD = (d: Date = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// Baca YYYY-MM-DD sebagai tengah hari lokal. Tengah hari aman dari
// pergeseran zona waktu dan DST, tidak seperti tengah malam UTC dari
// new Date("2026-12-14") yang bisa tampil sebagai hari sebelumnya.
const parseLocalDateOnly = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day, 12, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
};

// Samakan nilai tanggal lama ke YYYY-MM-DD lokal. Nilai YYYY-MM-DD yang
// sudah benar dikembalikan apa adanya, tidak digeser. Nilai lama berupa
// timestamp ISO penuh diubah ke tanggal lokal dari momen itu. Nilai
// yang tidak terbaca dikembalikan apa adanya agar data tidak hilang.
const normalizeLocalDateOnly = (
  value: string | undefined
): string | undefined => {
  if (!value) return value;
  const trimmed = value.trim();
  if (parseLocalDateOnly(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) return getLocalYYYYMMDD(parsed);
  return value;
};

// Tambah hari kalender lokal dari hari ini. setDate bekerja pada
// kalender lokal, jadi hasilnya tetap tanggal lokal yang benar.
const addLocalDays = (days: number, from: Date = new Date()): string => {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return getLocalYYYYMMDD(date);
};

// Nama Profil baru atau yang diubah: rapikan spasi dan batasi panjang.
// Jangan pakai ini untuk memotong nama lama yang tidak diubah.
export const normalizeProfileName = (name: string): string =>
  name.trim().replace(/\s+/g, " ").slice(0, PROFILE_NAME_MAX_LENGTH).trim();

const getStartOfWeek = (d: Date = new Date()) => {
  const date = new Date(d);
  const day = date.getDay(); // 0 (Sun) to 6 (Sat)
  const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is sunday
  const monday = new Date(date.setDate(diff));
  return getLocalYYYYMMDD(monday);
};

// --- AUDIO UTILS ---
export const getAyahAudioUrl = (
  qoriId: string,
  surah: number,
  ayah: number
): string => {
  const surahPad = String(surah).padStart(3, "0");
  const ayahPad = String(ayah).padStart(3, "0");
  return `https://everyayah.com/data/${qoriId}/${surahPad}${ayahPad}.mp3`;
};

// --- STORAGE & USER MANAGEMENT ---

const generateId = () => Math.random().toString(36).substr(2, 9);
const getRandomColor = () => {
  const colors = [
    "bg-red-500",
    "bg-orange-500",
    "bg-amber-500",
    "bg-green-500",
    "bg-emerald-500",
    "bg-teal-500",
    "bg-cyan-500",
    "bg-sky-500",
    "bg-blue-500",
    "bg-indigo-500",
    "bg-violet-500",
    "bg-purple-500",
    "bg-fuchsia-500",
    "bg-pink-500",
    "bg-rose-500",
  ];
  return colors[Math.floor(Math.random() * colors.length)];
};

// Storage reads must never hang the first screen forever. IndexedDB
// can stall when another tab holds the database or the browser is
// mid-upgrade; without a bound, "Memuat data..." never ends and the
// user gets no error and no retry. Every initial-load read races an
// 8 second timeout and surfaces as an honest error instead.
const STORAGE_TIMEOUT_MS = 8000;
const withStorageTimeout = async <T>(promise: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                "Penyimpanan browser tidak merespons. Tutup tab Nizamy lain lalu coba lagi."
              )
            ),
          STORAGE_TIMEOUT_MS
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

// Every storage operation in this service is bounded, writes
// included: a stalled IndexedDB write after profile creation used to
// leave "Memuat data..." up forever because createUser awaited the
// write and the profile-list refresh before clearing loading.
const timedDbGet = <T>(key: string) => withStorageTimeout(dbGet<T>(key));
const timedDbSet = (key: string, value: unknown) =>
  withStorageTimeout(dbSet(key, value));
const timedDbDel = (key: string) => withStorageTimeout(dbDel(key));

const corruptDataError = () =>
  new Error(
    "Data hafalan tersimpan tidak terbaca. Data Anda tidak dihapus. Jangan buat Profil baru dulu, coba muat lagi atau hubungi dukungan."
  );

// Ensure DB is ready and migrated
const initStorage = async () => {
    await withStorageTimeout(migrateFromLocalStorage());
};

export const getAllUsers = async (): Promise<UserSummary[]> => {
    await initStorage();

    const users = await timedDbGet<UserSummary[]>(STORAGE_KEY_USERS);
    // A stored value that is not a list is corruption, not an empty
    // profile list. Returning [] here would silently land the user on
    // "Buat Profil Baru", and creating one would overwrite the index
    // and orphan the real saved data.
    if (users !== undefined && !Array.isArray(users)) {
      throw corruptDataError();
    }
    const validUsers = (users || []).filter(
      (u) => u && typeof u.id === "string" && typeof u.name === "string"
    );
    if ((users || []).length > 0 && validUsers.length === 0) {
      throw corruptDataError();
    }
    let userList = validUsers;

    // LEGACY MIGRATION: Check if old single-user data exists in LocalStorage and not yet migrated
    // This logic is kept for safety, though migrateFromLocalStorage should handle it.
    const oldData = localStorage.getItem(OLD_STORAGE_KEY);
    if (oldData && userList.length === 0) {
      let parsedOld: HafalanState;
      try {
        parsedOld = JSON.parse(oldData);
      } catch {
        // Invalid legacy JSON is corruption to report, never a reason
        // to pretend no profile exists.
        throw corruptDataError();
      }
      if (!parsedOld.profile) {
        throw corruptDataError();
      }
      if (parsedOld.profile) {
        const newId = generateId();
        const newUser: UserSummary = {
          id: newId,
          name: parsedOld.profile.name,
          level: parsedOld.gamification.level,
          lastLogin:
            parsedOld.gamification.lastLoginDate || new Date().toISOString(),
          avatarColor: getRandomColor(),
        };

        // Update profile with new ID
        parsedOld.profile.userId = newId;

        // Save to new structure in DB
        userList.push(newUser);
        await timedDbSet(STORAGE_KEY_USERS, userList);
        await timedDbSet(STORAGE_PREFIX_DATA + newId, parsedOld);

        // Remove old key
        localStorage.removeItem(OLD_STORAGE_KEY);
      }
    }
    return userList;
};

export const saveUserData = async (state: HafalanState) => {
  if (!state.profile?.userId) return;

  // 1. Save Data (Async)
  await timedDbSet(STORAGE_PREFIX_DATA + state.profile.userId, state);

  // 2. Update User Summary (Level, Last Login)
  const users = await timedDbGet<UserSummary[]>(STORAGE_KEY_USERS) || [];
  const userIndex = users.findIndex((u) => u.id === state.profile?.userId);
  if (userIndex >= 0) {
    users[userIndex].level = state.gamification.level;
    users[userIndex].lastLogin = new Date().toISOString();
    // Update name if changed
    if (users[userIndex].name !== state.profile.name) {
      users[userIndex].name = state.profile.name;
    }
    await timedDbSet(STORAGE_KEY_USERS, users);
  }
};

export const loadUserData = async (userId: string): Promise<HafalanState | null> => {
  await initStorage();
  const data = await timedDbGet<HafalanState>(STORAGE_PREFIX_DATA + userId);
  if (!data) return null;
  // Stored data without a profile, or with a non-list items field, is
  // corruption. Throwing keeps the caller from treating the profile as
  // gone; missing optional fields below are repaired with defaults.
  if (
    typeof data !== "object" ||
    !data.profile ||
    typeof data.profile !== "object" ||
    (data.items !== undefined && !Array.isArray(data.items))
  ) {
    throw corruptDataError();
  }
  // Data lama bisa menyimpan tanggal jadwal sebagai timestamp ISO penuh.
  // Samakan ke tanggal lokal saat dibaca. Tanggal YYYY-MM-DD yang sudah
  // benar tidak berubah, jadi jadwal lama tidak bergeser.
  return {
    ...data,
    // Per-ayah grading was removed; drop its legacy field from old
    // saved data so it is ignored and never written back.
    items: (data.items || []).map((rawItem) => {
      const { ayahResults: _legacyAyahResults, ...item } =
        rawItem as HafalanItem & { ayahResults?: unknown };
      return {
        ...item,
        nextReviewDate: normalizeLocalDateOnly(item.nextReviewDate) || item.nextReviewDate,
        createdAt: normalizeLocalDateOnly(item.createdAt) || item.createdAt,
        lastReviewedDate: normalizeLocalDateOnly(item.lastReviewedDate),
      };
    }),
    gamification: {
      xp: 0,
      level: 1,
      currentStreak: 0,
      lastLoginDate: "",
      badges: [],
      weeklyChallengeProgress: 0,
      weeklyChallengeTarget: WEEKLY_CHALLENGE_TARGET,
      ...(data.gamification || {}),
      lastReviewDate: normalizeLocalDateOnly(data.gamification?.lastReviewDate),
      weekStartDate: normalizeLocalDateOnly(data.gamification?.weekStartDate),
    },
  };
};

export const createNewUser = async (
  name: string,
  level: HafalanSkillLevel,
  target: number
): Promise<HafalanState> => {
  await initStorage();
  
  const newId = generateId();
  const profileName = normalizeProfileName(name) || "Profil";
  const profile: HafalanProfile = {
    userId: newId,
    name: profileName,
    skillLevel: level,
    targetJuz: target,
    linesPerDay: level === "beginner" ? 3 : level === "intermediate" ? 10 : 20,
    hideTextMode: "blur",
    tutorialSeen: false,
    showTranslation: false,
    showTransliteration: false,
  };

  const initialState: HafalanState = {
    profile,
    items: [],
    gamification: {
      xp: 0,
      level: 1,
      // A new profile has done nothing yet. The streak only grows from
      // real reviews, never from creating a profile or logging in.
      currentStreak: 0,
      lastLoginDate: new Date().toISOString(),
      badges: [],
      weeklyChallengeProgress: 0,
      weeklyChallengeTarget: WEEKLY_CHALLENGE_TARGET,
      weekStartDate: getStartOfWeek(),
    },
  };

  // Add to User Index
  const users = await timedDbGet<UserSummary[]>(STORAGE_KEY_USERS) || [];
  const summary: UserSummary = {
    id: newId,
    name: profileName,
    level: 1,
    lastLogin: new Date().toISOString(),
    avatarColor: getRandomColor(),
  };
  users.push(summary);
  await timedDbSet(STORAGE_KEY_USERS, users);

  // Save Initial Data
  await timedDbSet(STORAGE_PREFIX_DATA + newId, initialState);

  return initialState;
};

// Snapshot of the most recently deleted profile, kept in memory so the
// deletion can be undone. Only the last deletion is restorable, and only
// until the page reloads.
interface DeletedUserSnapshot {
  summary: UserSummary;
  index: number;
  data: HafalanState | null;
}
let lastDeletedUser: DeletedUserSnapshot | null = null;

export const deleteUser = async (
  userId: string
): Promise<UserSummary | null> => {
  const users = (await timedDbGet<UserSummary[]>(STORAGE_KEY_USERS)) || [];
  const index = users.findIndex((u) => u.id === userId);
  const summary = index >= 0 ? users[index] : null;
  const data = (await timedDbGet<HafalanState>(STORAGE_PREFIX_DATA + userId)) || null;

  if (summary) {
    lastDeletedUser = { summary, index, data };
  }

  // 1. Remove from Index
  const updatedUsers = users.filter((u) => u.id !== userId);
  await timedDbSet(STORAGE_KEY_USERS, updatedUsers);

  // 2. Remove Data
  await timedDbDel(STORAGE_PREFIX_DATA + userId);

  // 3. A saved session or last-profile pointer for this profile is dead.
  if (loadActiveSession()?.userId === userId) clearActiveSession();
  if (loadLastUserId() === userId) clearLastUserId();

  return summary;
};

// Restores the last deleted profile exactly as it was: same summary in
// the same position in the list, same saved state. Returns the restored
// summary, or null when there is nothing to restore.
export const restoreDeletedUser = async (): Promise<UserSummary | null> => {
  if (!lastDeletedUser) return null;
  const { summary, index, data } = lastDeletedUser;

  const users = (await timedDbGet<UserSummary[]>(STORAGE_KEY_USERS)) || [];
  if (!users.some((u) => u.id === summary.id)) {
    const at = Math.min(Math.max(index, 0), users.length);
    users.splice(at, 0, summary);
    await timedDbSet(STORAGE_KEY_USERS, users);
  }
  if (data) {
    await timedDbSet(STORAGE_PREFIX_DATA + summary.id, data);
  }

  lastDeletedUser = null;
  return summary;
};

// --- ACTIVE SESSION PERSISTENCE ---
// Small pointers in localStorage so a reload in the middle of a session
// returns to that session instead of the profile picker.

export const saveActiveSession = (session: SavedHafalanSession) => {
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage full or blocked: the session simply will not survive reload.
  }
};

export const loadActiveSession = (): SavedHafalanSession | null => {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.userId === "string" &&
      typeof parsed.itemId === "string"
    ) {
      return {
        userId: parsed.userId,
        itemId: parsed.itemId,
        isPractice: Boolean(parsed.isPractice),
        activeAyah:
          typeof parsed.activeAyah === "number" ? parsed.activeAyah : undefined,
        showPlayer:
          typeof parsed.showPlayer === "boolean" ? parsed.showPlayer : undefined,
        savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : "",
      };
    }
  } catch {
    // Corrupt value: treat as no saved session.
  }
  return null;
};

export const clearActiveSession = () => {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Nothing to do.
  }
};

export const saveLastUserId = (userId: string) => {
  try {
    localStorage.setItem(LAST_USER_STORAGE_KEY, userId);
  } catch {
    // Nothing to do.
  }
};

export const loadLastUserId = (): string | null => {
  try {
    return localStorage.getItem(LAST_USER_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const clearLastUserId = () => {
  try {
    localStorage.removeItem(LAST_USER_STORAGE_KEY);
  } catch {
    // Nothing to do.
  }
};

// --- STORAGE USAGE ---
// Real size of everything the hafalan feature stores: every IndexedDB
// key under nizamy_hafalan_ (profile list and per-profile data) and
// nizamy_quran_verse_ (cached verses), plus related localStorage keys.
// Sizes are the UTF-8 byte length of the JSON serialization plus the key
// itself. That is the size of the data, not IndexedDB internal page
// overhead, which the browser does not expose per key.
export const getStorageUsageBytes = async (): Promise<number> => {
  const encoder = new TextEncoder();
  const byteLength = (text: string) => encoder.encode(text).length;
  let total = 0;

  const countValue = (key: string, value: unknown) => {
    if (value === undefined || value === null) return;
    const serialized =
      typeof value === "string" ? value : JSON.stringify(value);
    if (serialized) total += byteLength(key) + byteLength(serialized);
  };

  try {
    await initStorage();
    const allKeys = await dbKeys();
    const hafalanKeys = allKeys.filter(
      (key): key is string =>
        typeof key === "string" &&
        (key.startsWith("nizamy_hafalan_") ||
          key.startsWith("nizamy_quran_verse_"))
    );
    for (const key of hafalanKeys) {
      countValue(key, await timedDbGet(key));
    }
  } catch {
    // dbKeys unavailable: fall back to the keys we can name, the profile
    // list and each profile's data. Cached verses cannot be enumerated
    // in this path, so the total is then a lower bound.
    const users = (await timedDbGet<UserSummary[]>(STORAGE_KEY_USERS)) || [];
    countValue(STORAGE_KEY_USERS, users);
    for (const user of users) {
      countValue(
        STORAGE_PREFIX_DATA + user.id,
        await timedDbGet(STORAGE_PREFIX_DATA + user.id)
      );
    }
  }

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (
        key.startsWith("nizamy_hafalan_") ||
        key.startsWith("nizamy_quran_verse_") ||
        key === "preferredQori"
      ) {
        countValue(key, localStorage.getItem(key));
      }
    }
  } catch {
    // localStorage blocked: IndexedDB total above still stands.
  }

  return total;
};

// --- CORE LOGIC ---

const getNextReviewDate = (stage: number, from: Date = new Date()): string => {
  // Tahap 0 berarti hari ini juga. Nilai 0 tidak boleh jatuh ke 1 hari.
  const daysToAdd = SRS_INTERVALS[stage] ?? 1;
  return addLocalDays(daysToAdd, from);
};

export const calculateLevel = (xp: number): number => {
  return Math.floor(xp / 100) + 1;
};

export const getMotivationalQuote = (): string => {
  const quotes = [
    "Sedikit tetapi rutin lebih dicintai Allah. Anda sudah berada di jalan yang benar.",
    "Satu ayat yang Anda jaga lebih berharga daripada dunia seisinya.",
    "Lelah Anda saat menghafal akan menjadi cahaya kelak.",
    "Teruslah mengulang. Al-Quran cepat lepas bila tidak dijaga.",
    "Allah tidak melihat seberapa cepat Anda hafal, tetapi seberapa setia Anda menjaganya.",
    "Jangan menyerah saat terasa sulit. Itu tanda ingatan Anda sedang berkembang.",
  ];
  return quotes[Math.floor(Math.random() * quotes.length)];
};

// Runs when a profile is opened. It only rolls the weekly challenge
// over on Monday and stamps the login time. It deliberately does NOT
// touch the streak: opening the app is not murajaah. The streak moves
// only in recordReviewActivity below. Existing profiles keep whatever
// streak they already have until their next real review recomputes it
// from actual review days, so no saved data is rewritten here.
export const checkGamificationSync = (
  currentState: GamificationState
): GamificationState => {
  const now = new Date();

  const currentWeekStart = getStartOfWeek(now);
  let weeklyProgress = currentState.weeklyChallengeProgress;
  let weekStart = currentState.weekStartDate;

  // If stored week start doesn't match current week start (or is undefined), reset.
  if (weekStart !== currentWeekStart) {
    weeklyProgress = 0;
    weekStart = currentWeekStart;
  }

  // Ensure target is consistent
  const safeTarget =
    currentState.weeklyChallengeTarget < 200
      ? WEEKLY_CHALLENGE_TARGET
      : currentState.weeklyChallengeTarget;

  return {
    ...currentState,
    lastLoginDate: now.toISOString(),
    weeklyChallengeProgress: weeklyProgress,
    weekStartDate: weekStart,
    weeklyChallengeTarget: safeTarget,
  };
};

// Applies one real review to the streak. Call with the items as they
// were BEFORE this review, so profiles saved before lastReviewDate
// existed can derive their last review day from the items.
// - Reviewed yesterday too: streak grows by one.
// - Already reviewed today: streak stays (at least 1).
// - First review ever, or a gap of more than a day: streak is 1.
export const recordReviewActivity = (
  gamification: GamificationState,
  itemsBeforeReview: HafalanItem[]
): GamificationState => {
  const today = getLocalYYYYMMDD();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalYYYYMMDD(yesterdayDate);

  const lastFromItems = itemsBeforeReview.reduce<string | undefined>(
    (latest, item) =>
      item.lastReviewedDate && (!latest || item.lastReviewedDate > latest)
        ? item.lastReviewedDate
        : latest,
    undefined
  );
  const lastReviewDay = gamification.lastReviewDate || lastFromItems;

  let newStreak: number;
  if (lastReviewDay === today) {
    newStreak = Math.max(gamification.currentStreak, 1);
  } else if (lastReviewDay === yesterday) {
    newStreak = gamification.currentStreak + 1;
  } else {
    newStreak = 1;
  }

  return {
    ...gamification,
    currentStreak: newStreak,
    lastReviewDate: today,
  };
};

// The single place review XP is created. Every XP source in the feature
// is listed here, and xpBreakdown always adds up to xpGained:
// - first review of a new item, lancar: 10 XP per ayah of load
// - murajaah lancar: 5 XP per ayah of load
// - murajaah lupa: 1 XP per ayah of load, effort still counts
// Adding an item and earning a badge give no XP. Load is measured in
// ayahs: a very long ayah counts as several ayahs of load.
export const processItemReview = (
  item: HafalanItem,
  result: "success" | "fail",
  detail?: ReviewSubmissionDetail
): {
  updatedItem: HafalanItem;
  xpGained: number;
  xpBreakdown: XpBreakdownEntry[];
} => {
  const updatedItem = { ...item };
  let xpGained = 0;
  let label = "";

  const today = getLocalYYYYMMDD();
  updatedItem.lastReviewedDate = today;
  if (detail?.revealedAyahs) updatedItem.revealedAyahs = detail.revealedAyahs;

  const weight = getItemWeight(item.surahNo, item.startAyah, item.endAyah);
  const loadLabel = `beban setara ${weight} ayat`;

  if (result === "success") {
    const newStage = Math.min(updatedItem.stage + 1, 5);
    updatedItem.stage = newStage;
    updatedItem.nextReviewDate = getNextReviewDate(newStage);

    if (item.stage === 0) {
      xpGained = 10 * weight;
      label = `Murajaah pertama hafalan baru, lancar (${loadLabel})`;
    } else {
      xpGained = 5 * weight;
      label = `Murajaah lancar (${loadLabel})`;
    }
  } else {
    updatedItem.stage = 1;
    updatedItem.errorCount += 1;
    updatedItem.nextReviewDate = getNextReviewDate(1);
    xpGained = 1 * weight;
    label = `Murajaah dinilai lupa, usaha Anda tetap dihitung (${loadLabel})`;
  }

  return {
    updatedItem,
    xpGained,
    xpBreakdown: [{ label, xp: xpGained }],
  };
};

// --- ADVANCED BADGE LOGIC ---

// Helper to check if user has at least started ALL surahs in a range
const hasStartedAllSurahsInRange = (
  items: HafalanItem[],
  startSurah: number,
  endSurah: number
): boolean => {
  const distinctSurahs = new Set(items.map((i) => i.surahNo));
  for (let i = startSurah; i <= endSurah; i++) {
    if (!distinctSurahs.has(i)) return false;
  }
  return true;
};

// Helper to check if user has started ANY verse from a specific Surah
const hasStartedSurah = (items: HafalanItem[], surahNo: number): boolean => {
  return items.some((i) => i.surahNo === surahNo);
};

// Helper to check if user reviewed a specific Surah TODAY
const reviewedSurahToday = (items: HafalanItem[], surahNo: number): boolean => {
  const today = getLocalYYYYMMDD();
  return items.some(
    (i) => i.surahNo === surahNo && i.lastReviewedDate === today
  );
};

export const checkBadges = (state: HafalanState): string[] => {
  const newBadges: string[] = [];
  const existing = state.gamification.badges;
  const items = state.items;
  const now = new Date();
  const currentHour = now.getHours(); // 0-23
  const currentDay = now.getDay(); // 0=Sun, 5=Fri

  // Helper to safely add badge
  const award = (id: string) => {
    if (!existing.includes(id)) newBadges.push(id);
  };

  // 1. BASIC
  if (items.length > 0) award("first_step");
  if (state.gamification.currentStreak >= 7) award("streak_7");
  if (state.gamification.currentStreak >= 30) award("streak_30");

  // 2. LEVELING
  if (state.gamification.level >= 10) award("level_10");

  // 3. MASTERY (MUTQIN) - Items at Stage 5
  const mutqinCount = items.filter((i) => i.stage >= 5).length;
  if (mutqinCount >= 10) award("mutqin_10");
  if (mutqinCount >= 50) award("mutqin_50");

  // 4. JUZ MILESTONES (Approximation: Has started all surahs in Juz)
  // Juz 30: Surah 78-114
  if (hasStartedAllSurahsInRange(items, 78, 114)) award("juz_30_master");

  // Juz 1: Surah 1-2 (Al-Fatihah & Al-Baqarah)
  if (hasStartedAllSurahsInRange(items, 1, 2)) award("juz_1_pioneer");

  // Half Quran (Approx 15 Juz)
  // Rough calc: Quran has 114 Surahs. 15 Juz approx 57 Surahs (very rough but works for gamification)
  const distinctSurahCount = new Set(items.map((i) => i.surahNo)).size;
  if (distinctSurahCount >= 57) award("half_quran");

  // Khatam (30 Juz)
  if (distinctSurahCount === 114) award("khatam_hafiz");

  // 5. POPULAR SURAHS
  if (hasStartedSurah(items, 67)) award("mulk_master"); // Al-Mulk
  if (hasStartedSurah(items, 56)) award("waqiah_provider"); // Al-Waqiah
  if (hasStartedSurah(items, 55)) award("rahman_lover"); // Ar-Rahman

  // 6. CONTEXTUAL (TIME/DAY)
  // Kahf on Friday (Surah 18, Day 5)
  // Check if user has REVIEWED Al-Kahf today AND today is Friday
  if (currentDay === 5 && reviewedSurahToday(items, 18)) {
    award("kahf_friday");
  }

  // Fajr: 04:00 - 06:00
  if (currentHour >= 4 && currentHour < 6) award("fajr_warrior");

  // Night Owl (Tahajjud): 00:00 - 03:00
  if (currentHour >= 0 && currentHour < 3) award("night_owl");

  return newBadges;
};

export const createNewItem = (
  surahName: string,
  surahNo: number,
  start: number,
  end: number
): HafalanItem => {
  const today = getLocalYYYYMMDD();
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    surahName,
    surahNo,
    startAyah: start,
    endAyah: end,
    stage: 0,
    nextReviewDate: today, // Start immediately (Day 0)
    createdAt: today,
    errorCount: 0,
    easeFactor: 2.5,
  };
};

// Removes one item. Returns the new state, or null when the id is
// unknown so callers can tell the user nothing happened.
export const deleteHafalanItem = (
  state: HafalanState,
  itemId: string
): HafalanState | null => {
  if (!state.items.some((i) => i.id === itemId)) return null;
  return { ...state, items: state.items.filter((i) => i.id !== itemId) };
};

// Changes the ayah range of one item, keeping its stage and schedule.
// Returns null for an invalid range or a range that would overlap
// another item of the same surah. Per-ayah results outside the new
// range are dropped so they cannot describe ayahs no longer included.
export const updateHafalanItemRange = (
  state: HafalanState,
  itemId: string,
  start: number,
  end: number
): HafalanState | null => {
  const item = state.items.find((i) => i.id === itemId);
  if (!item) return null;
  if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
  if (start < 1 || end < start) return null;

  const surah = SURAH_DATA.find((entry: any) => entry.number === item.surahNo);
  if (surah && typeof surah.verses === "number" && end > surah.verses) {
    return null;
  }

  const overlaps = state.items.some(
    (other) =>
      other.id !== itemId &&
      other.surahNo === item.surahNo &&
      Math.max(start, other.startAyah) <= Math.min(end, other.endAyah)
  );
  if (overlaps) return null;

  const updatedItem: HafalanItem = { ...item, startAyah: start, endAyah: end };
  if (updatedItem.revealedAyahs) {
    updatedItem.revealedAyahs = updatedItem.revealedAyahs.filter(
      (ayah) => ayah >= start && ayah <= end
    );
  }

  return {
    ...state,
    items: state.items.map((i) => (i.id === itemId ? updatedItem : i)),
  };
};

export const getMaxAyatByLevel = (level: HafalanSkillLevel): number => {
  switch (level) {
    case "beginner":
      return 5;
    case "intermediate":
      return 10;
    case "advanced":
      return 20;
    default:
      return 5;
  }
};

// Load added TODAY, measured in ayahs. A normal ayah counts as 1 ayah
// of load; a very long ayah (e.g. 2:282) counts as 15 ayahs of load.
export const getDailyLoad = (items: HafalanItem[]): number => {
  const today = getLocalYYYYMMDD();
  return items
    .filter((i) => i.createdAt === today) // Only count items created today (Local Time)
    .reduce((total, item) => {
      return total + getItemWeight(item.surahNo, item.startAyah, item.endAyah);
    }, 0);
};

export const getLastMemorizedAyah = (
  items: HafalanItem[],
  surahNo: number
): number => {
  const surahItems = items.filter((i) => i.surahNo === surahNo);
  if (surahItems.length === 0) return 0;
  return Math.max(...surahItems.map((i) => i.endAyah));
};

type ValidationResult =
  | { status: "error"; message: string }
  | { status: "warning"; message: string }
  | { status: "success" };

export const validateNewItem = (
  currentItems: HafalanItem[],
  surahNo: number,
  start: number,
  end: number,
  maxAyahCount: number,
  skillLevel: HafalanSkillLevel
): ValidationResult => {
  if (start < 1 || end > maxAyahCount || start > end || isNaN(start) || isNaN(end)) {
    return {
      status: "error",
      message: `Nomor ayat tidak tepat. Surat ini memiliki ${maxAyahCount} ayat.`,
    };
  }

  // Strict Overlap Check (BLOCKING)
  const isStrictOverlap = currentItems.some(
    (item) =>
      item.surahNo === surahNo &&
      Math.max(start, item.startAyah) <= Math.min(end, item.endAyah)
  );

  if (isStrictOverlap) {
    return {
      status: "error",
      message: "Ayat ini sudah masuk daftar hafalan Anda.",
    };
  }

  // Calculate LOAD (Weighted Score) for the new selection
  const newLoad = getItemWeight(surahNo, start, end);
  const hasHeavyVerse = newLoad > end - start + 1; // If load > count, it contains heavy verses

  // Calculate Remaining Quota based on LOAD
  const dailyLimit = getMaxAyatByLevel(skillLevel);
  const currentDailyLoad = getDailyLoad(currentItems);
  const remainingQuota = Math.max(0, dailyLimit - currentDailyLoad);

  // Translate Level to UI Label
  const levelLabel =
    skillLevel === "beginner"
      ? "Santai"
      : skillLevel === "intermediate"
      ? "Sedang"
      : "Fokus";

  if (newLoad > remainingQuota) {
    let msg = "";

    if (hasHeavyVerse) {
      // Special message for heavy verses like 2:282
      msg = `Anda memilih ayat yang sangat panjang. Bebannya setara ${newLoad} ayat, melewati sisa kuota Anda (${remainingQuota} ayat).`;
    } else {
      msg =
        remainingQuota <= 0
          ? `Kuota harian Anda (${dailyLimit} ayat) sudah habis.`
          : `Pilihan ini melewati sisa kuota Anda (${remainingQuota} ayat).`;
    }

    return {
      status: "warning",
      message: `${msg} Kapasitas Anda saat ini: Mode ${levelLabel}. Anda tetap dapat menyimpannya dengan tombol Tetap Simpan.`,
    };
  }

  return { status: "success" };
};

// Fetches Arabic text with Indonesian translation and transliteration in
// one editions request. If the combined request fails, it retries with
// the Arabic edition alone so the verses still arrive; that degraded
// result is not cached, so a later visit can fetch the full editions.
export const fetchQuranVerses = async (
  surahNo: number,
  start: number,
  end: number
): Promise<HafalanVerse[]> => {
  const cacheKey = `v2:${surahNo}:${start}-${end}`;

  // 1. L1 CHECK: Memory Cache (Fastest)
  if (versesMemoryCache[cacheKey]) {
    return versesMemoryCache[cacheKey];
  }

  // 2. L2 CHECK: Persistent IndexedDB (Fast). The v2 prefix means entries
  // cached before translation existed are never read back.
  const dbKey = `${CACHE_PREFIX_VERSE}${surahNo}:${start}-${end}`;
  try {
    const cachedData = await timedDbGet<HafalanVerse[]>(dbKey);
    if (cachedData && cachedData.length > 0) {
      versesMemoryCache[cacheKey] = cachedData;
      return cachedData;
    }
  } catch {
    // Cache unreadable: fall through to the network.
  }

  const offset = start - 1; // API is 0-based index
  const limit = end - start + 1;

  const fetchEditions = async (
    editions: string
  ): Promise<QuranApiResponse | null> => {
    const response = await fetchWithTimeout(
      `https://api.alquran.cloud/v1/surah/${surahNo}/editions/${editions}?offset=${offset}&limit=${limit}`
    );
    if (!response.ok) return null;
    const data: QuranApiResponse = await response.json();
    if (data.code !== 200 || !Array.isArray(data.data) || data.data.length === 0) {
      return null;
    }
    return data;
  };

  const stripBismillah = (text: string, numberInSurah: number): string => {
    if (surahNo !== 1 && numberInSurah === 1) {
      return text.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, "");
    }
    return text;
  };

  try {
    let data = await fetchEditions(
      "quran-uthmani,id.indonesian,en.transliteration"
    );
    let complete = data !== null;
    if (!data) {
      // Translation or transliteration edition failed: Arabic alone.
      data = await fetchEditions("quran-uthmani");
      complete = false;
    }
    if (!data) return [];

    // Match editions by identifier. Positional fallback only when the
    // response carries no edition metadata at all, so a missing edition
    // is never mislabeled as another one.
    const hasEditionMeta = data.data.some((entry) => entry.edition?.identifier);
    const byEdition = (identifier: string, fallbackIndex: number) =>
      data!.data.find((entry) => entry.edition?.identifier === identifier) ||
      (hasEditionMeta ? undefined : data!.data[fallbackIndex]);

    const arabic = byEdition("quran-uthmani", 0);
    if (!arabic || !arabic.ayahs) return [];
    const translation = complete ? byEdition("id.indonesian", 1) : undefined;
    const transliteration = complete
      ? byEdition("en.transliteration", 2)
      : undefined;

    const textByAyah = (
      edition: QuranApiResponse["data"][number] | undefined
    ): Map<number, string> =>
      new Map((edition?.ayahs || []).map((a) => [a.numberInSurah, a.text]));
    const translationByAyah = textByAyah(translation);
    const transliterationByAyah = textByAyah(transliteration);

    const result: HafalanVerse[] = arabic.ayahs.map((a) => ({
      text: stripBismillah(a.text, a.numberInSurah),
      number: a.numberInSurah,
      translation: translationByAyah.get(a.numberInSurah),
      transliteration: transliterationByAyah.get(a.numberInSurah),
    }));

    // Only cache when every edition arrived, so a partial response can
    // never poison the cache for later visits.
    if (complete && translation && transliteration) {
      versesMemoryCache[cacheKey] = result;
      timedDbSet(dbKey, result).catch((e) =>
        console.error("Cache save failed", e)
      );
    }

    return result;
  } catch (error) {
    console.error("Failed to fetch Quran verses", error);
    throw error;
  }
};
