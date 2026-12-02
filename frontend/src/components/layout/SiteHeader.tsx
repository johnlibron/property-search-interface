import Link from "next/link";
import type { ReactNode } from "react";

export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4">
        <Link href="/" className="text-lg font-semibold tracking-tight text-slate-900">
          Property<span className="text-orange-600">Search</span>
        </Link>
        <nav className="flex flex-1 items-center gap-4 text-sm text-slate-600">
          <Link href="/" className="hover:text-slate-900">
            Search
          </Link>
          <Link href="/watchlist" className="hover:text-slate-900">
            Watchlist
          </Link>
        </nav>
        {children}
      </div>
    </header>
  );
}
