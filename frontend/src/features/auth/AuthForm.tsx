"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiError, errorMessage } from "@/lib/api/client";
import { lastSearchHref } from "@/features/search/last-search";
import { useAuth } from "./AuthProvider";
import { safeRedirect } from "./safe-redirect";

type Mode = "login" | "register";
type FormState = { error: string | null; fieldErrors: Record<string, string>; values: Record<string, string> };

const INITIAL: FormState = { error: null, fieldErrors: {}, values: {} };

/** Per-field messages from a validation failure; other errors' details (e.g. retry_after) aren't fields. */
function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.code !== "validation_failed" || !error.details) return {};
  return Object.fromEntries(
    Object.entries(error.details).map(([field, messages]) => [field, Array.isArray(messages) ? String(messages[0]) : String(messages)]),
  );
}

/**
 * Login and registration share one form.
 *
 * Next.js keeps pages you navigate away from mounted but hidden (React
 * <Activity>), so a failed attempt's error would still be showing when you
 * came back. Hiding a page cleans up its effects, so each time that happens
 * the form gets a new key and starts fresh on the next visit.
 */
export function AuthForm({ mode }: { mode: Mode }) {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((n) => n + 1), []);
  return <AuthFormContent key={visit} mode={mode} />;
}

/** React 19's useActionState tracks pending and errors. */
function AuthFormContent({ mode }: { mode: Mode }) {
  const { login, register } = useAuth();
  const router = useRouter();
  const nextParam = useSearchParams().get("next");
  const next = safeRedirect(nextParam);

  const [state, formAction, pending] = useActionState(async (_prev: FormState, form: FormData): Promise<FormState> => {
    const values = Object.fromEntries(["name", "email"].map((k) => [k, String(form.get(k) ?? "")]));
    try {
      const email = String(form.get("email"));
      const password = String(form.get("password"));
      if (mode === "login") await login(email, password);
      else await register({ name: String(form.get("name")), email, password });
      // Without a usable ?next=, go back to the last search rather than an empty one.
      router.replace(safeRedirect(nextParam, lastSearchHref()));
      return INITIAL;
    } catch (error) {
      return { error: errorMessage(error), fieldErrors: fieldErrors(error), values };
    }
  }, INITIAL);

  const isLogin = mode === "login";
  const otherHref = `${isLogin ? "/register" : "/login"}${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="mx-auto max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold">{isLogin ? "Sign in" : "Create an account"}</h1>
      <p className="mt-1 text-sm text-slate-600">
        {isLogin ? "Sign in to keep a watchlist and save searches." : "Save properties and get live price updates."}
      </p>

      <form action={formAction} className="mt-6 space-y-4" noValidate>
        {state.error && !Object.keys(state.fieldErrors).length && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}
        {!isLogin && (
          <TextField label="Name" name="name" autoComplete="name" required defaultValue={state.values.name} error={state.fieldErrors.name} />
        )}
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values.email}
          error={state.fieldErrors.email}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
          required
          minLength={8}
          error={state.fieldErrors.password}
        />
        <Button type="submit" className="w-full" loading={pending}>
          {isLogin ? "Sign in" : "Create account"}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-600">
        {isLogin ? "New here? " : "Already have an account? "}
        <Link href={otherHref} className="font-medium text-orange-600 hover:underline">
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </div>
  );
}
