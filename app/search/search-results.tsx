'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import {
  catalogOverview,
  findPapers,
  topicOverview,
  type Overview,
} from '@/lib/astro/research';

type Papers = Awaited<ReturnType<typeof findPapers>>;

export default function SearchResults({ query }: { query: string }) {
  const [overview, setOverview] = useState<Overview>();
  const [overviewStatus, setOverviewStatus] = useState(
    'Looking up an overview…',
  );
  const [papers, setPapers] = useState<Papers>();
  const [papersFailed, setPapersFailed] = useState(false);

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(12000),
    ]);
    const catalog = catalogOverview(query, signal).catch(() => undefined);
    void catalog
      .then(async (entry) => {
        const result = entry ?? (await topicOverview(query, signal));
        if (controller.signal.aborted) return;
        setOverview(result);
        setOverviewStatus(result ? '' : 'No overview found for this search.');
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setOverviewStatus('The overview is temporarily unavailable.');
      });
    void catalog
      .then((entry) => findPapers(entry?.title ?? query, controller.signal))
      .then((results) => {
        if (!controller.signal.aborted) setPapers(results);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPapersFailed(true);
      });
    return () => controller.abort();
  }, [query]);

  const ads =
    'https://ui.adsabs.harvard.edu/search/q=' +
    encodeURIComponent(
      `"${(overview?.objectId ? overview.title : query).replace(/["\\]/g, '')}"`,
    );

  return (
    <div className="research-page">
      <h1>Astronomy search</h1>
      <search>
        <form action="/search" className="research-form">
          <label htmlFor="research-query">Search for an object or topic</label>
          <div>
            <input
              id="research-query"
              name="q"
              type="search"
              key={query}
              defaultValue={query}
              placeholder="Regulus or stellar evolution"
              maxLength={120}
              required
            />
            <button type="submit" className="primary-button">
              <Search size={17} /> Search
            </button>
          </div>
        </form>
      </search>
      {query && (
        <>
          <section
            className="research-overview"
            aria-label="Overview"
            aria-live="polite"
          >
            {overview ? (
              <>
                <h2>{overview.title}</h2>
                <p>{overview.description}</p>
                {overview.facts.length > 0 && (
                  <dl>
                    {overview.facts.map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <div className="research-links">
                  {overview.objectId && (
                    <a
                      href={`/explore?object=${encodeURIComponent(overview.objectId)}`}
                    >
                      View in Explorer
                    </a>
                  )}
                  {overview.sources.map(([label, url]) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer">
                      {label} <ArrowUpRight size={14} />
                    </a>
                  ))}
                </div>
              </>
            ) : (
              <p>{overviewStatus}</p>
            )}
          </section>
          <section aria-labelledby="research-papers">
            <div className="research-results-heading">
              <h2 id="research-papers">Research papers</h2>
              <a href={ads} target="_blank" rel="noreferrer">
                Search NASA ADS <ArrowUpRight size={14} />
              </a>
            </div>
            <output className="research-status">
              {papersFailed
                ? 'Research results are temporarily unavailable.'
                : !papers
                  ? 'Looking up research papers…'
                  : papers.items.length === 0
                    ? 'No papers found. Try a different name or a shorter phrase.'
                    : `${papers.items.length} astronomy results from ${papers.source}`}
            </output>
            {papers && papers.items.length > 0 && (
              <ul className="research-papers">
                {papers.items.map((paper) => (
                  <li key={paper.url}>
                    <h3>
                      <a href={paper.url} target="_blank" rel="noreferrer">
                        {paper.title} <ArrowUpRight size={15} />
                      </a>
                    </h3>
                    <div className="research-links">
                      <span>
                        {paper.venue}
                        {paper.year && ` · ${paper.year}`}
                      </span>
                      {paper.publication && (
                        <a
                          href={paper.publication}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Published article <ArrowUpRight size={14} />
                        </a>
                      )}
                    </div>
                    {paper.summary && <p>{paper.summary}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
