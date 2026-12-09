import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateCatalogAction } from '../lib/astro/catalog-validation.ts';

const update = patch => validateCatalogAction({ action: 'update', id: 'saturn', patch });
const discover = fields => validateCatalogAction({
  action: 'discover', id: 'saturn', name: 'Saturn', type: 'Planet', ...fields,
});

test('validates discovery fields and drops untrusted ownership data', () => {
  assert.deepEqual(discover({ username: 'another-user' }), {
    action: 'discover', id: 'saturn', name: 'Saturn', type: 'Planet',
  });
  assert.equal(discover({ id: 'a'.repeat(100) }).id.length, 100);
  assert.equal(discover({ name: 'n'.repeat(200) }).name.length, 200);
  assert.equal(discover({ type: 't'.repeat(50) }).type.length, 50);
  for (const fields of [{ id: '' }, { id: ' ' }, { id: 7 }, { id: 'x'.repeat(101) }]) {
    assert.equal(discover(fields).error, 'Invalid object.');
  }
  for (const fields of [{ name: '' }, { name: 'x'.repeat(201) }, { type: ' ' }, { type: 'x'.repeat(51) }]) {
    assert.equal(discover(fields).error, 'Invalid object details.');
  }
});

test('requires a supported action and a JSON object patch', () => {
  assert.equal(validateCatalogAction(null).error, 'Invalid object.');
  assert.equal(validateCatalogAction({ id: 'saturn', action: 'other' }).error, 'Invalid catalog action.');
  for (const patch of [null, [], 'note', 4]) assert.equal(update(patch).error, 'Invalid changes.');
});

test('keeps only editable fields and preserves explicit false and empty values', () => {
  assert.deepEqual(update({
    id: 'untrusted', name: 'untrusted', viewedAt: 'ignored',
    saved: false, note: '', observationStatus: 'none', observationDate: '',
  }), {
    action: 'update', id: 'saturn',
    patch: { saved: false, note: '', observationStatus: 'none', observationDate: '' },
  });
});

test('validates bookmark values, note boundaries and known statuses', () => {
  assert.equal(update({ saved: 'false' }).error, 'Invalid bookmark.');
  assert.equal(update({ note: 'x'.repeat(4000) }).patch.note.length, 4000);
  assert.ok(update({ note: 'x'.repeat(4001) }).error);
  assert.ok(update({ note: null }).error);
  assert.equal(update({ observationStatus: 'planned' }).patch.observationStatus, 'planned');
  assert.equal(update({ observationStatus: 'observed' }).patch.observationStatus, 'observed');
  assert.equal(update({ observationStatus: 'done' }).error, 'Invalid observation status.');
});

test('accepts a leap day and rejects impossible or non-ISO dates', () => {
  assert.equal(update({ observationDate: '2028-02-29' }).patch.observationDate, '2028-02-29');
  for (const observationDate of ['2026-02-29', '2028-04-31', '2028-13-01', '2028-2-01', 20281201]) {
    assert.equal(update({ observationDate }).error, 'Invalid date.');
  }
});
