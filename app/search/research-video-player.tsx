'use client';

import { useEffect, useState } from 'react';
import type { ResearchVideo } from '@/lib/astro/research';

async function nasaStream(id: string, signal: AbortSignal) {
  const response = await fetch(
    'https://images-api.nasa.gov/asset/' + encodeURIComponent(id),
    { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) },
  );
  if (!response.ok) throw new Error('NASA video assets unavailable');

  const data = (await response.json()) as {
    collection: { items: { href: string }[] };
  };
  const files = data.collection.items.flatMap(({ href }) => {
    try {
      const url = new URL(href);
      if (
        url.hostname !== 'images-assets.nasa.gov' ||
        !['http:', 'https:'].includes(url.protocol) ||
        !url.pathname.startsWith('/video/') ||
        url.username ||
        url.password ||
        url.port
      )
        return [];
      url.protocol = 'https:';
      return [url.href];
    } catch {
      return [];
    }
  });
  const streams = files.filter(
    (url) => /\.mp4$/i.test(url) && !/~preview\.mp4$/i.test(url),
  );
  return (
    streams.find((url) => /~small\.mp4$/i.test(url)) ??
    streams.find((url) => /~mobile\.mp4$/i.test(url)) ??
    streams.find((url) => /~medium\.mp4$/i.test(url)) ??
    streams[0]
  );
}

export default function ResearchVideoPlayer({
  video,
  title,
  preview = false,
}: {
  video: ResearchVideo;
  title: string;
  preview?: boolean;
}) {
  const [stream, setStream] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (video.kind !== 'nasa') return;
    const controller = new AbortController();
    void nasaStream(video.id, controller.signal)
      .then((url) => {
        if (controller.signal.aborted) return;
        setStream(url);
        setFailed(!url);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [video]);

  if (video.kind === 'youtube') {
    return (
      <iframe
        className="research-video"
        src={
          preview
            ? video.url + '?autoplay=1&mute=1&controls=0&playsinline=1'
            : video.url
        }
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        tabIndex={preview ? -1 : undefined}
        allowFullScreen
      />
    );
  }

  const url = video.kind === 'stream' ? video.url : stream;
  if (preview && (failed || !url)) return null;
  if (failed)
    return (
      <p role="alert">
        Playback unavailable here. Open the video using its title above.
      </p>
    );
  if (!url) return <output>Loading video…</output>;

  return (
    // oxlint-disable-next-line jsx-a11y/media-has-caption -- These feeds do not supply browser-ready caption tracks.
    <video
      className="research-video"
      src={url}
      aria-label={title}
      controls={!preview}
      autoPlay={preview}
      muted={preview}
      playsInline
      preload="none"
      onError={() => setFailed(true)}
    />
  );
}
