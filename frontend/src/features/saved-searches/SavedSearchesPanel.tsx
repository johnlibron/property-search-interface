"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/toast/ToastProvider";
import { useAuth } from "@/features/auth/AuthProvider";
import { errorMessage } from "@/lib/api/client";
import { activeFilterCount, parseFilters, toSearchString, type SearchFilters } from "@/lib/search-params";
import { useDeleteSavedSearch, useSavedSearches, useSaveSearch } from "./queries";

export function SavedSearchesPanel({ filters }: { filters: SearchFilters }) {
  const { status } = useAuth();
  const pathname = usePathname();

  if (status === "loading") return null;
  if (status === "anonymous") {
    return (
      <p className="text-sm text-slate-600">
        <Link href={`/login?next=${encodeURIComponent(`${pathname}${toSearchString(filters)}`)}`} className="font-medium text-orange-600 hover:underline">
          Sign in
        </Link>{" "}
        to save searches.
      </p>
    );
  }
  return <SavedSearchList filters={filters} />;
}

function SavedSearchList({ filters }: { filters: SearchFilters }) {
  const toast = useToast();
  const { data: searches = [], isPending } = useSavedSearches();
  const save = useSaveSearch();
  const remove = useDeleteSavedSearch();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const hasFilters = activeFilterCount(filters) > 0;

  const onSave = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { name: name.trim(), filters },
      {
        onSuccess: () => {
          setNaming(false);
          setName("");
          toast({ tone: "success", title: "Search saved" });
        },
      },
    );
  };

  return (
    <section aria-labelledby="saved-searches-heading" className="space-y-3">
      <h2 id="saved-searches-heading" className="text-sm font-semibold text-slate-800">
        Saved searches
      </h2>

      {isPending ? null : searches.length === 0 ? (
        <p className="text-sm text-slate-500">None yet.</p>
      ) : (
        <ul className="space-y-1">
          {searches.map((search) => (
            <li key={search.id} className="flex items-center justify-between gap-2 text-sm">
              <Link href={`/${toSearchString(parseFilters(search.filters))}`} className="truncate text-orange-700 hover:underline">
                {search.name}
              </Link>
              <button
                type="button"
                aria-label={`Delete saved search ${search.name}`}
                className="text-slate-400 hover:text-red-600"
                onClick={() => remove.mutate(search.id, { onError: (e) => toast({ tone: "error", title: "Couldn't delete", body: errorMessage(e) }) })}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {naming ? (
        <form onSubmit={onSave} className="space-y-2">
          <label htmlFor="saved-search-name" className="sr-only">
            Name this search
          </label>
          <input
            id="saved-search-name"
            autoFocus
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Family homes near Box Hill"
            className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          {save.error && (
            <p role="alert" className="text-sm text-red-600">
              {errorMessage(save.error)}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" loading={save.isPending} disabled={!name.trim()} className="flex-1">
              Save
            </Button>
            <Button variant="ghost" onClick={() => setNaming(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" className="w-full" disabled={!hasFilters} title={hasFilters ? undefined : "Set some filters first"} onClick={() => setNaming(true)}>
          Save this search
        </Button>
      )}
    </section>
  );
}
