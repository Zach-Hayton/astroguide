import { db, currentUser, sameOrigin, json } from '@/lib/account-server';
import type { Discovery } from '@/lib/astro/catalog';
import { validateCatalogAction } from '@/lib/astro/catalog-validation';
export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return json({ error: 'Sign in to open this catalog.' }, 401);
  const rows = await db()
    .prepare(
      'SELECT record FROM account_catalog WHERE username = ? ORDER BY rowid DESC',
    )
    .bind(user)
    .all<{ record: string }>();
  return json({ records: rows.results.map((r) => JSON.parse(r.record)) });
}
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return json({ error: 'Request origin was rejected.' }, 403);
  const user = await currentUser(request);
  if (!user)
    return json({ error: 'Your session expired. Sign in again.' }, 401);
  const raw = await request.text();
  if (raw.length > 12000) return json({ error: 'Record is too large.' }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'Invalid record.' }, 400);
  }
  const input = validateCatalogAction(body);
  if ('error' in input) return json({ error: input.error }, 400);

  if (input.action === 'discover') {
    const record: Discovery = {
      id: input.id,
      name: input.name,
      type: input.type,
      viewedAt: new Date().toISOString(),
      saved: false,
      note: '',
      observationStatus: 'none',
      observationDate: '',
    };
    await db()
      .prepare(
        'INSERT OR IGNORE INTO account_catalog (username,id,record) VALUES (?,?,?)',
      )
      .bind(user, input.id, JSON.stringify(record))
      .run();
    const stored = await db()
      .prepare(
        'SELECT record FROM account_catalog WHERE username = ? AND id = ?',
      )
      .bind(user, input.id)
      .first<{ record: string }>();
    if (!stored) return json({ error: 'Could not save this discovery.' }, 500);
    return json({ record: JSON.parse(stored.record) });
  }

  // SQLite applies the selected fields to the latest row in one statement.
  // This preserves concurrent edits to different fields on the same item.
  const updated = await db()
    .prepare(
      'UPDATE account_catalog SET record = json_patch(record, ?) WHERE username = ? AND id = ? RETURNING record',
    )
    .bind(JSON.stringify(input.patch), user, input.id)
    .first<{ record: string }>();
  if (!updated) return json({ error: 'Discovery not found.' }, 404);
  return json({ record: JSON.parse(updated.record) });
}
