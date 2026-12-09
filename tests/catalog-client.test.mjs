import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const key = 'astroguide.guest-catalog.v1';
const originalRecord = {
  id: 'saturn',
  name: 'Saturn',
  type: 'Planet',
  viewedAt: '2026-12-09T00:00:00.000Z',
  saved: false,
  note: '',
};

let memory;
let catalog;
let fixture = 0;

beforeEach(async () => {
  memory = new Map();
  globalThis.localStorage = {
    getItem: key => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  globalThis.window = new EventTarget();
  catalog = await import(`../lib/astro/catalog.ts?fixture=${fixture++}`);
});

function mockAccount(t, write, username = 'user1') {
  return t.mock.method(globalThis, 'fetch', async (url, options = {}) => {
    if (options.method === 'POST') return write(JSON.parse(options.body));
    if (url === '/api/account') return Response.json({ username });
    return Response.json({ records: [originalRecord] });
  });
}

test('retains compatible guest records and emits changes only for valid writes', async () => {
  memory.set(key, JSON.stringify([originalRecord]));
  let events = 0;
  const unsubscribe = catalog.subscribeCatalog(() => events++);
  await catalog.discover('saturn', 'Saturn', 'Planet');
  await assert.rejects(catalog.updateDiscovery('saturn', { observationDate: '2027-02-29' }), /Invalid date/);
  await assert.rejects(catalog.updateDiscovery('missing', { saved: true }), /Discovery not found/);
  await catalog.updateDiscovery('saturn', { saved: true, note: 'Use a telescope' });
  assert.equal(events, 1);
  assert.equal(catalog.readCatalog()[0].saved, true);
  assert.equal(catalog.readCatalog()[0].note, 'Use a telescope');
  assert.equal(catalog.readCatalog()[0].observationStatus, 'none');
  unsubscribe();
  await catalog.updateDiscovery('saturn', { saved: false });
  assert.equal(events, 1);
});

test('loads a signed-in catalog once when initialization overlaps', async t => {
  const fetch = mockAccount(t, () => assert.fail('Unexpected write'));
  await Promise.all([catalog.initializeAccount(), catalog.initializeAccount()]);
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(catalog.accountName(), 'user1');
  assert.deepEqual(catalog.readCatalog(), [originalRecord]);
});

test('leaves the guest catalog available when account data cannot load', async t => {
  memory.set(key, JSON.stringify([{ ...originalRecord, note: 'Guest note' }]));
  t.mock.method(globalThis, 'fetch', async url =>
    url === '/api/account'
      ? Response.json({ username: 'user1' })
      : new Response(null, { status: 503 }),
  );
  await assert.rejects(catalog.initializeAccount(), /Could not load/);
  assert.equal(catalog.accountName(), null);
  assert.equal(catalog.readCatalog()[0].note, 'Guest note');
});

test('serializes writes to one discovery and preserves both changes', async t => {
  let record = originalRecord;
  const writes = [];
  const { promise: firstStarted, resolve: started } = Promise.withResolvers();
  const { promise: releaseFirst, resolve: release } = Promise.withResolvers();
  mockAccount(t, async ({ patch }) => {
    writes.push(patch);
    if (writes.length === 1) {
      started();
      await releaseFirst;
    }
    record = { ...record, ...patch };
    return Response.json({ record });
  });
  await catalog.initializeAccount();
  const first = catalog.updateDiscovery('saturn', { note: 'First edit' });
  await firstStarted;
  const second = catalog.updateDiscovery('saturn', { saved: true });
  await new Promise(resolve => setImmediate(resolve));
  const callsWhileFirstIsPending = writes.length;
  release();
  await Promise.all([first, second]);
  assert.equal(callsWhileFirstIsPending, 1);
  assert.deepEqual(writes, [{ note: 'First edit' }, { saved: true }]);
  assert.equal(catalog.readCatalog()[0].note, 'First edit');
  assert.equal(catalog.readCatalog()[0].saved, true);
});

test('recovers a queued edit after a failed request', async t => {
  let writes = 0;
  mockAccount(t, ({ patch }) => ++writes === 1
    ? Response.json({ error: 'Save unavailable' }, { status: 503 })
    : Response.json({ record: { ...originalRecord, ...patch } }));
  await catalog.initializeAccount();
  const first = catalog.updateDiscovery('saturn', { note: 'Failed edit' });
  const second = catalog.updateDiscovery('saturn', { saved: true });
  await assert.rejects(first, /Save unavailable/);
  await second;
  assert.equal(catalog.readCatalog()[0].note, '');
  assert.equal(catalog.readCatalog()[0].saved, true);
});
