"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

type Tone = "info" | "success" | "error";
type Toast = { id: number; title: string; body?: string; tone: Tone };
type ToastInput = Omit<Toast, "id" | "tone"> & { tone?: Tone };

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

const TONES: Record<Tone, string> = {
  info: "border-slate-200 bg-white",
  success: "border-emerald-200 bg-emerald-50",
  error: "border-red-200 bg-red-50",
};

const DISMISS_AFTER_MS = 6000;

/** Small toast stack, announced to screen readers through a live region. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), []);

  const push = useCallback(
    ({ tone = "info", ...toast }: ToastInput) => {
      const id = nextId.current++;
      setToasts((all) => [...all.slice(-3), { id, tone, ...toast }]);
      setTimeout(() => dismiss(id), DISMISS_AFTER_MS);
    },
    [dismiss],
  );

  // Consumers only get the stable push function, so showing a toast doesn't
  // re-render everything that can show one.
  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
        {toasts.map((toast) => (
          <div key={toast.id} role="status" className={`pointer-events-auto rounded-lg border p-3 text-sm shadow-lg ${TONES[toast.tone]}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium text-slate-900">{toast.title}</p>
              <button type="button" aria-label="Dismiss" className="text-slate-400 hover:text-slate-700" onClick={() => dismiss(toast.id)}>
                ×
              </button>
            </div>
            {toast.body && <p className="mt-0.5 text-slate-600">{toast.body}</p>}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const push = useContext(ToastContext);
  if (!push) throw new Error("useToast must be used inside <ToastProvider>");
  return push;
}
