import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { AuthForm } from "@/features/auth/AuthForm";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-[28rem] max-w-sm" />}>
      <AuthForm mode="register" />
    </Suspense>
  );
}
