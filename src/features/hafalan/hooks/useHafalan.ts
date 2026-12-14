import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import type {
    HafalanState,
    HafalanItem,
    HafalanProfile,
    HafalanSkillLevel,
    ReviewResultSummary,
    ReviewSubmissionDetail,
    XpBreakdownEntry,
} from '../../../types.ts';
import {
    loadUserData, saveUserData, createNewUser,
    checkBadges, checkGamificationSync, processItemReview, calculateLevel,
    recordReviewActivity, deleteHafalanItem, updateHafalanItemRange,
    restoreDeletedUser as serviceRestoreDeletedUser,
    saveActiveSession, loadActiveSession, clearActiveSession,
    saveLastUserId, loadLastUserId, clearLastUserId, normalizeProfileName,
} from '../logic/hafalan.service.ts';
import { BADGES, WEEKLY_CHALLENGE_TARGET } from '../constants.ts';
import { useUserList } from './useUserList.ts';

const INITIAL_STATE: HafalanState = {
    profile: null,
    items: [],
    gamification: {
        xp: 0, level: 1, currentStreak: 0, lastLoginDate: '', badges: [],
        weeklyChallengeProgress: 0, weeklyChallengeTarget: WEEKLY_CHALLENGE_TARGET,
    }
};

type HafalanView =
    | 'user_selection'
    | 'create_user'
    | 'dashboard'
    | 'add_new'
    | 'review_session';

const linesPerDayFor = (level: HafalanSkillLevel) =>
    level === 'beginner' ? 3 : level === 'intermediate' ? 10 : 20;

// Badge and weekly-target lines carry 0 XP on purpose: they state in the
// receipt that no XP came from them, so the total is fully explained.
const badgeBreakdownEntries = (badgeIds: string[]): XpBreakdownEntry[] =>
    badgeIds.map((id) => {
        const badge = BADGES.find((b) => b.id === id);
        return {
            label: `Lencana baru: ${badge ? badge.name : id} (tanpa XP tambahan)`,
            xp: 0,
        };
    });

export const useHafalan = () => {
    const { usersList, isLoading: isUserListLoading, loadError: userListError, refreshUsers, handleDeleteUser } = useUserList();
    const [actionError, setActionError] = useState<string | null>(null);

    const [state, setState] = useState<HafalanState>(INITIAL_STATE);
    const [view, setView] = useState<HafalanView>('user_selection');
    const [loading, setLoading] = useState(true);
    const [activeSessionItem, setActiveSessionItem] = useState<HafalanItem | null>(null);
    const [isPracticeMode, setIsPracticeMode] = useState(false);
    const [sessionInitialAyah, setSessionInitialAyah] = useState<number | undefined>(undefined);
    const [sessionInitialShowPlayer, setSessionInitialShowPlayer] = useState<boolean | undefined>(undefined);
    const [canRestoreDeletedUser, setCanRestoreDeletedUser] = useState(false);

    // Actions compute from the latest state synchronously (XP receipt,
    // badges) instead of relying on setState updater side effects.
    const stateRef = useRef(state);
    stateRef.current = state;
    const activeItemRef = useRef(activeSessionItem);
    activeItemRef.current = activeSessionItem;
    const viewRef = useRef(view);
    viewRef.current = view;
    const restoreAttemptedRef = useRef(false);

    // Saves run one after another in order. Without this, two quick
    // toggles (terjemahan lalu transliterasi) start two IndexedDB writes
    // that can finish out of order, and the older snapshot overwrites
    // the newer one. That is how a toggle could be off again after a
    // reload even though it was saved.
    const saveChainRef = useRef<Promise<void>>(Promise.resolve());
    const enqueueSave = useCallback((snapshot: HafalanState) => {
        saveChainRef.current = saveChainRef.current
            .then(() => saveUserData(snapshot))
            .catch(err => console.error("Failed to save data in background", err));
    }, []);

    // First load: if a review session was saved before a reload, return
    // straight to it. A saved session whose profile or item no longer
    // exists is discarded, never a trap. Without a saved session, the
    // profile picker (or profile creation) shows as before.
    useEffect(() => {
        if (isUserListLoading || restoreAttemptedRef.current) return;
        // A failed profile-list load shows the error with retry. It
        // must never fall through to profile creation, and the
        // restore attempt stays unspent so Coba Lagi can rerun it.
        if (userListError) {
            setLoading(false);
            return;
        }
        restoreAttemptedRef.current = true;

        const saved = loadActiveSession();
        if (!saved) {
            // Resume the last used profile straight into its
            // dashboard. The picker stays reachable from the
            // dashboard Profil button, and a last profile that no
            // longer exists falls back to the picker.
            const lastUserId = loadLastUserId();
            if (lastUserId && usersList.some((u) => u.id === lastUserId)) {
                (async () => {
                    try {
                        const userData = await loadUserData(lastUserId);
                        if (userData && userData.profile) {
                            setState({
                                ...userData,
                                gamification: checkGamificationSync(userData.gamification),
                            });
                            setView('dashboard');
                        } else {
                            clearLastUserId();
                            setView('user_selection');
                        }
                    } catch (e) {
                        setActionError(
                            e instanceof Error
                                ? e.message
                                : "Data hafalan tidak bisa dimuat. Data Anda tidak dihapus."
                        );
                        setView('user_selection');
                    } finally {
                        setLoading(false);
                    }
                })();
                return;
            }
            setView(usersList.length === 0 ? 'create_user' : 'user_selection');
            setLoading(false);
            return;
        }

        (async () => {
            try {
                const userData = await loadUserData(saved.userId);
                const item = userData?.items.find((i) => i.id === saved.itemId);
                if (userData && userData.profile && item) {
                    const synced: HafalanState = {
                        ...userData,
                        gamification: checkGamificationSync(userData.gamification),
                    };
                    setState(synced);
                    setActiveSessionItem(item);
                    setIsPracticeMode(saved.isPractice);
                    setSessionInitialAyah(saved.activeAyah);
                    setSessionInitialShowPlayer(saved.showPlayer);
                    setView('review_session');
                    saveLastUserId(saved.userId);
                } else {
                    clearActiveSession();
                    setView(usersList.length === 0 ? 'create_user' : 'user_selection');
                }
            } catch (e) {
                // Corrupt or unreadable saved data is reported, not
                // silently treated as a missing profile.
                setActionError(
                    e instanceof Error
                        ? e.message
                        : "Data hafalan tidak bisa dimuat. Data Anda tidak dihapus."
                );
                setView('user_selection');
            } finally {
                setLoading(false);
            }
        })();
    }, [isUserListLoading, userListError, usersList.length]);

    // After the first load, keep the view sensible when the profile list
    // empties out (last profile deleted) without overriding navigation.
    useEffect(() => {
        if (!restoreAttemptedRef.current || isUserListLoading) return;
        if (usersList.length === 0 && !stateRef.current.profile) {
            setView('create_user');
        }
    }, [usersList.length, isUserListLoading]);

    // Auto-save in order (see saveChainRef). This is the persistence
    // path for every state change below, including showTranslation and
    // showTransliteration from the review session.
    useEffect(() => {
        if (state.profile && view !== 'user_selection' && view !== 'create_user') {
            enqueueSave(state);
        }
    }, [state, view, enqueueSave]);

    // Last chance before the page goes away: queue one final save of the
    // newest state so a reload right after a toggle keeps the toggle.
    useEffect(() => {
        const flush = () => {
            const snapshot = stateRef.current;
            if (
                snapshot.profile &&
                viewRef.current !== 'user_selection' &&
                viewRef.current !== 'create_user'
            ) {
                enqueueSave(snapshot);
            }
        };
        window.addEventListener('pagehide', flush);
        return () => window.removeEventListener('pagehide', flush);
    }, [enqueueSave]);

    const actions = useMemo(() => {
        const beginSession = (item: HafalanItem, isPractice: boolean) => {
            setSessionInitialAyah(undefined);
            setSessionInitialShowPlayer(undefined);
            setActiveSessionItem(item);
            setIsPracticeMode(isPractice);
            setView('review_session');
            const userId = stateRef.current.profile?.userId;
            if (userId) {
                saveActiveSession({
                    userId,
                    itemId: item.id,
                    isPractice,
                    savedAt: new Date().toISOString(),
                });
                saveLastUserId(userId);
            }
        };

        const endSession = () => {
            clearActiveSession();
            setActiveSessionItem(null);
            setIsPracticeMode(false);
            setView('dashboard');
        };

        const updateProfileFields = (fields: Partial<HafalanProfile>) => {
            const prev = stateRef.current;
            if (!prev.profile) return;
            const { userId: _ignored, ...safeFields } = fields;
            // Batas nama hanya saat nama benar-benar diganti, supaya
            // nama lama yang panjang tidak terpotong oleh simpan lain.
            if (safeFields.name !== undefined && safeFields.name !== prev.profile.name) {
                safeFields.name = normalizeProfileName(safeFields.name) || prev.profile.name;
            }
            const profile: HafalanProfile = { ...prev.profile, ...safeFields };
            if (safeFields.skillLevel && safeFields.linesPerDay === undefined) {
                profile.linesPerDay = linesPerDayFor(safeFields.skillLevel);
            }
            setState({ ...prev, profile });
            if (safeFields.name && safeFields.name !== prev.profile.name) {
                // The summary list picks the new name up from the
                // auto-save; refresh so the picker shows it too.
                setTimeout(() => refreshUsers(), 300);
            }
        };

        return {
            selectUser: async (userId: string) => {
                setLoading(true);
                setActionError(null);
                try {
                const userData = await loadUserData(userId);
                if (userData) {
                    // Sync gamification (weekly rollover only; the
                    // streak never moves on login).
                    const updatedState: HafalanState = {
                        ...userData,
                        gamification: checkGamificationSync(userData.gamification),
                    };
                    setState(updatedState);
                    // Persist the sync in the background; the dashboard
                    // does not wait on a storage write to appear.
                    void saveUserData(updatedState).catch((err) =>
                        console.error("Failed to save synced data", err)
                    );
                    saveLastUserId(userId);
                    setView('dashboard');
                } else {
                    setActionError(
                        "Data Profil ini tidak ditemukan di penyimpanan browser. Data lain tidak dihapus."
                    );
                }
                } catch (e) {
                    setActionError(
                        e instanceof Error
                            ? e.message
                            : "Data hafalan tidak bisa dimuat. Data Anda tidak dihapus."
                    );
                } finally {
                    setLoading(false);
                }
            },
            createUser: async (name: string, level: HafalanSkillLevel, target: number) => {
                setLoading(true);
                setActionError(null);
                try {
                    const newUserState = await createNewUser(name, level, target);
                    setState(newUserState);
                    if (newUserState.profile) saveLastUserId(newUserState.profile.userId);
                    setView('dashboard');
                    // The dashboard must not wait on the profile-list
                    // refresh: a stalled storage read there used to
                    // leave "Memuat data..." up after the success
                    // toast. Refresh in the background instead.
                    void refreshUsers();
                    return newUserState;
                } catch (e) {
                    setActionError(
                        e instanceof Error
                            ? e.message
                            : "Profil tidak bisa dibuat. Coba lagi."
                    );
                    return null;
                } finally {
                    setLoading(false);
                }
            },
            updateProfile: async (updates: { name: string, skillLevel: HafalanSkillLevel, targetJuz: number, reminderEnabled?: boolean, reminderTime?: string }) => {
                const prev = stateRef.current;
                if (prev.profile) {
                    const name =
                        updates.name !== prev.profile.name
                            ? normalizeProfileName(updates.name) || prev.profile.name
                            : prev.profile.name;
                    setState({
                        ...prev,
                        profile: {
                            ...prev.profile,
                            ...updates,
                            name,
                            linesPerDay: linesPerDayFor(updates.skillLevel),
                        },
                    });
                    // Persistence runs through the auto-save effect,
                    // which also updates the name in the profile list.
                    if (updates.name !== prev.profile.name) {
                        setTimeout(() => refreshUsers(), 300);
                    }
                }
            },
            updateProfileFields,
            markTutorialSeen: () => updateProfileFields({ tutorialSeen: true }),
            dismissReminder: () =>
                updateProfileFields({ reminderDismissedAt: new Date().toISOString() }),
            deleteUser: async (userId: string) => {
                const deleted = await handleDeleteUser(userId);
                if (deleted) setCanRestoreDeletedUser(true);
                if (stateRef.current.profile?.userId === userId) {
                    setState(INITIAL_STATE);
                    setActiveSessionItem(null);
                    setIsPracticeMode(false);
                    setView('user_selection');
                }
                return deleted;
            },
            restoreDeletedUser: async () => {
                const restored = await serviceRestoreDeletedUser();
                if (restored) {
                    setCanRestoreDeletedUser(false);
                    await refreshUsers();
                }
                return restored;
            },
            logout: () => {
                clearActiveSession();
                clearLastUserId();
                setState(INITIAL_STATE);
                setActiveSessionItem(null);
                setIsPracticeMode(false);
                refreshUsers();
                setView('user_selection');
            },
            // Adding an item gives no XP (XP comes from its first
            // review), so the receipt is empty apart from any badge
            // line, which states it carries no XP. The return value is
            // the badge id array with the XP summary attached, so both
            // the current AddItem contract (string[]) and the summary
            // shape read correctly.
            addItem: (item: HafalanItem): ReviewResultSummary & string[] => {
                const prev = stateRef.current;
                const tempState: HafalanState = { ...prev, items: [...prev.items, item] };
                const badgesEarned = checkBadges(tempState);
                setState({
                    ...tempState,
                    gamification: {
                        ...prev.gamification,
                        badges: [...prev.gamification.badges, ...badgesEarned],
                    },
                });
                setView('dashboard');
                return Object.assign([...badgesEarned], {
                    xpGained: 0,
                    xpBreakdown: badgeBreakdownEntries(badgesEarned),
                    badgesEarned,
                });
            },
            deleteItem: (itemId: string): boolean => {
                const next = deleteHafalanItem(stateRef.current, itemId);
                if (!next) return false;
                setState(next);
                if (activeItemRef.current?.id === itemId) {
                    clearActiveSession();
                    setActiveSessionItem(null);
                    setIsPracticeMode(false);
                    setView('dashboard');
                }
                return true;
            },
            updateItemRange: (itemId: string, start: number, end: number): boolean => {
                const next = updateHafalanItemRange(stateRef.current, itemId, start, end);
                if (!next) return false;
                setState(next);
                if (activeItemRef.current?.id === itemId) {
                    const updated = next.items.find((i) => i.id === itemId) || null;
                    setActiveSessionItem(updated);
                }
                return true;
            },
            // Posisi ayat dan player disimpan sinkron ke localStorage,
            // jadi reload di tengah sesi kembali ke tempat yang sama.
            // Laporan dari sesi lama yang itemnya sudah berganti diabaikan.
            reportSessionAyah: (ayah: number) => {
                const saved = loadActiveSession();
                if (
                    saved &&
                    saved.itemId === activeItemRef.current?.id &&
                    saved.activeAyah !== ayah
                ) {
                    saveActiveSession({
                        ...saved,
                        activeAyah: ayah,
                        savedAt: new Date().toISOString(),
                    });
                }
            },
            reportSessionPlayer: (showPlayer: boolean) => {
                const saved = loadActiveSession();
                if (
                    saved &&
                    saved.itemId === activeItemRef.current?.id &&
                    saved.showPlayer !== showPlayer
                ) {
                    saveActiveSession({
                        ...saved,
                        showPlayer,
                        savedAt: new Date().toISOString(),
                    });
                }
            },
            startReview: (item: HafalanItem) => beginSession(item, false),
            startPractice: (item: HafalanItem) => beginSession(item, true),
            finishPractice: endSession,
            exitSession: endSession,
            submitReview: (
                result: 'success' | 'fail',
                detail?: ReviewSubmissionDetail
            ): ReviewResultSummary | null => {
                const prev = stateRef.current;
                const sessionItem = activeItemRef.current;
                if (!sessionItem) return null;
                // Judge the freshest copy of the item in state.
                const item = prev.items.find((i) => i.id === sessionItem.id) || sessionItem;

                const { updatedItem, xpGained, xpBreakdown } =
                    processItemReview(item, result, detail);
                const breakdown: XpBreakdownEntry[] = [...xpBreakdown];

                const newItems = prev.items.map(i => i.id === updatedItem.id ? updatedItem : i);
                const newXP = prev.gamification.xp + xpGained;
                const weeklyBefore = prev.gamification.weeklyChallengeProgress;
                const weeklyAfter = weeklyBefore + xpGained;
                const weeklyTarget = prev.gamification.weeklyChallengeTarget;
                if (weeklyBefore < weeklyTarget && weeklyAfter >= weeklyTarget) {
                    breakdown.push({
                        label: 'Target Tantangan Mingguan tercapai (tanpa hadiah XP tambahan)',
                        xp: 0,
                    });
                }

                // The streak moves here and only here: a real review.
                const gamification = recordReviewActivity(
                    {
                        ...prev.gamification,
                        xp: newXP,
                        level: calculateLevel(newXP),
                        weeklyChallengeProgress: weeklyAfter,
                    },
                    prev.items
                );

                const nextState: HafalanState = { ...prev, items: newItems, gamification };
                const badgesEarned = checkBadges(nextState);
                if (badgesEarned.length > 0) {
                    nextState.gamification = {
                        ...gamification,
                        badges: [...gamification.badges, ...badgesEarned],
                    };
                    breakdown.push(...badgeBreakdownEntries(badgesEarned));
                }

                setState(nextState);
                endSession();

                const total = breakdown.reduce((sum, entry) => sum + entry.xp, 0);
                return { xpGained: total, xpBreakdown: breakdown, badgesEarned };
            },
            setView,
            setState,
        };
    }, [refreshUsers, handleDeleteUser]);

    const retryLoad = useCallback(async () => {
        setActionError(null);
        restoreAttemptedRef.current = false;
        setLoading(true);
        await refreshUsers();
    }, [refreshUsers]);

    return {
        state,
        usersList,
        view,
        loading,
        loadError: userListError || actionError,
        retryLoad,
        activeSessionItem,
        isPracticeMode,
        sessionInitialAyah,
        sessionInitialShowPlayer,
        canRestoreDeletedUser,
        actions,
    };
};
