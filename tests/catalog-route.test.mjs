import assert from 'node:assert/strict';
import { pbkdf2Sync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { after, before, test } from 'node:test';

const sqlite = new DatabaseSync(':memory:');
const base = 'https://astroguide.example';
const workerModule = 'data:text/javascript,export const env=globalThis.astroguideTestBindings';

// The handler and SQL are real. Only the Cloudflare binding is replaced.
globalThis.astroguideTestBindings = {
  DB: {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        bind(...args) {
          return {
            async first() { return statement.get(...args) ?? null; },
            async all() { return { results: statement.all(...args) }; },
            async run() { return statement.run(...args); },
          };
        },
      };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  },
};

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cloudflare:workers') return nextResolve(workerModule, context);
    if (specifier.startsWith('@/')) {
      const file = new URL('../' + specifier.slice(2) + '.ts', import.meta.url);
      return nextResolve(file.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { GET, POST } = await import('../app/api/catalog/route.ts');
const account = await import('../app/api/account/route.ts');
const { digest, sessionCookie } = await import('../lib/account-server.ts');
hooks.deregister();

const firstToken = '1'.repeat(64);
const secondToken = '2'.repeat(64);
const expiredToken = '3'.repeat(64);
const testPassword = 'LocalIntegrationFixture!';

before(async () => {
  const migration = new URL('../drizzle/0000_cheerful_ben_grimm.sql', import.meta.url);
  sqlite.exec(readFileSync(migration, 'utf8'));
  const insert = sqlite.prepare('INSERT INTO demo_sessions (token_hash, username, expires) VALUES (?, ?, ?)');
  insert.run(await digest(firstToken), 'user1', Date.now() + 60_000);
  insert.run(await digest(secondToken), 'user2', Date.now() + 60_000);
  insert.run(await digest(expiredToken), 'user1', 0);
  const salt = 'ab'.repeat(16);
  const hash = pbkdf2Sync(testPassword, Buffer.from(salt, 'hex'), 100_000, 32, 'sha256');
  globalThis.astroguideTestBindings.DEMO_PASSWORD_HASHES = JSON.stringify({
    user1: { salt, hash: hash.toString('hex') },
  });
});

after(() => sqlite.close());

function request({ token, body, origin = base, rawBody } = {}) {
  const write = body !== undefined || rawBody !== undefined;
  return new Request(base + '/api/catalog', {
    method: write ? 'POST' : 'GET',
    headers: {
      Origin: origin,
      ...(token ? { Cookie: sessionCookie(new Request(base), token, 60).split(';')[0] } : {}),
    },
    ...(write ? { body: rawBody ?? JSON.stringify(body) } : {}),
  });
}

const discovery = id => ({ action: 'discover', id, name: 'Saturn', type: 'Planet' });
const update = (id, patch) => ({ action: 'update', id, patch });
const post = (body, token = firstToken) => POST(request({ token, body }));

test('requires a valid unexpired session for reads and writes', async () => {
  assert.equal((await GET(request())).status, 401);
  assert.equal((await GET(request({ token: expiredToken }))).status, 401);
  assert.equal((await POST(request({ body: discovery('saturn') }))).status, 401);
});

test('rejects invalid origin, payload and calendar date before persisting', async () => {
  const body = discovery('invalid-case');
  assert.equal((await POST(request({ token: firstToken, body, origin: 'https://other.example' }))).status, 403);
  assert.equal((await POST(request({ token: firstToken, rawBody: '{' }))).status, 400);
  assert.equal((await POST(request({ token: firstToken, rawBody: ' '.repeat(12001) }))).status, 413);
  assert.equal((await post({ ...body, name: '' })).status, 400);
  assert.equal((await post(update('invalid-case', { observationDate: '2026-02-30' }))).status, 400);
  assert.equal((await post(update('invalid-case', { note: 'Missing' }))).status, 404);
});

test('deduplicates discoveries, merges edits and preserves the saved plan', async () => {
  const id = 'persistence-case';
  const first = await (await post(discovery(id))).json();
  const repeated = await (await post({ ...discovery(id), name: 'Changed name' })).json();
  assert.deepEqual(repeated, first);
  const replies = await Promise.all([
    post(update(id, { note: 'Compare Saturn at two times', saved: true })),
    post(update(id, { observationStatus: 'planned', observationDate: '2026-12-09' })),
  ]);
  assert.deepEqual(replies.map(response => response.status), [200, 200]);
  const { records } = await (await GET(request({ token: firstToken }))).json();
  const stored = records.find(record => record.id === id);
  assert.equal(stored.note, 'Compare Saturn at two times');
  assert.equal(stored.saved, true);
  assert.equal(stored.observationStatus, 'planned');
  assert.equal(stored.observationDate, '2026-12-09');
  assert.equal(records.filter(record => record.id === id).length, 1);
});

test('isolates the same object ID across separate demo accounts', async () => {
  const id = 'isolation-case';
  assert.equal((await post(discovery(id))).status, 200);
  assert.equal((await post(update(id, { note: 'First account note' }))).status, 200);
  assert.equal((await post(update(id, { saved: true }), secondToken)).status, 404);
  assert.equal((await post(discovery(id), secondToken)).status, 200);
  const { records } = await (await GET(request({ token: secondToken }))).json();
  assert.equal(records.find(record => record.id === id).note, '');
});

function loginRequest(username, password, origin = base) {
  return new Request(base + '/api/account', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

test('accepts normalized usernames and issues a secure cookie over HTTPS', async () => {
  const response = await account.POST(loginRequest(' User1 ', testPassword));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { username: 'user1' });
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /astroguide_session=[a-f0-9]{64}/);
  assert.match(cookie, /; HttpOnly; SameSite=Lax; Max-Age=604800; Secure$/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('rejects incorrect passwords and unknown usernames', async () => {
  assert.equal((await account.POST(loginRequest('user1', 'incorrect'))).status, 401);
  assert.equal((await account.POST(loginRequest('unknown', testPassword))).status, 401);
  assert.equal((await account.POST(loginRequest('constructor', testPassword))).status, 401);
});

test('rejects account writes from another origin', async () => {
  const response = await account.POST(loginRequest('user1', testPassword, 'https://other.example'));
  assert.equal(response.status, 403);
});

test('revokes the SQLite-backed session and clears the cookie at logout', async () => {
  const login = await account.POST(loginRequest('user1', testPassword));
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const headers = { Cookie: cookie, Origin: base };
  const url = base + '/api/account';
  assert.deepEqual(await (await account.GET(new Request(url, { headers }))).json(), { username: 'user1' });
  const logout = await account.DELETE(new Request(url, { method: 'DELETE', headers }));
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.deepEqual(await (await account.GET(new Request(url, { headers }))).json(), { username: null });
});
