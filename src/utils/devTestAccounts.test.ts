import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEV_TEST_ACCOUNT_SEEDS,
  findDevTestAccountById,
  isDevTestAccessAllowed,
} from './devTestAccounts';

test('isDevTestAccessAllowed strictly blocks production and real-database environments', () => {
  assert.equal(
    isDevTestAccessAllowed({ nodeEnv: 'production', hasDatabase: false }),
    false,
  );
  assert.equal(
    isDevTestAccessAllowed({ nodeEnv: 'development', hasDatabase: true }),
    false,
  );
  assert.equal(
    isDevTestAccessAllowed({ nodeEnv: 'production', hasDatabase: true }),
    false,
  );
  assert.equal(
    isDevTestAccessAllowed({ nodeEnv: 'development', hasDatabase: false }),
    true,
  );
  assert.equal(
    isDevTestAccessAllowed({ nodeEnv: 'test', hasDatabase: false }),
    true,
  );
});

test('DEV_TEST_ACCOUNT_SEEDS covers every RBAC role without exposing credentials', () => {
  const roles = DEV_TEST_ACCOUNT_SEEDS.map((a) => a.role);
  assert.deepEqual(roles, [
    'buyer',
    'vendor',
    'relay_operator',
    'admin',
    'super_admin',
  ]);

  const vendor = findDevTestAccountById('dev-vendor');
  assert.ok(vendor?.shopId, 'Vendor test account must link to a shopId');

  const relay = findDevTestAccountById('dev-relay');
  assert.ok(
    relay?.relayPointId,
    'Relay operator test account must link to a relayPointId',
  );

  const superAdmin = findDevTestAccountById('dev-superadmin');
  assert.equal(superAdmin?.permissionLevel, 0);

  for (const acc of DEV_TEST_ACCOUNT_SEEDS) {
    assert.equal('password' in acc, false);
    assert.equal('passwordHash' in acc, false);
  }
});
