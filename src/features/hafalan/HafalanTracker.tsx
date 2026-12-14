import React, { useCallback, useEffect, useRef, useState } from "react";
import { useHafalan } from "./hooks/useHafalan.ts";
import { audioService } from "../../services/audio.service.ts";
import { UserSelection } from "./components/UserSelection.tsx";
import { CreateUser } from "./components/CreateUser.tsx";
import { Dashboard } from "./components/Dashboard.tsx";
import { AddItem } from "./components/AddItem.tsx";
import { ReviewSession } from "./components/ReviewSession.tsx";
import { useToast } from "../../components/ui/Toast.tsx";
import { BADGES } from "./constants.ts";
import type {
  HafalanItem,
  HafalanSkillLevel,
  ReviewSubmissionDetail,
} from "../../types.ts";

const HafalanTracker: React.FC = () => {
  const {
    state,
    usersList,
    view,
    loading,
    loadError,
    retryLoad,
    activeSessionItem,
    isPracticeMode,
    sessionInitialAyah,
    sessionInitialShowPlayer,
    actions,
  } = useHafalan();

  const { showToast } = useToast();

  // Local State for UI Feedback
  const [earnedBadgesQueue, setEarnedBadgesQueue] = useState<string[]>([]);
  const badgeTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(
    () => () => {
      badgeTimersRef.current.forEach(clearTimeout);
      badgeTimersRef.current = [];
    },
    []
  );

  // Perayaan lencana tidak pernah bertabrakan dengan toast. Lencana
  // pertama cukup toast ringkas, bukan modal layar penuh untuk hal
  // kecil. Lencana lain tetap modal, tetapi dibuka setelah toast
  // selesai, bukan bersamaan.
  const scheduleBadges = useCallback(
    (badges: string[]) => {
      if (!badges.length) return;
      const firstStep = badges.filter((id) => id === "first_step");
      const rest = badges.filter((id) => id !== "first_step");
      const afterToastMs = 3200;
      if (firstStep.length) {
        const badge = BADGES.find((b) => b.id === "first_step");
        badgeTimersRef.current.push(
          setTimeout(() => {
            showToast(
              `Lencana baru: ${badge ? badge.name : "Langkah Pertama"}.`,
              "success"
            );
          }, afterToastMs)
        );
      }
      if (rest.length) {
        badgeTimersRef.current.push(
          setTimeout(
            () => setEarnedBadgesQueue(rest),
            firstStep.length ? afterToastMs + 3200 : afterToastMs
          )
        );
      }
    },
    [showToast]
  );

  // Root cause of the trapped session screen: switching screens inside
  // hafalan kept the page scroll position, so the session bar opened
  // underneath the sticky main header. Every view change starts at the
  // top of the page again.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  // Wrapper Handlers
  const handleCreateUser = (
    name: string,
    level: HafalanSkillLevel,
    target: number
  ) => {
    actions.createUser(name, level, target);
    // Nama panjang dipotong di toast. Toast ini juga menunggu modal
    // tutorial tutup, jadi tidak menimpa tutorial.
    const shortName =
      name.trim().length > 24 ? `${name.trim().slice(0, 24).trim()}…` : name.trim();
    showToast(`Profil ${shortName} berhasil dibuat.`, "success");
  };

  const handleStartReview = (item: HafalanItem) => {
    audioService.playClick();
    actions.startReview(item);
  };

  const handleStartPractice = (item: HafalanItem) => {
    audioService.playClick();
    actions.startPractice(item);
  };

  const handleSubmitReview = (
    result: "success" | "fail",
    detail?: ReviewSubmissionDetail
  ) => {
    const res = actions.submitReview(result, detail);
    if (!res) return;

    // The toast names every XP source, and the breakdown adds up to the
    // total shown first. No XP appears without its source.
    const receipt = res.xpBreakdown
      .map((entry) =>
        entry.xp > 0 ? `${entry.label}: +${entry.xp} XP` : entry.label
      )
      .join(". ");

    if (result === "success") {
      audioService.playSuccessMajor();
      showToast(`Murajaah lancar. +${res.xpGained} XP. ${receipt}`, "success");
    } else {
      audioService.playFail();
      showToast(
        `Tetap semangat, usaha Anda tetap dihitung. +${res.xpGained} XP. ${receipt}`,
        "info"
      );
    }

    scheduleBadges(res.badgesEarned);
  };

  if (loading)
    return (
      <div
        className="flex flex-col items-center py-16 text-teal-700 dark:text-teal-300"
        role="status"
      >
        <div className="animate-spin motion-reduce:animate-none rounded-full h-10 w-10 border-4 border-teal-100 dark:border-teal-900 border-b-teal-700 dark:border-b-teal-300 mb-4" />
        <p className="text-sm font-medium">Memuat data...</p>
      </div>
    );

  // A failed or corrupt load is shown honestly with a retry. It never
  // falls through to profile creation, which could overwrite the
  // profile index and orphan data that still exists.
  if (loadError && !state.profile)
    return (
      <div className="text-center p-6 bg-red-50 dark:bg-red-950/40 rounded-xl border border-red-200 dark:border-red-800 max-w-md mx-auto my-10">
        <h2 className="font-bold text-red-800 dark:text-red-200 text-lg mb-2">
          Data Hafalan Tidak Bisa Dimuat
        </h2>
        <p className="text-sm text-red-700 dark:text-red-300 mb-6">
          {loadError}
        </p>
        <button
          type="button"
          onClick={() => retryLoad()}
          className="min-h-11 px-6 bg-red-700 text-white rounded-lg font-bold hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
        >
          Coba Lagi
        </button>
      </div>
    );

  return (
    <>
      {view === "user_selection" && (
        <UserSelection
          users={usersList}
          onSelect={actions.selectUser}
          onDelete={actions.deleteUser}
          onRestoreDeletedUser={actions.restoreDeletedUser}
          onCreateClick={() => actions.setView("create_user")}
        />
      )}

      {view === "create_user" && (
        <CreateUser
          hasUsers={usersList.length > 0}
          onBack={() => actions.setView("user_selection")}
          onCreate={handleCreateUser}
        />
      )}

      {view === "dashboard" && state.profile && (
        <Dashboard
          state={state}
          onAddClick={() => actions.setView("add_new")}
          onStartReview={handleStartReview}
          onStartPractice={handleStartPractice}
          onUpdateProfile={actions.updateProfile}
          onLogout={actions.logout}
          earnedBadgesQueue={earnedBadgesQueue}
          onClearBadges={() => setEarnedBadgesQueue([])}
          onDeleteItem={actions.deleteItem}
          onUpdateItemRange={actions.updateItemRange}
          onMarkTutorialSeen={actions.markTutorialSeen}
          onDismissReminder={actions.dismissReminder}
        />
      )}

      {view === "add_new" && state.profile && (
        <AddItem
          state={state}
          onBack={() => actions.setView("dashboard")}
          onAddItem={actions.addItem}
          onBadgeEarned={scheduleBadges}
        />
      )}

      {view === "review_session" && activeSessionItem && state.profile && (
        <ReviewSession
          item={activeSessionItem}
          isPractice={isPracticeMode}
          profile={state.profile}
          onUpdateProfileFields={actions.updateProfileFields}
          onExit={actions.exitSession}
          onCompletePractice={actions.finishPractice}
          onSubmitReview={handleSubmitReview}
          initialAyah={sessionInitialAyah}
          initialShowPlayer={sessionInitialShowPlayer}
          onAyahChange={actions.reportSessionAyah}
          onPlayerVisibilityChange={actions.reportSessionPlayer}
        />
      )}
    </>
  );
};

export default HafalanTracker;
