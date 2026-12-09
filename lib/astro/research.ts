import { Body, EquatorFromVector, GeoVector } from 'astronomy-engine';
import { getBodyProperties } from './body-properties.ts';
import {
  AU_KM,
  DEEP,
  LY_KM,
  PLANETS,
  constellationObject,
  formatDistance,
  starObject,
  type Constellation,
  type Star,
} from './data.ts';

export type Overview = {
  title: string;
  description: string;
  facts: [string, string][];
  sources: [string, string][];
  objectId?: string;
};

const normalize = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, ' ');

async function catalogData<T>(name: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/data/${name}.json`, { signal });
  if (!response.ok) throw new Error('Catalog unavailable');
  return response.json();
}

export async function catalogOverview(
  query: string,
  signal: AbortSignal,
): Promise<Overview | undefined> {
  const name = normalize(query);
  const alias =
    new Map([
      ['alpha leonis', 'regulus'],
      ['α leonis', 'regulus'],
      ['hip 49669', 'regulus'],
      ['m31', 'andromeda galaxy'],
      ['m42', 'orion nebula'],
      ['sgr a*', 'sagittarius a*'],
    ]).get(name) ?? name;
  let object = [...PLANETS, ...DEEP].find((entry) =>
    [entry.name, entry.id].some((value) => normalize(value) === alias),
  );
  if (!object) {
    const [stars, constellations] = await Promise.allSettled([
      catalogData<Star[]>('stars-3d', signal),
      catalogData<{ features: Constellation[] }>('constellations', signal),
    ]);
    const star =
      stars.status === 'fulfilled' &&
      stars.value.find((entry) =>
        [entry.name, entry.id, `HIP ${entry.hip}`].some(
          (value) => normalize(value) === alias,
        ),
      );
    const constellation =
      constellations.status === 'fulfilled' &&
      constellations.value.features.find((entry) =>
        [entry.properties.name, entry.properties.en].some(
          (value) => normalize(value) === alias,
        ),
      );
    object = star
      ? starObject(star)
      : constellation
        ? constellationObject(constellation)
        : undefined;
  }
  if (!object) return;

  const facts: Overview['facts'] = [];
  const sources: Overview['sources'] = [['Catalog source', object.source]];
  let description = object.description;
  let ra = object.ra === undefined ? undefined : object.ra / 15;
  let dec = object.dec;
  if (object.distanceLy !== undefined) {
    facts.push([
      'Distance from Earth',
      formatDistance(object.distanceLy * LY_KM),
    ]);
  }
  if (object.body && object.body !== Body.Earth) {
    const vector = GeoVector(object.body, new Date(), true);
    const coordinates = EquatorFromVector(vector);
    ra = coordinates.ra;
    dec = coordinates.dec;
    facts.push([
      'Current Earth distance',
      formatDistance(coordinates.dist * AU_KM),
    ]);
    sources.push([
      'Ephemeris calculations',
      'https://github.com/cosinekitty/astronomy',
    ]);
  }
  if (
    ra !== undefined &&
    dec !== undefined &&
    object.type !== 'Constellation'
  ) {
    facts.push(
      ['Right ascension (J2000)', `${ra.toFixed(3)} h`],
      ['Declination (J2000)', `${dec.toFixed(3)}°`],
    );
  }
  const body = await getBodyProperties(object.id);
  if (body?.massKg != null) {
    facts.push(['Mass', `${body.massKg.toExponential(4)} kg`]);
    const massSource = body.sources.at(-1);
    if (massSource && massSource !== object.source)
      sources.push(['Mass source', massSource]);
  }
  if (object.name === 'Regulus') {
    description =
      'Regulus (Alpha Leonis) is the brightest star in Leo. Its rapidly rotating primary is part of a multiple-star system.';
    facts.push(['Primary mass (estimated)', '3.4 ± 0.2 solar masses']);
    sources.push(['Regulus mass study', 'https://doi.org/10.1086/430730']);
  }
  facts.push(
    ...object.facts.filter(
      ([label, value]) =>
        !['Catalog distance', 'Distance estimate'].includes(label) &&
        value !== 'Not available',
    ),
  );
  return {
    title: object.name,
    description,
    facts,
    sources,
    objectId: object.id,
  };
}

export async function topicOverview(
  query: string,
  signal: AbortSignal,
): Promise<Overview | undefined> {
  const endpoint = new URL('https://en.wikipedia.org/w/api.php');
  endpoint.search = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrlimit: '1',
    prop: 'extracts|pageprops',
    ppprop: 'disambiguation',
    exintro: '1',
    explaintext: '1',
    exsentences: '2',
    origin: '*',
    format: 'json',
    formatversion: '2',
  }).toString();
  const response = await fetch(endpoint, { signal });
  if (!response.ok) throw new Error('Overview unavailable');
  const data = (await response.json()) as {
    query?: {
      pages?: {
        pageid: number;
        title: string;
        extract?: string;
        pageprops?: { disambiguation?: string };
      }[];
    };
  };
  const page = data.query?.pages?.[0];
  if (!page?.extract?.trim() || page.pageprops?.disambiguation !== undefined)
    return;
  return {
    title: page.title,
    description: page.extract.trim(),
    facts: [],
    sources: [
      ['Wikipedia overview', `https://en.wikipedia.org/?curid=${page.pageid}`],
    ],
  };
}

export type ResearchVideo =
  | { kind: 'stream'; url: string }
  | { kind: 'nasa'; id: string };

export type ResearchResult = {
  url: string;
  title: string;
  venue: string;
  type: 'journal' | 'preprint' | 'newspapers' | 'videos';
  authors: string[];
  date: string;
  summary: string;
  doi?: string;
  preprintUrl?: string;
  citations?: number;
  video?: ResearchVideo;
  videoPoster?: string;
};

async function arxivPapers(
  query: string,
  signal: AbortSignal,
): Promise<ResearchResult[]> {
  const response = await fetch(
    '/api/research?' + new URLSearchParams({ q: query }),
    { signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]) },
  );
  if (!response.ok) throw new Error('Papers unavailable');
  const doc = new DOMParser().parseFromString(
    await response.text(),
    'application/xml',
  );
  const atom = 'http://www.w3.org/2005/Atom';
  if (
    doc.documentElement.localName !== 'feed' ||
    doc.documentElement.namespaceURI !== atom
  ) {
    throw new Error('Invalid arXiv feed');
  }
  return Array.from(doc.getElementsByTagNameNS(atom, 'entry')).flatMap(
    (entry) => {
      const field = (key: string) =>
        entry.getElementsByTagNameNS(atom, key)[0]?.textContent?.trim() ?? '';
      const id = /^https?:\/\/arxiv\.org\/abs\/([\w./-]+)$/.exec(
        field('id'),
      )?.[1];
      const title = field('title').replace(/\s+/g, ' ');
      if (!id || !title) return [];
      const doi = entry
        .getElementsByTagNameNS('http://arxiv.org/schemas/atom', 'doi')[0]
        ?.textContent?.trim();
      return [
        {
          url: `https://arxiv.org/abs/${id}`,
          title,
          venue: 'arXiv',
          type: 'preprint',
          authors: Array.from(
            entry.getElementsByTagNameNS(atom, 'name'),
            (name) => name.textContent?.trim() ?? '',
          ).filter(Boolean),
          date: field('published').slice(0, 10),
          summary: field('summary').replace(/\s+/g, ' '),
          doi: doi?.startsWith('10.') ? doi.toLowerCase() : undefined,
        },
      ];
    },
  );
}

async function crossrefPapers(
  query: string,
  signal: AbortSignal,
): Promise<ResearchResult[]> {
  // Use ISSNs to keep ambiguous names such as Regulus within astronomy journals.
  const journals = [
    '0004-637X',
    '1538-4357',
    '2041-8213',
    '0067-0049', // ApJ, Letters, Supplement
    '0004-6361',
    '1432-0746', // Astronomy & Astrophysics (aanda.org)
    '2397-3366', // Nature Astronomy (nature.com)
    '0035-8711',
    '1365-2966', // Monthly Notices of the Royal Astronomical Society
    '0004-6256',
    '1538-3881', // The Astronomical Journal
  ];
  const endpoint = new URL('https://api.crossref.org/works');
  endpoint.search = new URLSearchParams({
    'query.title': query,
    filter:
      'type:journal-article,' +
      journals.map((issn) => 'issn:' + issn).join(','),
    select:
      'title,DOI,container-title,published,author,is-referenced-by-count,abstract',
    rows: '10',
  }).toString();
  const response = await fetch(endpoint, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) throw new Error('Journal search unavailable');
  const data = (await response.json()) as {
    message: {
      items: {
        DOI: string;
        title?: string[];
        abstract?: string;
        'container-title'?: string[];
        author?: { given?: string; family?: string; name?: string }[];
        'is-referenced-by-count'?: number;
        published?: { 'date-parts'?: number[][] };
      }[];
    };
  };
  return data.message.items.flatMap((item) => {
    const title = item.title?.[0]?.trim();
    if (!title || !item.DOI?.startsWith('10.')) return [];
    return [
      {
        title,
        url: `https://doi.org/${encodeURI(item.DOI)}`,
        type: 'journal',
        authors: (item.author ?? [])
          .map(
            ({ given, family, name }) =>
              name || [given, family].filter(Boolean).join(' '),
          )
          .filter(Boolean),
        date: (item.published?.['date-parts']?.[0] ?? [])
          .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0'))
          .join('-'),
        doi: item.DOI.toLowerCase(),
        citations: item['is-referenced-by-count'],
        venue:
          item['container-title']?.[0]?.replaceAll('&amp;', '&') ??
          'Journal article',
        summary: item.abstract
          ? (new DOMParser()
              .parseFromString(
                item.abstract.replace(/<\/(?:jats:)?p>/gi, '</p>\n\n'),
                'text/html',
              )
              .body.textContent?.trim() ?? '')
          : '',
      },
    ];
  });
}

export async function findPapers(query: string, signal: AbortSignal) {
  const [arxiv, crossref] = await Promise.allSettled([
    arxivPapers(query, signal),
    crossrefPapers(query, signal),
  ]);
  signal.throwIfAborted();
  if (arxiv.status === 'rejected' && crossref.status === 'rejected') {
    throw new Error('Research results are unavailable');
  }

  const journals = new Map<string, ResearchResult>();
  if (crossref.status === 'fulfilled') {
    for (const paper of crossref.value)
      journals.set(paper.doi ?? paper.url, paper);
  }
  const items =
    arxiv.status === 'fulfilled'
      ? arxiv.value.map((preprint) => {
          if (!preprint.doi) return preprint;
          const journal = journals.get(preprint.doi);
          if (!journal) return preprint;
          journals.delete(preprint.doi);
          return {
            ...journal,
            authors: journal.authors.length
              ? journal.authors
              : preprint.authors,
            summary: journal.summary || preprint.summary,
            preprintUrl: preprint.url,
          };
        })
      : [];
  return [...items, ...journals.values()];
}
