import { calculateBodyProperty } from './calculator.ts';
import { PLANETS } from './data.ts';

export type BodyProperties = {
  id: string;
  name: string;
  massKg: number | null;
  radiusKm: number | null;
  radiusKind: 'mean' | 'nominal' | null;
  /** Computed from the mass and spherical volume at radiusKm. */
  densityKgM3: number | null;
  sources: string[];
};

// Planet and Pluto masses are in kg, using the JPL source on each catalog entry.
const massesKg = new Map<string, number>([
  ['sun', 1.9884e30],
  ['mercury', 3.30103e23],
  ['venus', 4.86731e24],
  ['earth', 5.97217e24],
  ['moon', 7.346e22],
  ['mars', 6.41691e23],
  ['jupiter', 1.898125e27],
  ['saturn', 5.68317e26],
  ['uranus', 8.68099e25],
  ['neptune', 1.024092e26],
  ['pluto', 1.30246e22],
]);

const massSources = new Map([
  [
    'sun',
    'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html?level=1',
  ],
  ['moon', 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html'],
]);

export function listCalculatorBodies(): { id: string; name: string }[] {
  return PLANETS.map(({ id, name }) => ({ id, name }));
}

export async function getBodyProperties(
  id: string,
): Promise<BodyProperties | null> {
  const normalizedId = id.trim().toLowerCase();
  const body = PLANETS.find((entry) => entry.id === normalizedId);
  if (!body) return null;

  const massKg = massesKg.get(body.id) ?? null;
  const radiusKm = body.radiusKm ?? null;
  const massSource = massSources.get(body.id);

  return {
    id: body.id,
    name: body.name,
    massKg,
    radiusKm,
    radiusKind:
      radiusKm === null ? null : body.id === 'sun' ? 'nominal' : 'mean',
    densityKgM3:
      massKg === null || radiusKm === null
        ? null
        : calculateBodyProperty({ solveFor: 'densityKgM3', massKg, radiusKm }),
    sources: massSource ? [body.source, massSource] : [body.source],
  };
}
