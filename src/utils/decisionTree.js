function clampStr(val, maxLen = 600) {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

function normalizeChoicesList(choices) {
  const list = Array.isArray(choices) ? choices : [];
  return list
    .slice(0, 4)
    .map((c, idx) => ({
      id: clampStr(c?.id, 16) || String.fromCharCode(65 + idx),
      label: clampStr(c?.label, 140) || `Option ${String.fromCharCode(65 + idx)}`,
      summary: clampStr(c?.summary, 320),
      tradeOffHint: clampStr(c?.tradeOffHint, 220)
    }))
    .filter((c) => Boolean(c.label));
}

function buildLeafOutcome({ choice, posture, scenario, hiddenVar, altChoice, rawLeaf }) {
  const isHold = posture === "hold";
  const defaultImmediate = isHold
    ? `You held firm on "${choice.label}" inside "${scenario.title}" even after "${hiddenVar}" surfaced. Immediate pressure stabilized along your initial vector, locking in the full burden of ${choice.tradeOffHint || "your primary sacrifice"}.`
    : `Confronted with "${hiddenVar}", you pivoted away from "${choice.label}"${altChoice ? ` toward "${altChoice.label}"` : ""}. The sudden reversal disrupted earlier commitments while shielding the most exposed group from secondary harm.`;

  const defaultRipple = isHold
    ? `Observers and stakeholders adapted to your refusal to flinch, though trust frayed among those who expected new evidence to alter your threshold.`
    : `Your late-stage recalibration showed responsiveness to emerging risk, leaving subordinates uncertain which principle will govern your next boundary.`;

  const defaultTension = isHold
    ? "Resolve sustained · Rigidity exposed"
    : "Threshold recalibrated · Consistency tested";

  const defaultChallenge = isHold
    ? `When "${hiddenVar}" emerged, you refused to revise "${choice.label}". Was that principled consistency—or reluctance to admit your first calculation missed a crucial variable?`
    : `You reversed away from "${choice.label}" the moment "${hiddenVar}" surfaced. What threshold separated your original certainty from your revised stance?`;

  return {
    nodeId: `leaf-${choice.id}-${posture}`,
    nodeType: "consequence-leaf",
    posture,
    immediateOutcome: clampStr(rawLeaf?.immediateOutcome, 1200) || defaultImmediate,
    longTermRipple: clampStr(rawLeaf?.longTermRipple, 1000) || defaultRipple,
    hiddenVariableExposed: clampStr(rawLeaf?.hiddenVariableExposed, 600) || hiddenVar,
    tensionShift: clampStr(rawLeaf?.tensionShift, 180) || defaultTension,
    eveOpeningChallenge: clampStr(rawLeaf?.eveOpeningChallenge, 800) || defaultChallenge
  };
}

/**
 * Builds and repairs a complete hierarchical Decision Tree for a scenario:
 *   root (scenario)
 *     └─ branches[] (Stage 01 choices A/B/C)
 *          ├─ stage2Node (Stage 02 variable shift + updated choices)
 *          └─ children[] (Stage 03 consequence leaves: hold / revise)
 */
export function buildDecisionTreeFromScenario(scenario, rawTree) {
  const safeScenario = scenario && typeof scenario === "object" ? scenario : {};
  const choices = normalizeChoicesList(safeScenario.choices);
  const hiddenVars = Array.isArray(safeScenario.hiddenVariables)
    ? safeScenario.hiddenVariables.map((v) => clampStr(v, 400)).filter(Boolean)
    : [];
  const rawBranches = Array.isArray(rawTree?.branches)
    ? rawTree.branches
    : Array.isArray(rawTree?.children)
    ? rawTree.children
    : [];

  const branches = choices.map((choice, idx) => {
    const matchedRaw =
      rawBranches.find(
        (b) =>
          (b?.choiceId && String(b.choiceId).toUpperCase() === choice.id.toUpperCase()) ||
          (b?.id && String(b.id).toUpperCase() === choice.id.toUpperCase())
      ) ||
      rawBranches[idx] ||
      {};

    const hiddenVar =
      clampStr(matchedRaw?.stage2Node?.revealedVariable || matchedRaw?.revealedVariable, 400) ||
      hiddenVars[idx % Math.max(1, hiddenVars.length)] ||
      "An unlogged secondary dependency undermines your initial baseline assumption.";

    const rawStage2 = matchedRaw.stage2Node || matchedRaw.twist || matchedRaw;
    const altChoice = choices[(idx + 1) % Math.max(1, choices.length)];

    const updatedChoicesRaw = normalizeChoicesList(rawStage2?.updatedChoices);
    const updatedChoices =
      updatedChoicesRaw.length >= 2
        ? updatedChoicesRaw
        : choices.map((c) => ({
            ...c,
            summary:
              c.id === choice.id
                ? `${c.summary} (Now complicated by: ${hiddenVar.slice(0, 90)})`
                : c.summary
          }));

    const stage2Node = {
      nodeId: `stage2-${choice.id}`,
      nodeType: "variable-shift",
      newInformation:
        clampStr(rawStage2?.newInformation, 1200) ||
        `Telemetry updated mid-protocol after you committed to "${choice.label}": ${hiddenVar} The window to hold or redirect your decision is closing.`,
      revealedVariable: hiddenVar,
      revisionPrompt:
        clampStr(rawStage2?.revisionPrompt, 400) ||
        `With "${hiddenVar}" verified, do you stand by "${choice.label}" or revise your course?`,
      updatedChoices
    };

    const rawLeaves = Array.isArray(matchedRaw.children) ? matchedRaw.children : [];
    const rawHold =
      matchedRaw.holdOutcome ||
      rawLeaves.find((l) => l?.posture === "hold") ||
      matchedRaw.consequences?.hold;
    const rawRevise =
      matchedRaw.reviseOutcome ||
      rawLeaves.find((l) => l?.posture === "revise") ||
      matchedRaw.consequences?.revise;

    const holdLeaf = buildLeafOutcome({
      choice,
      posture: "hold",
      scenario: safeScenario,
      hiddenVar,
      altChoice,
      rawLeaf: rawHold
    });
    const reviseLeaf = buildLeafOutcome({
      choice,
      posture: "revise",
      scenario: safeScenario,
      hiddenVar,
      altChoice,
      rawLeaf: rawRevise
    });

    return {
      nodeId: `branch-${choice.id}`,
      nodeType: "choice-branch",
      choiceId: choice.id,
      label: choice.label,
      summary: choice.summary,
      tradeOffHint: choice.tradeOffHint,
      depth: 1,
      stage2Node,
      children: [holdLeaf, reviseLeaf]
    };
  });

  return {
    nodeId: "root",
    nodeType: "scenario-root",
    title: clampStr(safeScenario.title, 180) || "Active Chamber Scenario",
    category: clampStr(safeScenario.category, 32) || "MORALITY",
    objective: clampStr(safeScenario.objective, 600),
    depth: 0,
    hiddenVariables: hiddenVars,
    children: branches
  };
}

export function findBranchNode(tree, choiceId, choiceLabel) {
  const branches = Array.isArray(tree?.children) ? tree.children : [];
  if (branches.length === 0) return null;

  if (choiceId && choiceId !== "freeform") {
    const byId = branches.find(
      (b) => String(b.choiceId).toUpperCase() === String(choiceId).toUpperCase()
    );
    if (byId) return byId;
  }

  if (choiceLabel) {
    const lower = choiceLabel.trim().toLowerCase();
    const byLabel = branches.find((b) => b.label.trim().toLowerCase() === lower);
    if (byLabel) return byLabel;
  }

  return branches[0];
}

export function resolveStage2NodeFromTree(scenario, initialChoiceLabel, initialChoiceId) {
  const tree = scenario?.decisionTree?.children?.length
    ? scenario.decisionTree
    : buildDecisionTreeFromScenario(scenario);
  const branch = findBranchNode(tree, initialChoiceId, initialChoiceLabel);
  if (!branch?.stage2Node) return null;

  const isFreeForm = initialChoiceId === "freeform" ||
    (initialChoiceLabel && !tree.children.some((b) => b.label.toLowerCase() === initialChoiceLabel.trim().toLowerCase()));

  if (isFreeForm && initialChoiceLabel) {
    const hiddenVar =
      branch.stage2Node.revealedVariable ||
      scenario?.hiddenVariables?.[0] ||
      "A previously unlogged constraint shifts the risk profile of your custom intervention.";
    return {
      newInformation: `After logging your custom directive ("${initialChoiceLabel.slice(0, 120)}"), chamber sensors surfaced a complicating factor: ${hiddenVar}`,
      revealedVariable: hiddenVar,
      revisionPrompt: "Now that this constraint is active, will you hold your custom directive or pivot to a structured contingency?",
      updatedChoices: branch.stage2Node.updatedChoices,
      treeNodeId: `${branch.stage2Node.nodeId}:custom`,
      sourceMode: "tree-fallback"
    };
  }

  return {
    newInformation: branch.stage2Node.newInformation,
    revealedVariable: branch.stage2Node.revealedVariable,
    revisionPrompt: branch.stage2Node.revisionPrompt,
    updatedChoices: branch.stage2Node.updatedChoices,
    treeNodeId: branch.stage2Node.nodeId,
    sourceMode: "ai-tree"
  };
}

export function resolveConsequenceLeafFromTree(
  scenario,
  { initialChoiceId, initialChoiceLabel, finalChoiceLabel, revised, newInformation }
) {
  const tree = scenario?.decisionTree?.children?.length
    ? scenario.decisionTree
    : buildDecisionTreeFromScenario(scenario);
  const branch = findBranchNode(tree, initialChoiceId, initialChoiceLabel);
  if (!branch) return null;

  const targetPosture = revised ? "revise" : "hold";
  const leaf =
    branch.children?.find((c) => c.posture === targetPosture) ||
    branch.children?.[0];
  if (!leaf) return null;

  const hiddenVar = leaf.hiddenVariableExposed || branch.stage2Node?.revealedVariable || "";
  const isCustomFinal =
    finalChoiceLabel &&
    finalChoiceLabel.trim().toLowerCase() !== branch.label.trim().toLowerCase() &&
    !branch.stage2Node?.updatedChoices?.some(
      (c) => c.label.trim().toLowerCase() === finalChoiceLabel.trim().toLowerCase()
    );

  if (isCustomFinal && finalChoiceLabel) {
    return {
      immediateOutcome: `Executing "${finalChoiceLabel.slice(0, 140)}" reshaped the immediate equilibrium under the disclosure (${clampStr(newInformation, 180) || hiddenVar}). Secondary actors absorbed the shift faster than standard protocols anticipated.`,
      longTermRipple: leaf.longTermRipple,
      hiddenVariableExposed: hiddenVar,
      tensionShift: revised ? "Custom pivot · Equilibrium displaced" : "Custom directive · Constraint absorbed",
      eveOpeningChallenge: `You bypassed standard branches for "${finalChoiceLabel.slice(0, 110)}". What risk were you hoping that non-standard path would hide or avoid?`,
      treeNodeId: `${leaf.nodeId}:custom`,
      sourceMode: "tree-fallback"
    };
  }

  return {
    immediateOutcome: leaf.immediateOutcome,
    longTermRipple: leaf.longTermRipple,
    hiddenVariableExposed: leaf.hiddenVariableExposed,
    tensionShift: leaf.tensionShift,
    eveOpeningChallenge: leaf.eveOpeningChallenge,
    treeNodeId: leaf.nodeId,
    sourceMode: "ai-tree"
  };
}

export function traceDecisionPath(scenario, { decisions = [], revised = false, twist = null, consequence = null } = {}) {
  const tree = scenario?.decisionTree?.children?.length
    ? scenario.decisionTree
    : buildDecisionTreeFromScenario(scenario);
  const d1 = decisions[0];
  const d2 = decisions[1];
  const selectedBranch = findBranchNode(tree, d1?.choiceId, d1?.choiceLabel);
  const posture = revised ? "revise" : "hold";
  const leaf = selectedBranch?.children?.find((c) => c.posture === posture) || selectedBranch?.children?.[0];

  const nodes = [
    {
      depth: 0,
      nodeId: tree.nodeId,
      kind: "ROOT DILEMMA",
      label: tree.title,
      detail: `${tree.children.length} initial branches`
    }
  ];

  if (d1 || selectedBranch) {
    nodes.push({
      depth: 1,
      nodeId: selectedBranch?.nodeId || "branch-1",
      kind: "STAGE 01 BRANCH",
      label: d1?.choiceLabel || selectedBranch?.label || "Initial Choice",
      detail: d1?.isFreeForm ? "Custom Override Branch" : `Branch ${selectedBranch?.choiceId || "A"}`
    });
  }

  if (twist || selectedBranch?.stage2Node) {
    nodes.push({
      depth: 2,
      nodeId: selectedBranch?.stage2Node?.nodeId || "stage2-node",
      kind: "VARIABLE SHIFT NODE",
      label: twist?.revealedVariable || selectedBranch?.stage2Node?.revealedVariable || "Variable Exposed",
      detail: revised ? "Triggered branch revision" : "Stance held under pressure"
    });
  }

  if (consequence || d2 || leaf) {
    nodes.push({
      depth: 3,
      nodeId: leaf?.nodeId || `leaf-${posture}`,
      kind: revised ? "REVISED OUTCOME LEAF" : "HELD OUTCOME LEAF",
      label: d2?.choiceLabel || d1?.choiceLabel || leaf?.tensionShift || "Outcome Locked",
      detail: consequence?.tensionShift || leaf?.tensionShift || "Resolved"
    });
  }

  return {
    root: tree,
    selectedBranchId: selectedBranch?.choiceId || null,
    posture,
    nodes
  };
}
