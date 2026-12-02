import { errorMessage } from "@/lib/api/client";
import { Button } from "./Button";

type Props = { title?: string; error: unknown; onRetry?: () => void };

export function ErrorState({ title = "Couldn't load this", error, onRetry }: Props) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
      <p className="font-medium text-red-800">{title}</p>
      <p className="mt-1 text-sm text-red-700">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
