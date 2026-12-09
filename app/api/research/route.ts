export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('q')?.trim();
  if (!query || query.length > 120) {
    return new Response('Enter a search of 1–120 characters.', { status: 400 });
  }

  // Keep user input inside a phrase in arXiv's query syntax.
  const phrase = query.replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!phrase) return new Response('Enter a search term.', { status: 400 });

  const endpoint = new URL('https://export.arxiv.org/api/query');
  endpoint.search = new URLSearchParams({
    search_query: `cat:astro-ph* AND all:"${phrase}"`,
    sortBy: 'relevance',
    max_results: '10',
  }).toString();

  try {
    const result = await fetch(endpoint, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(5000)]),
    });
    if (result.ok) {
      return new Response(await result.text(), {
        headers: {
          'Content-Type': 'application/atom+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      });
    }
  } catch {
    // The search page displays a direct link when the feed is unavailable.
  }
  return new Response('arXiv is temporarily unavailable.', { status: 502 });
}
