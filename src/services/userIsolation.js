import {
  computeProgressSnapshot,
  createDefaultProfile,
  createZeroProgressState,
  deriveClassification,
  deriveLevel
} from "../utils/progression.js";

const LEGACY_SHARED_KEYS = [
  "the_human_experiment_profile_v1",
  "the_human_experiment_sessions_v1",
  "the_human_experiment_audio_v1"
];

function normalizeUidScope(uid) {
  if (typeof uid !== "string") return "guest";
  const cleaned = uid.trim().replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
  return cleaned || "guest";
}

function getUserStorageKeys(uid) {
  const scope = normalizeUidScope(uid);
  return {
    scope,
    profile: `humanExperiment_profile_${scope}`,
    progress: `humanExperiment_progress_${scope}`,
    history: `humanExperiment_history_${scope}`,
    conversations: `humanExperiment_conversations_${scope}`,
    achievements: `humanExperiment_achievements_${scope}`,
    active: `humanExperiment_active_${scope}`
  };
}

function getBrowserStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

function clearLegacySharedStorage(explicitStorage) {
  const storage = getBrowserStorage(explicitStorage);
  if (!storage) return;
  for (const legacyKey of LEGACY_SHARED_KEYS) {
    try {
      storage.removeItem(legacyKey);
    } catch {
    }
  }
}

function clearUserStorage(uid, explicitStorage) {
  const storage = getBrowserStorage(explicitStorage);
  if (!storage) return;
  const keys = getUserStorageKeys(uid);
  const targets = [
    keys.profile,
    keys.progress,
    keys.history,
    keys.conversations,
    keys.achievements,
    keys.active
  ];
  for (const key of targets) {
    try {
      storage.removeItem(key);
    } catch {
    }
  }
}

function readScopedJson(key, expectedScope, explicitStorage, fallback = null) {
  const storage = getBrowserStorage(explicitStorage);
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const recordOwner = parsed.ownerId || parsed.userId;
      if (recordOwner && expectedScope && recordOwner !== expectedScope) {
        return fallback;
      }
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function writeScopedJson(key, value, explicitStorage) {
  const storage = getBrowserStorage(explicitStorage);
  if (!storage) return;
  try {
    if (value === null || value === undefined) {
      storage.removeItem(key);
    } else {
      storage.setItem(key, JSON.stringify(value));
    }
  } catch {
  }
}

function loadScopedWorkspaceCache(uid, explicitStorage) {
  clearLegacySharedStorage(explicitStorage);
  const keys = getUserStorageKeys(uid);
  const expectedOwner = keys.scope;
  const defaultProfile = createDefaultProfile(expectedOwner);
  const storedProfile = readScopedJson(keys.profile, expectedOwner, explicitStorage, null);
  const profile = storedProfile && typeof storedProfile === "object"
    ? { ...defaultProfile, ...storedProfile, ownerId: expectedOwner }
    : defaultProfile;

  const rawHistory = readScopedJson(keys.history, expectedOwner, explicitStorage, []);
  const sessions = Array.isArray(rawHistory)
    ? rawHistory.filter((s) => {
        if (!s || typeof s !== "object") return false;
        const owner = s.ownerId || s.userId;
        return !owner || owner === expectedOwner;
      })
    : [];

  const storedProgress = readScopedJson(keys.progress, expectedOwner, explicitStorage, null);
  const progress = storedProgress && typeof storedProgress === "object"
    ? { ...createZeroProgressState(expectedOwner), ...storedProgress, ownerId: expectedOwner }
    : computeProgressSnapshot({ uid: expectedOwner, profile, sessions });

  const rawConversations = readScopedJson(keys.conversations, expectedOwner, explicitStorage, []);
  const conversations = Array.isArray(rawConversations)
    ? rawConversations.filter((c) => !c?.ownerId || c.ownerId === expectedOwner)
    : [];

  const rawAchievements = readScopedJson(keys.achievements, expectedOwner, explicitStorage, []);
  const achievementRecords = Array.isArray(rawAchievements)
    ? rawAchievements.filter((a) => !a?.ownerId || a.ownerId === expectedOwner)
    : [];

  const activeExperiment = readScopedJson(keys.active, expectedOwner, explicitStorage, null);

  return {
    profile,
    progress,
    sessions,
    conversations,
    achievementRecords,
    activeExperiment:
      activeExperiment && typeof activeExperiment === "object" && (!activeExperiment.ownerId || activeExperiment.ownerId === expectedOwner)
        ? activeExperiment
        : null
  };
}

function saveScopedWorkspaceCache(uid, state, explicitStorage) {
  const keys = getUserStorageKeys(uid);
  const ownerId = keys.scope;
  if (state.profile) {
    writeScopedJson(keys.profile, { ...state.profile, ownerId }, explicitStorage);
  }
  if (state.progress) {
    writeScopedJson(keys.progress, { ...state.progress, ownerId }, explicitStorage);
  }
  if (Array.isArray(state.sessions)) {
    const ownedSessions = state.sessions
      .filter((s) => s && (!s.ownerId || s.ownerId === ownerId) && (!s.userId || s.userId === ownerId))
      .slice(0, 100);
    writeScopedJson(keys.history, ownedSessions, explicitStorage);
  }
  if (Array.isArray(state.conversations)) {
    const ownedConversations = state.conversations
      .filter((c) => c && (!c.ownerId || c.ownerId === ownerId))
      .slice(0, 100);
    writeScopedJson(keys.conversations, ownedConversations, explicitStorage);
  }
  if (Array.isArray(state.achievementRecords)) {
    const ownedAchievements = state.achievementRecords
      .filter((a) => a && (!a.ownerId || a.ownerId === ownerId))
      .slice(0, 50);
    writeScopedJson(keys.achievements, ownedAchievements, explicitStorage);
  }
  if ("activeExperiment" in state) {
    writeScopedJson(
      keys.active,
      state.activeExperiment ? { ...state.activeExperiment, ownerId } : null,
      explicitStorage
    );
  }
}

function mergeUserSessionsDeduplicated(uid, primaryExperiments, legacySessions) {
  const map = new Map();
  const addItem = (item) => {
    if (!item || typeof item !== "object" || !item.sessionId) return;
    const owner = item.ownerId || item.userId;
    if (owner && owner !== uid) return;
    if (!map.has(item.sessionId)) {
      map.set(item.sessionId, {
        ...item,
        ownerId: uid,
        userId: uid
      });
    }
  };
  for (const exp of primaryExperiments || []) addItem(exp);
  for (const sess of legacySessions || []) addItem(sess);
  return Array.from(map.values()).sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
}

async function hydrateAuthenticatedAccount({
  uid,
  cloud,
  storage,
  isCurrent = () => true
}) {
  if (!uid || typeof uid !== "string") {
    throw new Error("Cannot hydrate account without an authenticated UID.");
  }
  clearLegacySharedStorage(storage);

  const cloudProfile = await cloud.fetchUserProfile(uid);
  if (!isCurrent()) return null;

  // BRAND NEW USER: Strictly initialize all progress, history, conversations, and achievements to ZERO.
  // Never copy guest or previous-user localStorage into a newly registered account.
  if (!cloudProfile) {
    const zeroProfile = {
      ...createDefaultProfile(uid),
      ownerId: uid,
      exp: 0,
      classification: "OBSERVER",
      completedCount: 0,
      achievements: [],
      unlockedSecrets: [],
      onboarded: true
    };
    const zeroProgress = createZeroProgressState(uid);
    await cloud.initializeNewUser(uid, zeroProfile, zeroProgress);
    if (!isCurrent()) return null;

    const initialState = {
      isNewUser: true,
      profile: zeroProfile,
      progress: zeroProgress,
      sessions: [],
      conversations: [],
      achievementRecords: [],
      activeExperiment: null
    };
    saveScopedWorkspaceCache(uid, initialState, storage);
    return initialState;
  }

  // RETURNING USER: Load strictly from this UID's own Firestore collections (paginated/bounded).
  const loadExperimentsPromise = cloud.fetchUserExperimentsPage
    ? cloud.fetchUserExperimentsPage(uid, { pageSize: 12 })
    : cloud.fetchUserExperiments(uid).then((items) => ({
        items: Array.isArray(items) ? items : [],
        cursor: null,
        hasMore: false
      }));

  const [cloudProgress, expPage, cloudConversations, cloudAchievements] =
    await Promise.all([
      cloud.fetchUserProgress(uid),
      loadExperimentsPromise,
      cloud.fetchUserConversations(uid),
      cloud.fetchUserAchievements(uid)
    ]);

  if (!isCurrent()) return null;

  const cloudExperiments = Array.isArray(expPage?.items) ? expPage.items : [];
  // Only inspect legacy top-level sessions if primary subcollection is empty (avoids redundant reads for active accounts).
  const legacySessions =
    cloudExperiments.length === 0 && cloud.fetchLegacySessions
      ? await cloud.fetchLegacySessions(uid)
      : [];
  if (!isCurrent()) return null;

  const mergedSessions = mergeUserSessionsDeduplicated(uid, cloudExperiments, legacySessions);
  const completedIds = mergedSessions.map((s) => s.sessionId);
  const totalDecisions = mergedSessions.reduce(
    (sum, s) => sum + (Array.isArray(s.decisions) ? s.decisions.length : 0),
    0
  );

  const baseProfile = {
    ...cloudProfile,
    ownerId: uid,
    completedCount: Math.max(Number(cloudProfile.completedCount || 0), mergedSessions.length),
    classification: deriveClassification(Number(cloudProfile.exp || 0)),
    onboarded: true
  };

  let resolvedProgress = cloudProgress;
  if (!resolvedProgress) {
    resolvedProgress = computeProgressSnapshot({
      uid,
      profile: baseProfile,
      sessions: mergedSessions,
      activeExperiment: null,
      createdAt: baseProfile.createdAt
    });
    if (cloud.ensureUserProgress) {
      await cloud.ensureUserProgress(uid, resolvedProgress);
    }
    if (!isCurrent()) return null;
  } else {
    resolvedProgress = {
      ...createZeroProgressState(uid),
      ...resolvedProgress,
      ownerId: uid,
      totalExperiments: Math.max(
        Number(resolvedProgress.totalExperiments || 0),
        baseProfile.completedCount
      ),
      totalDecisions: Math.max(Number(resolvedProgress.totalDecisions || 0), totalDecisions),
      currentLevel: deriveLevel(Math.max(Number(resolvedProgress.experiencePoints || 0), baseProfile.exp)),
      experiencePoints: Math.max(Number(resolvedProgress.experiencePoints || 0), baseProfile.exp),
      completedExperiments:
        Array.isArray(resolvedProgress.completedExperiments) && resolvedProgress.completedExperiments.length > 0
          ? resolvedProgress.completedExperiments
          : completedIds
    };
  }

  const hydratedState = {
    isNewUser: false,
    profile: baseProfile,
    progress: resolvedProgress,
    sessions: mergedSessions,
    experimentsCursor: expPage?.cursor ?? null,
    hasMoreExperiments: Boolean(expPage?.hasMore),
    conversations: Array.isArray(cloudConversations) ? cloudConversations : [],
    achievementRecords: Array.isArray(cloudAchievements) ? cloudAchievements : [],
    activeExperiment: resolvedProgress.activeExperiment || null
  };
  saveScopedWorkspaceCache(uid, hydratedState, storage);
  return hydratedState;
}

export {
  LEGACY_SHARED_KEYS,
  clearLegacySharedStorage,
  clearUserStorage,
  getUserStorageKeys,
  hydrateAuthenticatedAccount,
  loadScopedWorkspaceCache,
  mergeUserSessionsDeduplicated,
  normalizeUidScope,
  saveScopedWorkspaceCache
};
