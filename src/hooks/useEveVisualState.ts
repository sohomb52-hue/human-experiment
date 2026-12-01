import { useMemo } from 'react';
import type { AppScreen } from '../types/experiment';
import { EVE_STATE_PROFILES, deriveEveVisualState } from '../utils/eveState.js';

export type EveVisualState = 'IDLE' | 'THINKING' | 'SPEAKING' | 'WARNING' | 'ANALYZING';

export interface EveVisualInput {
  screen: AppScreen;
  stage: number;
  loadingScenario: boolean;
  busy: boolean;
  hasError: boolean;
  timedDecisions: boolean;
  secondsRemaining: number;
  isTyping: boolean;
  soundEnabled: boolean;
}

export function useEveVisualState(input: EveVisualInput) {
  const state = useMemo(
    () =>
      deriveEveVisualState({
        screen: input.screen,
        stage: input.stage,
        loadingScenario: input.loadingScenario,
        busy: input.busy,
        hasError: input.hasError,
        timedDecisions: input.timedDecisions,
        secondsRemaining: input.secondsRemaining,
        isTyping: input.isTyping,
        hasAudioPulse: false,
      }) as EveVisualState,
    [
      input.screen,
      input.stage,
      input.loadingScenario,
      input.busy,
      input.hasError,
      input.timedDecisions,
      input.secondsRemaining,
      input.isTyping,
    ],
  );

  const profile = EVE_STATE_PROFILES[state];
  return { state, profile };
}
