import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { motion } from "motion/react";
import { auth, getClientAuthHeaders, signInWithGoogle, signOutUser } from "./firebase.js";
import {
  clearLegacySharedStorage,
  clearLocalData,
  createOrUpdateCloudProfile,
  deleteSessionFromCloud,
  fetchUserExperimentsPage,
  hydrateCloudWorkspaceForUid,
  saveActiveExperimentToCloud,
  saveCompletedSessionToCloud,
  saveExperimentTemplateToCloud,
  saveScopedWorkspaceCache,
  subscribeToUserWorkspace,
  updateSessionNotesInCloud
} from "./services/persistence.js";
import {
  loadScopedWorkspaceCache,
  mergeUserSessionsDeduplicated
} from "./services/userIsolation.js";
import {
  checkApiHealth,
  generateExperimentScenario,
  registerAuthHeaderProvider,
  scenarioRetryQueue
} from "./services/apiClient.js";
import { CALIBRATION_SCENARIOS, SECRET_BLUEPRINTS } from "./data/experimentsSeed.js";
import {
  computeProgressSnapshot,
  computeUnlockedSecrets,
  createDefaultProfile,
  createZeroProgressState,
  deriveClassification,
  evaluateNewAchievements
} from "./utils/progression.js";
import { labAudio } from "./utils/sound.js";
import { deriveMusicalStage } from "./utils/soundtrackState.js";
import { useReducedMotion } from "./hooks/useReducedMotion.js";
import { useTabVisibility } from "./hooks/useTabVisibility.js";
import { useLenisScroll } from "./hooks/useLenisScroll.js";
import { useEveVisualState } from "./hooks/useEveVisualState.js";
import { EveSvgFallback } from "./visualizers/EveSvgFallback.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { FacilityShell } from "./components/TopNav.jsx";
import { LandingScreen } from "./components/LandingScreen.jsx";
import { OnboardingScreen } from "./components/OnboardingScreen.jsx";
import { ControlRoomScreen } from "./components/ControlRoomScreen.jsx";
import { ExperimentWorkspace } from "./components/ExperimentWorkspace.jsx";
import { DrVictorGravesGuide } from "./components/DrVictorGravesGuide.jsx";

const CategoriesScreen = lazy(() =>
  import("./components/CategoriesScreen.jsx").then((m) => ({ default: m.CategoriesScreen }))
);
const ArchiveScreen = lazy(() =>
  import("./components/ArchiveScreen.jsx").then((m) => ({ default: m.ArchiveScreen }))
);
const ClassificationsScreen = lazy(() =>
  import("./components/ClassificationsScreen.jsx").then((m) => ({ default: m.ClassificationsScreen }))
);
const SettingsScreen = lazy(() =>
  import("./components/SettingsScreen.jsx").then((m) => ({ default: m.SettingsScreen }))
);
const FacilityCanvas = lazy(() => import("./scenes/FacilityCanvas.jsx"));

const INITIAL_TELEMETRY = {
  busy: false,
  hasError: false,
  secondsRemaining: 60,
  isTyping: false
};

function getInitialGuestState(isAutostart) {
  clearLegacySharedStorage();
  const cached = loadScopedWorkspaceCache("guest");
  const guestProfile = isAutostart && !cached.profile.onboarded
    ? { ...cached.profile, onboarded: true }
    : cached.profile;
  return {
    ...cached,
    profile: guestProfile
  };
}

function App() {
  const isAutostart =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("autostart") === "1";

  const initialGuest = useMemo(() => getInitialGuestState(isAutostart), [isAutostart]);

  const [profile, setProfile] = useState(initialGuest.profile);
  const [_progress, setProgress] = useState(initialGuest.progress);
  const [sessions, setSessions] = useState(initialGuest.sessions);
  const [conversations, setConversations] = useState(initialGuest.conversations);
  const [achievementRecords, setAchievementRecords] = useState(initialGuest.achievementRecords);
  const [resumedExperiment, setResumedExperiment] = useState(initialGuest.activeExperiment);

  const [screen, setScreen] = useState(isAutostart ? "control-room" : "landing");
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [hydratingAccount, setHydratingAccount] = useState(false);
  const [syncNotice, setSyncNotice] = useState(null);
  const [experimentsCursor, setExperimentsCursor] = useState(null);
  const [hasMoreExperiments, setHasMoreExperiments] = useState(false);
  const [loadingMoreExperiments, setLoadingMoreExperiments] = useState(false);

  const [aiConfigured, setAiConfigured] = useState(null);
  const [activeScenario, setActiveScenario] = useState(null);
  const [loadingScenario, setLoadingScenario] = useState(false);
  const [scenarioError, setScenarioError] = useState(null);
  const [pendingLaunch, setPendingLaunch] = useState(null);
  const [activeStage, setActiveStage] = useState(1);
  const [requestedStage, setRequestedStage] = useState(null);
  const [workspaceTelemetry, setWorkspaceTelemetry] = useState(INITIAL_TELEMETRY);
  const [completionBanner, setCompletionBanner] = useState(null);
  const [comicIntroOpen, setComicIntroOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const params = new URLSearchParams(window.location.search);
      return !isAutostart && params.get("skipComic") !== "1";
    } catch {
      return false;
    }
  });
  const [leavingCue, setLeavingCue] = useState(false);
  const [manualTourNonce, setManualTourNonce] = useState(0);

  const authEpochRef = useRef(0);
  const activeUidRef = useRef(null);
  const unsubscribeCloudRef = useRef(null);
  const initialAuthSettledRef = useRef(false);
  const screenRef = useRef(screen);
  const profileRef = useRef(profile);
  const sessionsRef = useRef(sessions);
  const conversationsRef = useRef(conversations);
  const achievementRecordsRef = useRef(achievementRecords);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);
  useEffect(() => {
    achievementRecordsRef.current = achievementRecords;
  }, [achievementRecords]);

  const reducedMotion = useReducedMotion();
  const tabHidden = useTabVisibility();
  useLenisScroll(!reducedMotion, screen);

  const { state: eveState, profile: eveProfile } = useEveVisualState({
    screen,
    stage: activeStage,
    loadingScenario,
    busy: workspaceTelemetry.busy,
    hasError: Boolean(scenarioError) || workspaceTelemetry.hasError,
    timedDecisions: profile.timedDecisions,
    secondsRemaining: workspaceTelemetry.secondsRemaining,
    isTyping: workspaceTelemetry.isTyping,
    soundEnabled: profile.soundEnabled
  });

  const handleWorkspaceTelemetry = useCallback((next) => {
    setWorkspaceTelemetry(next);
  }, []);

  const cleanupCloudSubscription = useCallback(() => {
    if (unsubscribeCloudRef.current) {
      try {
        unsubscribeCloudRef.current();
      } catch {
      }
      unsubscribeCloudRef.current = null;
    }
  }, []);

  const resetTransientExperimentState = useCallback(() => {
    scenarioRetryQueue.clearPending();
    setActiveScenario(null);
    setPendingLaunch(null);
    setLoadingScenario(false);
    setScenarioError(null);
    setActiveStage(1);
    setRequestedStage(null);
    setCompletionBanner(null);
    setWorkspaceTelemetry(INITIAL_TELEMETRY);
  }, []);

  const resetToGuestWorkspace = useCallback(
    ({ navigateToLanding = false } = {}) => {
      labAudio.setUserScope(null);
      const guest = getInitialGuestState(isAutostart);
      setProfile(guest.profile);
      setProgress(guest.progress);
      setSessions(guest.sessions);
      setConversations(guest.conversations);
      setAchievementRecords(guest.achievementRecords);
      setResumedExperiment(guest.activeExperiment);
      setExperimentsCursor(null);
      setHasMoreExperiments(false);
      setLoadingMoreExperiments(false);
      resetTransientExperimentState();
      if (navigateToLanding && !isAutostart) {
        setScreen("landing");
      }
    },
    [isAutostart, resetTransientExperimentState]
  );

  const isScopeCurrent = useCallback((opEpoch, opUid) => {
    return authEpochRef.current === opEpoch && activeUidRef.current === opUid;
  }, []);

  useEffect(() => {
    labAudio.setEnabled(profile.soundEnabled);
  }, [profile.soundEnabled]);

  useEffect(() => {
    labAudio.armAutoplayUnlock();
    const handleUnload = () => labAudio.dispose();
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      labAudio.dispose();
    };
  }, []);

  const musicalStage = useMemo(
    () =>
      deriveMusicalStage({
        screen,
        stage: activeStage,
        isSecret: activeScenario?.isSecret,
        loadingScenario
      }),
    [screen, activeStage, activeScenario?.isSecret, loadingScenario]
  );

  useEffect(() => {
    labAudio.setMusicalStage(musicalStage);
  }, [musicalStage]);

  useEffect(() => {
    labAudio.setDialogueDucked(eveState === "SPEAKING" || workspaceTelemetry.isTyping);
  }, [eveState, workspaceTelemetry.isTyping]);

  useEffect(() => {
    registerAuthHeaderProvider(getClientAuthHeaders);
    checkApiHealth()
      .then((res) => setAiConfigured(res.aiConfigured))
      .catch(() => setAiConfigured(false));
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      authEpochRef.current += 1;
      const opEpoch = authEpochRef.current;

      cleanupCloudSubscription();
      resetTransientExperimentState();
      setSyncNotice(null);
      setAuthUser(user);

      // Signed out -> clear cloud listeners and isolate strictly to local guest scope.
      if (!user) {
        const hadSettledBefore = initialAuthSettledRef.current;
        activeUidRef.current = null;
        setHydratingAccount(false);
        resetToGuestWorkspace({ navigateToLanding: hadSettledBefore });
        initialAuthSettledRef.current = true;
        setAuthReady(true);
        return;
      }

      // Signed in but unverified email -> refuse to cross-pollinate guest cache or write Firestore.
      if (!user.emailVerified) {
        activeUidRef.current = null;
        labAudio.setUserScope(user.uid);
        const isolatedProfile = createDefaultProfile(user.uid);
        setProfile(isolatedProfile);
        setProgress(createZeroProgressState(user.uid));
        setSessions([]);
        setConversations([]);
        setAchievementRecords([]);
        setResumedExperiment(null);
        setHydratingAccount(false);
        setSyncNotice(
          "Email verification is required for cloud sync. Your workspace is isolated locally until verified."
        );
        initialAuthSettledRef.current = true;
        setAuthReady(true);
        return;
      }

      const uid = user.uid;
      activeUidRef.current = uid;
      labAudio.setUserScope(uid);
      clearLegacySharedStorage();

      // Immediately clear previous user's React state before hydrating from Firestore.
      setProfile(createDefaultProfile(uid));
      setProgress(createZeroProgressState(uid));
      setSessions([]);
      setConversations([]);
      setAchievementRecords([]);
      setResumedExperiment(null);
      setHydratingAccount(true);

      const isCurrent = () => authEpochRef.current === opEpoch && activeUidRef.current === uid;

      try {
        const hydrated = await hydrateCloudWorkspaceForUid(uid, isCurrent);
        if (!hydrated || !isCurrent()) return;

        setProfile(hydrated.profile);
        setProgress(hydrated.progress);
        setSessions(hydrated.sessions);
        setExperimentsCursor(hydrated.experimentsCursor ?? null);
        setHasMoreExperiments(Boolean(hydrated.hasMoreExperiments));
        setConversations(hydrated.conversations);
        setAchievementRecords(hydrated.achievementRecords);
        setResumedExperiment(hydrated.activeExperiment || null);

        if (screenRef.current === "onboarding" && !hydrated.isNewUser) {
          setScreen("control-room");
        }

        unsubscribeCloudRef.current = subscribeToUserWorkspace(uid, {
          isCurrent,
          onProfile: (cloudProfile) => {
            if (!isCurrent()) return;
            const mergedProfile = { ...cloudProfile, ownerId: uid, onboarded: true };
            setProfile(mergedProfile);
            saveScopedWorkspaceCache(uid, { profile: mergedProfile });
          },
          onProgress: (cloudProgress) => {
            if (!isCurrent()) return;
            setProgress(cloudProgress);
            setResumedExperiment((prev) => cloudProgress.activeExperiment || prev || null);
            saveScopedWorkspaceCache(uid, {
              progress: cloudProgress,
              activeExperiment: cloudProgress.activeExperiment || null
            });
          },
          onError: (err) => {
            if (!isCurrent()) return;
            console.error("Realtime workspace listener error:", err);
            setSyncNotice("Cloud listener paused due to network or permissions. Changes remain safe locally.");
          }
        });
      } catch (err) {
        if (!isCurrent()) return;
        console.error("Cloud account hydration error:", err);
        const scopedFallback = loadScopedWorkspaceCache(uid);
        setProfile(scopedFallback.profile);
        setProgress(scopedFallback.progress);
        setSessions(scopedFallback.sessions);
        setConversations(scopedFallback.conversations);
        setAchievementRecords(scopedFallback.achievementRecords);
        setResumedExperiment(scopedFallback.activeExperiment);
        setSyncNotice(
          "Unable to reach cloud archive right now. Operating inside this account's isolated local cache."
        );
      } finally {
        if (authEpochRef.current === opEpoch) {
          setHydratingAccount(false);
          initialAuthSettledRef.current = true;
          setAuthReady(true);
        }
      }
    });

    return () => {
      authEpochRef.current += 1;
      cleanupCloudSubscription();
      unsubAuth();
    };
  }, [cleanupCloudSubscription, resetToGuestWorkspace, resetTransientExperimentState]);

  const existingCategoriesSet = useMemo(
    () => new Set(sessions.map((s) => s.category)),
    [sessions]
  );

  const historySummary = useMemo(
    () =>
      sessions.slice(0, 6).map(
        (s) =>
          `${s.category} (${s.experimentTitle}): chose "${
            s.decisions[s.decisions.length - 1]?.choiceLabel || "N/A"
          }"${s.revised ? " after revising" : ""}; reasoning: "${s.reasoning.slice(0, 120)}"`
      ),
    [sessions]
  );

  const updateProfileState = async (next, cloudMode = "preferences") => {
    const opEpoch = authEpochRef.current;
    const opUid = activeUidRef.current;
    const scope = opUid || "guest";
    const scopedProfile = { ...next, ownerId: opUid || next.ownerId || "guest" };

    setProfile(scopedProfile);
    const nextProgress = computeProgressSnapshot({
      uid: scope,
      profile: scopedProfile,
      sessions: sessionsRef.current,
      activeExperiment: resumedExperiment,
      createdAt: scopedProfile.createdAt
    });
    setProgress(nextProgress);
    saveScopedWorkspaceCache(scope, {
      profile: scopedProfile,
      progress: nextProgress
    });

    if (opUid && authUser?.emailVerified) {
      try {
        await createOrUpdateCloudProfile(opUid, scopedProfile, cloudMode, nextProgress);
      } catch (err) {
        if (isScopeCurrent(opEpoch, opUid)) {
          console.error("Cloud profile sync error:", err);
          setSyncNotice("Preferences updated locally; cloud sync will retry on next write.");
        }
      }
    }
  };

  const handleToggleSound = () => {
    const nextEnabled = !profile.soundEnabled;
    labAudio.setEnabled(nextEnabled);
    if (nextEnabled) {
      labAudio.playBootActivation();
    }
    void updateProfileState(
      {
        ...profile,
        soundEnabled: nextEnabled,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      "preferences"
    );
  };

  const handleBeginFromLanding = () => {
    labAudio.playClick();
    if (profile.onboarded) {
      setScreen("control-room");
    } else {
      setScreen("onboarding");
    }
  };

  const launchCategory = async (category) => {
    const opEpoch = authEpochRef.current;
    const opUid = activeUidRef.current;
    const scope = opUid || "guest";

    labAudio.playClick();
    setPendingLaunch({ type: "category", category });
    setScreen("experiment");
    setActiveStage(1);
    setLoadingScenario(true);
    setScenarioError(null);
    setActiveScenario(null);
    setResumedExperiment(null);
    saveScopedWorkspaceCache(scope, { activeExperiment: null });
    if (opUid && authUser?.emailVerified) {
      void saveActiveExperimentToCloud(opUid, null).catch(() => {});
    }

    try {
      const generated = await generateExperimentScenario({
        category,
        intensity: profileRef.current.intensity,
        subjectId: profileRef.current.subjectId,
        historySummary
      });
      if (!isScopeCurrent(opEpoch, opUid)) return;
      setActiveScenario(generated);
      if (opUid && authUser?.emailVerified) {
        void saveExperimentTemplateToCloud(opUid, generated).catch(() => {});
      }
    } catch (err) {
      if (!isScopeCurrent(opEpoch, opUid)) return;
      setScenarioError(
        err instanceof Error ? err.message : "Unable to generate scenario from E.V.E."
      );
    } finally {
      if (isScopeCurrent(opEpoch, opUid)) {
        setLoadingScenario(false);
      }
    }
  };

  const launchSecret = async (secret) => {
    const opEpoch = authEpochRef.current;
    const opUid = activeUidRef.current;
    const scope = opUid || "guest";
    const bp = SECRET_BLUEPRINTS[secret.secretId];

    labAudio.playClick();
    setPendingLaunch({ type: "secret", secret });
    setScreen("experiment");
    setActiveStage(1);
    setLoadingScenario(true);
    setScenarioError(null);
    setActiveScenario(null);
    setResumedExperiment(null);
    saveScopedWorkspaceCache(scope, { activeExperiment: null });
    if (opUid && authUser?.emailVerified) {
      void saveActiveExperimentToCloud(opUid, null).catch(() => {});
    }

    try {
      const generated = await generateExperimentScenario({
        category: "SECRET",
        intensity: "extreme",
        subjectId: profileRef.current.subjectId,
        historySummary,
        secretId: secret.secretId,
        secretTitle: bp?.title || secret.title,
        secretPremise: bp?.premise || secret.description
      });
      if (!isScopeCurrent(opEpoch, opUid)) return;
      setActiveScenario({
        ...generated,
        isSecret: true,
        secretNumber: secret.secretNumber
      });
      if (opUid && authUser?.emailVerified) {
        void saveExperimentTemplateToCloud(opUid, generated).catch(() => {});
      }
    } catch (err) {
      if (!isScopeCurrent(opEpoch, opUid)) return;
      setScenarioError(
        err instanceof Error ? err.message : "Unable to initialize secret protocol."
      );
    } finally {
      if (isScopeCurrent(opEpoch, opUid)) {
        setLoadingScenario(false);
      }
    }
  };

  const handleUseCalibrationScenario = () => {
    setScenarioError(null);
    if (pendingLaunch?.type === "secret") {
      const bp = SECRET_BLUEPRINTS[pendingLaunch.secret.secretId];
      const base = CALIBRATION_SCENARIOS["THE UNKNOWN"];
      setActiveScenario({
        ...base,
        experimentId: `cal-${pendingLaunch.secret.secretId.toLowerCase()}`,
        title: `${pendingLaunch.secret.code}: ${pendingLaunch.secret.title}`,
        category: "SECRET",
        difficulty: "CRITICAL",
        scenario: bp?.premise || pendingLaunch.secret.description,
        objective: bp?.objective || base.objective,
        isSecret: true,
        secretNumber: pendingLaunch.secret.secretNumber,
        sourceMode: "calibration"
      });
      return;
    }
    const cat =
      pendingLaunch?.type === "category"
        ? pendingLaunch.category
        : profile.preferredCategories[0] || "MORALITY";
    setActiveScenario({
      ...CALIBRATION_SCENARIOS[cat],
      experimentId: `cal-${cat.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}`,
      sourceMode: "calibration"
    });
  };

  const handleDraftChange = useCallback(
    (draft) => {
      const opEpoch = authEpochRef.current;
      const opUid = activeUidRef.current;
      const scope = opUid || "guest";
      if (!isScopeCurrent(opEpoch, opUid)) return;

      const scopedDraft = draft ? { ...draft, ownerId: scope } : null;
      setResumedExperiment(scopedDraft);
      saveScopedWorkspaceCache(scope, { activeExperiment: scopedDraft });

      if (opUid && authUser?.emailVerified) {
        void saveActiveExperimentToCloud(opUid, scopedDraft).catch(() => {});
      }
    },
    [authUser?.emailVerified, isScopeCurrent]
  );

  const handleResumeSavedExperiment = () => {
    if (!resumedExperiment?.scenario) return;
    labAudio.playClick();
    setPendingLaunch(null);
    setScenarioError(null);
    setLoadingScenario(false);
    setActiveScenario(resumedExperiment.scenario);
    setActiveStage(resumedExperiment.stage || 1);
    setScreen("experiment");
  };

  const handleDiscardSavedExperiment = () => {
    const scope = activeUidRef.current || "guest";
    setResumedExperiment(null);
    saveScopedWorkspaceCache(scope, { activeExperiment: null });
    if (activeUidRef.current && authUser?.emailVerified) {
      void saveActiveExperimentToCloud(activeUidRef.current, null).catch(() => {});
    }
  };

  const handleFinishSession = async (session) => {
    const opEpoch = authEpochRef.current;
    const opUid = activeUidRef.current;
    const scope = opUid || "guest";
    if (!isScopeCurrent(opEpoch, opUid)) return;

    const currentProfile = profileRef.current;
    const currentSessions = sessionsRef.current;
    const ownedSession = {
      ...session,
      ownerId: scope,
      userId: scope
    };

    const nextSessions = [ownedSession, ...currentSessions];
    const nextCompletedCount = currentProfile.completedCount + 1;
    const nextAchievements = evaluateNewAchievements(
      currentProfile.achievements,
      ownedSession,
      currentSessions,
      currentProfile.timedDecisions
    );
    const newlyEarnedIds = nextAchievements.filter(
      (id) => !currentProfile.achievements.includes(id)
    );
    const nextExp = currentProfile.exp + ownedSession.expEarned;
    const nextClass = deriveClassification(nextExp);
    const nextSecrets = computeUnlockedSecrets(nextCompletedCount);

    const updatedProfile = {
      ...currentProfile,
      ownerId: scope,
      exp: nextExp,
      classification: nextClass,
      completedCount: nextCompletedCount,
      achievements: nextAchievements,
      unlockedSecrets: nextSecrets,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };

    const nextProgress = computeProgressSnapshot({
      uid: scope,
      profile: updatedProfile,
      sessions: nextSessions,
      activeExperiment: null,
      createdAt: updatedProfile.createdAt
    });

    const newConversation =
      Array.isArray(ownedSession.interrogation) && ownedSession.interrogation.length > 0
        ? {
            ownerId: scope,
            conversationId: `conv_${ownedSession.sessionId}`,
            experimentId: ownedSession.experimentId,
            sessionId: ownedSession.sessionId,
            experimentTitle: ownedSession.experimentTitle,
            messages: ownedSession.interrogation,
            turnCount: ownedSession.interrogation.length,
            createdAt: ownedSession.createdAt,
            updatedAt: ownedSession.updatedAt
          }
        : null;

    const nextConversations = newConversation
      ? [newConversation, ...conversationsRef.current]
      : conversationsRef.current;

    const newAchEntries = newlyEarnedIds.map((id) => ({
      ownerId: scope,
      achievementId: id,
      title: id,
      expBonus: 0,
      experimentId: ownedSession.experimentId,
      unlockedAt: ownedSession.updatedAt
    }));
    const nextAchRecords =
      newAchEntries.length > 0
        ? [...achievementRecordsRef.current, ...newAchEntries]
        : achievementRecordsRef.current;

    setSessions(nextSessions);
    setProfile(updatedProfile);
    setProgress(nextProgress);
    setConversations(nextConversations);
    setAchievementRecords(nextAchRecords);
    setResumedExperiment(null);

    saveScopedWorkspaceCache(scope, {
      profile: updatedProfile,
      progress: nextProgress,
      sessions: nextSessions,
      conversations: nextConversations,
      achievementRecords: nextAchRecords,
      activeExperiment: null
    });

    let cloudSyncFailed = false;
    if (opUid && authUser?.emailVerified) {
      try {
        await saveCompletedSessionToCloud(
          opUid,
          ownedSession,
          updatedProfile,
          nextSessions,
          newlyEarnedIds
        );
      } catch (err) {
        console.error("Failed to archive session in Firestore:", err);
        cloudSyncFailed = true;
      }
    }

    if (!isScopeCurrent(opEpoch, opUid)) return;

    setActiveScenario(null);
    setPendingLaunch(null);
    setActiveStage(1);
    setWorkspaceTelemetry(INITIAL_TELEMETRY);
    setCompletionBanner(
      `Trial archived (+${ownedSession.expEarned} EXP${
        newlyEarnedIds.length > 0 ? ` \xB7 ${newlyEarnedIds.length} achievement unlocked` : ""
      })${cloudSyncFailed ? " \xB7 Saved locally (cloud sync pending)" : "."}`
    );
    setScreen("control-room");
  };

  const handleUpdateNotes = async (sessionId, notes) => {
    const opEpoch = authEpochRef.current;
    const opUid = activeUidRef.current;
    const scope = opUid || "guest";
    if (!isScopeCurrent(opEpoch, opUid)) return;

    const updatedSessions = sessionsRef.current.map((s) =>
      s.sessionId === sessionId
        ? { ...s, personalNotes: notes, updatedAt: (/* @__PURE__ */ new Date()).toISOString() }
        : s
    );
    setSessions(updatedSessions);

    const currentProfile = profileRef.current;
    let archivistProfile = null;
    if (!currentProfile.achievements.includes("archivist") && notes.trim().length > 0) {
      archivistProfile = {
        ...currentProfile,
        ownerId: scope,
        achievements: [...currentProfile.achievements, "archivist"],
        exp: currentProfile.exp + 15,
        classification: deriveClassification(currentProfile.exp + 15),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      setProfile(archivistProfile);
    }

    const nextProgress = computeProgressSnapshot({
      uid: scope,
      profile: archivistProfile || currentProfile,
      sessions: updatedSessions,
      activeExperiment: resumedExperiment
    });
    setProgress(nextProgress);

    saveScopedWorkspaceCache(scope, {
      profile: archivistProfile || currentProfile,
      progress: nextProgress,
      sessions: updatedSessions
    });

    if (opUid && authUser?.emailVerified) {
      try {
        await updateSessionNotesInCloud(
          opUid,
          sessionId,
          notes,
          archivistProfile,
          updatedSessions
        );
      } catch (err) {
        if (isScopeCurrent(opEpoch, opUid)) {
          console.error("Failed to update notes in Firestore:", err);
          setSyncNotice("Notes saved locally, but cloud sync failed.");
          throw new Error("Notes saved locally, but cloud synchronization failed.");
        }
      }
    }
  };

  const handleLoadMoreExperiments = async () => {
    const opEpoch = authEpochRef.current;
    const opUid = activeUidRef.current;
    if (!opUid || !authUser?.emailVerified || !hasMoreExperiments || loadingMoreExperiments) return;
    setLoadingMoreExperiments(true);
    try {
      const page = await fetchUserExperimentsPage(opUid, {
        pageSize: 12,
        cursor: experimentsCursor
      });
      if (!isScopeCurrent(opEpoch, opUid)) return;
      const nextMerged = mergeUserSessionsDeduplicated(opUid, sessionsRef.current, page.items);
      setSessions(nextMerged);
      setExperimentsCursor(page.cursor ?? null);
      setHasMoreExperiments(Boolean(page.hasMore));
      saveScopedWorkspaceCache(opUid, { sessions: nextMerged });
    } catch (err) {
      if (isScopeCurrent(opEpoch, opUid)) {
        console.error("Failed to load older archive records:", err);
        setSyncNotice("Unable to load older cloud archive pages right now.");
      }
    } finally {
      if (isScopeCurrent(opEpoch, opUid)) {
        setLoadingMoreExperiments(false);
      }
    }
  };

  const handleDeleteSession = async (sessionId) => {
    const opEpoch = authEpochRef.current;
    const opUid = activeUidRef.current;
    const scope = opUid || "guest";
    if (!isScopeCurrent(opEpoch, opUid)) return;

    const updatedSessions = sessionsRef.current.filter((s) => s.sessionId !== sessionId);
    const updatedConversations = conversationsRef.current.filter((c) => c.sessionId !== sessionId);
    const nextProgress = computeProgressSnapshot({
      uid: scope,
      profile: profileRef.current,
      sessions: updatedSessions,
      activeExperiment: resumedExperiment
    });

    setSessions(updatedSessions);
    setConversations(updatedConversations);
    setProgress(nextProgress);
    saveScopedWorkspaceCache(scope, {
      sessions: updatedSessions,
      conversations: updatedConversations,
      progress: nextProgress
    });

    if (opUid && authUser?.emailVerified) {
      try {
        await deleteSessionFromCloud(opUid, sessionId, profileRef.current, updatedSessions);
      } catch (err) {
        if (isScopeCurrent(opEpoch, opUid)) {
          console.error("Failed to delete session in Firestore:", err);
          setSyncNotice("Entry removed locally, but cloud deletion failed. Please retry.");
        }
      }
    }
  };

  const handleQuickStart = () => {
    const cat =
      profile.preferredCategories[
        sessions.length % Math.max(1, profile.preferredCategories.length)
      ] || "MORALITY";
    void launchCategory(cat);
  };

  const showShell = screen !== "landing" && screen !== "onboarding";
  const authGateActive = !authReady || hydratingAccount;

  const screenContent = authGateActive ? (
    <div className="min-h-[70vh] flex items-center justify-center px-6">
      <div className="glass-panel border border-[#54C8FF]/40 rounded-lg px-8 py-6 max-w-md w-full text-center space-y-3">
        <div className="font-mono text-xs uppercase tracking-[0.25em] text-[#54C8FF]">
          FACILITY V-9 // ACCOUNT ISOLATION LOCK
        </div>
        <div className="text-base font-bold text-[#F2F4F5]">
          {hydratingAccount ? "Synchronizing Subject Dossier..." : "Verifying Observation Session..."}
        </div>
        <p className="text-xs text-[#89939D] leading-relaxed">
          Loading strictly scoped records for the active authenticated identity.
        </p>
      </div>
    </div>
  ) : (
    <>
      {syncNotice && showShell && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-4">
          <div className="glass-panel border border-[#FFB547]/50 rounded-lg px-3.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#FFB547]">
            <span className="min-w-0 flex-1 leading-relaxed">{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="min-h-[40px] px-2.5 text-[#C6CED6] hover:text-[#F2F4F5] shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {resumedExperiment?.scenario && !activeScenario && screen === "control-room" && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-4">
          <div className="glass-panel border border-[#54C8FF]/50 rounded-lg px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[#54C8FF] font-bold uppercase">
                Unfinished Protocol Detected · Stage 0{resumedExperiment.stage || 1}
              </div>
              <div className="text-[#DEE3EA] truncate">{resumedExperiment.scenario.title}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResumeSavedExperiment}
                className="min-h-[44px] flex-1 sm:flex-none px-3.5 py-2 bg-[#54C8FF] text-[#04141D] font-bold uppercase rounded-sm hover:bg-[#7bd6ff]"
              >
                Resume Protocol
              </button>
              <button
                type="button"
                onClick={handleDiscardSavedExperiment}
                className="min-h-[44px] px-3 py-2 border border-[#27323F] text-[#C6CED6] uppercase rounded-sm hover:border-[#FF5555] hover:text-[#FF8A8A]"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {completionBanner && showShell && (
        <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-4">
          <div className="glass-panel border border-[#B5FF55]/50 rounded-lg px-3.5 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#B5FF55]">
            <span className="min-w-0 flex-1 leading-relaxed">{completionBanner}</span>
            <button
              type="button"
              onClick={() => setCompletionBanner(null)}
              className="min-h-[40px] px-2.5 text-[#C6CED6] hover:text-[#F2F4F5] shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <motion.div
        key={screen}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.18 }}
      >
        {screen === "landing" && (
          <LandingScreen
            soundEnabled={profile.soundEnabled}
            eveState={eveState}
            eveStatusLabel={eveProfile.label}
            reducedMotion={reducedMotion}
            onToggleSound={handleToggleSound}
            onBeginExperiment={handleBeginFromLanding}
            onExploreArchive={() => {
              labAudio.playClick();
              setScreen("archive");
            }}
            onComicVisibilityChange={setComicIntroOpen}
            completedCount={sessions.length}
          />
        )}

        {screen === "onboarding" && (
          <OnboardingScreen
            profile={profile}
            userEmail={authUser?.email ?? null}
            onSignInGoogle={async () => {
              await signInWithGoogle();
            }}
            onComplete={async (updated) => {
              labAudio.playBootActivation();
              await updateProfileState(updated, "preferences");
              setScreen("control-room");
            }}
            onBack={() => setScreen("landing")}
          />
        )}

        {screen === "control-room" && (
          <ControlRoomScreen
            profile={profile}
            sessions={sessions}
            aiConfigured={aiConfigured}
            eveState={eveState}
            eveStatusLabel={eveProfile.label}
            reducedMotion={reducedMotion}
            onToggleSound={handleToggleSound}
            onStartCategory={launchCategory}
            onStartSecret={launchSecret}
            onNavigate={setScreen}
          />
        )}

        {screen === "experiment" && (
          <ExperimentWorkspace
            profile={profile}
            existingCategoriesCount={existingCategoriesSet}
            scenario={activeScenario}
            restoredDraft={resumedExperiment}
            loadingScenario={loadingScenario}
            scenarioError={scenarioError}
            requestedStage={requestedStage}
            eveState={eveState}
            reducedMotion={reducedMotion}
            onStageChange={(st) => {
              setActiveStage(st);
              setRequestedStage(null);
            }}
            onTelemetryChange={handleWorkspaceTelemetry}
            onDraftChange={handleDraftChange}
            onRetryScenario={() => {
              if (pendingLaunch?.type === "secret") {
                void launchSecret(pendingLaunch.secret);
              } else {
                const cat = pendingLaunch?.type === "category" ? pendingLaunch.category : "MORALITY";
                void launchCategory(cat);
              }
            }}
            onUseCalibrationScenario={handleUseCalibrationScenario}
            onSignInGoogle={
              authUser?.emailVerified
                ? null
                : async () => {
                    await signInWithGoogle();
                  }
            }
            onCancel={() => {
              handleDiscardSavedExperiment();
              setActiveScenario(null);
              setPendingLaunch(null);
              setActiveStage(1);
              setWorkspaceTelemetry(INITIAL_TELEMETRY);
              setLeavingCue(true);
              setScreen("control-room");
            }}
            onFinishSession={handleFinishSession}
            playClick={() => labAudio.playClick()}
            playAlert={() => labAudio.playAlertShift()}
            playReport={() => labAudio.playReportComplete()}
          />
        )}

        <Suspense
          fallback={
            <div className="min-h-[45vh] flex items-center justify-center px-4">
              <div className="font-mono text-xs uppercase tracking-widest text-[#54C8FF]">
                SYNCHRONIZING FACILITY MODULE...
              </div>
            </div>
          }
        >
          {screen === "categories" && (
            <CategoriesScreen
              profile={profile}
              reducedMotion={reducedMotion}
              onStartCategory={launchCategory}
              onStartSecret={launchSecret}
            />
          )}

          {screen === "archive" && (
            <ArchiveScreen
              sessions={sessions}
              hasMore={hasMoreExperiments}
              loadingMore={loadingMoreExperiments}
              onLoadMore={handleLoadMoreExperiments}
              onUpdateNotes={handleUpdateNotes}
              onDeleteSession={handleDeleteSession}
              onStartFirst={handleQuickStart}
            />
          )}

          {screen === "classifications" && (
            <ClassificationsScreen profile={profile} onStartSecret={launchSecret} />
          )}

          {screen === "settings" && (
            <SettingsScreen
              profile={profile}
              userEmail={authUser?.email ?? null}
              aiConfigured={aiConfigured}
              onSaveProfile={async (updated) => {
                await updateProfileState(updated, "preferences");
              }}
              onSignInGoogle={async () => {
                await signInWithGoogle();
              }}
              onSignOut={async () => {
                const signedOutUid = activeUidRef.current;
                authEpochRef.current += 1;
                cleanupCloudSubscription();
                activeUidRef.current = null;
                if (signedOutUid) {
                  clearLocalData(signedOutUid);
                }
                resetToGuestWorkspace({ navigateToLanding: true });
                await signOutUser();
              }}
              onReplayTutorial={() => {
                void updateProfileState(
                  {
                    ...profileRef.current,
                    gravesHidden: false,
                    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
                  },
                  "preferences"
                );
                setLeavingCue(false);
                setScreen("control-room");
                setManualTourNonce((n) => n + 1);
              }}
              onResetLocal={() => {
                const scope = activeUidRef.current || "guest";
                clearLocalData(scope);
                const fresh = {
                  ...createDefaultProfile(scope),
                  ownerId: scope,
                  onboarded: true
                };
                const zeroProg = createZeroProgressState(scope);
                setProfile(fresh);
                setProgress(zeroProg);
                setSessions([]);
                setConversations([]);
                setAchievementRecords([]);
                setResumedExperiment(null);
                saveScopedWorkspaceCache(scope, {
                  profile: fresh,
                  progress: zeroProg,
                  sessions: [],
                  conversations: [],
                  achievementRecords: [],
                  activeExperiment: null
                });
              }}
            />
          )}
        </Suspense>
      </motion.div>
    </>
  );

  return (
    <div className="relative min-h-screen bg-[#080A0D] text-[#F2F4F5]">
      <ErrorBoundary fallback={<EveSvgFallback eveState={eveState} mode="fullscreen" />}>
        <Suspense fallback={<EveSvgFallback eveState={eveState} mode="fullscreen" />}>
          <FacilityCanvas
            screen={screen}
            stage={activeStage}
            eveState={eveState}
            reducedMotion={reducedMotion}
            tabHidden={tabHidden}
          />
        </Suspense>
      </ErrorBoundary>

      {showShell ? (
        <FacilityShell
          activeScreen={screen}
          activeStage={activeStage}
          profile={profile}
          aiConfigured={aiConfigured}
          eveState={eveState}
          eveStatusLabel={eveProfile.label}
          hasActiveExperiment={Boolean(activeScenario)}
          onNavigate={(next) => {
            setCompletionBanner(null);
            setLeavingCue(false);
            setScreen(next);
          }}
          onJumpToStage={(st) => setRequestedStage(st)}
          onQuickStart={handleQuickStart}
          onToggleSound={handleToggleSound}
          onAbortExperiment={() => {
            handleDiscardSavedExperiment();
            setActiveScenario(null);
            setPendingLaunch(null);
            setActiveStage(1);
            setWorkspaceTelemetry(INITIAL_TELEMETRY);
            setLeavingCue(true);
            setScreen("control-room");
          }}
        >
          {screenContent}
        </FacilityShell>
      ) : (
        <div className="relative z-10 min-h-screen">{screenContent}</div>
      )}

      {!authGateActive && (
        <DrVictorGravesGuide
          screen={screen}
          activeStage={activeStage}
          hasScenario={Boolean(activeScenario)}
          loadingScenario={loadingScenario}
          busy={workspaceTelemetry.busy}
          timedDecisions={profile.timedDecisions}
          soundEnabled={profile.soundEnabled}
          reducedMotion={reducedMotion}
          tutorialCompleted={Boolean(profile.tutorialCompleted)}
          gravesHidden={Boolean(profile.gravesHidden)}
          comicIntroOpen={screen === "landing" && comicIntroOpen}
          leavingCue={leavingCue}
          manualTourNonce={manualTourNonce}
          onDismissLeavingCue={() => setLeavingCue(false)}
          onCompleteTour={() => {
            void updateProfileState(
              {
                ...profileRef.current,
                tutorialCompleted: true,
                updatedAt: (/* @__PURE__ */ new Date()).toISOString()
              },
              "preferences"
            );
          }}
        />
      )}
    </div>
  );
}

export { App as default };

