import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Static & contract tests verifying Eight-Pillar invariants on firestore.rules
 * and firebase-blueprint.json (complemented by @firebase/eslint-plugin-security-rules).
 */
test('firestore.rules exists and enforces RBAC, PII isolation, and atomic stock bounds', () => {
  const finalizedPath = path.resolve(process.cwd(), 'firestore.rules');
  const rulesPath = fs.existsSync(finalizedPath)
    ? finalizedPath
    : path.resolve(process.cwd(), 'DRAFT_firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf-8');

  assert.match(rules, /gil412615@gmail\.com/);
  assert.match(rules, /email_verified == true/);
  assert.match(rules, /match \/users\/\{uid\}[\s\S]*match \/private\/info/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['stockCount', 'updatedAt'\]\)/);
  assert.match(rules, /incoming\(\)\.stockCount < existing\(\)\.stockCount/);
  assert.match(rules, /match \/audit_logs\/\{logId\}[\s\S]*allow update, delete: if false;/);
  assert.match(rules, /match \/dressing\/\{uid\}/);
  assert.doesNotMatch(rules, /allow read, write: if true/);
  assert.doesNotMatch(rules, /allow write: if request\.auth != null;/);
});

test('firebase-blueprint.json declares all core marketplace collections', () => {
  const blueprint = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf-8'),
  );
  const paths = Object.keys(blueprint.firestore);
  for (const required of [
    '/users/{uid}',
    '/users/{uid}/private/info',
    '/admins/{uid}',
    '/shops/{shopId}',
    '/products/{productId}',
    '/products/{productId}/reviews/{reviewId}',
    '/orders/{orderId}',
    '/payouts/{payoutId}',
    '/wishlists/{uid}',
    '/dressing/{uid}',
    '/audit_logs/{logId}',
  ]) {
    assert.ok(paths.includes(required), `Missing collection in blueprint: ${required}`);
  }

  const blueprintColors = blueprint.entities.Product.properties.color.enum;
  assert.ok(Array.isArray(blueprintColors) && blueprintColors.length === 23);
  for (const col of ['Blanc', 'Marron', 'Rouge', 'Multicolore', 'Moutarde', 'Argile']) {
    assert.ok(blueprintColors.includes(col), `Missing color in blueprint: ${col}`);
  }
});
