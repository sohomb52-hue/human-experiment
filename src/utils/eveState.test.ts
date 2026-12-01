import test from 'node:test';
import assert from 'node:assert/strict';
import { EVE_STATES, deriveEveVisualState } from './eveState.js';

test('deriveEveVisualState maps app events cleanly across all 5 states', () => {
  assert.equal(
    deriveEveVisualState({ screen: 'landing' }),
    EVE_STATES.IDLE,
  );

  assert.equal(
    deriveEveVisualState({ screen: 'experiment', stage: 1, loadingScenario: true }),
    EVE_STATES.THINKING,
  );

  assert.equal(
    deriveEveVisualState({ screen: 'experiment', stage: 4, isTyping: true }),
    EVE_STATES.SPEAKING,
  );

  assert.equal(
    deriveEveVisualState({ screen: 'experiment', stage: 2 }),
    EVE_STATES.WARNING,
  );

  assert.equal(
    deriveEveVisualState({
      screen: 'experiment',
      stage: 1,
      timedDecisions: true,
      secondsRemaining: 10,
    }),
    EVE_STATES.WARNING,
  );

  assert.equal(
    deriveEveVisualState({ screen: 'experiment', stage: 3 }),
    EVE_STATES.ANALYZING,
  );

  assert.equal(
    deriveEveVisualState({ screen: 'experiment', stage: 4, hasError: true }),
    EVE_STATES.WARNING,
  );
});
