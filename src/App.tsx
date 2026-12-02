import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { motion } from 'motion/react';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  clearLocalData,
  createOrUpdateCloudProfile,
  deleteSessionFromCloud,
  fetchUserProfileFromCloud,
  fetchUserSessionsFromCloud,
  loadLocalProfile,
  loadLocalSessions,
  saveCompletedSessionToCloud,
  saveExperimentTemplateToCloud,
  saveLocalProfile,
  saveLocalSessions,
  updateSessionNotesInCloud,
} from './services/persistence';
import { checkApiHealth, generateExperimentScenario } from './services/apiClient';
import { CALIBRATION_SCENARIOS, SECRET_BLUEPRINTS } from './data/experimentsSeed';
import type {
  AppScreen,
  ExperimentScenario,
  ExperimentSession,
  SecretExperimentDef,
  StandardCategory,
  SubjectProfile,
} from './types/experiment';
import {
  computeUnlockedSecrets,
  createDefaultProfile,
  deriveClassification,
  evaluateNewAchievements,
} from './utils/progression';
import { labAudio } from './utils/sound';
import { deriveMusicalStage } from './utils/soundtrackState';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useTabVisibility } from './hooks/useTabVisibility';
import { useLenisScroll } from './hooks/useLenisScroll';
import { useEveVisualState } from './hooks/useEveVisualState';
import { EveSvgFallback } from './visualizers/EveSvgFallback';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FacilityShell } from './components/TopNav';
import { LandingScreen } from './components/LandingScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { ControlRoomScreen } from './components/ControlRoomScreen';
import { CategoriesScreen } from './components/CategoriesScreen';
import { ExperimentWorkspace, type WorkspaceStage } from './components/ExperimentWorkspace';
import { ArchiveScreen } from './components/ArchiveScreen';
import { ClassificationsScreen } from './components/ClassificationsScreen';
import { SettingsScreen } from './components/SettingsScreen';

const FacilityCanvas = lazy(() => import('./scenes/FacilityCanvas'));

export interface WorkspaceVisualTelemetry {
  busy: boolean;
  hasError: boolean;
  secondsRemaining: number;
  isTyping: boolean;
}

export default function App() {
  const isAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [profile, setProfile] = useState<SubjectProfile>(() => {
    const local = loadLocalProfile();
    if (isAutostart && !local.onboarded) {
      return { ...local, onboarded: true };
    }
    return local;
  });

  const [sessions, setSessions] = useState<ExperimentSession[]>(() => loadLocalSessions());
  const [screen, setScreen] = useState<AppScreen>(isAutostart ? 'control-room' : 'landing');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);

  // Active experiment generation state
  const [activeScenario, setActiveScenario] = useState<ExperimentScenario | null>(null);
  const [loadingScenario, setLoadingScenario] = useState(false);
  const [scenarioError, setScenarioError] = useState<string | null>(null);
  const [pendingLaunch, setPendingLaunch] = useState<
    | { type: 'category'; category: StandardCategory }
    | { type: 'secret'; secret: SecretExperimentDef }
    | null
  >(null);

  const [activeStage, setActiveStage] = useState<WorkspaceStage>(1);
  const [requestedStage, setRequestedStage] = useState<WorkspaceStage | null>(null);
  const [workspaceTelemetry, setWorkspaceTelemetry] = useState<WorkspaceVisualTelemetry>({
    busy: false,
    hasError: false,
    secondsRemaining: 60,
    isTyping: false,
  });

  const [completionBanner, setCompletionBanner] = useState<string | null>(null);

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
    soundEnabled: profile.soundEnabled,
  });

  const handleWorkspaceTelemetry = useCallback((next: WorkspaceVisualTelemetry) => {
    setWorkspaceTelemetry(next);
  }, []);

  // Sync SFX audio state
  useEffect(() => {
    labAudio.setEnabled(profile.soundEnabled);
  }, [profile.soundEnabled]);

  // Arm autoplay unlock & cleanup when leaving the app
  useEffect(() => {
    labAudio.armAutoplayUnlock();
    const handleUnload = () => labAudio.dispose();
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      labAudio.dispose();
    };
  }, []);

  // Sync adaptive 4-stage soundtrack progression
  const musicalStage = useMemo(
    () =>
      deriveMusicalStage({
        screen,
        stage: activeStage,
        isSecret: activeScenario?.isSecret,
        loadingScenario,
      }),
    [screen, activeStage, activeScenario?.isSecret, loadingScenario],
  );

  useEffect(() => {
    labAudio.setMusicalStage(musicalStage);
  }, [musicalStage]);

  // Automatically duck background soundtrack during E.V.E. speech / typing bursts
  useEffect(() => {
    labAudio.setDialogueDucked(eveState === 'SPEAKING' || workspaceTelemetry.isTyping);
  }, [eveState, workspaceTelemetry.isTyping]);

  // Check backend Gemini availability
  useEffect(() => {
    checkApiHealth()
      .then((res) => setAiConfigured(res.aiConfigured))
      .catch(() => setAiConfigured(false));
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user && user.emailVerified) {
        try {
          const localProfile = loadLocalProfile();
          const localSessions = loadLocalSessions();

          let activeProfile = await fetchUserProfileFromCloud(user.uid);
          if (!activeProfile) {
            activeProfile = {
              ...localProfile,
              ownerId: user.uid,
              onboarded: true,
              updatedAt: new Date().toISOString(),
            };
            await createOrUpdateCloudProfile(user.uid, activeProfile, 'create');
          }

          const cloudSessions = await fetchUserSessionsFromCloud(user.uid);
          const cloudIds = new Set(cloudSessions.map((s) => s.sessionId));
          const unsyncedLocal = localSessions.filter((s) => !cloudIds.has(s.sessionId));

          if (unsyncedLocal.length > 0) {
            for (const localSess of unsyncedLocal) {
              try {
                await saveCompletedSessionToCloud(user.uid, localSess);
              } catch (syncErr) {
                console.error('Failed to sync local session:', syncErr);
              }
            }
          }

          const mergedSessions = [...unsyncedLocal, ...cloudSessions].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          );

          if (mergedSessions.length > activeProfile.completedCount) {
            const addedExp = unsyncedLocal.reduce((acc, s) => acc + (s.expEarned || 0), 0);
            const nextExp = activeProfile.exp + addedExp;
            const nextCompleted = mergedSessions.length;
            activeProfile = {
              ...activeProfile,
              exp: nextExp,
              classification: deriveClassification(nextExp),
              completedCount: nextCompleted,
              unlockedSecrets: computeUnlockedSecrets(nextCompleted),
              updatedAt: new Date().toISOString(),
            };
            await createOrUpdateCloudProfile(user.uid, activeProfile, 'progression');
          }

          setProfile(activeProfile);
          saveLocalProfile(activeProfile);
          setSessions(mergedSessions);
          saveLocalSessions(mergedSessions);
        } catch (err) {
          console.error('Cloud sync error:', err);
        }
      }
    });
    return () => unsub();
  }, []);

  const existingCategoriesSet = useMemo(
    () => new Set<string>(sessions.map((s) => s.category)),
    [sessions],
  );

  const historySummary = useMemo(
    () =>
      sessions.slice(0, 6).map(
        (s) =>
          `${s.category} (${s.experimentTitle}): chose "${
            s.decisions[s.decisions.length - 1]?.choiceLabel || 'N/A'
          }"${s.revised ? ' after revising' : ''}; reasoning: "${s.reasoning.slice(0, 120)}"`,
      ),
    [sessions],
  );

  const updateProfileState = async (
    next: SubjectProfile,
    cloudMode: 'preferences' | 'progression' = 'preferences',
  ) => {
    setProfile(next);
    saveLocalProfile(next);
    if (authUser && authUser.emailVerified) {
      try {
        await createOrUpdateCloudProfile(authUser.uid, next, cloudMode);
      } catch (err) {
        console.error('Cloud profile sync error:', err);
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
      { ...profile, soundEnabled: nextEnabled, updatedAt: new Date().toISOString() },
      'preferences',
    );
  };

  const handleBeginFromLanding = () => {
    labAudio.playClick();
    if (profile.onboarded) {
      setScreen('control-room');
    } else {
      setScreen('onboarding');
    }
  };

  const launchCategory = async (category: StandardCategory) => {
    labAudio.playClick();
    setPendingLaunch({ type: 'category', category });
    setScreen('experiment');
    setActiveStage(1);
    setLoadingScenario(true);
    setScenarioError(null);
    setActiveScenario(null);

    try {
      const generated = await generateExperimentScenario({
        category,
        intensity: profile.intensity,
        subjectId: profile.subjectId,
        historySummary,
      });
      setActiveScenario(generated);
      if (authUser && authUser.emailVerified) {
        void saveExperimentTemplateToCloud(authUser.uid, generated);
      }
    } catch (err) {
      setScenarioError(
        err instanceof Error ? err.message : 'Unable to generate scenario from E.V.E.',
      );
    } finally {
      setLoadingScenario(false);
    }
  };

  const launchSecret = async (secret: SecretExperimentDef) => {
    labAudio.playClick();
    const bp = SECRET_BLUEPRINTS[secret.secretId];
    setPendingLaunch({ type: 'secret', secret });
    setScreen('experiment');
    setActiveStage(1);
    setLoadingScenario(true);
    setScenarioError(null);
    setActiveScenario(null);

    try {
      const generated = await generateExperimentScenario({
        category: 'SECRET',
        intensity: 'extreme',
        subjectId: profile.subjectId,
        historySummary,
        secretId: secret.secretId,
        secretTitle: bp?.title || secret.title,
        secretPremise: bp?.premise || secret.description,
      });
      setActiveScenario({
        ...generated,
        isSecret: true,
        secretNumber: secret.secretNumber,
      });
      if (authUser && authUser.emailVerified) {
        void saveExperimentTemplateToCloud(authUser.uid, generated);
      }
    } catch (err) {
      setScenarioError(
        err instanceof Error ? err.message : 'Unable to initialize secret protocol.',
      );
    } finally {
      setLoadingScenario(false);
    }
  };

  const handleUseCalibrationScenario = () => {
    setScenarioError(null);
    if (pendingLaunch?.type === 'secret') {
      const bp = SECRET_BLUEPRINTS[pendingLaunch.secret.secretId];
      const base = CALIBRATION_SCENARIOS['THE UNKNOWN'];
      setActiveScenario({
        ...base,
        experimentId: `cal-${pendingLaunch.secret.secretId.toLowerCase()}`,
        title: `${pendingLaunch.secret.code}: ${pendingLaunch.secret.title}`,
        category: 'SECRET',
        difficulty: 'CRITICAL',
        scenario: bp?.premise || pendingLaunch.secret.description,
        objective: bp?.objective || base.objective,
        isSecret: true,
        secretNumber: pendingLaunch.secret.secretNumber,
        sourceMode: 'calibration',
      });
      return;
    }

    const cat =
      pendingLaunch?.type === 'category'
        ? pendingLaunch.category
        : profile.preferredCategories[0] || 'MORALITY';
    setActiveScenario({
      ...CALIBRATION_SCENARIOS[cat],
      experimentId: `cal-${cat.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
      sourceMode: 'calibration',
    });
  };

  const handleFinishSession = async (session: ExperimentSession) => {
    const nextSessions = [session, ...sessions];
    setSessions(nextSessions);
    saveLocalSessions(nextSessions);

    const nextCompletedCount = profile.completedCount + 1;
    const nextAchievements = evaluateNewAchievements(
      profile.achievements,
      session,
      sessions,
      profile.timedDecisions,
    );
    const newlyEarnedCount = nextAchievements.length - profile.achievements.length;
    const nextExp = profile.exp + session.expEarned;
    const nextClass = deriveClassification(nextExp);
    const nextSecrets = computeUnlockedSecrets(nextCompletedCount);

    const updatedProfile: SubjectProfile = {
      ...profile,
      exp: nextExp,
      classification: nextClass,
      completedCount: nextCompletedCount,
      achievements: nextAchievements,
      unlockedSecrets: nextSecrets,
      updatedAt: new Date().toISOString(),
    };

    let cloudSyncFailed = false;
    if (authUser && authUser.emailVerified) {
      try {
        await saveCompletedSessionToCloud(authUser.uid, session);
      } catch (err) {
        console.error('Failed to archive session in Firestore:', err);
        cloudSyncFailed = true;
      }
    }
    await updateProfileState(updatedProfile, 'progression');

    setActiveScenario(null);
    setPendingLaunch(null);
    setActiveStage(1);
    setWorkspaceTelemetry({ busy: false, hasError: false, secondsRemaining: 60, isTyping: false });
    setCompletionBanner(
      `Trial archived (+${session.expEarned} EXP${
        newlyEarnedCount > 0 ? ` · ${newlyEarnedCount} achievement unlocked` : ''
      })${cloudSyncFailed ? ' · Saved locally (cloud sync pending)' : '.'}`,
    );
    setScreen('control-room');
  };

  const handleUpdateNotes = async (sessionId: string, notes: string) => {
    const updated = sessions.map((s) =>
      s.sessionId === sessionId ? { ...s, personalNotes: notes, updatedAt: new Date().toISOString() } : s,
    );
    setSessions(updated);
    saveLocalSessions(updated);

    if (!profile.achievements.includes('archivist') && notes.trim().length > 0) {
      await updateProfileState(
        {
          ...profile,
          achievements: [...profile.achievements, 'archivist'],
          exp: profile.exp + 15,
          classification: deriveClassification(profile.exp + 15),
          updatedAt: new Date().toISOString(),
        },
        'progression',
      );
    }

    if (authUser && authUser.emailVerified) {
      try {
        await updateSessionNotesInCloud(sessionId, notes);
      } catch (err) {
        console.error('Failed to update notes in Firestore:', err);
      }
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    const updated = sessions.filter((s) => s.sessionId !== sessionId);
    setSessions(updated);
    saveLocalSessions(updated);
    if (authUser && authUser.emailVerified) {
      try {
        await deleteSessionFromCloud(sessionId);
      } catch (err) {
        console.error('Failed to delete session in Firestore:', err);
      }
    }
  };

  const handleQuickStart = () => {
    const cat =
      profile.preferredCategories[sessions.length % Math.max(1, profile.preferredCategories.length)] ||
      'MORALITY';
    void launchCategory(cat);
  };

  const showShell = screen !== 'landing' && screen !== 'onboarding';

  const screenContent = (
    <>
      {completionBanner && showShell && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div className="glass-panel border border-[#B5FF55]/50 rounded-lg px-4 py-2.5 flex items-center justify-between gap-4 text-xs font-mono text-[#B5FF55]">
            <span>{completionBanner}</span>
            <button
              type="button"
              onClick={() => setCompletionBanner(null)}
              className="text-[#89939D] hover:text-[#F2F4F5]"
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
        {screen === 'landing' && (
          <LandingScreen
            soundEnabled={profile.soundEnabled}
            eveState={eveState}
            eveStatusLabel={eveProfile.label}
            reducedMotion={reducedMotion}
            onToggleSound={handleToggleSound}
            onBeginExperiment={handleBeginFromLanding}
            onExploreArchive={() => {
              labAudio.playClick();
              setScreen('archive');
            }}
            completedCount={sessions.length}
          />
        )}

        {screen === 'onboarding' && (
          <OnboardingScreen
            profile={profile}
            userEmail={authUser?.email ?? null}
            onSignInGoogle={async () => {
              await signInWithGoogle();
            }}
            onComplete={async (updated) => {
              labAudio.playBootActivation();
              await updateProfileState(updated, 'preferences');
              setScreen('control-room');
            }}
            onBack={() => setScreen('landing')}
          />
        )}

        {screen === 'control-room' && (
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

        {screen === 'categories' && (
          <CategoriesScreen
            profile={profile}
            reducedMotion={reducedMotion}
            onStartCategory={launchCategory}
            onStartSecret={launchSecret}
          />
        )}

        {screen === 'experiment' && (
          <ExperimentWorkspace
            profile={profile}
            existingCategoriesCount={existingCategoriesSet}
            scenario={activeScenario}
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
            onRetryScenario={() => {
              if (pendingLaunch?.type === 'secret') {
                void launchSecret(pendingLaunch.secret);
              } else {
                const cat =
                  pendingLaunch?.type === 'category' ? pendingLaunch.category : 'MORALITY';
                void launchCategory(cat);
              }
            }}
            onUseCalibrationScenario={handleUseCalibrationScenario}
            onCancel={() => {
              setActiveScenario(null);
              setPendingLaunch(null);
              setActiveStage(1);
              setWorkspaceTelemetry({
                busy: false,
                hasError: false,
                secondsRemaining: 60,
                isTyping: false,
              });
              setScreen('control-room');
            }}
            onFinishSession={handleFinishSession}
            playClick={() => labAudio.playClick()}
            playAlert={() => labAudio.playAlertShift()}
            playReport={() => labAudio.playReportComplete()}
          />
        )}

        {screen === 'archive' && (
          <ArchiveScreen
            sessions={sessions}
            onUpdateNotes={handleUpdateNotes}
            onDeleteSession={handleDeleteSession}
            onStartFirst={handleQuickStart}
          />
        )}

        {screen === 'classifications' && (
          <ClassificationsScreen profile={profile} onStartSecret={launchSecret} />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            profile={profile}
            userEmail={authUser?.email ?? null}
            aiConfigured={aiConfigured}
            onSaveProfile={async (updated) => {
              await updateProfileState(updated, 'preferences');
            }}
            onSignInGoogle={async () => {
              await signInWithGoogle();
            }}
            onSignOut={async () => {
              await signOutUser();
              const fresh = loadLocalProfile();
              setProfile(fresh);
              setSessions(loadLocalSessions());
            }}
            onResetLocal={() => {
              clearLocalData();
              const fresh = createDefaultProfile(authUser?.uid || 'local-subject');
              setProfile({ ...fresh, onboarded: true });
              setSessions([]);
              saveLocalProfile({ ...fresh, onboarded: true });
            }}
          />
        )}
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
            setScreen(next);
          }}
          onJumpToStage={(st) => setRequestedStage(st)}
          onQuickStart={handleQuickStart}
          onToggleSound={handleToggleSound}
          onAbortExperiment={() => {
            setActiveScenario(null);
            setPendingLaunch(null);
            setActiveStage(1);
            setWorkspaceTelemetry({
              busy: false,
              hasError: false,
              secondsRemaining: 60,
              isTyping: false,
            });
            setScreen('control-room');
          }}
        >
          {screenContent}
        </FacilityShell>
      ) : (
        <div className="relative z-10 min-h-screen">{screenContent}</div>
      )}
    </div>
  );
}
