export type ObjectPhoto = {
  src: string;
  url: string;
  title: string;
  credit: string;
};

function text(value = '') {
  const template = document.createElement('template');
  template.innerHTML = value;
  return (template.content.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function secureUrl(value: string | undefined, hosts: string[]) {
  try {
    if (!value) return;
    const url = new URL(value);
    if (
      url.protocol === 'https:' &&
      hosts.includes(url.hostname) &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {
    // Ignore a malformed image or source link.
  }
}

function isObservation(title: string, description: string) {
  const content = title + ' ' + description;
  return (
    !/\b(?:artist['’]?s? (?:concept|impression|rendition|illustration)|illustration|illustrated|rendering|simulation|diagram|star chart|logo)\b/i.test(
      content,
    ) &&
    /\b(?:photo(?:graph\w*)?|camera|telescope|exposure|observations?|imaged|captured|imaging|spacecraft|hubble|webb)\b/i.test(
      description,
    )
  );
}

async function getPhotos(url: URL, signal: AbortSignal) {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) throw new Error('Photo source unavailable');
  return response.json();
}

async function commonsPhotos(
  query: string,
  signal: AbortSignal,
): Promise<ObjectPhoto[]> {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query',
    generator: 'categorymembers',
    gcmtitle: 'Category:' + query,
    gcmtype: 'file',
    gcmlimit: '35',
    prop: 'imageinfo',
    iiprop: 'url|mime|extmetadata',
    iiurlwidth: '480',
    iiextmetadatafilter: 'ImageDescription|Artist|LicenseShortName|ObjectName',
    format: 'json',
    formatversion: '2',
    origin: '*',
  }).toString();

  const data = (await getPhotos(url, signal)) as {
    query?: {
      pages?: {
        title: string;
        imageinfo?: {
          thumburl?: string;
          descriptionurl?: string;
          mime?: string;
          extmetadata?: Record<string, { value?: string }>;
        }[];
      }[];
    };
  };
  return (data.query?.pages ?? []).flatMap((page) => {
    const image = page.imageinfo?.[0];
    if (
      !image ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(image.mime ?? '')
    )
      return [];
    const src = secureUrl(image.thumburl, [
      'thumb.wikimedia.org',
      'upload.wikimedia.org',
    ]);
    const url = secureUrl(image.descriptionurl, ['commons.wikimedia.org']);
    const metadata = image.extmetadata;
    const title =
      text(metadata?.ObjectName?.value) ||
      page.title.replace(/^File:|\.[^.]+$/g, '');
    if (
      !src ||
      !url ||
      !isObservation(title, text(metadata?.ImageDescription?.value))
    )
      return [];
    const credit = [
      text(metadata?.Artist?.value) || 'Wikimedia Commons',
      text(metadata?.LicenseShortName?.value),
    ]
      .filter(Boolean)
      .join(' · ');
    return [{ src, url, title, credit }];
  });
}

async function nasaPhotos(
  query: string,
  signal: AbortSignal,
): Promise<ObjectPhoto[]> {
  const endpoint = new URL('https://images-api.nasa.gov/search');
  endpoint.search = new URLSearchParams({
    q: query,
    media_type: 'image',
    page_size: '30',
  }).toString();
  const data = (await getPhotos(endpoint, signal)) as {
    collection: {
      items: {
        data: {
          nasa_id: string;
          title: string;
          description?: string;
          keywords?: string[];
          secondary_creator?: string;
        }[];
        links?: { href: string; rel: string }[];
      }[];
    };
  };
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const name = normalize(query);
  if (!name) return [];
  return data.collection.items.flatMap(({ data: [entry], links }) => {
    if (!entry?.nasa_id || !entry.title) return [];
    const matched =
      (' ' + normalize(entry.title) + ' ').includes(' ' + name + ' ') ||
      entry.keywords?.some((keyword) => normalize(keyword) === name);
    const src = secureUrl(links?.find((link) => link.rel === 'preview')?.href, [
      'images-assets.nasa.gov',
    ]);
    if (
      !src ||
      !matched ||
      !isObservation(entry.title, entry.description ?? '')
    )
      return [];
    return [
      {
        src,
        url:
          'https://images.nasa.gov/details/' +
          encodeURIComponent(entry.nasa_id),
        title: entry.title,
        credit: entry.secondary_creator
          ? 'NASA · ' + entry.secondary_creator
          : 'NASA Image Library',
      },
    ];
  });
}

export async function findPhotos(query: string, signal: AbortSignal) {
  const sources = await Promise.allSettled([
    commonsPhotos(query, signal),
    nasaPhotos(query, signal),
  ]);
  signal.throwIfAborted();
  if (sources.every((source) => source.status === 'rejected'))
    throw new Error('Photo sources unavailable');
  const unique = new Map<string, ObjectPhoto>();
  for (const source of sources) {
    if (source.status === 'fulfilled') {
      for (const photo of source.value) {
        if (!unique.has(photo.url)) unique.set(photo.url, photo);
      }
    }
  }
  return [...unique.values()].slice(0, 12);
}
