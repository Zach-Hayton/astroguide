import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  compass,
  moonEvents,
  observingSky,
  skyPoint,
  validateObserver,
} from '../lib/astro/observing.ts';

const time = new Date('2026-12-09T03:00:00Z');

test('maps the eight compass headings and rounds at sector boundaries', () => {
  assert.deepEqual(
    Array.from({ length: 8 }, (_, index) => compass(index * 45)),
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
  );
  assert.equal(compass(22.49), 'N');
  assert.equal(compass(22.5), 'NE');
  assert.equal(compass(337.5), 'N');
});

test('wraps equivalent bearings around north', () => {
  assert.equal(compass(360), 'N');
  assert.equal(compass(-45), 'NW');
  assert.equal(compass(405), 'NE');
});

test('places the zenith at the center and east to the left', () => {
  assert.deepEqual(skyPoint(90, 0), { x: 230, y: 230 });
  assert.deepEqual(skyPoint(0, 0), { x: 230, y: 40 });
  assert.ok(skyPoint(0, 90).x < 230);
  assert.ok(skyPoint(0, 270).x > 230);
});

test('clamps points outside the chart altitude range', () => {
  assert.deepEqual(skyPoint(95, 180), { x: 230, y: 230 });
  assert.deepEqual(skyPoint(-5, 180), skyPoint(0, 180));
});

test('accepts both geographical limits and the supported UTC years', () => {
  assert.doesNotThrow(() => validateObserver(-90, -180, new Date('1900-01-01T00:00:00Z')));
  assert.doesNotThrow(() => validateObserver(90, 180, new Date('2100-12-31T23:59:59Z')));
});

test('rejects nonfinite and out-of-range coordinates and dates', () => {
  for (const coordinates of [[NaN, 0], [0, Infinity], [90.01, 0], [0, -180.01]]) {
    assert.throws(() => validateObserver(...coordinates, time), /valid coordinates/);
  }
  for (const date of [new Date(NaN), new Date('1899-12-31'), new Date('2101-01-01')]) {
    assert.throws(() => validateObserver(0, 0, date), /between 1900 and 2100/);
  }
});

test('orders targets by altitude and includes stars at the supported magnitude limit', () => {
  const star = { name: 'Fixture', ra: 90, dec: 30, distanceLy: 8, spectral: '', bv: null };
  const sky = observingSky({
    stars: [
      { ...star, id: 'limit-star', mag: 3.5 },
      { ...star, id: 'faint-star', mag: 3.51 },
    ],
    sky: [],
    constellations: [],
    lines: [],
  }, 31.55, -97.15, time);
  const ids = sky.targets.map(({ object }) => object.id);
  assert.ok(ids.includes('limit-star'));
  assert.ok(ids.includes('moon'));
  assert.ok(!ids.some((id) => ['faint-star', 'earth', 'sun', 'pluto'].includes(id)));
  assert.ok(sky.targets.every(({ altitude }, i, targets) =>
    Number.isFinite(altitude) && (i === 0 || altitude <= targets[i - 1].altitude),
  ));
  assert.ok(sky.moonLight >= 0 && sky.moonLight <= 1);
});

test('returns one chronological eight-phase lunar cycle from different start dates', () => {
  for (const start of [new Date('2000-01-03'), new Date('2024-04-08'), time]) {
    const events = moonEvents(start);
    assert.equal(events.length, 8);
    assert.ok(events[0].date >= start);
    assert.equal(new Set(events.map(({ phase }) => phase)).size, 8);
    assert.ok(events.every(({ date, phase }, i) =>
      i === 0 || (date > events[i - 1].date && phase === (events[i - 1].phase + 1) % 8),
    ));
  }
});
