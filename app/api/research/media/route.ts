import { spaceNewsFeed, youtubeChannels } from '@/lib/astro/media-sources';

export async function GET(request: Request) {
  const source = new URL(request.url).searchParams.get('source');
  const channel = Object.entries(youtubeChannels).find(
    ([key]) => key === source,
  )?.[1];
  const url =
    source === 'space'
      ? spaceNewsFeed
      : channel
        ? 'https://www.youtube.com/feeds/videos.xml?' +
          new URLSearchParams({ channel_id: channel.id })
        : undefined;

  if (!url) return new Response('Unknown media source.', { status: 400 });

  try {
    const upstream = await fetch(url, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(6000)]),
    });
    if (upstream.ok) {
      return new Response(upstream.body, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }
  } catch {
    // Allow other sources to finish if this feed is unavailable.
  }
  return new Response('Media feed is temporarily unavailable.', {
    status: 502,
  });
}
