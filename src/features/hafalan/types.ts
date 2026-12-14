export type HafalanSkillLevel = "beginner" | "intermediate" | "advanced";

export type HideTextMode = "full" | "blur" | "first-letter" | "hidden";

export interface UserSummary {
  id: string;
  name: string;
  level: number;
  lastLogin: string;
  avatarColor: string;
}

export interface HafalanProfile {
  userId: string;
  name: string;
  skillLevel: HafalanSkillLevel;
  targetJuz: number; // e.g., 30 (Juz 30) or 1 (Juz 1)
  linesPerDay: number; // Capacity
  hideTextMode?: HideTextMode;
  tutorialSeen?: boolean;
  reminderDismissedAt?: string; // ISO timestamp of the last "Nanti Saja"
  reminderEnabled?: boolean;
  reminderTime?: string; // "HH:MM"
  audioSpeed?: number;
  audioRepeat?: 1 | 3 | 5 | "continuous";
  showTranslation?: boolean;
  showTransliteration?: boolean;
}

export interface HafalanItem {
  id: string;
  surahNo: number;
  surahName: string;
  startAyah: number;
  endAyah: number;
  stage: number; // 0 = New, 1 = 1d, 2 = 3d, 3 = 7d, 4 = 14d, 5 = 30d (Mutqin)
  // Tanggal lokal pengguna YYYY-MM-DD, bukan UTC dan bukan timestamp.
  nextReviewDate: string;
  lastReviewedDate?: string; // Tanggal lokal YYYY-MM-DD
  createdAt: string; // Tanggal lokal YYYY-MM-DD untuk kuota harian
  easeFactor: number; // Simplified multiplier
  errorCount: number;
  ayahResults?: Record<number, "success" | "fail">;
  revealedAyahs?: number[];
}

export interface GamificationState {
  xp: number;
  level: number;
  currentStreak: number;
  lastLoginDate: string;
  // ISO Date YYYY-MM-DD of the last real review. The streak only moves
  // because of reviews, never because of profile creation or login.
  // Optional so profiles saved before this field existed still load;
  // their last review day is then derived from the items.
  lastReviewDate?: string; // Tanggal lokal YYYY-MM-DD
  weekStartDate?: string; // Tanggal lokal YYYY-MM-DD, Senin minggu ini
  badges: string[]; // IDs of earned badges
  weeklyChallengeProgress: number; // Current Weekly XP Accumulation
  weeklyChallengeTarget: number;
}

export interface HafalanState {
  profile: HafalanProfile | null;
  items: HafalanItem[];
  gamification: GamificationState;
}

// One verse as shown in a review session. Translation and transliteration
// are optional: the Arabic text must still arrive when those editions fail.
export interface HafalanVerse {
  text: string;
  number: number;
  translation?: string;
  transliteration?: string;
}

// One line of the XP receipt. Every XP change must appear here, and the
// entries must add up to the reported xpGained total.
export interface XpBreakdownEntry {
  label: string;
  xp: number;
}

export interface ReviewResultSummary {
  xpGained: number;
  xpBreakdown: XpBreakdownEntry[];
  badgesEarned: string[];
}

// Detail a review session may attach to its verdict: per-ayah results and
// which ayahs were revealed before judging. All fields optional.
export interface ReviewSubmissionDetail {
  ayahResults?: Record<number, "success" | "fail">;
  revealedAyahs?: number[];
}

// The active review session, persisted so a reload returns to the same
// place instead of the profile picker.
export interface SavedHafalanSession {
  userId: string;
  itemId: string;
  isPractice: boolean;
  activeAyah?: number;
  showPlayer?: boolean;
  savedAt: string; // ISO timestamp
}
