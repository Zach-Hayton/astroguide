export const inspectionTargets = {
  iss: {
    name: 'International Space Station',
    shortName: 'ISS',
    modelUrl: '/models/iss-detail.glb?v=original-detail',
    thumbnail: '/models/iss-preview.png',
    eyebrow: 'HUMANITY IN ORBIT',
    summary:
      'A laboratory in free fall, circling Earth while crews explore how to live and work beyond it.',
    speed: '7.66',
    speedNote: '≈ 27,600 km/h · relative to Earth’s center',
    altitude: '~400',
    period: '~90–93',
    inclination: '51.6',
    facts: [
      'Crews experience roughly 16 sunrises and sunsets every day.',
      'The first station module launched in 1998. People have lived aboard continuously since November 2000.',
      'Astronauts float because they and the station are falling around Earth together—not because gravity disappears.',
    ],
    note: 'Typical figures, not live telemetry. Altitude and speed vary. The landing-page orbit is accelerated to 90 seconds, with size and altitude exaggerated.',
    source:
      'https://www.nasa.gov/international-space-station/space-station-facts-and-figures/',
    sourceLabel: 'NASA · Station facts and figures',
    credit: 'NASA 3D model',
  },
  hubble: {
    name: 'Hubble Space Telescope',
    shortName: 'Hubble',
    modelUrl: '/models/hubble.glb',
    thumbnail: '/models/hubble-preview.png',
    eyebrow: 'A WINDOW ON THE UNIVERSE',
    summary:
      'An observatory above Earth’s atmosphere, capturing the light of distant stars, galaxies, and worlds since 1990.',
    speed: '~7.5',
    speedNote: '≈ 27,000 km/h · relative to Earth’s center',
    altitude: '~500',
    period: '~95',
    inclination: '28.5',
    facts: [
      'Hubble launched aboard the space shuttle Discovery in April 1990.',
      'Its 2.4-meter primary mirror collects ultraviolet, visible, and near-infrared light.',
      'Astronauts visited Hubble on five servicing missions to repair and upgrade the observatory.',
    ],
    note: 'Approximate educational figures, not live telemetry. Hubble’s altitude and orbital period change as its orbit slowly decays. This inspection model does not represent a current orbital position.',
    source: 'https://science.nasa.gov/mission/hubble/observatory/',
    sourceLabel: 'NASA · Hubble observatory',
    credit: 'Cybertron B-127 · CC BY 4.0',
  },
} as const;

export type InspectionTarget = keyof typeof inspectionTargets;
