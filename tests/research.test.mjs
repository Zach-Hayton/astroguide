import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { GET } from '../app/api/research/route.ts';
import { catalogOverview } from '../lib/astro/research.ts';

const source = (name) => new URL('../public/data/' + name + '.json', import.meta.url);
const lookup = () => new AbortController().signal;

test('includes sources with catalog data even for bodies with no separate mass reference', async () => {
  const mars = await catalogOverview('  MARS  ', lookup());
  assert.equal(mars.objectId, 'mars');
  assert.ok(mars.facts.some(([label]) => label === 'Mass'));
  assert.ok(mars.sources.some(([label]) => label === 'Catalog source'));
});

test('resolves named-star aliases through bundled catalog files', async t => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    const name = url === '/data/stars-3d.json' ? 'stars-3d' : 'constellations';
    return Response.json(JSON.parse(readFileSync(source(name), 'utf8')));
  });
  const regulus = await catalogOverview('HIP 49669', lookup());
  assert.equal(regulus.title, 'Regulus');
  assert.ok(regulus.sources.some(([label]) => label === 'Catalog source'));
  assert.equal(await catalogOverview('unknown celestial item', lookup()), undefined);
});

test('validates query length and blank input before calling arXiv', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected provider call'));
  const endpoint = 'https://astroguide.example/api/research';
  assert.equal((await GET(new Request(endpoint))).status, 400);
  assert.equal((await GET(new Request(endpoint + '?q=' + 's'.repeat(121)))).status, 400);
  assert.equal(fetch.mock.callCount(), 0);
});

test('returns a feed for a normal query and handles provider outages', async t => {
  const endpoint = 'https://astroguide.example/api/research?q=Saturn+rings';
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.hostname, 'export.arxiv.org');
    assert.match(url.searchParams.get('search_query'), /"Saturn rings"$/);
    assert.ok(options.signal instanceof AbortSignal);
    return new Response('<feed />');
  });
  const response = await GET(new Request(endpoint));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/atom+xml; charset=utf-8');
  assert.equal(await response.text(), '<feed />');
  fetch.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  assert.equal((await GET(new Request(endpoint))).status, 502);
});
