import { useMemo } from "react";
import { EVE_STATE_PROFILES, deriveEveVisualState } from "../utils/eveState.js";
function useEveVisualState(input) {
  const state = useMemo(
    () => deriveEveVisualState({
      screen: input.screen,
      stage: input.stage,
      loadingScenario: input.loadingScenario,
      busy: input.busy,
      hasError: input.hasError,
      timedDecisions: input.timedDecisions,
      secondsRemaining: input.secondsRemaining,
      isTyping: input.isTyping,
      hasAudioPulse: false
    }),
    [
      input.screen,
      input.stage,
      input.loadingScenario,
      input.busy,
      input.hasError,
      input.timedDecisions,
      input.secondsRemaining,
      input.isTyping
    ]
  );
  const profile = EVE_STATE_PROFILES[state];
  return { state, profile };
}
export {
  useEveVisualState
};
