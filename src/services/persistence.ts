import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ExperimentScenario,
  ExperimentSession,
  SubjectProfile,
} from '../types/experiment';
import { createDefaultProfile } from '../utils/progression';

const LOCAL_PROFILE_KEY = 'the_human_experiment_profile_v1';
const LOCAL_SESSIONS_KEY = 'the_human_experiment_sessions_v1';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function loadLocalProfile(): SubjectProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return createDefaultProfile('local-subject');
    const parsed = JSON.parse(raw) as Partial<SubjectProfile>;
    return { ...createDefaultProfile('local-subject'), ...parsed };
  } catch {
    return createDefaultProfile('local-subject');
  }
}

export function saveLocalProfile(profile: SubjectProfile): void {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalSessions(): ExperimentSession[] {
  try {
    const raw = localStorage.getItem(LOCAL_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExperimentSession[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalSessions(sessions: ExperimentSession[]): void {
  try {
    localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(sessions.slice(0, 100)));
  } catch {
    // ignore storage quota errors
  }
}

export function clearLocalData(): void {
  try {
    localStorage.removeItem(LOCAL_PROFILE_KEY);
    localStorage.removeItem(LOCAL_SESSIONS_KEY);
  } catch {
    // ignore
  }
}

export async function fetchUserProfileFromCloud(uid: string): Promise<SubjectProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      ownerId: String(d.ownerId || uid),
      subjectId: String(d.subjectId || 'SUBJ-001'),
      intensity: (d.intensity as SubjectProfile['intensity']) || 'standard',
      preferredCategories: Array.isArray(d.preferredCategories)
        ? (d.preferredCategories as SubjectProfile['preferredCategories'])
        : ['MORALITY', 'SURVIVAL', 'TRUST', 'POWER', 'IDENTITY', 'THE UNKNOWN'],
      timedDecisions: Boolean(d.timedDecisions),
      followUpEnabled: d.followUpEnabled !== false,
      soundEnabled: Boolean(d.soundEnabled),
      exp: Number(d.exp || 0),
      classification: (d.classification as SubjectProfile['classification']) || 'OBSERVER',
      completedCount: Number(d.completedCount || 0),
      achievements: Array.isArray(d.achievements) ? (d.achievements as string[]) : [],
      unlockedSecrets: Array.isArray(d.unlockedSecrets) ? (d.unlockedSecrets as string[]) : [],
      onboarded: true,
      createdAt: toIsoString(d.createdAt),
      updatedAt: toIsoString(d.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createOrUpdateCloudProfile(
  uid: string,
  profile: SubjectProfile,
  mode: 'create' | 'preferences' | 'progression',
): Promise<void> {
  const path = `users/${uid}`;
  const fullCreatePayload = () => ({
    ownerId: uid,
    subjectId: profile.subjectId.slice(0, 32),
    intensity: profile.intensity,
    preferredCategories: profile.preferredCategories.slice(0, 6),
    timedDecisions: Boolean(profile.timedDecisions),
    followUpEnabled: Boolean(profile.followUpEnabled),
    soundEnabled: Boolean(profile.soundEnabled),
    exp: Math.max(0, Math.min(1000000, Math.round(profile.exp))),
    classification: profile.classification,
    completedCount: Math.max(0, Math.min(10000, Math.round(profile.completedCount))),
    achievements: profile.achievements.slice(0, 24),
    unlockedSecrets: profile.unlockedSecrets.slice(0, 10),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    if (mode === 'create') {
      await setDoc(doc(db, 'users', uid), fullCreatePayload());
    } else if (mode === 'preferences') {
      const ref = doc(db, 'users', uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, fullCreatePayload());
      } else {
        await updateDoc(ref, {
          subjectId: profile.subjectId.slice(0, 32),
          intensity: profile.intensity,
          preferredCategories: profile.preferredCategories.slice(0, 6),
          timedDecisions: Boolean(profile.timedDecisions),
          followUpEnabled: Boolean(profile.followUpEnabled),
          soundEnabled: Boolean(profile.soundEnabled),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      const ref = doc(db, 'users', uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, fullCreatePayload());
      } else {
        await updateDoc(ref, {
          exp: Math.max(0, Math.min(1000000, Math.round(profile.exp))),
          classification: profile.classification,
          completedCount: Math.max(0, Math.min(10000, Math.round(profile.completedCount))),
          achievements: profile.achievements.slice(0, 24),
          unlockedSecrets: profile.unlockedSecrets.slice(0, 10),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(
      err,
      mode === 'create' ? OperationType.CREATE : OperationType.UPDATE,
      path,
    );
  }
}

export async function saveExperimentTemplateToCloud(
  uid: string,
  scenario: ExperimentScenario,
): Promise<void> {
  const safeId = (scenario.experimentId || `exp_${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  const path = `experiments/${safeId}`;
  try {
    await setDoc(doc(db, 'experiments', safeId), {
      experimentId: safeId,
      title: (scenario.title || 'Untitled Experiment').slice(0, 180),
      category: scenario.category,
      difficulty: scenario.difficulty,
      scenario: (scenario.scenario || '').slice(0, 4000),
      objective: (scenario.objective || '').slice(0, 1000),
      choices: (Array.isArray(scenario.choices) ? scenario.choices : []).slice(0, 4),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchUserSessionsFromCloud(uid: string): Promise<ExperimentSession[]> {
  const path = 'sessions';
  try {
    const q = query(collection(db, 'sessions'), where('userId', '==', uid));
    const snap = await getDocs(q);
    const items = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        sessionId: String(d.sessionId || docSnap.id),
        userId: String(d.userId || uid),
        experimentId: String(d.experimentId || ''),
        experimentTitle: String(d.experimentTitle || 'Untitled Trial'),
        category: d.category,
        difficulty: d.difficulty,
        status: d.status || 'completed',
        decisions: Array.isArray(d.decisions) ? d.decisions : [],
        reasoning: String(d.reasoning || ''),
        confidence: Number(d.confidence ?? 50),
        revised: Boolean(d.revised),
        consequences: d.consequences,
        interrogation: Array.isArray(d.interrogation) ? d.interrogation : [],
        analysis: d.analysis,
        personalNotes: String(d.personalNotes || ''),
        expEarned: Number(d.expEarned || 0),
        createdAt: toIsoString(d.createdAt),
        updatedAt: toIsoString(d.updatedAt),
        completedAt: d.completedAt ? toIsoString(d.completedAt) : undefined,
      } as ExperimentSession;
    });
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCompletedSessionToCloud(
  uid: string,
  session: ExperimentSession,
): Promise<void> {
  const safeId = (session.sessionId || `sess_${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  const safeExpId = (session.experimentId || 'exp_local')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  const path = `sessions/${safeId}`;
  try {
    await setDoc(doc(db, 'sessions', safeId), {
      sessionId: safeId,
      userId: uid,
      experimentId: safeExpId,
      experimentTitle: session.experimentTitle.slice(0, 180),
      category: session.category,
      difficulty: session.difficulty,
      status: 'completed',
      decisions: session.decisions.slice(0, 10),
      reasoning: session.reasoning.slice(0, 4000),
      confidence: Math.max(0, Math.min(100, Math.round(session.confidence))),
      revised: Boolean(session.revised),
      consequences: session.consequences,
      interrogation: session.interrogation.slice(0, 30),
      analysis: session.analysis,
      personalNotes: session.personalNotes.slice(0, 4000),
      expEarned: Math.max(0, Math.min(2000, Math.round(session.expEarned))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      completedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSessionNotesInCloud(
  sessionId: string,
  personalNotes: string,
): Promise<void> {
  const safeId = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `sessions/${safeId}`;
  try {
    await updateDoc(doc(db, 'sessions', safeId), {
      personalNotes: personalNotes.slice(0, 4000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteSessionFromCloud(sessionId: string): Promise<void> {
  const safeId = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `sessions/${safeId}`;
  try {
    await deleteDoc(doc(db, 'sessions', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
