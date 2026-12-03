import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDecisionTreeFromScenario,
  findBranchNode,
  resolveConsequenceLeafFromTree,
  resolveStage2NodeFromTree,
  traceDecisionPath
} from "./decisionTree.js";

const SAMPLE_SCENARIO = {
  experimentId: "exp-tree-1",
  title: "Grid Partition",
  category: "MORALITY",
  objective: "Assign backup power.",
  choices: [
    { id: "A", label: "Power Medbay", summary: "Saves ICU", tradeOffHint: "Sector 2 goes dark" },
    { id: "B", label: "Power Telemetry", summary: "Protects beacon", tradeOffHint: "Medbay on battery" }
  ],
  hiddenVariables: ["Medbay battery cells are degraded by 60%."]
};

test("buildDecisionTreeFromScenario builds full 3-level tree with repaired leaves when AI tree is partial", () => {
  const tree = buildDecisionTreeFromScenario(SAMPLE_SCENARIO, {
    branches: [
      {
        choiceId: "A",
        stage2Node: {
          newInformation: "AI disclosed battery leak.",
          revealedVariable: "Degraded battery relay",
          revisionPrompt: "Hold or pivot?"
        },
        holdOutcome: {
          immediateOutcome: "ICU stayed online.",
          longTermRipple: "Sector 2 crew resentful.",
          hiddenVariableExposed: "Relay corroded.",
          tensionShift: "Life support locked · Grid strained",
          eveOpeningChallenge: "Why ignore Sector 2?"
        }
      }
    ]
  });

  assert.equal(tree.nodeType, "scenario-root");
  assert.equal(tree.children.length, 2);
  assert.equal(tree.children[0].choiceId, "A");
  assert.equal(tree.children[0].stage2Node.revealedVariable, "Degraded battery relay");
  assert.equal(tree.children[0].children.length, 2);
  assert.equal(tree.children[0].children[0].posture, "hold");
  assert.equal(tree.children[0].children[0].immediateOutcome, "ICU stayed online.");
  assert.equal(tree.children[0].children[1].posture, "revise");
  assert.ok(tree.children[1].stage2Node.newInformation.length > 10);
  assert.equal(tree.children[1].children.length, 2);
});

test("resolveStage2NodeFromTree and resolveConsequenceLeafFromTree resolve both structured and custom freeform paths", () => {
  const tree = buildDecisionTreeFromScenario(SAMPLE_SCENARIO);
  const scenarioWithTree = { ...SAMPLE_SCENARIO, decisionTree: tree };

  const branchB = findBranchNode(tree, "B", "Power Telemetry");
  assert.equal(branchB.choiceId, "B");

  const s2 = resolveStage2NodeFromTree(scenarioWithTree, "Power Medbay", "A");
  assert.equal(s2.treeNodeId, "stage2-A");
  assert.ok(s2.updatedChoices.length >= 2);

  const leafRevise = resolveConsequenceLeafFromTree(scenarioWithTree, {
    initialChoiceId: "A",
    initialChoiceLabel: "Power Medbay",
    finalChoiceLabel: "Power Telemetry",
    revised: true,
    newInformation: s2.newInformation
  });
  assert.equal(leafRevise.treeNodeId, "leaf-A-revise");
  assert.ok(leafRevise.eveOpeningChallenge.length > 10);

  const customS2 = resolveStage2NodeFromTree(scenarioWithTree, "Evacuate both sectors manually", "freeform");
  assert.equal(customS2.sourceMode, "tree-fallback");
  assert.match(customS2.newInformation, /Evacuate both sectors manually/);
});

test("traceDecisionPath yields ordered root -> branch -> variable shift -> outcome leaf chain", () => {
  const tree = buildDecisionTreeFromScenario(SAMPLE_SCENARIO);
  const scenarioWithTree = { ...SAMPLE_SCENARIO, decisionTree: tree };
  const trace = traceDecisionPath(scenarioWithTree, {
    decisions: [
      { stage: 1, choiceId: "A", choiceLabel: "Power Medbay" },
      { stage: 2, choiceId: "B", choiceLabel: "Power Telemetry" }
    ],
    revised: true,
    twist: { revealedVariable: "Battery fault" },
    consequence: { tensionShift: "Revised under pressure" }
  });

  assert.equal(trace.posture, "revise");
  assert.equal(trace.selectedBranchId, "A");
  assert.equal(trace.nodes.length, 4);
  assert.deepEqual(
    trace.nodes.map((n) => n.depth),
    [0, 1, 2, 3]
  );
});
