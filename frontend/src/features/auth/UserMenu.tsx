"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLastSearchHref } from "@/features/search/last-search";
import { useAuth } from "./AuthProvider";

export function UserMenu() {
  const { status, user, logout } = useAuth();
  const pathname = usePathname();
  const lastSearch = useLastSearchHref();

  if (status === "loading") return <Skeleton className="h-8 w-24" />;

  if (status === "anonymous") {
    // On the search page, come back to the same search (filters included) after signing in.
    const back = pathname === "/" ? lastSearch : pathname;
    const next = back && pathname !== "/login" && pathname !== "/register" ? `?next=${encodeURIComponent(back)}` : "";
    return (
      <Link href={`/login${next}`} className="rounded-md px-3 py-1.5 text-sm font-medium text-orange-700 hover:bg-orange-50">
        Sign in
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden text-slate-600 sm:inline" title={user?.email}>
        {user?.name}
      </span>
      <Button variant="ghost" onClick={() => void logout()} className="px-3 py-1.5">
        Sign out
      </Button>
    </div>
  );
}
