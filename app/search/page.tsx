import Header from '@/components/astro/header';
import SearchResults from './search-results';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const query = (typeof q === 'string' ? q : (q?.[0] ?? ''))
    .trim()
    .slice(0, 120);

  return (
    <main>
      <Header active="search" />
      <SearchResults key={query} query={query} />
    </main>
  );
}
