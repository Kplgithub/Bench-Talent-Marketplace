import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, STATES, cityOfLocation, stateOfLocation } from '@benchhire/shared';

test('company locations map to cities and states', () => {
  assert.equal(cityOfLocation('Pune, Maharashtra')?.slug, 'pune');
  assert.equal(cityOfLocation('Whitefield, Bangalore')?.slug, 'bengaluru');
  assert.equal(cityOfLocation('Gurgaon, Haryana')?.slug, 'gurugram');
  assert.equal(cityOfLocation('Navi Mumbai')?.slug, 'mumbai');
  assert.equal(cityOfLocation('New Delhi, India')?.slug, 'delhi');
  assert.equal(cityOfLocation('Trivandrum, Kerala')?.slug, 'thiruvananthapuram');
  assert.equal(cityOfLocation('Startup Hub, London'), null);
  assert.equal(stateOfLocation('Indore, Madhya Pradesh')?.slug, 'madhya-pradesh');
  assert.equal(stateOfLocation('Hinjewadi Phase 2, Maharashtra')?.slug, 'maharashtra');
  assert.equal(stateOfLocation('Chandigarh'), null); // union territory: city page only
});

test('city and state slugs are unique and every city points to a real state', () => {
  const slugs = [...CITIES.map((c) => c.slug), ...STATES.map((s) => s.slug)];
  assert.equal(new Set(slugs).size, slugs.length);
  for (const c of CITIES) if (c.state) assert.ok(STATES.some((s) => s.slug === c.state), c.slug);
  for (const s of STATES) assert.ok(CITIES.some((c) => c.state === s.slug), s.slug);
});
