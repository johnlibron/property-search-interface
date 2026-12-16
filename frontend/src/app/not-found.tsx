import { SearchLink } from "@/features/search/SearchLink";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-slate-600">That page doesn&apos;t exist or has moved.</p>
      <SearchLink className="mt-6 inline-block font-medium text-orange-600 hover:underline">
        Back to search
      </SearchLink>
    </div>
  );
}
