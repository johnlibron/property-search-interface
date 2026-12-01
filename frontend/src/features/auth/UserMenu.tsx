"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "./AuthProvider";

export function UserMenu() {
  const { status, user, logout } = useAuth();
  const pathname = usePathname();

  if (status === "loading") return <Skeleton className="h-8 w-24" />;

  if (status === "anonymous") {
    const next = pathname && pathname !== "/login" && pathname !== "/register" ? `?next=${encodeURIComponent(pathname)}` : "";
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
