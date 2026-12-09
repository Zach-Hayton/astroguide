import {
  validateCatalogAction,
  type CatalogAction,
  type CatalogPatch,
} from './catalog-validation.ts';

export type Discovery = {
  id: string;
  name: string;
  type: string;
  viewedAt: string;
  saved: boolean;
  note: string;
  observationStatus?: 'none' | 'planned' | 'observed';
  observationDate?: string;
};
const KEY = 'astroguide.guest-catalog.v1';
const CHANGE_EVENT = 'astroguide-catalog';
let account: string | null = null;
let accountRecords: Discovery[] = [];
let accountLoad: Promise<void> | undefined;
const pendingWrites = new Map<string, Promise<void>>();

export const accountName = () => account;

export function initializeAccount() {
  // React may start the effect twice while mounting in development.
  accountLoad ??= loadAccount().finally(() => {
    accountLoad = undefined;
  });
  return accountLoad;
}

async function loadAccount() {
  const options = {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  } as const;
  const response = await fetch('/api/account', options);
  if (!response.ok) throw Error('Could not check your sign-in.');
  const { username } = (await response.json()) as { username: string | null };
  let records: Discovery[] = [];
  if (username) {
    const catalog = await fetch('/api/catalog', options);
    if (!catalog.ok) throw Error('Could not load your saved catalog.');
    ({ records } = (await catalog.json()) as { records: Discovery[] });
  }
  account = username;
  accountRecords = records;
}

async function accountWrite(input: CatalogAction) {
  const username = account;
  // Queue edits for the same record so a slower response cannot restore stale fields.
  const previous = pendingWrites.get(input.id) ?? Promise.resolve();
  const write = previous.catch(() => {}).then(async () => {
    if (username !== account) throw Error('Your sign-in changed. Try again.');
    const response = await fetch('/api/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(10_000),
    });
    const { record, error } = (await response.json()) as {
      record?: Discovery;
      error?: string;
    };
    if (!response.ok || record?.id !== input.id) {
      throw Error(error || 'Could not save. Please try again.');
    }
    if (username === account) {
      accountRecords = accountRecords.some((item) => item.id === record.id)
        ? accountRecords.map((item) => (item.id === record.id ? record : item))
        : [record, ...accountRecords];
      window.dispatchEvent(new Event(CHANGE_EVENT));
    }
  });
  pendingWrites.set(input.id, write);
  try {
    await write;
  } finally {
    if (pendingWrites.get(input.id) === write) pendingWrites.delete(input.id);
  }
}

export function subscribeCatalog(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function readCatalog(): Discovery[] {
  if (account) return accountRecords;
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(value)) return [];
    return value
      .filter(
        (v) =>
          v &&
          typeof v.id === 'string' &&
          typeof v.name === 'string' &&
          typeof v.viewedAt === 'string',
      )
      .map((v) => ({
        ...v,
        saved: !!v.saved,
        note: typeof v.note === 'string' ? v.note : '',
        observationStatus: ['planned', 'observed'].includes(v.observationStatus)
          ? v.observationStatus
          : 'none',
        observationDate:
          typeof v.observationDate === 'string' ? v.observationDate : '',
      }));
  } catch {
    return [];
  }
}
export function writeCatalog(items: Discovery[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
export async function discover(id: string, name: string, type: string) {
  const input = validateCatalogAction({ action: 'discover', id, name, type });
  if ('error' in input) throw Error(input.error);
  if (account) {
    await accountWrite(input);
    return;
  }
  const all = readCatalog();
  if (!all.some((o) => o.id === id)) {
    writeCatalog([
      {
        id,
        name,
        type,
        viewedAt: new Date().toISOString(),
        saved: false,
        note: '',
      },
      ...all,
    ]);
  }
}
export async function updateDiscovery(id: string, patch: CatalogPatch) {
  const input = validateCatalogAction({ action: 'update', id, patch });
  if ('error' in input) throw Error(input.error);
  if (account) {
    await accountWrite(input);
    return;
  }
  const items = readCatalog();
  if (!items.some((item) => item.id === id)) throw Error('Discovery not found.');
  if (input.action === 'update') {
    writeCatalog(
      items.map((item) => (item.id === id ? { ...item, ...input.patch } : item)),
    );
  }
}
