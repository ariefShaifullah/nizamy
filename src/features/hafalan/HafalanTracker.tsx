import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHafalan } from "./hooks/useHafalan.ts";
import { audioService } from "../../services/audio.service.ts";
import { UserSelection } from "./components/UserSelection.tsx";
import { CreateUser } from "./components/CreateUser.tsx";
import { Dashboard } from "./components/Dashboard.tsx";
import { AddItem } from "./components/AddItem.tsx";
import { ReviewSession } from "./components/ReviewSession.tsx";
import { useToast } from "../../components/ui/Toast.tsx";
import { getDailyLoad, getMaxAyatByLevel } from "./logic/hafalan.service.ts";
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

  // Remaining daily quota in ayahs of load: the daily capacity for the
  // profile level minus the load of items created today. Never negative.
  const remainingQuota = useMemo(() => {
    if (!state.profile) return 0;
    const dailyCapacity = getMaxAyatByLevel(state.profile.skillLevel);
    return Math.max(0, dailyCapacity - getDailyLoad(state.items));
  }, [state.profile, state.items]);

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
      <div className="text-center py-12 text-teal-700 dark:text-teal-300">
        Memuat data...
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
          remainingQuota={remainingQuota}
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
