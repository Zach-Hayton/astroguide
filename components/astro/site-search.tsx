'use client';

import { useEffect, useRef } from 'react';
import { Search } from 'lucide-react';

export default function SiteSearch() {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== 'i'
      ) {
        return;
      }

      event.preventDefault();
      input.current?.focus();
    }

    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  return (
    <search className="site-search" aria-label="Site search">
      <form action="/search">
        <input
          ref={input}
          type="search"
          name="q"
          aria-label="Search astronomy"
          aria-keyshortcuts="Control+I"
          placeholder="Search astronomy"
          maxLength={120}
          required
        />
        <button type="submit" aria-label="Search">
          <Search size={17} aria-hidden="true" />
        </button>
      </form>
    </search>
  );
}
