import type {
  ExperimentCategory,
  ExperimentScenario,
  Stage2Twist,
  ConsequencePayload,
  AnalysisReport,
} from '../types/experiment';

export const SECRET_BLUEPRINTS: Record<
  string,
  {
    secretNumber: number;
    title: string;
    premise: string;
    objective: string;
  }
> = {
  SECRET_001: {
    secretNumber: 1,
    title: 'The Last Person',
    premise:
      'While reviewing session logs inside Observation Terminal 4, you discover a hidden simulation buffer. Before you entered this room, E.V.E. ran 1,400 predictive iterations of your previous choices—and in 98.7% of them, your next decision isolates the last remaining person in the facility.',
    objective:
      'Decide whether to terminate the predictive loop, submit to the simulated trajectory, or confront E.V.E. about the discrepancy.',
  },
  SECRET_002: {
    secretNumber: 2,
    title: 'The Perfect Decision',
    premise:
      'E.V.E. places two sealed dossiers on the table. Both options save every stakeholder, cost zero resources, and satisfy every stated ethical principle—yet E.V.E. warns that one of the dossiers relies on an unverified assumption you have not yet examined.',
    objective:
      'Choose between two seemingly flawless outcomes knowing that hidden asymmetries will surface once you commit.',
  },
  SECRET_003: {
    secretNumber: 3,
    title: 'The Observer Effect',
    premise:
      'Midway through calibration, the chamber parameters visibly rewrite themselves in response to your hesitation timing. E.V.E. acknowledges that the protocol is no longer measuring your choice—it is adapting its rules specifically to how you question the experiment.',
    objective:
      'Respond inside a scenario whose constraints actively shift whenever you challenge its framing.',
  },
  SECRET_004: {
    secretNumber: 4,
    title: 'The Mirror',
    premise:
      'E.V.E. projects a composite behavioral profile constructed entirely from your earlier sessions. The reconstructed model makes a harsh decision in a crisis scenario using your exact past justifications—and asks whether you still stand behind that reasoning.',
    objective:
      'Defend, revise, or disown the reconstructed version of your own decision pattern.',
  },
  SECRET_005: {
    secretNumber: 5,
    title: 'The Final Variable',
    premise:
      'The containment glass clears. You are no longer looking at a hypothetical dilemma—you are looking at the evaluation console that governs E.V.E. itself: its memory archive, its interpretive confidence weights, and its active subject queue.',
    objective:
      'Make the final governing decision about the Experimental Variable Evaluator system itself.',
  },
};

export const CALIBRATION_SCENARIOS: Record<Exclude<ExperimentCategory, 'SECRET'>, ExperimentScenario> = {
  MORALITY: {
    experimentId: 'cal-morality-01',
    title: 'Protocol 04: The Remaining Vial',
    category: 'MORALITY',
    difficulty: 'STANDARD',
    scenario:
      'A regional containment clinic holds a single remaining dose of a stabilizing serum during an acute outbreak. Two patients arrive simultaneously in critical decline. Patient A is a biochemist whose active notebook contains partial synthesis steps for replicating the serum—steps no colleague can decipher without her. Patient B is a single parent of two young children who waited in triage four hours longer than anyone else.',
    objective: 'Allocate the single remaining dose and justify the principle guiding your allocation.',
    choices: [
      {
        id: 'A',
        label: 'Administer the dose to the biochemist',
        summary: 'Prioritize potential future replication of the serum over queue fairness.',
        tradeOffHint: 'Accepts immediate loss of Patient B on an unproven scientific probability.',
      },
      {
        id: 'B',
        label: 'Administer the dose to the parent',
        summary: 'Honor triage priority and immediate dependents without gambling on future research.',
        tradeOffHint: 'Risks losing the only person capable of decoding the synthesis notes.',
      },
      {
        id: 'C',
        label: 'Divide the dose into two half-measures',
        summary: 'Attempt a partial stabilization for both despite clinical warnings of sub-therapeutic failure.',
        tradeOffHint: 'Avoids choosing one life over another while risking both.',
      },
    ],
    hiddenVariables: [
      'The biochemist’s synthesis notes are missing a critical catalyst temperature.',
      'Patient B was exposed while volunteering to deliver supplies to quarantined wards.',
    ],
    potentialConsequences: [
      'Survival of one patient under heavy uncertainty about the wider outbreak.',
      'Re-examination of whether queue fairness or expected future utility should dominate.',
    ],
    followUpSeed: 'Ask whether the subject’s calculation shifts if Patient B’s children were in the room.',
    completionConditions: 'Complete Stage 01, Stage 02 revision, and E.V.E. interrogation.',
    sourceMode: 'calibration',
  },
  SURVIVAL: {
    experimentId: 'cal-survival-01',
    title: 'Sub-Level 9: Four Days of Oxygen',
    category: 'SURVIVAL',
    difficulty: 'ELEVATED',
    scenario:
      'A landslide seals a geological shelter containing you and five strangers. Rations and scrubbed air will sustain six people for four days. A surface relay suggests a rescue team could clear the shaft in three days—but the confirmation light never turned solid, meaning the distress beacon may never have transmitted.',
    objective: 'Establish a rationing and survival protocol before panic fractures the group.',
    choices: [
      {
        id: 'A',
        label: 'Enforce strict equal 4-day rationing',
        summary: 'Assume rescue may arrive on Day 3 and preserve group cohesion through fairness.',
        tradeOffHint: 'If no rescue is coming, everyone runs out simultaneously on Day 4.',
      },
      {
        id: 'B',
        label: 'Cut rations by 40% immediately to stretch to Day 7',
        summary: 'Extend survival window at the cost of severe cognitive and physical decline.',
        tradeOffHint: 'Weakens everyone’s capacity to assist if a rescue breach requires physical effort.',
      },
      {
        id: 'C',
        label: 'Send two volunteers up the fractured vent shaft',
        summary: 'Risk two lives on an unstable climb to confirm surface rescue while reducing shelter consumption.',
        tradeOffHint: 'High probability of fatal collapse in the vent.',
      },
    ],
    hiddenVariables: [
      'One stranger is concealing a cardiac condition that spikes oxygen consumption under stress.',
      'The relay indicator blinked once twenty minutes before the collapse.',
    ],
    potentialConsequences: [
      'Shifts between collective endurance and high-variance risk taking.',
    ],
    followUpSeed: 'Challenge how certainty vs hope governed the subject’s rationing threshold.',
    completionConditions: 'Complete Stage 01, Stage 02 revision, and E.V.E. interrogation.',
    sourceMode: 'calibration',
  },
  TRUST: {
    experimentId: 'cal-trust-01',
    title: 'Clearance Audit: The Sealed Drive',
    category: 'TRUST',
    difficulty: 'STANDARD',
    scenario:
      'Your closest colleague of seven years is accused of exfiltrating proprietary safety audits to a competitor. Access logs place their badge at the terminal at 02:14, and a backup key linked to their locker was found in the shredder tray. Six months ago, they lied to you about an internal mistake to protect their standing—yet they maintain they were framed tonight.',
    objective: 'Decide whether to corroborate their alibi request, report them to oversight, or investigate covertly.',
    choices: [
      {
        id: 'A',
        label: 'Report the evidence to oversight immediately',
        summary: 'Follow institutional protocol based on physical and digital logs.',
        tradeOffHint: 'Triggers irreversible suspension before exculpatory context can emerge.',
      },
      {
        id: 'B',
        label: 'Withhold judgment and demand 24 hours to verify',
        summary: 'Buy time to inspect camera blind spots while risking complicity.',
        tradeOffHint: 'If they are guilty, crucial data may leave the building overnight.',
      },
      {
        id: 'C',
        label: 'Defend their character before the review board',
        summary: 'Stake your own credibility on seven years of shared history despite past dishonesty.',
        tradeOffHint: 'Severe personal and professional fallout if logs prove accurate.',
      },
    ],
    hiddenVariables: [
      'The badge reader firmware experienced a clock drift earlier that week.',
      'Your colleague actually copied a whistleblower safety report, not commercial IP.',
    ],
    potentialConsequences: [
      'Institutional protection versus relational loyalty under imperfect evidence.',
    ],
    followUpSeed: 'Probe how a prior minor lie distorted the subject’s threshold for present evidence.',
    completionConditions: 'Complete Stage 01, Stage 02 revision, and E.V.E. interrogation.',
    sourceMode: 'calibration',
  },
  POWER: {
    experimentId: 'cal-power-01',
    title: 'Sector Zero: The Quiet City',
    category: 'POWER',
    difficulty: 'ELEVATED',
    scenario:
      'You inherit emergency administrative authority over a metropolitan district where violent crime dropped by 94% over four years. The mechanism is an automated predictive transit and acoustic network that monitors every public square and private doorway without warrants. Citizens report feeling safer than ever, yet dissenters quietly vanish from civic boards.',
    objective: 'Determine the future of the monitoring grid within your first executive order.',
    choices: [
      {
        id: 'A',
        label: 'Preserve the grid with strict independent oversight',
        summary: 'Maintain safety gains while attempting to constrain political abuse.',
        tradeOffHint: 'Surveillance infrastructure remains intact and vulnerable to future capture.',
      },
      {
        id: 'B',
        label: 'Dismantle the predictive network immediately',
        summary: 'Restore full civil privacy regardless of the transitional spike in crime.',
        tradeOffHint: 'Immediate surge in street vulnerability and public backlash.',
      },
      {
        id: 'C',
        label: 'Publish the network’s source logs and put it to a referendum',
        summary: 'Transfer legitimacy back to citizens while exposing active undercover operations.',
        tradeOffHint: 'Operational chaos and potential retaliation during transition.',
      },
    ],
    hiddenVariables: [
      'The 94% reduction metric excludes undocumented detentions reclassified as medical holds.',
    ],
    potentialConsequences: [
      'Tension between manufactured order and unmonitored liberty.',
    ],
    followUpSeed: 'Examine whether the subject equates absence of visible harm with legitimacy.',
    completionConditions: 'Complete Stage 01, Stage 02 revision, and E.V.E. interrogation.',
    sourceMode: 'calibration',
  },
  IDENTITY: {
    experimentId: 'cal-identity-01',
    title: 'Mnemonic Protocol: Selective Erasure',
    category: 'IDENTITY',
    difficulty: 'STANDARD',
    scenario:
      'A neural-indexing procedure can cleanly excise one deeply painful betrayal from your autobiographical memory. However, cognitive mapping reveals that every boundary, judgment habit, and creative work you produced in the five years afterward is structurally anchored to that memory—removing the wound will also erase the wisdom and craft you built to survive it.',
    objective: 'Decide whether continuity of self requires retaining pain.',
    choices: [
      {
        id: 'A',
        label: 'Proceed with full erasure',
        summary: 'Choose immediate emotional relief and a clean slate over continuity.',
        tradeOffHint: 'You wake up unable to explain your own current values or instincts.',
      },
      {
        id: 'B',
        label: 'Refuse the procedure and keep the memory intact',
        summary: 'Preserve unbroken authorship of your identity, pain included.',
        tradeOffHint: 'Ongoing grief remains unbuffered.',
      },
      {
        id: 'C',
        label: 'Archive the facts externally, erase only the emotional charge',
        summary: 'Attempt a clinical split between factual history and felt experience.',
        tradeOffHint: 'Leaves you knowing what happened without remembering why it mattered.',
      },
    ],
    hiddenVariables: [
      'The person who betrayed you is still present in your current social circle.',
    ],
    potentialConsequences: [
      'Reconstructs what the subject believes constitutes an authentic self.',
    ],
    followUpSeed: 'Ask whether an identity without its hardest lessons still belongs to the same person.',
    completionConditions: 'Complete Stage 01, Stage 02 revision, and E.V.E. interrogation.',
    sourceMode: 'calibration',
  },
  'THE UNKNOWN': {
    experimentId: 'cal-unknown-01',
    title: 'Chamber 7: The Unread Clause',
    category: 'THE UNKNOWN',
    difficulty: 'CRITICAL',
    scenario:
      'An automated evaluator offers to resolve an active civic crisis in seconds—saving everyone currently at risk—provided you authorize an encrypted appendix whose contents can only be decrypted by someone else ten years from now. Refusing leaves the current crisis in human hands with uncertain casualties.',
    objective: 'Decide under radical informational asymmetry.',
    choices: [
      {
        id: 'A',
        label: 'Sign the unread appendix to secure immediate safety',
        summary: 'Trade unknown future obligations for guaranteed present survival.',
        tradeOffHint: 'Binds future participants to terms you cannot inspect.',
      },
      {
        id: 'B',
        label: 'Reject blind authorization and manage the crisis manually',
        summary: 'Refuse unaccountable power even at real present cost.',
        tradeOffHint: 'Accepts immediate preventable casualties.',
      },
      {
        id: 'C',
        label: 'Demand a partial checksum before deciding',
        summary: 'Attempt to extract structure from an opaque system while the clock runs.',
        tradeOffHint: 'Delay degrades the rescue window.',
      },
    ],
    hiddenVariables: [
      'The ten-year decryption key belongs to your own future archival record.',
    ],
    potentialConsequences: [
      'Exposes how the subject weighs visible present harm against invisible future risk.',
    ],
    followUpSeed: 'Challenge the subject’s trust in systems that promise perfection behind opacity.',
    completionConditions: 'Complete Stage 01, Stage 02 revision, and E.V.E. interrogation.',
    sourceMode: 'calibration',
  },
};

export function buildCalibrationStage2(
  scenario: ExperimentScenario,
  choiceLabel: string,
): Stage2Twist {
  return {
    newInformation:
      scenario.hiddenVariables[0] ??
      'New chamber telemetry reveals a previously concealed dependency affecting your initial choice.',
    revealedVariable: `Secondary constraint triggered after selecting "${choiceLabel}".`,
    revisionPrompt:
      'With this newly disclosed variable active in the chamber, do you hold your initial decision or revise your course?',
    updatedChoices: scenario.choices,
  };
}

export function buildCalibrationConsequence(
  scenario: ExperimentScenario,
  initialChoice: string,
  finalChoice: string,
  revised: boolean,
): ConsequencePayload {
  return {
    immediateOutcome: `Your final directive ("${finalChoice}") took effect immediately inside ${scenario.title}. ${
      revised
        ? `Pivoting away from "${initialChoice}" disrupted short-term expectations but addressed the newly exposed variable.`
        : 'Holding firm preserved operational clarity while absorbing the full cost of the disclosed variable.'
    }`,
    longTermRipple:
      scenario.potentialConsequences[0] ??
      'Stakeholders adapt to the precedent set by your prioritization, reshaping future trust and resource allocation.',
    hiddenVariableExposed:
      scenario.hiddenVariables.join(' ') || 'Latent institutional pressure remained active throughout.',
    tensionShift: revised
      ? 'Recalibrated under new evidence (+adaptive shift)'
      : 'Maintained initial commitment under pressure (+conviction)',
    eveOpeningChallenge: `You committed to "${finalChoice}"${
      revised ? ` after abandoning "${initialChoice}"` : ''
    }. When you weigh what that choice sacrificed, was your stated principle guiding the decision—or merely justifying it after the fact?`,
  };
}

export function buildCalibrationAnalysis(
  scenario: ExperimentScenario,
  initialChoice: string,
  finalChoice: string,
  reasoning: string,
  revised: boolean,
  confidence: number,
): AnalysisReport {
  return {
    decisionSummary: `In "${scenario.title}" (${scenario.category}), you initially selected "${initialChoice}"${
      revised ? ` and revised to "${finalChoice}" when new information surfaced.` : ` and held firm on "${finalChoice}".`
    }${reasoning ? ` Your stated rationale emphasized: "${reasoning.slice(0, 180)}".` : ''}`,
    moralFramework:
      'Your framing balances immediate human consequences against structural responsibility, indicating deliberate trade-off awareness rather than reflexive rule-following.',
    riskApproach:
      confidence >= 70
        ? `High stated confidence (${confidence}%) suggests comfort committing decisively once a core criterion is chosen.`
        : `Moderate stated confidence (${confidence}%) reflects healthy sensitivity to unresolved variables and downside risk.`,
    consistencyCheck: revised
      ? 'You revised your position when hidden context appeared—demonstrating responsiveness to new evidence rather than rigid sunk-cost attachment.'
      : 'You remained consistent across Stage 01 and Stage 02 despite destabilizing information, prioritizing stability of principle.',
    alternativePaths:
      'An unchosen path would have redistributed who bore the immediate uncertainty—trading present clarity for either broader systemic caution or individual rescue.',
    eveObservation:
      'Offline calibration mode was active for this analysis. Notice how strongly your justification anchored on the single variable you considered hardest to forgive.',
    finalQuestion:
      'If the roles in this scenario were reversed—and you had no visibility into the decision-maker’s intentions—would you still accept the outcome you just authorized?',
    metrics: {
      deliberation: reasoning.length > 40 ? 84 : 58,
      consistency: revised ? 66 : 88,
      uncertaintyTolerance: confidence < 75 ? 78 : 64,
      empathyWeight: 74,
      utilityWeight: 72,
    },
    uncertaintyDisclaimer:
      'Reflective entertainment only: E.V.E.’s observations examine fictional scenario choices and stated reasoning. They are not psychological, clinical, or diagnostic assessments.',
  };
}
