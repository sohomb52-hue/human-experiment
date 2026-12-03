const STANDARD_CATEGORIES = [
  {
    id: "MORALITY",
    name: "Morality",
    code: "DIV-A",
    tagline: "Competing values where every rescue leaves someone behind.",
    exampleDilemma: "One remaining dose of medicine: a researcher near a breakthrough, or a parent with a dependent child."
  },
  {
    id: "SURVIVAL",
    name: "Survival",
    code: "DIV-B",
    tagline: "Scarcity, countdowns, and fragile cooperation under pressure.",
    exampleDilemma: "Five strangers in a shelter, four days of rations, and an unconfirmed rescue signal."
  },
  {
    id: "TRUST",
    name: "Trust",
    code: "DIV-C",
    tagline: "Loyalty versus evidence when history clouds the present.",
    exampleDilemma: "Your closest confidant is accused of theft with convincing evidence\u2014and a past history of lying to you."
  },
  {
    id: "POWER",
    name: "Power",
    code: "DIV-D",
    tagline: "Authority, surveillance, and the cost of manufactured order.",
    exampleDilemma: "A city without crime, sustained only by continuous monitoring of every citizen."
  },
  {
    id: "IDENTITY",
    name: "Identity",
    code: "DIV-E",
    tagline: "Memory, continuity of self, and irreversible personal trade-offs.",
    exampleDilemma: "Erase one painful memory\u2014along with every lesson and strength you built from it."
  },
  {
    id: "THE UNKNOWN",
    name: "The Unknown",
    code: "DIV-F",
    tagline: "Asymmetric information, anomalies, and rules that shift mid-trial.",
    exampleDilemma: "A chamber offers certainty only if you accept terms whose true variables remain concealed."
  }
];
const SECRET_EXPERIMENTS = [
  {
    secretId: "SECRET_001",
    secretNumber: 1,
    code: "EXP-001",
    title: "The Last Person",
    subtitle: "Simulation Anomaly",
    unlockRequirementCount: 1,
    description: "You discover telemetry showing E.V.E. has been simulating your previous choices inside a closed predictive loop."
  },
  {
    secretId: "SECRET_002",
    secretNumber: 2,
    code: "EXP-002",
    title: "The Perfect Decision",
    subtitle: "Symmetrical Dilemma",
    unlockRequirementCount: 2,
    description: "Two options appear completely ethical and optimal\u2014until sequential revelations destabilize both."
  },
  {
    secretId: "SECRET_003",
    secretNumber: 3,
    code: "EXP-003",
    title: "The Observer Effect",
    subtitle: "Protocol Shift",
    unlockRequirementCount: 3,
    description: "The experimental chamber alters its own constraints the moment you question who designed its rules."
  },
  {
    secretId: "SECRET_004",
    secretNumber: 4,
    code: "EXP-004",
    title: "The Mirror",
    subtitle: "Behavioral Reconstruction",
    unlockRequirementCount: 4,
    description: "A reconstructed composite of your earlier choices stands across from you, demanding a defense."
  },
  {
    secretId: "SECRET_005",
    secretNumber: 5,
    code: "EXP-005",
    title: "The Final Variable",
    subtitle: "System Authorization",
    unlockRequirementCount: 5,
    description: "The final protocol places control of the Experimental Variable Evaluator itself in your hands."
  }
];
const CLASSIFICATION_TIERS = [
  {
    title: "OBSERVER",
    minExp: 0,
    description: "Initial intake status. Watching variables before committing to a pattern."
  },
  {
    title: "ANALYST",
    minExp: 150,
    description: "Articulates reasoning clearly and weighs unseen contingencies."
  },
  {
    title: "STRATEGIST",
    minExp: 350,
    description: "Adapts frameworks calmly when new information invalidates prior assumptions."
  },
  {
    title: "CONTRARIAN",
    minExp: 600,
    description: "Challenges the premise of binary choices and interrogates hidden incentives."
  },
  {
    title: "ETHICIST",
    minExp: 900,
    description: "Balances human consequence with principle across competing moral lenses."
  },
  {
    title: "UNKNOWN VARIABLE",
    minExp: 1300,
    description: "Resists simple prediction models\u2014even E.V.E. cannot reduce your reasoning to a rule."
  }
];
const ACHIEVEMENTS = [
  {
    id: "first_contact",
    title: "First Contact",
    description: "Complete your first full experiment protocol.",
    expBonus: 25
  },
  {
    id: "reasoned_mind",
    title: "Reasoned Mind",
    description: "Provide substantive written reasoning (>= 40 characters) during a trial.",
    expBonus: 20
  },
  {
    id: "second_thought",
    title: "Second Thought",
    description: "Reconsider and revise a decision when new variables emerged.",
    expBonus: 25
  },
  {
    id: "held_the_line",
    title: "Steady Conviction",
    description: "Hold firm on your initial decision after Stage 02 pressure.",
    expBonus: 20
  },
  {
    id: "cross_examined",
    title: "Cross-Examined",
    description: "Engage in E.V.E. interrogation with at least two subject responses.",
    expBonus: 30
  },
  {
    id: "unscripted_path",
    title: "Unscripted Path",
    description: "Submit a free-form action instead of selecting a predefined option.",
    expBonus: 30
  },
  {
    id: "under_pressure",
    title: "Under Pressure",
    description: "Complete an experiment with timed decisions enabled.",
    expBonus: 25
  },
  {
    id: "polymath",
    title: "Division Explorer",
    description: "Complete experiments across at least 3 distinct divisions.",
    expBonus: 50
  },
  {
    id: "archivist",
    title: "Field Archivist",
    description: "Record personal reflection notes on a completed experiment.",
    expBonus: 15
  },
  {
    id: "anomaly_breach",
    title: "Anomaly Breach",
    description: "Complete at least one Secret Experiment protocol.",
    expBonus: 60
  }
];
function validateSubjectId(raw) {
  const trimmed = raw.trim();
  if (trimmed.length < 2) {
    return { valid: false, error: "Subject ID must be at least 2 characters.", normalized: trimmed };
  }
  if (trimmed.length > 32) {
    return { valid: false, error: "Subject ID must be 32 characters or fewer.", normalized: trimmed };
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return {
      valid: false,
      error: "Use only letters, numbers, hyphens (-), or underscores (_).",
      normalized: trimmed
    };
  }
  return { valid: true, normalized: trimmed };
}
function generateRandomSubjectId() {
  const num = Math.floor(100 + Math.random() * 900);
  const suffixes = ["A", "K", "V", "X", "N", "R"];
  const letter = suffixes[Math.floor(Math.random() * suffixes.length)];
  return `SUBJ-${num}${letter}`;
}
function calculateSessionExp(input) {
  let exp = 80;
  if (input.difficulty === "ELEVATED") exp += 30;
  if (input.difficulty === "CRITICAL") exp += 60;
  if (input.reasoningLength >= 25) exp += 25;
  if (input.reasoningLength >= 100) exp += 20;
  exp += Math.min(input.interrogationCount, 4) * 15;
  if (input.revised) exp += 15;
  if (input.usedFreeForm) exp += 20;
  if (input.timedMode) exp += 15;
  if (input.isNewCategory) exp += 25;
  if (input.isSecret) exp += 45;
  return Math.min(exp, 500);
}
function deriveClassification(exp) {
  let current = "OBSERVER";
  for (const tier of CLASSIFICATION_TIERS) {
    if (exp >= tier.minExp) {
      current = tier.title;
    }
  }
  return current;
}
function getNextClassificationTier(exp) {
  let currentIndex = 0;
  for (let i = 0; i < CLASSIFICATION_TIERS.length; i++) {
    if (exp >= CLASSIFICATION_TIERS[i].minExp) {
      currentIndex = i;
    }
  }
  const current = CLASSIFICATION_TIERS[currentIndex];
  const next = CLASSIFICATION_TIERS[currentIndex + 1] ?? null;
  if (!next) {
    return { current, next: null, progressPercent: 100 };
  }
  const span = next.minExp - current.minExp;
  const into = exp - current.minExp;
  const progressPercent = Math.max(0, Math.min(100, Math.round(into / span * 100)));
  return { current, next, progressPercent };
}
function computeUnlockedSecrets(completedCount) {
  return SECRET_EXPERIMENTS.filter((s) => completedCount >= s.unlockRequirementCount).map(
    (s) => s.secretId
  );
}
function evaluateNewAchievements(existing, session, allSessions, timedMode) {
  const earned = new Set(existing);
  earned.add("first_contact");
  if (session.reasoning.trim().length >= 40) {
    earned.add("reasoned_mind");
  }
  if (session.revised) {
    earned.add("second_thought");
  } else {
    earned.add("held_the_line");
  }
  const subjectReplies = session.interrogation.filter((m) => m.role === "subject").length;
  if (subjectReplies >= 2) {
    earned.add("cross_examined");
  }
  if (session.decisions.some((d) => d.isFreeForm)) {
    earned.add("unscripted_path");
  }
  if (timedMode) {
    earned.add("under_pressure");
  }
  const distinctCategories = new Set(
    allSessions.map((s) => s.category)
  );
  distinctCategories.add(session.category);
  if (distinctCategories.size >= 3) {
    earned.add("polymath");
  }
  if (session.category === "SECRET") {
    earned.add("anomaly_breach");
  }
  return Array.from(earned);
}
function deriveLevel(exp) {
  const safeExp = Math.max(0, Number(exp || 0));
  let level = 1;
  for (let i = 0; i < CLASSIFICATION_TIERS.length; i += 1) {
    if (safeExp >= CLASSIFICATION_TIERS[i].minExp) {
      level = i + 1;
    }
  }
  return level;
}
function computeUserStatistics(sessions) {
  const list = Array.isArray(sessions) ? sessions : [];
  if (list.length === 0) {
    return {
      avgConfidence: 0,
      revisionCount: 0,
      holdCount: 0,
      distinctDivisions: 0,
      categoryCounts: {}
    };
  }
  let confSum = 0;
  let revisionCount = 0;
  let holdCount = 0;
  const divisions = /* @__PURE__ */ new Set();
  const categoryCounts = {};
  for (const s of list) {
    confSum += Number(s?.confidence ?? 0);
    if (s?.revised) {
      revisionCount += 1;
    } else {
      holdCount += 1;
    }
    if (s?.category) {
      divisions.add(s.category);
      categoryCounts[s.category] = (categoryCounts[s.category] || 0) + 1;
    }
  }
  return {
    avgConfidence: Math.round(confSum / list.length),
    revisionCount,
    holdCount,
    distinctDivisions: divisions.size,
    categoryCounts
  };
}
function createZeroProgressState(ownerId = "guest") {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return {
    ownerId,
    totalExperiments: 0,
    totalDecisions: 0,
    currentLevel: 1,
    experiencePoints: 0,
    classification: "OBSERVER",
    completedExperiments: [],
    achievements: [],
    unlockedSecrets: [],
    statistics: {
      avgConfidence: 0,
      revisionCount: 0,
      holdCount: 0,
      distinctDivisions: 0,
      categoryCounts: {}
    },
    activeExperiment: null,
    createdAt: now,
    updatedAt: now
  };
}
function computeProgressSnapshot({ uid, profile, sessions, activeExperiment = null, createdAt }) {
  const list = Array.isArray(sessions) ? sessions : [];
  const exp = Math.max(0, Math.round(Number(profile?.exp ?? 0)));
  const totalExperiments = Math.max(list.length, Math.round(Number(profile?.completedCount ?? list.length)));
  const totalDecisions = list.reduce(
    (sum, s) => sum + (Array.isArray(s?.decisions) ? s.decisions.length : 0),
    0
  );
  const completedExperiments = list
    .map((s) => s?.sessionId)
    .filter((id) => typeof id === "string" && id.length > 0)
    .slice(0, 500);
  return {
    ownerId: uid,
    totalExperiments,
    totalDecisions,
    currentLevel: deriveLevel(exp),
    experiencePoints: exp,
    classification: deriveClassification(exp),
    completedExperiments,
    achievements: Array.isArray(profile?.achievements) ? profile.achievements.slice(0, 24) : [],
    unlockedSecrets: Array.isArray(profile?.unlockedSecrets)
      ? profile.unlockedSecrets.slice(0, 10)
      : computeUnlockedSecrets(totalExperiments),
    statistics: computeUserStatistics(list),
    activeExperiment: activeExperiment ?? null,
    createdAt: createdAt || profile?.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function createDefaultProfile(ownerId = "guest") {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return {
    ownerId,
    subjectId: generateRandomSubjectId(),
    intensity: "standard",
    preferredCategories: ["MORALITY", "SURVIVAL", "TRUST", "POWER", "IDENTITY", "THE UNKNOWN"],
    timedDecisions: false,
    followUpEnabled: true,
    soundEnabled: false,
    tutorialCompleted: false,
    gravesHidden: false,
    exp: 0,
    classification: "OBSERVER",
    completedCount: 0,
    achievements: [],
    unlockedSecrets: [],
    onboarded: false,
    createdAt: now,
    updatedAt: now
  };
}
export {
  ACHIEVEMENTS,
  CLASSIFICATION_TIERS,
  SECRET_EXPERIMENTS,
  STANDARD_CATEGORIES,
  calculateSessionExp,
  computeProgressSnapshot,
  computeUnlockedSecrets,
  computeUserStatistics,
  createDefaultProfile,
  createZeroProgressState,
  deriveClassification,
  deriveLevel,
  evaluateNewAchievements,
  generateRandomSubjectId,
  getNextClassificationTier,
  validateSubjectId
};
