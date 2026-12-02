import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { AuthForm } from "@/features/auth/AuthForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  // The form reads ?next= from the URL, so it renders inside Suspense.
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-sm" />}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
