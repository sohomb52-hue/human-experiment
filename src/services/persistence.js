import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "../firebase.js";
import {
  ACHIEVEMENTS,
  computeProgressSnapshot,
  createZeroProgressState,
  deriveClassification,
  deriveLevel
} from "../utils/progression.js";
import {
  clearLegacySharedStorage,
  clearUserStorage,
  getUserStorageKeys,
  hydrateAuthenticatedAccount,
  loadScopedWorkspaceCache,
  saveScopedWorkspaceCache
} from "./userIsolation.js";

function toIsoString(val) {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return (/* @__PURE__ */ new Date()).toISOString();
}

function sanitizeId(raw, fallbackPrefix = "id") {
  const base = typeof raw === "string" && raw.trim() ? raw.trim() : `${fallbackPrefix}_${Date.now()}`;
  return base.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128) || `${fallbackPrefix}_${Date.now()}`;
}

function assertAuthenticatedUid(uid) {
  if (!uid || typeof uid !== "string") {
    throw new Error("Missing authenticated user UID.");
  }
  if (auth.currentUser && auth.currentUser.uid !== uid) {
    throw new Error(`UID mismatch: active user is ${auth.currentUser.uid}, attempted operation for ${uid}.`);
  }
}

function sanitizePlainValue(val, depth = 0) {
  if (depth > 5) return null;
  if (val === null || val === undefined) return null;
  if (typeof val === "string") return val.slice(0, 4000);
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "boolean") return val;
  if (Array.isArray(val)) {
    return val.slice(0, 60).map((item) => sanitizePlainValue(item, depth + 1));
  }
  if (typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        out[k] = sanitizePlainValue(v, depth + 1);
      }
    }
    return out;
  }
  return String(val).slice(0, 500);
}

function sanitizeActiveExperiment(activeExperiment, uid) {
  if (!activeExperiment || typeof activeExperiment !== "object") return null;
  const scenario = activeExperiment.scenario && typeof activeExperiment.scenario === "object"
    ? {
        experimentId: sanitizeId(activeExperiment.scenario.experimentId || "active_exp", "exp"),
        title: String(activeExperiment.scenario.title || "Active Experiment").slice(0, 180),
        category: String(activeExperiment.scenario.category || "MORALITY"),
        difficulty: String(activeExperiment.scenario.difficulty || "STANDARD"),
        scenario: String(activeExperiment.scenario.scenario || "").slice(0, 4000),
        objective: String(activeExperiment.scenario.objective || "").slice(0, 1000),
        choices: Array.isArray(activeExperiment.scenario.choices)
          ? activeExperiment.scenario.choices.slice(0, 4).map((c) => sanitizePlainValue(c))
          : [],
        sourceMode: String(activeExperiment.scenario.sourceMode || "calibration"),
        isSecret: Boolean(activeExperiment.scenario.isSecret),
        secretNumber: Number.isFinite(Number(activeExperiment.scenario.secretNumber))
          ? Math.round(Number(activeExperiment.scenario.secretNumber))
          : 0
      }
    : null;
  if (!scenario) return null;
  return {
    ownerId: uid,
    experimentId: scenario.experimentId,
    stage: Math.max(1, Math.min(5, Math.round(Number(activeExperiment.stage || 1)))),
    scenario,
    twist: activeExperiment.twist ? sanitizePlainValue(activeExperiment.twist) : null,
    consequence: activeExperiment.consequence ? sanitizePlainValue(activeExperiment.consequence) : null,
    decisions: Array.isArray(activeExperiment.decisions)
      ? activeExperiment.decisions.slice(0, 10).map((d) => sanitizePlainValue(d))
      : [],
    reasoning: String(activeExperiment.reasoning || "").slice(0, 1500),
    confidence: Math.max(0, Math.min(100, Math.round(Number(activeExperiment.confidence ?? 65)))),
    reviseMode: String(activeExperiment.reviseMode || "hold"),
    revisedReasoning: String(activeExperiment.revisedReasoning || "").slice(0, 1500),
    revisedConfidence: Math.max(0, Math.min(100, Math.round(Number(activeExperiment.revisedConfidence ?? 65)))),
    interrogation: Array.isArray(activeExperiment.interrogation)
      ? activeExperiment.interrogation.slice(0, 40).map((m) => sanitizePlainValue(m))
      : [],
    report: activeExperiment.report ? sanitizePlainValue(activeExperiment.report) : null,
    personalNotes: String(activeExperiment.personalNotes || "").slice(0, 4000),
    computedExp: Math.max(0, Math.round(Number(activeExperiment.computedExp || 0))),
    updatedAt: String(activeExperiment.updatedAt || (/* @__PURE__ */ new Date()).toISOString())
  };
}

function buildUserProfilePayload(uid, profile) {
  return {
    ownerId: uid,
    subjectId: sanitizeId(profile.subjectId || "SUBJ-001", "SUBJ").slice(0, 32),
    intensity: ["standard", "elevated", "extreme"].includes(profile.intensity)
      ? profile.intensity
      : "standard",
    preferredCategories: (Array.isArray(profile.preferredCategories)
      ? profile.preferredCategories
      : ["MORALITY", "SURVIVAL", "TRUST", "POWER", "IDENTITY", "THE UNKNOWN"]
    ).slice(0, 6),
    timedDecisions: Boolean(profile.timedDecisions),
    followUpEnabled: profile.followUpEnabled !== false,
    soundEnabled: Boolean(profile.soundEnabled),
    tutorialCompleted: Boolean(profile.tutorialCompleted),
    gravesHidden: Boolean(profile.gravesHidden),
    exp: Math.max(0, Math.min(1e6, Math.round(Number(profile.exp || 0)))),
    classification: deriveClassification(Number(profile.exp || 0)),
    completedCount: Math.max(0, Math.min(1e4, Math.round(Number(profile.completedCount || 0)))),
    achievements: (Array.isArray(profile.achievements) ? profile.achievements : []).slice(0, 24),
    unlockedSecrets: (Array.isArray(profile.unlockedSecrets) ? profile.unlockedSecrets : []).slice(0, 10),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
}

function buildUserProgressPayload(uid, progress, includeCreatedAt = false) {
  const exp = Math.max(0, Math.min(1e6, Math.round(Number(progress?.experiencePoints || 0))));
  const payload = {
    ownerId: uid,
    totalExperiments: Math.max(0, Math.min(1e4, Math.round(Number(progress?.totalExperiments || 0)))),
    totalDecisions: Math.max(0, Math.min(5e4, Math.round(Number(progress?.totalDecisions || 0)))),
    currentLevel: Math.max(1, Math.min(10, Math.round(Number(progress?.currentLevel || deriveLevel(exp))))),
    experiencePoints: exp,
    classification: deriveClassification(exp),
    completedExperiments: (Array.isArray(progress?.completedExperiments) ? progress.completedExperiments : [])
      .map((id) => sanitizeId(id, "sess"))
      .slice(0, 500),
    achievements: (Array.isArray(progress?.achievements) ? progress.achievements : []).slice(0, 24),
    unlockedSecrets: (Array.isArray(progress?.unlockedSecrets) ? progress.unlockedSecrets : []).slice(0, 10),
    statistics: progress?.statistics && typeof progress.statistics === "object"
      ? sanitizePlainValue(progress.statistics)
      : { avgConfidence: 0, revisionCount: 0, holdCount: 0, distinctDivisions: 0, categoryCounts: {} },
    activeExperiment: sanitizeActiveExperiment(progress?.activeExperiment, uid),
    updatedAt: serverTimestamp()
  };
  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function mapUserProfileSnap(uid, snap) {
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    ownerId: String(d.ownerId || uid),
    subjectId: String(d.subjectId || "SUBJ-001"),
    intensity: d.intensity || "standard",
    preferredCategories: Array.isArray(d.preferredCategories)
      ? d.preferredCategories
      : ["MORALITY", "SURVIVAL", "TRUST", "POWER", "IDENTITY", "THE UNKNOWN"],
    timedDecisions: Boolean(d.timedDecisions),
    followUpEnabled: d.followUpEnabled !== false,
    soundEnabled: Boolean(d.soundEnabled),
    tutorialCompleted: Boolean(d.tutorialCompleted),
    gravesHidden: Boolean(d.gravesHidden),
    exp: Number(d.exp || 0),
    classification: d.classification || "OBSERVER",
    completedCount: Number(d.completedCount || 0),
    achievements: Array.isArray(d.achievements) ? d.achievements : [],
    unlockedSecrets: Array.isArray(d.unlockedSecrets) ? d.unlockedSecrets : [],
    onboarded: true,
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt)
  };
}

function mapUserProgressSnap(uid, snap) {
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    ownerId: String(d.ownerId || uid),
    totalExperiments: Number(d.totalExperiments || 0),
    totalDecisions: Number(d.totalDecisions || 0),
    currentLevel: Number(d.currentLevel || 1),
    experiencePoints: Number(d.experiencePoints || 0),
    classification: d.classification || "OBSERVER",
    completedExperiments: Array.isArray(d.completedExperiments) ? d.completedExperiments : [],
    achievements: Array.isArray(d.achievements) ? d.achievements : [],
    unlockedSecrets: Array.isArray(d.unlockedSecrets) ? d.unlockedSecrets : [],
    statistics: d.statistics && typeof d.statistics === "object" ? d.statistics : {},
    activeExperiment: d.activeExperiment || null,
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt)
  };
}

function mapUserExperimentDoc(uid, docSnap) {
  const d = docSnap.data();
  const sessionId = String(d.sessionId || docSnap.id);
  return {
    ownerId: String(d.ownerId || d.userId || uid),
    userId: String(d.ownerId || d.userId || uid),
    sessionId,
    experimentId: String(d.experimentId || ""),
    experimentTitle: String(d.experimentTitle || "Untitled Trial"),
    category: d.category,
    difficulty: d.difficulty,
    status: d.status || "completed",
    decisions: Array.isArray(d.decisions) ? d.decisions : [],
    reasoning: String(d.reasoning || ""),
    confidence: Number(d.confidence ?? 50),
    revised: Boolean(d.revised),
    consequences: d.consequences || {},
    interrogation: Array.isArray(d.interrogation) ? d.interrogation : [],
    analysis: d.analysis || {},
    personalNotes: String(d.personalNotes || ""),
    expEarned: Number(d.expEarned || 0),
    conversationId: d.conversationId ? String(d.conversationId) : undefined,
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
    completedAt: d.completedAt ? toIsoString(d.completedAt) : undefined
  };
}

function mapUserConversationDoc(uid, docSnap) {
  const d = docSnap.data();
  return {
    ownerId: String(d.ownerId || uid),
    conversationId: String(d.conversationId || docSnap.id),
    experimentId: String(d.experimentId || ""),
    sessionId: String(d.sessionId || ""),
    experimentTitle: String(d.experimentTitle || "Untitled Trial"),
    messages: Array.isArray(d.messages) ? d.messages : [],
    turnCount: Number(d.turnCount || 0),
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt)
  };
}

function mapUserAchievementDoc(uid, docSnap) {
  const d = docSnap.data();
  return {
    ownerId: String(d.ownerId || uid),
    achievementId: String(d.achievementId || docSnap.id),
    title: String(d.title || docSnap.id),
    expBonus: Number(d.expBonus || 0),
    experimentId: String(d.experimentId || ""),
    unlockedAt: toIsoString(d.unlockedAt)
  };
}

// ---- UID-Scoped Local Cache Compatibility Wrappers ----
function loadLocalProfile(uid = null) {
  clearLegacySharedStorage();
  const scope = uid || "guest";
  return loadScopedWorkspaceCache(scope).profile;
}

function saveLocalProfile(profile, uid = null) {
  const scope = uid || profile?.ownerId || "guest";
  saveScopedWorkspaceCache(scope, { profile });
}

function loadLocalSessions(uid = null) {
  clearLegacySharedStorage();
  const scope = uid || "guest";
  return loadScopedWorkspaceCache(scope).sessions;
}

function saveLocalSessions(sessions, uid = null) {
  const scope = uid || "guest";
  saveScopedWorkspaceCache(scope, { sessions });
}

function clearLocalData(uid = null) {
  clearLegacySharedStorage();
  clearUserStorage(uid || "guest");
}

// ---- Cloud Firestore Reads (Strictly Scoped to UID) ----
async function fetchUserProfileFromCloud(uid) {
  assertAuthenticatedUid(uid);
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, "users", uid));
    return mapUserProfileSnap(uid, snap);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

async function fetchUserProgressFromCloud(uid) {
  assertAuthenticatedUid(uid);
  const path = `users/${uid}/progress/current`;
  try {
    const snap = await getDoc(doc(db, "users", uid, "progress", "current"));
    return mapUserProgressSnap(uid, snap);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

async function fetchUserExperimentsPage(uid, { pageSize = 12, cursor = null } = {}) {
  assertAuthenticatedUid(uid);
  const path = `users/${uid}/experiments`;
  const boundedLimit = Math.max(1, Math.min(50, Math.round(Number(pageSize) || 12)));
  try {
    const constraints = [
      orderBy("createdAt", "desc"),
      orderBy(documentId(), "desc")
    ];
    if (cursor) {
      constraints.push(startAfter(cursor));
    }
    constraints.push(limit(boundedLimit + 1));
    const q = query(collection(db, "users", uid, "experiments"), ...constraints);
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > boundedLimit;
    const pageDocs = hasMore ? snap.docs.slice(0, boundedLimit) : snap.docs;
    return {
      items: pageDocs.map((docSnap) => mapUserExperimentDoc(uid, docSnap)),
      cursor: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

async function fetchUserExperimentsFromCloud(uid, maxDocs = 15) {
  const page = await fetchUserExperimentsPage(uid, { pageSize: maxDocs });
  return page.items;
}

async function fetchUserConversationsFromCloud(uid, maxDocs = 15) {
  assertAuthenticatedUid(uid);
  const path = `users/${uid}/conversations`;
  const boundedLimit = Math.max(1, Math.min(50, Math.round(Number(maxDocs) || 15)));
  try {
    const q = query(
      collection(db, "users", uid, "conversations"),
      orderBy("updatedAt", "desc"),
      orderBy(documentId(), "desc"),
      limit(boundedLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => mapUserConversationDoc(uid, docSnap));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

async function fetchUserAchievementsFromCloud(uid, maxDocs = 30) {
  assertAuthenticatedUid(uid);
  const path = `users/${uid}/achievements`;
  const boundedLimit = Math.max(1, Math.min(50, Math.round(Number(maxDocs) || 30)));
  try {
    const q = query(collection(db, "users", uid, "achievements"), limit(boundedLimit));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => mapUserAchievementDoc(uid, docSnap));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

async function fetchUserSessionsFromCloud(uid, maxDocs = 15) {
  assertAuthenticatedUid(uid);
  const path = "sessions";
  const boundedLimit = Math.max(1, Math.min(50, Math.round(Number(maxDocs) || 15)));
  try {
    const q = query(
      collection(db, "sessions"),
      where("userId", "==", uid),
      orderBy("createdAt", "desc"),
      orderBy(documentId(), "desc"),
      limit(boundedLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => mapUserExperimentDoc(uid, docSnap));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ---- Cloud Firestore Writes (Strictly Scoped to UID) ----
async function initializeNewUserInCloud(uid, profile, progress) {
  assertAuthenticatedUid(uid);
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    const userRef = doc(db, "users", uid);
    const progressRef = doc(db, "users", uid, "progress", "current");
    batch.set(userRef, buildUserProfilePayload(uid, profile));
    batch.set(progressRef, buildUserProgressPayload(uid, progress || createZeroProgressState(uid), true));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

async function ensureUserProgressInCloud(uid, progress) {
  assertAuthenticatedUid(uid);
  const path = `users/${uid}/progress/current`;
  try {
    const ref = doc(db, "users", uid, "progress", "current");
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, buildUserProgressPayload(uid, progress, true));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

async function createOrUpdateCloudProfile(uid, profile, mode = "preferences", extraProgress = null) {
  assertAuthenticatedUid(uid);
  const path = `users/${uid}`;
  try {
    const ref = doc(db, "users", uid);
    if (mode === "create") {
      await initializeNewUserInCloud(uid, profile, extraProgress || createZeroProgressState(uid));
      return;
    }
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await initializeNewUserInCloud(uid, profile, extraProgress || createZeroProgressState(uid));
      return;
    }
    if (mode === "preferences") {
      await updateDoc(ref, {
        subjectId: sanitizeId(profile.subjectId || "SUBJ-001", "SUBJ").slice(0, 32),
        intensity: ["standard", "elevated", "extreme"].includes(profile.intensity)
          ? profile.intensity
          : "standard",
        preferredCategories: (Array.isArray(profile.preferredCategories)
          ? profile.preferredCategories
          : ["MORALITY"]
        ).slice(0, 6),
        timedDecisions: Boolean(profile.timedDecisions),
        followUpEnabled: Boolean(profile.followUpEnabled),
        soundEnabled: Boolean(profile.soundEnabled),
        tutorialCompleted: Boolean(profile.tutorialCompleted),
        gravesHidden: Boolean(profile.gravesHidden),
        updatedAt: serverTimestamp()
      });
    } else {
      await updateDoc(ref, {
        exp: Math.max(0, Math.min(1e6, Math.round(Number(profile.exp || 0)))),
        classification: deriveClassification(Number(profile.exp || 0)),
        completedCount: Math.max(0, Math.min(1e4, Math.round(Number(profile.completedCount || 0)))),
        achievements: (Array.isArray(profile.achievements) ? profile.achievements : []).slice(0, 24),
        unlockedSecrets: (Array.isArray(profile.unlockedSecrets) ? profile.unlockedSecrets : []).slice(0, 10),
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      mode === "create" ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

async function saveExperimentTemplateToCloud(uid, scenario) {
  assertAuthenticatedUid(uid);
  const safeId = sanitizeId(scenario.experimentId || `exp_${Date.now()}`, "exp");
  const path = `experiments/${safeId}`;
  try {
    await setDoc(doc(db, "experiments", safeId), {
      experimentId: safeId,
      title: String(scenario.title || "Untitled Experiment").slice(0, 180),
      category: scenario.category,
      difficulty: scenario.difficulty,
      scenario: String(scenario.scenario || "").slice(0, 4e3),
      objective: String(scenario.objective || "").slice(0, 1e3),
      choices: (Array.isArray(scenario.choices) ? scenario.choices : []).slice(0, 4).map((c) => sanitizePlainValue(c)),
      createdBy: uid,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

async function saveCompletedSessionToCloud(
  uid,
  session,
  updatedProfile = null,
  allSessions = null,
  newlyEarnedAchievementIds = []
) {
  assertAuthenticatedUid(uid);
  const safeSessionId = sanitizeId(session.sessionId || `sess_${Date.now()}`, "sess");
  const safeExpId = sanitizeId(session.experimentId || "exp_local", "exp");
  const hasConversation = Array.isArray(session.interrogation) && session.interrogation.length > 0;
  const conversationId = sanitizeId(`conv_${safeSessionId}`, "conv");
  const path = `users/${uid}/experiments/${safeSessionId}`;
  try {
    const batch = writeBatch(db);
    const expRef = doc(db, "users", uid, "experiments", safeSessionId);
    const expPayload = {
      ownerId: uid,
      sessionId: safeSessionId,
      experimentId: safeExpId,
      experimentTitle: String(session.experimentTitle || "Untitled Trial").slice(0, 180),
      category: session.category,
      difficulty: session.difficulty,
      status: "completed",
      decisions: (Array.isArray(session.decisions) ? session.decisions : [])
        .slice(0, 10)
        .map((d) => sanitizePlainValue(d)),
      reasoning: String(session.reasoning || "").slice(0, 4e3),
      confidence: Math.max(0, Math.min(100, Math.round(Number(session.confidence ?? 50)))),
      revised: Boolean(session.revised),
      consequences: session.consequences && typeof session.consequences === "object"
        ? sanitizePlainValue(session.consequences)
        : {},
      interrogation: (Array.isArray(session.interrogation) ? session.interrogation : [])
        .slice(0, 60)
        .map((m) => sanitizePlainValue(m)),
      analysis: session.analysis && typeof session.analysis === "object"
        ? sanitizePlainValue(session.analysis)
        : {},
      personalNotes: String(session.personalNotes || "").slice(0, 4e3),
      expEarned: Math.max(0, Math.min(2e3, Math.round(Number(session.expEarned || 0)))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      completedAt: serverTimestamp()
    };
    if (hasConversation) {
      expPayload.conversationId = conversationId;
    }
    batch.set(expRef, expPayload);

    if (hasConversation) {
      const convRef = doc(db, "users", uid, "conversations", conversationId);
      const msgs = session.interrogation.slice(0, 60).map((m) => sanitizePlainValue(m));
      batch.set(convRef, {
        ownerId: uid,
        conversationId,
        experimentId: safeExpId,
        sessionId: safeSessionId,
        experimentTitle: String(session.experimentTitle || "Untitled Trial").slice(0, 180),
        messages: msgs,
        turnCount: Math.min(60, msgs.length),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    for (const achId of newlyEarnedAchievementIds || []) {
      const safeAchId = sanitizeId(achId, "ach").slice(0, 64);
      const meta = ACHIEVEMENTS.find((a) => a.id === achId);
      const achRef = doc(db, "users", uid, "achievements", safeAchId);
      batch.set(achRef, {
        ownerId: uid,
        achievementId: safeAchId,
        title: String(meta?.title || safeAchId).slice(0, 120),
        expBonus: Math.max(0, Math.min(1000, Math.round(Number(meta?.expBonus || 0)))),
        experimentId: safeExpId,
        unlockedAt: serverTimestamp()
      });
    }

    if (updatedProfile) {
      const userRef = doc(db, "users", uid);
      batch.update(userRef, {
        exp: Math.max(0, Math.min(1e6, Math.round(Number(updatedProfile.exp || 0)))),
        classification: deriveClassification(Number(updatedProfile.exp || 0)),
        completedCount: Math.max(0, Math.min(1e4, Math.round(Number(updatedProfile.completedCount || 0)))),
        achievements: (Array.isArray(updatedProfile.achievements) ? updatedProfile.achievements : []).slice(0, 24),
        unlockedSecrets: (Array.isArray(updatedProfile.unlockedSecrets) ? updatedProfile.unlockedSecrets : []).slice(0, 10),
        updatedAt: serverTimestamp()
      });

      const sessionsList = Array.isArray(allSessions) ? allSessions : [session];
      const nextProgress = computeProgressSnapshot({
        uid,
        profile: updatedProfile,
        sessions: sessionsList,
        activeExperiment: null,
        createdAt: updatedProfile.createdAt
      });
      const progressRef = doc(db, "users", uid, "progress", "current");
      const progressSnap = await getDoc(progressRef);
      if (progressSnap.exists()) {
        batch.update(progressRef, buildUserProgressPayload(uid, nextProgress, false));
      } else {
        batch.set(progressRef, buildUserProgressPayload(uid, nextProgress, true));
      }
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

async function saveActiveExperimentToCloud(uid, activeExperiment) {
  assertAuthenticatedUid(uid);
  const path = `users/${uid}/progress/current`;
  try {
    const progressRef = doc(db, "users", uid, "progress", "current");
    const snap = await getDoc(progressRef);
    const sanitized = sanitizeActiveExperiment(activeExperiment, uid);
    if (snap.exists()) {
      await updateDoc(progressRef, {
        activeExperiment: sanitized,
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

async function updateSessionNotesInCloud(
  uid,
  sessionId,
  personalNotes,
  archivistProfile = null,
  allSessions = null
) {
  assertAuthenticatedUid(uid);
  const safeId = sanitizeId(sessionId, "sess");
  const safeNotes = String(personalNotes || "").slice(0, 4e3);
  const expPath = `users/${uid}/experiments/${safeId}`;
  try {
    const batch = writeBatch(db);
    const expRef = doc(db, "users", uid, "experiments", safeId);
    const expSnap = await getDoc(expRef);
    let wroteNotes = false;
    if (expSnap.exists()) {
      batch.update(expRef, {
        personalNotes: safeNotes,
        updatedAt: serverTimestamp()
      });
      wroteNotes = true;
    } else {
      const legacyRef = doc(db, "sessions", safeId);
      const legacySnap = await getDoc(legacyRef);
      if (legacySnap.exists() && legacySnap.data()?.userId === uid) {
        batch.update(legacyRef, {
          personalNotes: safeNotes,
          updatedAt: serverTimestamp()
        });
        wroteNotes = true;
      }
    }

    if (archivistProfile) {
      const meta = ACHIEVEMENTS.find((a) => a.id === "archivist");
      batch.set(doc(db, "users", uid, "achievements", "archivist"), {
        ownerId: uid,
        achievementId: "archivist",
        title: String(meta?.title || "Field Archivist").slice(0, 120),
        expBonus: Math.max(0, Math.round(Number(meta?.expBonus || 15))),
        experimentId: safeId,
        unlockedAt: serverTimestamp()
      });
      batch.update(doc(db, "users", uid), {
        exp: Math.max(0, Math.min(1e6, Math.round(Number(archivistProfile.exp || 0)))),
        classification: deriveClassification(Number(archivistProfile.exp || 0)),
        completedCount: Math.max(0, Math.min(1e4, Math.round(Number(archivistProfile.completedCount || 0)))),
        achievements: (Array.isArray(archivistProfile.achievements) ? archivistProfile.achievements : []).slice(0, 24),
        unlockedSecrets: (Array.isArray(archivistProfile.unlockedSecrets) ? archivistProfile.unlockedSecrets : []).slice(0, 10),
        updatedAt: serverTimestamp()
      });
      if (Array.isArray(allSessions)) {
        const nextProgress = computeProgressSnapshot({
          uid,
          profile: archivistProfile,
          sessions: allSessions,
          activeExperiment: null
        });
        const progressRef = doc(db, "users", uid, "progress", "current");
        const progressSnap = await getDoc(progressRef);
        if (progressSnap.exists()) {
          batch.update(progressRef, buildUserProgressPayload(uid, nextProgress, false));
        }
      }
      wroteNotes = true;
    }

    if (wroteNotes) {
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, expPath);
  }
}

async function deleteSessionFromCloud(uid, sessionId, nextProfile = null, nextSessions = null) {
  assertAuthenticatedUid(uid);
  const safeId = sanitizeId(sessionId, "sess");
  const convId = sanitizeId(`conv_${safeId}`, "conv");
  const path = `users/${uid}/experiments/${safeId}`;
  try {
    const expRef = doc(db, "users", uid, "experiments", safeId);
    const convRef = doc(db, "users", uid, "conversations", convId);
    const legacyRef = doc(db, "sessions", safeId);
    const progressRef = doc(db, "users", uid, "progress", "current");

    const [expSnap, convSnap, legacySnap, progressSnap] = await Promise.all([
      getDoc(expRef),
      getDoc(convRef),
      getDoc(legacyRef),
      nextProfile && Array.isArray(nextSessions) ? getDoc(progressRef) : Promise.resolve(null)
    ]);

    const batch = writeBatch(db);
    let hasWrites = false;

    if (expSnap.exists()) {
      batch.delete(expRef);
      hasWrites = true;
    }
    if (convSnap.exists()) {
      batch.delete(convRef);
      hasWrites = true;
    }
    if (legacySnap.exists() && legacySnap.data()?.userId === uid) {
      batch.delete(legacyRef);
      hasWrites = true;
    }
    if (progressSnap && progressSnap.exists() && nextProfile && Array.isArray(nextSessions)) {
      const nextProgress = computeProgressSnapshot({
        uid,
        profile: nextProfile,
        sessions: nextSessions,
        activeExperiment: null
      });
      batch.update(progressRef, buildUserProgressPayload(uid, nextProgress, false));
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Subscribe ONLY to compact singleton profile & progress docs (avoids double-reading full collections on login).
function subscribeToUserWorkspace(uid, handlers) {
  assertAuthenticatedUid(uid);
  const unsubscribers = [];
  const logListenerError = (err, operationType, path) => {
    try {
      handleFirestoreError(err, operationType, path);
    } catch (wrapped) {
      handlers.onError?.(wrapped);
    }
  };

  unsubscribers.push(
    onSnapshot(
      doc(db, "users", uid),
      (snap) => {
        if (!handlers.isCurrent()) return;
        const mapped = mapUserProfileSnap(uid, snap);
        if (mapped) {
          handlers.onProfile?.(mapped);
        }
      },
      (err) => logListenerError(err, OperationType.GET, `users/${uid}`)
    )
  );

  unsubscribers.push(
    onSnapshot(
      doc(db, "users", uid, "progress", "current"),
      (snap) => {
        if (!handlers.isCurrent()) return;
        const mapped = mapUserProgressSnap(uid, snap);
        if (mapped) {
          handlers.onProgress?.(mapped);
        }
      },
      (err) => logListenerError(err, OperationType.GET, `users/${uid}/progress/current`)
    )
  );

  return () => {
    for (const unsub of unsubscribers) {
      try {
        unsub();
      } catch {
      }
    }
  };
}

const cloudAdapter = {
  fetchUserProfile: fetchUserProfileFromCloud,
  fetchUserProgress: fetchUserProgressFromCloud,
  fetchUserExperiments: fetchUserExperimentsFromCloud,
  fetchUserExperimentsPage,
  fetchLegacySessions: fetchUserSessionsFromCloud,
  fetchUserConversations: fetchUserConversationsFromCloud,
  fetchUserAchievements: fetchUserAchievementsFromCloud,
  initializeNewUser: initializeNewUserInCloud,
  ensureUserProgress: ensureUserProgressInCloud
};

async function hydrateCloudWorkspaceForUid(uid, isCurrent = () => true) {
  return hydrateAuthenticatedAccount({
    uid,
    cloud: cloudAdapter,
    isCurrent
  });
}

export {
  clearLegacySharedStorage,
  clearLocalData,
  createOrUpdateCloudProfile,
  deleteSessionFromCloud,
  fetchUserAchievementsFromCloud,
  fetchUserConversationsFromCloud,
  fetchUserExperimentsFromCloud,
  fetchUserExperimentsPage,
  fetchUserProfileFromCloud,
  fetchUserProgressFromCloud,
  fetchUserSessionsFromCloud,
  getUserStorageKeys,
  hydrateCloudWorkspaceForUid,
  initializeNewUserInCloud,
  loadLocalProfile,
  loadLocalSessions,
  loadScopedWorkspaceCache,
  sanitizeActiveExperiment,
  saveActiveExperimentToCloud,
  saveCompletedSessionToCloud,
  saveExperimentTemplateToCloud,
  saveLocalProfile,
  saveLocalSessions,
  saveScopedWorkspaceCache,
  subscribeToUserWorkspace,
  updateSessionNotesInCloud
};
