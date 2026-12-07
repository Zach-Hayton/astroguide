import { youtubeChannels } from './media-sources';
import type { ResearchResult } from './research';

type MediaResult = ResearchResult & { keywords: string[] };

function plainText(value: string) {
  const template = document.createElement('template');
  template.innerHTML = value;
  return (template.content.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function dateOnly(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

function sourceUrl(value: string, domain: string) {
  try {
    const url = new URL(value);
    if (
      url.protocol === 'https:' &&
      (url.hostname === domain || url.hostname.endsWith('.' + domain)) &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {
    // Skip malformed links.
  }
}

async function sourceResponse(url: string | URL, signal: AbortSignal) {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) throw new Error('Media source unavailable');
  return response;
}

async function feedDocument(url: string, signal: AbortSignal) {
  const response = await sourceResponse(url, signal);
  const document = new DOMParser().parseFromString(
    await response.text(),
    'application/xml',
  );
  if (document.querySelector('parsererror'))
    throw new Error('Invalid media feed');
  return document;
}

function text(element: Element, tag: string, namespace?: string) {
  return (
    (namespace
      ? element.getElementsByTagNameNS(namespace, tag)[0]
      : element.getElementsByTagName(tag)[0]
    )?.textContent?.trim() ?? ''
  );
}

async function rssResults(
  feed: string,
  domain: string,
  venue: string,
  type: 'newspapers' | 'videos',
  signal: AbortSignal,
): Promise<MediaResult[]> {
  const document = await feedDocument(feed, signal);
  return Array.from(document.querySelectorAll('channel > item')).flatMap(
    (entry) => {
      if (
        text(
          entry,
          'isSponsored',
          'https://www.futureplc.com/rss/content-flags',
        ) === 'true'
      )
        return [];
      const url = sourceUrl(text(entry, 'link'), domain);
      const title = plainText(text(entry, 'title'));
      if (!url || !title) return [];
      const enclosure = entry.getElementsByTagName('enclosure')[0];
      const stream =
        domain === 'eso.org' &&
        enclosure?.getAttribute('type')?.startsWith('video/')
          ? sourceUrl(enclosure.getAttribute('url') ?? '', 'eso.org')
          : undefined;
      const author =
        text(entry, 'creator', 'http://purl.org/dc/elements/1.1/') ||
        text(entry, 'itunes:author');
      return [
        {
          url,
          title,
          venue,
          type,
          date: dateOnly(text(entry, 'pubDate')),
          authors: [author || venue],
          summary: plainText(text(entry, 'description')),
          video: stream ? { kind: 'stream', url: stream } : undefined,
          videoPoster:
            type === 'videos'
              ? sourceUrl(
                  entry
                    .getElementsByTagName('media:thumbnail')[0]
                    ?.getAttribute('url') ?? '',
                  'eso.org',
                )
              : undefined,
          keywords: Array.from(
            entry.getElementsByTagName('category'),
            (category) => category.textContent ?? '',
          ),
        },
      ];
    },
  );
}

async function nasaVideos(
  query: string,
  signal: AbortSignal,
): Promise<MediaResult[]> {
  const url = new URL('https://images-api.nasa.gov/search');
  url.search = new URLSearchParams({
    q: query,
    media_type: 'video',
    page_size: '20',
  }).toString();
  const response = await sourceResponse(url, signal);
  const data = (await response.json()) as {
    collection: {
      items: {
        links?: { href: string; render?: string; rel?: string }[];
        data: {
          nasa_id: string;
          title: string;
          media_type: string;
          date_created?: string;
          description?: string;
          secondary_creator?: string;
          keywords?: string[];
        }[];
      }[];
    };
  };
  return data.collection.items.flatMap(({ data: [entry], links }) => {
    if (!entry?.nasa_id || !entry.title || entry.media_type !== 'video')
      return [];
    return [
      {
        url:
          'https://images.nasa.gov/details/' +
          encodeURIComponent(entry.nasa_id),
        title: entry.title,
        venue: 'NASA Video',
        video: { kind: 'nasa', id: entry.nasa_id },
        videoPoster: sourceUrl(
          links?.find(
            (link) => link.render === 'image' && link.rel === 'preview',
          )?.href ??
            links?.find((link) => link.render === 'image')?.href ??
            '',
          'images-assets.nasa.gov',
        ),
        type: 'videos',
        authors: [entry.secondary_creator || 'NASA'],
        date: dateOnly(entry.date_created ?? ''),
        summary: plainText(entry.description ?? ''),
        keywords: entry.keywords ?? [],
      },
    ];
  });
}

async function youtubeVideos(
  key: string,
  channel: { id: string; name: string },
  signal: AbortSignal,
): Promise<MediaResult[]> {
  const document = await feedDocument(
    '/api/research/media?source=' + key,
    signal,
  );
  const atom = 'http://www.w3.org/2005/Atom';
  const youtube = 'http://www.youtube.com/xml/schemas/2015';
  const media = 'http://search.yahoo.com/mrss/';
  return Array.from(document.getElementsByTagNameNS(atom, 'entry')).flatMap(
    (entry) => {
      const videoId = text(entry, 'videoId', youtube);
      const title = text(entry, 'title', atom);
      if (
        text(entry, 'channelId', youtube) !== channel.id ||
        !/^[\w-]{11}$/.test(videoId) ||
        !title
      )
        return [];
      return [
        {
          url: 'https://www.youtube.com/watch?v=' + videoId,
          title,
          venue: channel.name,
          videoPoster: 'https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg',
          video: {
            kind: 'youtube',
            url: 'https://www.youtube-nocookie.com/embed/' + videoId,
          },
          type: 'videos',
          authors: [channel.name],
          date: dateOnly(text(entry, 'published', atom)),
          summary: text(entry, 'description', media),
          keywords: [],
        },
      ];
    },
  );
}

const words = (value: string) =>
  new Set(
    value
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu),
  );
const stopWords = new Set([
  'a',
  'an',
  'and',
  'are',
  'for',
  'in',
  'is',
  'of',
  'on',
  'the',
  'to',
  'what',
  'with',
]);

export async function findMedia(query: string, signal: AbortSignal) {
  const terms = [...words(query)].filter((word) => !stopWords.has(word));
  if (terms.length === 0) return [];
  const sources = await Promise.allSettled([
    nasaVideos(query, signal),
    rssResults(
      'https://www.eso.org/public/videos/feed/',
      'eso.org',
      'ESO',
      'videos',
      signal,
    ),
    rssResults(
      'https://www.nasa.gov/news-release/feed/',
      'nasa.gov',
      'NASA News',
      'newspapers',
      signal,
    ),
    rssResults(
      '/api/research/media?source=space',
      'space.com',
      'Space.com',
      'newspapers',
      signal,
    ),
    ...Object.entries(youtubeChannels).map(([key, channel]) =>
      youtubeVideos(key, channel, signal),
    ),
  ]);
  signal.throwIfAborted();
  if (sources.every((source) => source.status === 'rejected'))
    throw new Error('Media sources unavailable');

  const results = new Map<string, { item: ResearchResult; score: number }>();
  for (const source of sources) {
    if (source.status === 'rejected') continue;
    const matches = source.value.flatMap(({ keywords, ...item }) => {
      const title = words(item.title);
      const description = words([item.summary, ...keywords].join(' '));
      if (!terms.every((term) => title.has(term) || description.has(term)))
        return [];
      return [{ item, score: terms.filter((term) => title.has(term)).length }];
    });
    matches.sort(
      (a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date),
    );
    for (const match of matches.slice(0, 6)) results.set(match.item.url, match);
  }
  return [...results.values()]
    .sort((a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date))
    .map(({ item }) => item);
}
