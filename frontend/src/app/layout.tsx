import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { UserMenu } from "@/features/auth/UserMenu";
import { LiveIndicator } from "@/features/realtime/LiveIndicator";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Property Search", template: "%s · Property Search" },
  description: "Search Australian property listings and keep a live watchlist.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-AU" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">
        <Providers>
          <SiteHeader>
            <LiveIndicator />
            {/* Reads the current path, which dynamic routes only know at request time. */}
            <Suspense fallback={<Skeleton className="h-8 w-24" />}>
              <UserMenu />
            </Suspense>
          </SiteHeader>
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
