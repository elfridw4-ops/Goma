import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_PRODUCTS, INITIAL_SHOPS } from '../data/catalog';
import {
  BENIN_DISTRICTS,
  BENIN_RELAY_POINTS,
  computeWalkingRouteSummary,
  estimateWalkingMinutes,
  formatDistanceKm,
  formatWalkingDuration,
  getProductRelayPoint,
  haversineDistanceKm,
} from './geoDistance';

test('haversineDistanceKm computes realistic Cotonou -> Akpakpa -> Calavi distances', () => {
  const haieVive = BENIN_DISTRICTS.find((d) => d.id === 'haie-vive')!;
  const akpakpa = BENIN_DISTRICTS.find((d) => d.id === 'akpakpa')!;
  const calavi = BENIN_DISTRICTS.find((d) => d.id === 'abomey-calavi')!;

  assert.equal(haversineDistanceKm(haieVive, haieVive), 0);

  const distAkpakpa = haversineDistanceKm(haieVive, akpakpa);
  assert.ok(distAkpakpa >= 5 && distAkpakpa <= 8, `Expected ~6.5 km, got ${distAkpakpa}`);

  const distCalavi = haversineDistanceKm(haieVive, calavi);
  assert.ok(distCalavi >= 10 && distCalavi <= 15, `Expected ~11.4 km, got ${distCalavi}`);
});

test('walking duration and distance formatters use non-breaking spaces and clean units', () => {
  assert.equal(estimateWalkingMinutes(0), 1);
  assert.equal(estimateWalkingMinutes(4.8), 60);
  assert.equal(formatDistanceKm(0.42), '420\u00a0m');
  assert.equal(formatDistanceKm(2.5), '2,5\u00a0km');
  assert.equal(formatWalkingDuration(1), '1\u00a0min à pied');
  assert.equal(formatWalkingDuration(18), '18\u00a0min à pied');
  assert.equal(formatWalkingDuration(75), '1\u00a0h\u00a015 à pied');
});

test('getProductRelayPoint & computeWalkingRouteSummary resolve Benin pickup relay points', () => {
  const haieViveProd = INITIAL_PRODUCTS.find((p) => p.shopId === 'shop-atelier-haie-vive')!;
  const relay = getProductRelayPoint(haieViveProd, INITIAL_SHOPS);
  assert.equal(relay.id, 'relay-goma-haie-vive');
  assert.equal(relay.city, 'Cotonou');

  const haieVive = BENIN_DISTRICTS.find((d) => d.id === 'haie-vive')!;
  const summary = computeWalkingRouteSummary(haieVive, BENIN_RELAY_POINTS[0]);
  assert.ok(summary.distanceKm <= 0.3);
  assert.ok(summary.walkingMinutes >= 1);
  assert.match(summary.transitHint, /à pied/);
});
