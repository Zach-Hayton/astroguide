// Educational rotating-frame geometry, in millions of kilometers.
// Halo paths are illustrative, not numerically propagated flight trajectories.
export const EARTH_SUN_MKM = 149.5978707;
export const EARTH_RADIUS_MKM = 0.006371;
export const L2_DISTANCE_MKM = 1.5;
export const ANNUAL_DISPLAY_SECONDS = 900;
export const L2_HANDOFF_DISTANCE_MKM = 10;
export const HALO_ANGULAR_SPEED = (4 * Math.PI) / ANNUAL_DISPLAY_SECONDS;
export type L2CameraHandoff = {
  target: [number, number, number];
  offset: [number, number, number];
  phase: number;
  running: boolean;
};
export type ObservatoryId = 'jwst' | 'roman';
export const observatories = {
  jwst: {
    name: 'James Webb Space Telescope',
    shortName: 'JWST',
    color: '#f0cf87',
    model: '/models/jwst.glb',
    status: 'Operating mission',
    description:
      'An infrared observatory studying early galaxies, star formation, and the atmospheres of distant worlds.',
    source: 'https://science.nasa.gov/mission/webb/orbit/',
    facts: [
      ['Primary mirror', '6.5 meters'],
      ['Orbit neighborhood', 'Sun–Earth L2'],
      ['Halo cycle', 'Approximately 6 months'],
    ],
    credit: 'Paul (Sketchfab) · CC BY 4.0',
    modelSource:
      'https://sketchfab.com/3d-models/jwst-james-webb-space-telescope-6c92c08a672640afb58ee44d248fd0fe',
  },
  roman: {
    name: 'Nancy Grace Roman Space Telescope',
    shortName: 'Roman',
    color: '#92dce4',
    model: '/models/roman.glb',
    status: 'Planned mission orbit',
    description:
      'A wide-field infrared observatory designed to investigate dark energy, exoplanets, and the structure of the universe.',
    source: 'https://science.nasa.gov/mission/roman-space-telescope/',
    facts: [
      ['Primary mirror', '2.4 meters'],
      ['Orbit neighborhood', 'Sun–Earth L2 (planned)'],
      ['Mission status', 'Planned orbit visualization'],
    ],
    credit: 'User-supplied Roman model',
    modelSource: '',
  },
} as const;
export function haloOffset(
  id: ObservatoryId,
  phase: number,
): [number, number, number] {
  // Distinct amplitudes and phase; dominant loops lie across the Sun–Earth line.
  // The doubled radial term gives a non-planar halo-like path instead of a ring.
  const t = phase + (id === 'roman' ? 1.7 : 0);
  if (id === 'jwst')
    return [0.25 * Math.cos(2 * t), 0.4 * Math.sin(t), 0.65 * Math.cos(t)];
  const y = 0.25 * Math.sin(t),
    z = 0.4 * Math.cos(t),
    tilt = 0.45;
  return [
    0.18 * Math.cos(2 * t),
    y * Math.cos(tilt) - z * Math.sin(tilt),
    y * Math.sin(tilt) + z * Math.cos(tilt),
  ];
}
// Rotating-frame velocity in km/s for the illustrative half-year halo cycle.
export function haloVelocity(
  id: ObservatoryId,
  phase: number,
): [number, number, number] {
  const step = 0.0001;
  const before = haloOffset(id, phase - step);
  const after = haloOffset(id, phase + step);
  const factor = (4 * Math.PI * 1e6) / (2 * step * 365.25 * 86400);
  return [
    (after[0] - before[0]) * factor,
    (after[1] - before[1]) * factor,
    (after[2] - before[2]) * factor,
  ];
}

export function haloPosition(
  id: ObservatoryId,
  phase: number,
  annualPhase: number,
): [number, number, number] {
  const [dx, y, z] = haloOffset(id, phase);
  const x = L2_DISTANCE_MKM + dx;
  return [
    x * Math.cos(annualPhase) - z * Math.sin(annualPhase),
    y,
    x * Math.sin(annualPhase) + z * Math.cos(annualPhase),
  ];
}
export const journeyDistance = (progress: number) =>
  ((8.2 * EARTH_RADIUS_MKM) / 2.42) *
  Math.exp(
    Math.log(3.8 / ((8.2 * EARTH_RADIUS_MKM) / 2.42)) * progress * progress,
  );
export const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
