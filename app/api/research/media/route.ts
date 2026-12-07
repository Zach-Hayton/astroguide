export async function GET(request: Request) {
  const source = new URL(request.url).searchParams.get('source');
  if (source !== 'space') {
    return new Response('Unknown media source.', { status: 400 });
  }

  try {
    const upstream = await fetch('https://www.space.com/feeds.xml', {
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
