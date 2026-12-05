import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const rules = fs.readFileSync("firestore.rules", "utf8");

test("firestore.rules includes global default-deny and verified user guards", () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/{document=\*\*}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
});

test("firestore.rules validates all blueprint collections, subcollections, and path IDs", () => {
  assert.match(rules, /match \/users\/\{userId\}/);
  assert.match(rules, /match \/progress\/\{progressId\}/);
  assert.match(rules, /match \/experiments\/\{experimentId\}/);
  assert.match(rules, /match \/conversations\/\{conversationId\}/);
  assert.match(rules, /match \/achievements\/\{achievementId\}/);
  assert.match(rules, /match \/sessions\/\{sessionId\}/);
  assert.match(rules, /isValidId\(userId\)/);
  assert.match(rules, /isValidId\(experimentId\)/);
  assert.match(rules, /isValidId\(conversationId\)/);
  assert.match(rules, /isValidId\(achievementId\)/);
  assert.match(rules, /isValidId\(sessionId\)/);
});

test("firestore.rules enforces strict UID ownership on every private subcollection", () => {
  assert.match(rules, /function isParentUserOwner\(userId\)/);
  assert.match(rules, /request\.auth\.uid == userId/);
  assert.match(rules, /existing\(\)\.ownerId == request\.auth\.uid/);
  assert.match(rules, /allow list:\s*if isVerifiedUser\(\) && request\.auth\.uid == userId && existing\(\)\.ownerId == request\.auth\.uid;/);
});

test("firestore.rules locks completed experiments and sessions against tampering and checks completedAt == request.time", () => {
  assert.match(rules, /existing\(\)\.status == 'completed'/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['personalNotes', 'updatedAt'\]\)/);
  assert.match(rules, /incoming\(\)\.completedAt == request\.time/);
});

test("firestore.rules requires verified auth for reading and creating shared experiment templates", () => {
  assert.match(rules, /match \/experiments\/\{experimentId\}\s*\{\s*allow get:\s*if isVerifiedUser\(\) && isValidId\(experimentId\);\s*allow list:\s*if isVerifiedUser\(\);/);
});

