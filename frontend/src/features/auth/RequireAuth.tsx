"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";
import { useAuth } from "./AuthProvider";

/** Renders children only for signed-in users; otherwise a sign-in prompt. */
export function RequireAuth({ children, message }: { children: ReactNode; message: string }) {
  const { status } = useAuth();
  const pathname = usePathname();

  if (status === "loading") return <Spinner label="Checking your session…" />;
  if (status === "anonymous") {
    return (
      <EmptyState title="Sign in required">
        <p>{message}</p>
        <Link href={`/login?next=${encodeURIComponent(pathname ?? "/")}`} className="mt-3 inline-block font-medium text-orange-600 hover:underline">
          Sign in
        </Link>
      </EmptyState>
    );
  }
  return children;
}
