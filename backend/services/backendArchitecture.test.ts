import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  signAutonomousJwt,
  verifyBearerToken,
  verifyPassword,
} from '../middleware/auth';
import {
  buildNearbyRelayPointsQuery,
  buildProductsFilterQuery,
} from '../services/db';
import { previewStore } from '../services/previewStore';
import { redisService } from '../services/redis';

test('scrypt password hashing & constant-time verification succeed for matching password only', () => {
  const hashed = hashPassword('GomaCotonou2026!');
  assert.equal(verifyPassword('GomaCotonou2026!', hashed), true);
  assert.equal(verifyPassword('MauvaisMotDePasse', hashed), false);
});

test('Autonomous HS256 JWT signs and verifies actor via Bearer header', async () => {
  previewStore.seed();
  const uid = 'usr-test-jwt-1';
  previewStore.users.set(uid, {
    id: uid,
    email: 'buyer@goma.bj',
    fullName: 'Acheteur Bénin',
    phone: '+229 01 97 11 22 33',
    city: 'Cotonou',
    address: 'Akpakpa',
    provider: 'email',
    role: 'buyer',
    permissionLevel: 5,
    isPremium: false,
    loyaltyPoints: 0,
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const { token } = await signAutonomousJwt({
    sub: uid,
    email: 'buyer@goma.bj',
    role: 'buyer',
    fullName: 'Acheteur Bénin',
  });

  const actor = await verifyBearerToken(`Bearer ${token}`);
  assert.ok(actor);
  assert.equal(actor.uid, uid);
  assert.equal(actor.role, 'buyer');
  assert.equal(actor.tokenSource, 'autonomous_jwt');

  const invalid = await verifyBearerToken('Bearer invalid.token.value');
  assert.equal(invalid, null);
});

test('PostGIS SQL query builders use parameterized placeholders and ST_DWithin / ST_Distance', () => {
  const relayQuery = buildNearbyRelayPointsQuery({
    lat: 6.3556,
    lng: 2.3982,
    radiusKm: 15,
  });
  assert.match(relayQuery.text, /ST_DWithin/);
  assert.match(relayQuery.text, /ST_Distance/);
  assert.deepEqual(relayQuery.values, [6.3556, 2.3982, 15000]);

  const prodQuery = buildProductsFilterQuery({
    condition: 'frip',
    segment: 'Femme',
    color: 'Argile',
    pmax: 25000,
    inStockOnly: true,
    lat: 6.3556,
    lng: 2.3982,
    radiusKm: 10,
    sort: 'distance',
  });
  assert.match(prodQuery.text, /p\.condition = \$1/);
  assert.match(prodQuery.text, /p\.stock_count > 0/);
  assert.match(prodQuery.text, /ST_DWithin/);
  assert.match(prodQuery.text, /ORDER BY "distanceKm" ASC NULLS LAST/);
  assert.ok(prodQuery.values.includes(10000));
});

test('Redis service provides deterministic idempotency lock and rate limiting in fallback mode', async () => {
  const firstLock = await redisService.acquireIdempotencyLock('test-tx-999', 60);
  const secondLock = await redisService.acquireIdempotencyLock('test-tx-999', 60);
  assert.equal(firstLock, true);
  assert.equal(secondLock, false);

  const rl1 = await redisService.checkRateLimit({
    identifier: 'test-bucket-ip',
    maxRequests: 2,
    windowSeconds: 60,
  });
  const rl2 = await redisService.checkRateLimit({
    identifier: 'test-bucket-ip',
    maxRequests: 2,
    windowSeconds: 60,
  });
  const rl3 = await redisService.checkRateLimit({
    identifier: 'test-bucket-ip',
    maxRequests: 2,
    windowSeconds: 60,
  });
  assert.equal(rl1.allowed, true);
  assert.equal(rl2.allowed, true);
  assert.equal(rl3.allowed, false);
});
