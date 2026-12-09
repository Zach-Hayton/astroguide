import type { Discovery } from './catalog.ts';

export type CatalogPatch = Partial<
  Pick<Discovery, 'saved' | 'note' | 'observationStatus' | 'observationDate'>
>;

export type CatalogAction =
  | { action: 'discover'; id: string; name: string; type: string }
  | { action: 'update'; id: string; patch: CatalogPatch };

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  // JavaScript normalizes some impossible dates to the next month.
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/** Validates a catalog write and selects the fields that may be persisted. */
export function validateCatalogAction(
  input: unknown,
): CatalogAction | { error: string } {
  if (
    !isObject(input) ||
    typeof input.id !== 'string' ||
    !input.id.trim() ||
    input.id.length > 100
  ) {
    return { error: 'Invalid object.' };
  }
  const { action, id } = input;

  if (action === 'discover') {
    const { name, type } = input;
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 200 ||
      typeof type !== 'string' ||
      !type.trim() ||
      type.length > 50
    ) {
      return { error: 'Invalid object details.' };
    }
    return { action, id, name, type };
  }

  if (action !== 'update') return { error: 'Invalid catalog action.' };
  const { patch } = input;
  if (!isObject(patch)) return { error: 'Invalid changes.' };

  const changes: CatalogPatch = {};
  if ('saved' in patch) {
    if (typeof patch.saved !== 'boolean') return { error: 'Invalid bookmark.' };
    changes.saved = patch.saved;
  }
  if ('note' in patch) {
    if (typeof patch.note !== 'string' || patch.note.length > 4000) {
      return { error: 'Notes can contain up to 4,000 characters.' };
    }
    changes.note = patch.note;
  }
  if ('observationStatus' in patch) {
    const status = patch.observationStatus;
    if (status !== 'none' && status !== 'planned' && status !== 'observed') {
      return { error: 'Invalid observation status.' };
    }
    changes.observationStatus = status;
  }
  if ('observationDate' in patch) {
    const date = patch.observationDate;
    if (typeof date !== 'string' || (date !== '' && !isCalendarDate(date))) {
      return { error: 'Invalid date.' };
    }
    changes.observationDate = date;
  }
  return { action, id, patch: changes };
}
