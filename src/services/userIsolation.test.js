import test from "node:test";
import assert from "node:assert/strict";
import {
  LEGACY_SHARED_KEYS,
  clearLegacySharedStorage,
  clearUserStorage,
  getUserStorageKeys,
  hydrateAuthenticatedAccount,
  loadScopedWorkspaceCache,
  mergeUserSessionsDeduplicated,
  saveScopedWorkspaceCache
} from "./userIsolation.js";
import { computeProgressSnapshot, createDefaultProfile } from "../utils/progression.js";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, val) {
      store.set(key, String(val));
    },
    removeItem(key) {
      store.delete(key);
    },
    keys() {
      return Array.from(store.keys());
    }
  };
}

function createInMemoryFirestoreSimulator() {
  const users = new Map();
  const progress = new Map();
  const experiments = new Map();
  const conversations = new Map();
  const achievements = new Map();

  const ensureSubMap = (rootMap, uid) => {
    if (!rootMap.has(uid)) rootMap.set(uid, new Map());
    return rootMap.get(uid);
  };

  return {
    users,
    progress,
    experiments,
    conversations,
    achievements,
    cloud: {
      async fetchUserProfile(uid) {
        return users.get(uid) || null;
      },
      async fetchUserProgress(uid) {
        return progress.get(uid) || null;
      },
      async fetchUserExperiments(uid) {
        return Array.from(ensureSubMap(experiments, uid).values());
      },
      async fetchLegacySessions() {
        return [];
      },
      async fetchUserConversations(uid) {
        return Array.from(ensureSubMap(conversations, uid).values());
      },
      async fetchUserAchievements(uid) {
        return Array.from(ensureSubMap(achievements, uid).values());
      },
      async initializeNewUser(uid, profileDoc, progressDoc) {
        users.set(uid, structuredClone(profileDoc));
        progress.set(uid, structuredClone(progressDoc));
      },
      async ensureUserProgress(uid, progressDoc) {
        if (!progress.has(uid)) {
          progress.set(uid, structuredClone(progressDoc));
        }
      }
    },
    recordCompletedExperiment(uid, session, updatedProfile, achIds = []) {
      ensureSubMap(experiments, uid).set(session.sessionId, {
        ...structuredClone(session),
        ownerId: uid,
        userId: uid
      });
      if (Array.isArray(session.interrogation) && session.interrogation.length > 0) {
        ensureSubMap(conversations, uid).set(`conv_${session.sessionId}`, {
          ownerId: uid,
          conversationId: `conv_${session.sessionId}`,
          sessionId: session.sessionId,
          experimentId: session.experimentId,
          experimentTitle: session.experimentTitle,
          messages: structuredClone(session.interrogation),
          turnCount: session.interrogation.length,
          createdAt: session.createdAt,
          updatedAt: session.updatedAt
        });
      }
      for (const achId of achIds) {
        ensureSubMap(achievements, uid).set(achId, {
          ownerId: uid,
          achievementId: achId,
          title: achId,
          expBonus: 15,
          experimentId: session.experimentId,
          unlockedAt: session.updatedAt
        });
      }
      users.set(uid, structuredClone({ ...updatedProfile, ownerId: uid }));
      const allSessions = Array.from(ensureSubMap(experiments, uid).values());
      progress.set(
        uid,
        computeProgressSnapshot({
          uid,
          profile: updatedProfile,
          sessions: allSessions,
          activeExperiment: null,
          createdAt: updatedProfile.createdAt
        })
      );
    },
    saveActiveDraft(uid, draft) {
      const current = progress.get(uid);
      if (current) {
        progress.set(uid, { ...current, activeExperiment: structuredClone(draft) });
      }
    }
  };
}

function makeSampleSession(uid, idx, overrides = {}) {
  const ts = `2026-12-0${idx + 1}T10:00:00.000Z`;
  return {
    ownerId: uid,
    userId: uid,
    sessionId: `sess_${uid}_${idx}`,
    experimentId: `exp_${uid}_${idx}`,
    experimentTitle: `Protocol ${uid}-${idx}`,
    category: idx % 2 === 0 ? "MORALITY" : "TRUST",
    difficulty: "STANDARD",
    decisions: [
      { stage: 1, choiceId: "A", choiceLabel: `Choice A-${idx}`, isCustom: false, timestamp: ts },
      { stage: 2, choiceId: "B", choiceLabel: `Choice B-${idx}`, isCustom: false, timestamp: ts }
    ],
    reasoning: `Reasoning for ${uid} trial ${idx}`,
    confidence: 80,
    revised: idx % 2 === 1,
    consequences: { immediate: "Immediate outcome", longTerm: "Long term", hiddenReveal: "Reveal" },
    interrogation: [
      { role: "eve", text: "Why did you decide that?", timestamp: ts },
      { role: "subject", text: "To preserve stability.", timestamp: ts }
    ],
    analysis: { primaryTrait: "Measured", summary: "Summary" },
    personalNotes: `Note ${idx} for ${uid}`,
    expEarned: 120,
    createdAt: ts,
    updatedAt: ts,
    ...overrides
  };
}

test("multi-account isolation: new users start at zero, returning users restore only their own records", async () => {
  const sim = createInMemoryFirestoreSimulator();
  const browserStorage = createMemoryStorage();

  // Seed legacy un-namespaced keys AND guest data to simulate pre-fix leftover browser cache.
  for (const legacyKey of LEGACY_SHARED_KEYS) {
    browserStorage.setItem(legacyKey, JSON.stringify({ exp: 9999, completedCount: 42 }));
  }
  saveScopedWorkspaceCache(
    "guest",
    {
      profile: { ...createDefaultProfile("guest"), exp: 450, completedCount: 3, subjectId: "GUEST-99" },
      sessions: [makeSampleSession("guest", 99)]
    },
    browserStorage
  );

  // ---- ACCOUNT A: First-time registration ----
  const uidA = "firebase_uid_alpha";
  const stateAInitial = await hydrateAuthenticatedAccount({
    uid: uidA,
    cloud: sim.cloud,
    storage: browserStorage
  });

  assert.equal(stateAInitial.isNewUser, true);
  assert.equal(stateAInitial.profile.ownerId, uidA);
  assert.equal(stateAInitial.profile.exp, 0);
  assert.equal(stateAInitial.profile.completedCount, 0);
  assert.deepEqual(stateAInitial.profile.achievements, []);
  assert.equal(stateAInitial.progress.totalExperiments, 0);
  assert.equal(stateAInitial.progress.totalDecisions, 0);
  assert.equal(stateAInitial.progress.currentLevel, 1);
  assert.equal(stateAInitial.progress.experiencePoints, 0);
  assert.deepEqual(stateAInitial.progress.completedExperiments, []);
  assert.deepEqual(stateAInitial.sessions, []);
  assert.deepEqual(stateAInitial.conversations, []);
  assert.deepEqual(stateAInitial.achievementRecords, []);

  // Legacy shared keys must have been scrubbed automatically.
  for (const legacyKey of LEGACY_SHARED_KEYS) {
    assert.equal(browserStorage.getItem(legacyKey), null);
  }

  // Account A completes 2 experiments + saves an active in-progress experiment draft.
  const sessA1 = makeSampleSession(uidA, 1);
  const sessA2 = makeSampleSession(uidA, 2);
  const profileAUpdated = {
    ...stateAInitial.profile,
    subjectId: "ALPHA-01",
    exp: 240,
    completedCount: 2,
    achievements: ["first_choice", "skeptic"],
    unlockedSecrets: ["SECRET-01"]
  };
  sim.recordCompletedExperiment(uidA, sessA1, profileAUpdated, ["first_choice"]);
  sim.recordCompletedExperiment(uidA, sessA2, profileAUpdated, ["skeptic"]);
  sim.saveActiveDraft(uidA, {
    ownerId: uidA,
    experimentId: "draft_A",
    stage: 3,
    scenario: { experimentId: "draft_A", title: "Alpha Ongoing Trial", category: "POWER" }
  });

  // ---- ACCOUNT B: Registers in the same browser after A ----
  const uidB = "firebase_uid_beta";
  const stateBInitial = await hydrateAuthenticatedAccount({
    uid: uidB,
    cloud: sim.cloud,
    storage: browserStorage
  });

  assert.equal(stateBInitial.isNewUser, true);
  assert.equal(stateBInitial.profile.ownerId, uidB);
  assert.equal(stateBInitial.profile.exp, 0);
  assert.equal(stateBInitial.profile.completedCount, 0);
  assert.deepEqual(stateBInitial.sessions, []);
  assert.deepEqual(stateBInitial.conversations, []);
  assert.equal(stateBInitial.activeExperiment, null);
  assert.notEqual(stateBInitial.profile.subjectId, "ALPHA-01");

  // Account B completes 1 experiment; A's Firestore docs must remain completely untouched.
  const sessB1 = makeSampleSession(uidB, 1, { experimentTitle: "Beta Only Protocol", expEarned: 150 });
  const profileBUpdated = {
    ...stateBInitial.profile,
    subjectId: "BETA-02",
    exp: 150,
    completedCount: 1,
    achievements: ["first_choice"]
  };
  sim.recordCompletedExperiment(uidB, sessB1, profileBUpdated, ["first_choice"]);

  // ---- ACCOUNT C: Registers third account ----
  const uidC = "firebase_uid_gamma";
  const stateCInitial = await hydrateAuthenticatedAccount({
    uid: uidC,
    cloud: sim.cloud,
    storage: browserStorage
  });
  assert.equal(stateCInitial.isNewUser, true);
  assert.equal(stateCInitial.profile.exp, 0);
  assert.equal(stateCInitial.sessions.length, 0);
  assert.equal(stateCInitial.progress.totalDecisions, 0);

  // ---- RETURNING ACCOUNT A in a completely fresh browser session (empty localStorage) ----
  const freshStorage = createMemoryStorage();
  const stateAReturning = await hydrateAuthenticatedAccount({
    uid: uidA,
    cloud: sim.cloud,
    storage: freshStorage
  });

  assert.equal(stateAReturning.isNewUser, false);
  assert.equal(stateAReturning.profile.subjectId, "ALPHA-01");
  assert.equal(stateAReturning.profile.exp, 240);
  assert.equal(stateAReturning.sessions.length, 2);
  assert.equal(stateAReturning.conversations.length, 2);
  assert.equal(stateAReturning.achievementRecords.length, 2);
  assert.equal(stateAReturning.progress.totalDecisions, 4);
  assert.equal(stateAReturning.activeExperiment?.experimentId, "draft_A");
  assert.ok(stateAReturning.sessions.every((s) => s.ownerId === uidA));
  assert.ok(!stateAReturning.sessions.some((s) => s.experimentTitle === "Beta Only Protocol"));

  // ---- RETURNING ACCOUNT B in a fresh browser session ----
  const stateBReturning = await hydrateAuthenticatedAccount({
    uid: uidB,
    cloud: sim.cloud,
    storage: createMemoryStorage()
  });
  assert.equal(stateBReturning.isNewUser, false);
  assert.equal(stateBReturning.profile.subjectId, "BETA-02");
  assert.equal(stateBReturning.profile.exp, 150);
  assert.equal(stateBReturning.sessions.length, 1);
  assert.equal(stateBReturning.sessions[0].experimentTitle, "Beta Only Protocol");
  assert.equal(stateBReturning.activeExperiment, null);
});

test("scoped localStorage keys prevent cross-owner reads and isolate logout wipes", () => {
  const storage = createMemoryStorage();
  const keysA = getUserStorageKeys("userA");
  const keysB = getUserStorageKeys("userB");
  assert.notEqual(keysA.profile, keysB.profile);
  assert.notEqual(keysA.history, keysB.history);
  assert.notEqual(keysA.progress, keysB.progress);

  saveScopedWorkspaceCache(
    "userA",
    {
      profile: { ...createDefaultProfile("userA"), exp: 300, subjectId: "SUBJ-AAA" },
      sessions: [makeSampleSession("userA", 1)]
    },
    storage
  );
  saveScopedWorkspaceCache(
    "userB",
    {
      profile: { ...createDefaultProfile("userB"), exp: 50, subjectId: "SUBJ-BBB" },
      sessions: [makeSampleSession("userB", 1)]
    },
    storage
  );

  // Simulate poisoned cross-owner entry inside userB's history key: loader rejects foreign ownerId.
  storage.setItem(keysB.history, JSON.stringify([makeSampleSession("userA", 7), makeSampleSession("userB", 2)]));
  const loadedB = loadScopedWorkspaceCache("userB", storage);
  assert.equal(loadedB.sessions.length, 1);
  assert.equal(loadedB.sessions[0].ownerId, "userB");

  // Clearing userB on logout must leave userA completely intact.
  clearUserStorage("userB", storage);
  const loadedA = loadScopedWorkspaceCache("userA", storage);
  assert.equal(loadedA.profile.subjectId, "SUBJ-AAA");
  assert.equal(loadedA.sessions.length, 1);
  assert.equal(loadScopedWorkspaceCache("userB", storage).sessions.length, 0);
});

test("stale async hydration during rapid account switching is discarded via epoch guard", async () => {
  const sim = createInMemoryFirestoreSimulator();
  const storage = createMemoryStorage();
  let epoch = 1;

  const slowCloud = {
    ...sim.cloud,
    async fetchUserProfile(uid) {
      if (uid === "slow_A") {
        await new Promise((r) => setTimeout(r, 30));
      }
      return sim.cloud.fetchUserProfile(uid);
    }
  };

  const promiseA = hydrateAuthenticatedAccount({
    uid: "slow_A",
    cloud: slowCloud,
    storage,
    isCurrent: () => epoch === 1
  });

  // Switch account before slow_A resolves.
  epoch = 2;
  const resultB = await hydrateAuthenticatedAccount({
    uid: "fast_B",
    cloud: slowCloud,
    storage,
    isCurrent: () => epoch === 2
  });
  const resultA = await promiseA;

  assert.equal(resultA, null);
  assert.equal(resultB.profile.ownerId, "fast_B");
  assert.equal(sim.users.has("slow_A"), false);
});

test("mergeUserSessionsDeduplicated filters out any foreign-owned session records", () => {
  const merged = mergeUserSessionsDeduplicated(
    "uid_1",
    [makeSampleSession("uid_1", 1), makeSampleSession("uid_2", 2)],
    [makeSampleSession("uid_1", 1), makeSampleSession("uid_1", 3)]
  );
  assert.equal(merged.length, 2);
  assert.ok(merged.every((s) => s.ownerId === "uid_1"));
});

test("clearLegacySharedStorage safely scrubs legacy shared localStorage keys", () => {
  const storage = createMemoryStorage();
  for (const key of LEGACY_SHARED_KEYS) {
    storage.setItem(key, "stale");
  }
  clearLegacySharedStorage(storage);
  for (const key of LEGACY_SHARED_KEYS) {
    assert.equal(storage.getItem(key), null);
  }
});

test("paginated account hydration loads bounded page and skips redundant legacy session query when experiments exist", async () => {
  const sim = createInMemoryFirestoreSimulator();
  const storage = createMemoryStorage();
  const uid = "uid_paginated";
  const baseProfile = { ...createDefaultProfile(uid), ownerId: uid, exp: 300, completedCount: 3 };
  sim.users.set(uid, baseProfile);
  sim.recordCompletedExperiment(uid, makeSampleSession(uid, 1), baseProfile);
  sim.recordCompletedExperiment(uid, makeSampleSession(uid, 2), baseProfile);
  sim.recordCompletedExperiment(uid, makeSampleSession(uid, 3), baseProfile);

  let legacyCalls = 0;
  let pageRequestedSize = 0;
  const paginatedCloud = {
    ...sim.cloud,
    async fetchLegacySessions() {
      legacyCalls += 1;
      return [];
    },
    async fetchUserExperimentsPage(targetUid, { pageSize }) {
      pageRequestedSize = pageSize;
      const all = Array.from(sim.experiments.get(targetUid).values());
      return {
        items: all.slice(0, 2),
        cursor: "cursor-2",
        hasMore: true
      };
    }
  };

  const hydrated = await hydrateAuthenticatedAccount({
    uid,
    cloud: paginatedCloud,
    storage
  });
  assert.equal(pageRequestedSize, 12);
  assert.equal(hydrated.sessions.length, 2);
  assert.equal(hydrated.hasMoreExperiments, true);
  assert.equal(hydrated.experimentsCursor, "cursor-2");
  assert.equal(legacyCalls, 0);
});

