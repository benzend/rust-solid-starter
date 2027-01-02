import { Button } from "@/components/ui/button";

/** Retryable fallback for a failed API read. */
export function ApiLoadError(props: { reset: () => void; class?: string }) {
  return (
    <div class={props.class ?? "space-y-3 py-16 text-center"}>
      <p class="text-sm text-destructive">Couldn't reach the API.</p>
      <Button variant="outline" size="sm" onClick={() => props.reset()}>
        Try again
      </Button>
    </div>
  );
}
