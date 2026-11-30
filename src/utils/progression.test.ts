import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSessionExp,
  computeUnlockedSecrets,
  deriveClassification,
  evaluateNewAchievements,
  getNextClassificationTier,
  validateSubjectId,
} from './progression';
import type { ExperimentSession } from '../types/experiment';

test('validateSubjectId enforces blueprint regex and length bounds', () => {
  assert.equal(validateSubjectId('A').valid, false);
  assert.equal(validateSubjectId('SUBJ-409').valid, true);
  assert.equal(validateSubjectId('SUBJ 409').valid, false);
  assert.equal(validateSubjectId('a'.repeat(33)).valid, false);
  assert.equal(validateSubjectId('  Subj_01  ').normalized, 'Subj_01');
});

test('calculateSessionExp rewards thoughtful engagement without moral bias', () => {
  const minimal = calculateSessionExp({
    difficulty: 'STANDARD',
    reasoningLength: 0,
    interrogationCount: 0,
    revised: false,
    usedFreeForm: false,
    timedMode: false,
    isNewCategory: false,
  });
  const deep = calculateSessionExp({
    difficulty: 'CRITICAL',
    reasoningLength: 120,
    interrogationCount: 3,
    revised: true,
    usedFreeForm: true,
    timedMode: true,
    isNewCategory: true,
    isSecret: true,
  });
  assert.equal(minimal, 80);
  assert.ok(deep > minimal);
  assert.ok(deep <= 500);
});

test('deriveClassification and getNextClassificationTier advance cleanly', () => {
  assert.equal(deriveClassification(0), 'OBSERVER');
  assert.equal(deriveClassification(150), 'ANALYST');
  assert.equal(deriveClassification(1300), 'UNKNOWN VARIABLE');

  const mid = getNextClassificationTier(250);
  assert.equal(mid.current.title, 'ANALYST');
  assert.equal(mid.next?.title, 'STRATEGIST');
  assert.equal(mid.progressPercent, 50);

  const max = getNextClassificationTier(2000);
  assert.equal(max.next, null);
  assert.equal(max.progressPercent, 100);
});

test('computeUnlockedSecrets unlocks progressively by completed experiment count', () => {
  assert.deepEqual(computeUnlockedSecrets(0), []);
  assert.deepEqual(computeUnlockedSecrets(1), ['SECRET_001']);
  assert.equal(computeUnlockedSecrets(5).length, 5);
});

test('evaluateNewAchievements awards engagement milestones accurately', () => {
  const sampleSession: ExperimentSession = {
    sessionId: 'sess_1',
    userId: 'u1',
    experimentId: 'exp_1',
    experimentTitle: 'Trial One',
    category: 'MORALITY',
    difficulty: 'STANDARD',
    status: 'completed',
    decisions: [
      {
        stage: 1,
        choiceId: 'freeform',
        choiceLabel: 'Split the dose',
        isFreeForm: true,
        reasoning: 'Because delaying both losses buys time for synthesis.',
        confidence: 70,
        timeSpentSeconds: 18,
        timestamp: new Date().toISOString(),
      },
    ],
    reasoning: 'Because delaying both losses buys time for synthesis.',
    confidence: 70,
    revised: true,
    consequences: {
      immediateOutcome: 'Outcome',
      longTermRipple: 'Ripple',
      hiddenVariableExposed: 'Var',
      tensionShift: 'Shift',
      eveOpeningChallenge: 'Challenge',
    },
    interrogation: [
      { role: 'eve', content: 'Q1', timestamp: '' },
      { role: 'subject', content: 'A1', timestamp: '' },
      { role: 'eve', content: 'Q2', timestamp: '' },
      { role: 'subject', content: 'A2', timestamp: '' },
    ],
    analysis: {
      decisionSummary: '',
      moralFramework: '',
      riskApproach: '',
      consistencyCheck: '',
      alternativePaths: '',
      eveObservation: '',
      finalQuestion: '',
      metrics: {
        deliberation: 80,
        consistency: 65,
        uncertaintyTolerance: 75,
        empathyWeight: 70,
        utilityWeight: 85,
      },
      uncertaintyDisclaimer: '',
    },
    personalNotes: '',
    expEarned: 180,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const badges = evaluateNewAchievements([], sampleSession, [], true);
  assert.ok(badges.includes('first_contact'));
  assert.ok(badges.includes('reasoned_mind'));
  assert.ok(badges.includes('second_thought'));
  assert.ok(badges.includes('cross_examined'));
  assert.ok(badges.includes('unscripted_path'));
  assert.ok(badges.includes('under_pressure'));
});
