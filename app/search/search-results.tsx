'use client';

import { useEffect, useState, type PointerEvent } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import {
  catalogOverview,
  findPapers,
  topicOverview,
  type Overview,
} from '@/lib/astro/research';

type Papers = Awaited<ReturnType<typeof findPapers>>;

function tiltPaper(event: PointerEvent<HTMLLIElement>) {
  if (event.pointerType !== 'mouse') return;

  const card = event.currentTarget;
  const { left, top, width, height } = card.getBoundingClientRect();
  const x = Math.max(-1, Math.min(1, ((event.clientX - left) / width) * 2 - 1));
  const y = Math.max(-1, Math.min(1, ((event.clientY - top) / height) * 2 - 1));
  card.style.setProperty('--paper-tilt-x', `${-y * 9}deg`);
  card.style.setProperty('--paper-tilt-y', `${x * 9}deg`);
}

function resetPaperTilt(event: PointerEvent<HTMLLIElement>) {
  event.currentTarget.style.removeProperty('--paper-tilt-x');
  event.currentTarget.style.removeProperty('--paper-tilt-y');
}

export default function SearchResults({ query }: { query: string }) {
  const [overview, setOverview] = useState<Overview>();
  const [overviewStatus, setOverviewStatus] = useState(
    'Looking up an overview…',
  );
  const [papers, setPapers] = useState<Papers>();
  const [papersFailed, setPapersFailed] = useState(false);
  const [contentType, setContentType] = useState('all');
  const [author, setAuthor] = useState('');
  const [sort, setSort] = useState('relevance');

  const authorQuery = author.trim().toLowerCase();
  const visiblePapers =
    papers?.filter(
      (paper) =>
        (contentType === 'all' || paper.type === contentType) &&
        (!authorQuery ||
          paper.authors.some((name) =>
            name.toLowerCase().includes(authorQuery),
          )),
    ) ?? [];
  if (sort === 'citations') {
    visiblePapers.sort((a, b) => (b.citations ?? -1) - (a.citations ?? -1));
  } else if (sort === 'newest' || sort === 'oldest') {
    visiblePapers.sort((a, b) => {
      if (!a.date || !b.date) return Number(!a.date) - Number(!b.date);
      return sort === 'newest'
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date);
    });
  }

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
      <h1>Current Research</h1>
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
                <h2>
                  {overview.objectId ? (
                    <a
                      className="research-object-link"
                      href={`/explore?object=${encodeURIComponent(overview.objectId)}`}
                    >
                      {overview.title}
                    </a>
                  ) : (
                    overview.title
                  )}
                </h2>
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
                {overview.sources.length > 0 && (
                  <div className="research-links">
                    {overview.sources.map(([label, url]) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        {label} <ArrowUpRight size={14} />
                      </a>
                    ))}
                  </div>
                )}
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
            <fieldset
              className="research-filters"
              aria-label="Research result controls"
            >
              <label>
                Content type
                <select
                  value={contentType}
                  onChange={(event) => setContentType(event.target.value)}
                >
                  <option value="all">All content</option>
                  <option value="journal">Journal articles</option>
                  <option value="preprint">arXiv papers</option>
                </select>
              </label>
              <label>
                Author
                <input
                  type="search"
                  value={author}
                  onChange={(event) => setAuthor(event.target.value)}
                  placeholder="Filter by name"
                />
              </label>
              <label>
                Sort by
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                >
                  <option value="relevance">Relevance</option>
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="citations">Most cited</option>
                </select>
              </label>
            </fieldset>
            <output className="research-status">
              {papersFailed
                ? 'Research results are temporarily unavailable.'
                : !papers
                  ? 'Looking up research papers…'
                  : papers.length === 0
                    ? 'No papers found. Try a different name or a shorter phrase.'
                    : visiblePapers.length === 0
                      ? 'No results match these filters.'
                      : `Showing ${visiblePapers.length} of ${papers.length} results`}
            </output>
            {visiblePapers.length > 0 && (
              <ul className="research-papers">
                {visiblePapers.map((paper) => (
                  <li
                    key={paper.url}
                    onPointerMove={tiltPaper}
                    onPointerLeave={resetPaperTilt}
                    onPointerCancel={resetPaperTilt}
                  >
                    <details>
                      <summary>
                        <span>{paper.title}</span>
                        <span
                          className="research-paper-preview"
                          aria-hidden="true"
                        >
                          {paper.summary || '...'}
                        </span>
                      </summary>
                      <div className="research-paper-details">
                        <p>{paper.summary || '...'}</p>
                        <div className="research-links">
                          <span>
                            {paper.venue}
                            {paper.date && (
                              <>
                                {' '}
                                ·{' '}
                                <time dateTime={paper.date}>{paper.date}</time>
                              </>
                            )}
                          </span>
                          {paper.citations !== undefined && (
                            <span>
                              {paper.citations.toLocaleString('en-US')} Crossref
                              citations
                            </span>
                          )}
                          {paper.preprintUrl && (
                            <a
                              href={paper.preprintUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              arXiv copy <ArrowUpRight size={14} />
                            </a>
                          )}
                          {paper.type === 'preprint' && paper.doi && (
                            <a
                              href={`https://doi.org/${encodeURI(paper.doi)}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Published article <ArrowUpRight size={14} />
                            </a>
                          )}
                        </div>
                        {paper.authors.length > 0 && (
                          <p>{paper.authors.join(', ')}</p>
                        )}
                        <a
                          className="research-article-link"
                          href={paper.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open article <ArrowUpRight size={14} />
                        </a>
                      </div>
                    </details>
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
