import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules includes default-deny global safety net and rules_version 2', () => {
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('firestore.rules enforces Eight Pillars on users, cards, and trades', () => {
  assert.match(rules, /match \/users\/\{userId\}/);
  assert.match(rules, /match \/cards\/\{instanceId\}/);
  assert.match(rules, /match \/trades\/\{tradeCode\}/);
  assert.match(rules, /isValidUserProfile\(/);
  assert.match(rules, /isValidUserCard\(/);
  assert.match(rules, /isValidTradeOffer\(/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /existing\(\)\.creatorId != request\.auth\.uid/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /claimedBookRewards/);
  assert.match(rules, /isValidStringList\(data\.unlockedAchievements,\s*64\)/);
  assert.match(rules, /albumSlots\.keys\(\)\.size\(\)\s*<=\s*160/);
  assert.match(rules, /existing\(\)\.creatorId == request\.auth\.uid \|\| existing\(\)\.responderId == request\.auth\.uid/);
});
