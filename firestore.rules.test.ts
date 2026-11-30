import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules includes global default-deny and verified user guards', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/{document=\*\*}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
});

test('firestore.rules validates all three blueprint collections and path IDs', () => {
  assert.match(rules, /match \/users\/\{userId\}/);
  assert.match(rules, /match \/experiments\/\{experimentId\}/);
  assert.match(rules, /match \/sessions\/\{sessionId\}/);
  assert.match(rules, /isValidId\(userId\)/);
  assert.match(rules, /isValidId\(experimentId\)/);
  assert.match(rules, /isValidId\(sessionId\)/);
});

test('firestore.rules locks completed sessions against tampering', () => {
  assert.match(rules, /existing\(\)\.status == 'completed'/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['personalNotes', 'updatedAt'\]\)/);
});
