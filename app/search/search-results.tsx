'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Play, Search, X } from 'lucide-react';
import { findMedia } from '@/lib/astro/media-search';
import { findPhotos, type ObjectPhoto } from '@/lib/astro/photo-search';
import ResearchVideoPlayer from './research-video-player';
import {
  catalogOverview,
  findPapers,
  topicOverview,
  type Overview,
} from '@/lib/astro/research';

type Papers = Awaited<ReturnType<typeof findPapers>>;

function AbstractPreview({ summary }: { summary: string }) {
  const preview = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = preview.current;
    if (!element) return;

    const observer = new ResizeObserver(([entry]) => {
      const lineHeight = Number.parseFloat(
        getComputedStyle(element).lineHeight,
      );
      const lines = Math.floor(entry.contentRect.height / lineHeight);
      element.style.setProperty('--preview-lines', String(Math.max(1, lines)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <span className="research-paper-preview" ref={preview} aria-hidden="true">
      <span>{summary}</span>
    </span>
  );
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
  const [sort, setSort] = useState('newest');
  const [photos, setPhotos] = useState<ObjectPhoto[]>();
  const [photosFailed, setPhotosFailed] = useState(false);
  const [selectedPaper, setSelectedPaper] = useState<Papers[number]>();
  const reader = useRef<HTMLDialogElement>(null);
  const [hoveredVideo, setHoveredVideo] = useState<string>();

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
      .then(async (entry) => {
        const term = entry?.title ?? query;
        const [research, media] = await Promise.allSettled([
          findPapers(term, controller.signal),
          findMedia(query, controller.signal),
        ]);
        if (research.status === 'rejected' && media.status === 'rejected') {
          throw new Error('Search is unavailable');
        }
        return [
          ...(research.status === 'fulfilled' ? research.value : []),
          ...(media.status === 'fulfilled' ? media.value : []),
        ];
      })
      .then((results) => {
        if (!controller.signal.aborted) setPapers(results);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPapersFailed(true);
      });
    void catalog
      .then((entry) => findPhotos(entry?.title ?? query, controller.signal))
      .then((results) => {
        if (!controller.signal.aborted) setPhotos(results);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPhotosFailed(true);
      });
    return () => controller.abort();
  }, [query]);

  const ads =
    'https://ui.adsabs.harvard.edu/search/q=' +
    encodeURIComponent(
      `"${(overview?.objectId ? overview.title : query).replace(/["\\]/g, '')}"`,
    );

  return (
    <div
      className={
        query ? 'research-page research-page-with-photos' : 'research-page'
      }
    >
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
        <div className="research-columns">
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
          <aside
            className="research-photos"
            aria-labelledby="research-photos-title"
          >
            <h2 id="research-photos-title">Photos</h2>
            {photos?.length ? (
              <ul>
                {photos.map((photo) => (
                  <li key={photo.url}>
                    <a href={photo.url} target="_blank" rel="noreferrer">
                      {/* Provider thumbnails retain their source links and credits. */}
                      {/* oxlint-disable-next-line next/no-img-element */}
                      <img
                        src={photo.src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                      <span>{photo.title}</span>
                      <small>{photo.credit}</small>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <output className="research-status">
                {photosFailed
                  ? 'Photos are temporarily unavailable.'
                  : photos
                    ? 'No photos found for this search.'
                    : 'Looking up photos…'}
              </output>
            )}
          </aside>
          <section
            className="research-results"
            aria-labelledby="research-papers"
          >
            <div className="research-results-heading">
              <h2 id="research-papers">Search results</h2>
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
                  <option value="journal">Journal Articles</option>
                  <option value="newspapers">Newspapers</option>
                  <option value="videos">Videos</option>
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
                  <option value="newest">Newest first</option>
                  <option value="relevance">Relevance</option>
                  <option value="oldest">Oldest first</option>
                  <option value="citations">Most cited</option>
                </select>
              </label>
            </fieldset>
            <output className="research-status">
              {papersFailed
                ? 'Research results are temporarily unavailable.'
                : !papers
                  ? 'Looking up search results…'
                  : papers.length === 0
                    ? 'No results found. Try a different name or a shorter phrase.'
                    : visiblePapers.length === 0
                      ? 'No results match these filters.'
                      : `Showing ${visiblePapers.length} of ${papers.length} results`}
            </output>
            {visiblePapers.length > 0 && (
              <ul className="research-papers">
                {visiblePapers.map((paper) => (
                  <li
                    key={paper.url}
                    className={
                      paper.type === 'videos'
                        ? 'research-video-card'
                        : !paper.summary.trim()
                          ? 'research-paper-compact'
                          : undefined
                    }
                    onPointerEnter={(event) => {
                      if (
                        paper.video &&
                        event.pointerType === 'mouse' &&
                        window.matchMedia(
                          '(hover: hover) and (prefers-reduced-motion: no-preference)',
                        ).matches
                      )
                        setHoveredVideo(paper.url);
                    }}
                    onPointerLeave={() => setHoveredVideo(undefined)}
                  >
                    <button
                      type="button"
                      className="research-paper-card"
                      aria-haspopup="dialog"
                      aria-label={paper.title}
                      onClick={() => {
                        setHoveredVideo(undefined);
                        setSelectedPaper(paper);
                        reader.current?.showModal();
                      }}
                    >
                      <span className="research-paper-title">
                        <span aria-hidden="true">{paper.title}</span>
                        <span>{paper.title}</span>
                      </span>
                      {paper.type !== 'videos' && (
                        <>
                          {paper.summary.trim() && (
                            <AbstractPreview summary={paper.summary} />
                          )}
                          <span className="research-paper-byline">
                            <span title={paper.venue}>{paper.venue}</span>
                            <span>
                              {paper.authors.join(', ') || 'Author unavailable'}
                            </span>
                            {paper.date ? (
                              <time dateTime={paper.date}>{paper.date}</time>
                            ) : (
                              <span>Date unavailable</span>
                            )}
                          </span>
                        </>
                      )}
                    </button>
                    {paper.type === 'videos' && (
                      <div
                        className="research-video-preview"
                        inert
                        aria-hidden="true"
                        style={
                          paper.videoPoster
                            ? {
                                backgroundImage: `url(${JSON.stringify(paper.videoPoster)})`,
                              }
                            : undefined
                        }
                      >
                        <Play size={24} />
                        {paper.video &&
                          hoveredVideo === paper.url &&
                          !selectedPaper && (
                            <ResearchVideoPlayer
                              video={paper.video}
                              title={paper.title}
                              preview
                            />
                          )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
      <dialog
        ref={reader}
        onClose={() => setSelectedPaper(undefined)}
        className="research-reader"
        aria-labelledby="research-reader-title"
      >
        <div className="research-reader-layout">
          <button
            type="button"
            className="research-reader-close"
            aria-label="Close article"
            onClick={() => reader.current?.close()}
          >
            <X size={20} />
          </button>
          {selectedPaper && (
            <>
              <header className="research-reader-header">
                <h2 id="research-reader-title">
                  <a href={selectedPaper.url} target="_blank" rel="noreferrer">
                    {selectedPaper.title} <ArrowUpRight size={17} />
                  </a>
                </h2>
                <p>
                  {selectedPaper.authors.join(', ') || 'Author unavailable'}
                </p>
                <div className="research-links">
                  <span>{selectedPaper.venue}</span>
                  {selectedPaper.date ? (
                    <time dateTime={selectedPaper.date}>
                      {selectedPaper.date}
                    </time>
                  ) : (
                    <span>Date unavailable</span>
                  )}
                  {selectedPaper.citations !== undefined && (
                    <span>
                      {selectedPaper.citations.toLocaleString('en-US')} Crossref
                      citations
                    </span>
                  )}
                  {selectedPaper.preprintUrl && (
                    <a
                      href={selectedPaper.preprintUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      arXiv copy <ArrowUpRight size={14} />
                    </a>
                  )}
                  {selectedPaper.type === 'preprint' && selectedPaper.doi && (
                    <a
                      href={`https://doi.org/${encodeURI(selectedPaper.doi)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Published article <ArrowUpRight size={14} />
                    </a>
                  )}
                </div>
              </header>
              <section
                className="research-reader-body"
                aria-label={
                  selectedPaper.type === 'videos'
                    ? 'Video and description'
                    : undefined
                }
                aria-labelledby={
                  selectedPaper.type === 'videos'
                    ? undefined
                    : 'research-abstract-title'
                }
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The scrollable abstract needs keyboard focus.
                tabIndex={0}
                key={selectedPaper.url}
              >
                {selectedPaper.video && (
                  <ResearchVideoPlayer
                    video={selectedPaper.video}
                    title={selectedPaper.title}
                  />
                )}
                <h3 id="research-abstract-title">
                  {selectedPaper.type === 'videos' ||
                  selectedPaper.type === 'newspapers'
                    ? 'Description'
                    : 'Abstract'}
                </h3>
                <p>{selectedPaper.summary || '...'}</p>
              </section>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
