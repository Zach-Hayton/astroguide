import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AU_KM,
  LY_KM,
  YEAR_SECONDS,
  distance,
  equatorial,
  formatDistance,
  formatDuration,
  loadDataset,
  resolveObject,
} from '../lib/astro/data.ts';

const star = {
  id: 'fixture-star',
  name: 'Fixture Star',
  ra: 90,
  dec: 0,
  distanceLy: 8.6,
  mag: 1,
  spectral: '',
  bv: null,
};
const constellation = {
  id: 'Ori',
  properties: { name: 'Orion', en: 'Orion' },
  geometry: { coordinates: [80, 5] },
};
const payloads = {
  '/data/stars-3d.json': [star],
  '/data/stars.json': { features: [] },
  '/data/constellations.json': { features: [constellation] },
  '/data/constellation-lines.json': { features: [] },
};

test('formats distance in kilometers, astronomical units and light-years', () => {
  assert.equal(formatDistance(384_400), '384,400 km');
  assert.equal(formatDistance(AU_KM * 0.1), '0.1 AU');
  assert.equal(formatDistance(LY_KM * 1.25), '1.25 ly');
});

test('formats elapsed light travel time at the seconds, hours and year scales', () => {
  assert.equal(formatDuration(1.25), '1.25 seconds');
  assert.equal(formatDuration(90), '1m 30.0s');
  assert.equal(formatDuration(3660), '1h 1m');
  assert.equal(formatDuration(86_400 * 2), '2 days');
  assert.equal(formatDuration(YEAR_SECONDS * 1.5), '1.5 years');
});

test('carries rounded seconds into the next minute or hour', () => {
  assert.equal(formatDuration(59.999), '1m 0.0s');
  assert.equal(formatDuration(119.99), '2m 0.0s');
  assert.equal(formatDuration(3599.99), '1h 0m');
});

test('maps equatorial coordinates into the renderer axes without changing distance', () => {
  const vector = equatorial(90, 0, 10);
  assert.ok(Math.abs(vector[0]) < 1e-12);
  assert.equal(vector[1], 0);
  assert.equal(vector[2], -10);
  assert.equal(distance([0, 0, 0], vector), 10);
});

test('resolves planets, stars and constellation IDs, and handles unknown IDs', () => {
  const dataset = { stars: [star], constellations: [constellation], sky: [], lines: [] };
  assert.equal(resolveObject('earth', dataset)?.type, 'Planet');
  assert.equal(resolveObject('fixture-star', dataset)?.type, 'Star');
  assert.equal(resolveObject('con-Ori', dataset)?.name, 'Orion');
  assert.equal(resolveObject('con-missing', dataset), undefined);
  assert.equal(resolveObject('unlisted', dataset), undefined);
});

test('loads each bundled catalog fragment into its designated field', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json(payloads[url]),
  );
  assert.deepEqual(await loadDataset(), {
    stars: [star],
    sky: [],
    constellations: [constellation],
    lines: [],
  });
  assert.deepEqual(
    fetch.mock.calls.map(({ arguments: [url] }) => url).sort(),
    Object.keys(payloads).sort(),
  );
});

test('returns a load error when a catalog fragment cannot be fetched', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) =>
    url === '/data/stars.json'
      ? new Response(null, { status: 404 })
      : Response.json(payloads[url]),
  );
  await assert.rejects(loadDataset(), /star catalog could not be loaded/i);
});

test('rejects malformed catalog fragments before the renderer receives them', async (t) => {
  let brokenUrl;
  t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json(url === brokenUrl ? null : payloads[url]),
  );
  for (brokenUrl of Object.keys(payloads)) {
    await assert.rejects(loadDataset(), /Invalid astronomy catalog/);
  }
});
