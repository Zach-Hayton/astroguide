import { AccountLink } from './account-provider';
import Link from '@/components/astro/site-link';
import { Orbit } from 'lucide-react';
export default function Header({ active }: { active?: string }) {
  return (
    <header className="site-header">
      <Link href="/" className="brand">
        <Orbit size={27} />
        <span>
          astroguide<span className="brand-dot">.</span>
        </span>
      </Link>
      <nav>
        <Link href="/" className={active === 'home' ? 'active' : ''}>
          Home
        </Link>
        <Link href="/explore" className={active === 'explore' ? 'active' : ''}>
          Explore
        </Link>
        <Link href="/search" className={active === 'search' ? 'active' : ''}>
          Search
        </Link>
        <Link href="/tonight" className={active === 'tonight' ? 'active' : ''}>
          Tonight
        </Link>
        <Link href="/catalog" className={active === 'catalog' ? 'active' : ''}>
          My catalog
        </Link>
          <Link href="/calculator" className={active === 'calculator' ? 'active' : ''}>
              Calculator
          </Link>
      </nav>
      <AccountLink />
    </header>
  );
}
