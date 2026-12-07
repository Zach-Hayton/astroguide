'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

const apodHome = 'https://science.nasa.gov/apod/';
const nasaFeed = 'https://science.nasa.gov/category/apod/feed/';

type Apod = {
  title: string;
  url: string;
  image?: string;
};

async function loadApod(signal: AbortSignal): Promise<Apod | undefined> {
  const response = await fetch(nasaFeed, {
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) return;

  // NASA's feed currently omits a space between these namespace declarations.
  const xml = (await response.text()).replace(
    '/"xmlns:media=',
    '/" xmlns:media=',
  );
  const feed = new DOMParser().parseFromString(xml, 'application/xml');
  const item = Array.from(feed.querySelectorAll('channel > item'))
    .filter((entry) =>
      /^APOD:/i.test(entry.querySelector('title')?.textContent?.trim() ?? ''),
    )
    .sort(
      (a, b) =>
        Date.parse(b.querySelector('pubDate')?.textContent ?? '') -
        Date.parse(a.querySelector('pubDate')?.textContent ?? ''),
    )[0];
  const title = item?.querySelector('title')?.textContent?.trim();
  const link = item?.querySelector('link')?.textContent?.trim();
  if (!title || !link) return;

  const url = new URL(link);
  if (
    url.origin !== 'https://science.nasa.gov' ||
    !url.pathname.startsWith('/image-article/apod-')
  )
    return;

  const content = item.getElementsByTagNameNS(
    'http://purl.org/rss/1.0/modules/content/',
    'encoded',
  )[0]?.textContent;
  const template = document.createElement('template');
  template.innerHTML = content ?? '';
  const source = template.content
    .querySelector(
      'img[src^="https://assets.science.nasa.gov/"][src*="/cds/apod/"]',
    )
    ?.getAttribute('src');
  const image = source ? new URL(source) : undefined;
  if (image?.pathname.startsWith('/dynamicimage/')) {
    image.searchParams.set('w', '800');
    image.searchParams.delete('h');
  }

  return {
    title: title.replace(/^APOD:\s+\d{4}\s+\w+\s+\d{1,2}\s*[:–—-]\s*/i, ''),
    url: url.href,
    image: image?.href,
  };
}

export default function ApodCard() {
  const [picture, setPicture] = useState<Apod>();

  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      const latest = await loadApod(controller.signal).catch(() => undefined);
      if (latest && !controller.signal.aborted) setPicture(latest);
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30 * 60 * 1000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  return (
    <a
      className="destination-card apod-card"
      href={picture?.url ?? apodHome}
      target="_blank"
      rel="noreferrer"
    >
      {picture?.image && (
        // oxlint-disable-next-line next/no-img-element -- The daily NASA image is already resized upstream.
        <img src={picture.image} alt="" loading="lazy" decoding="async" />
      )}
      <div>
        <span className="eyebrow">NASA APOD</span>
        <h3>Astronomy Picture of the Day</h3>
        {picture && <p>{picture.title}</p>}
      </div>
      <ArrowUpRight className="card-arrow" aria-hidden="true" />
    </a>
  );
}
