import { buttonVariants } from "@/components/ui/button";
import { paths } from "@/router";

export default function NotFound() {
  return (
    <div class="space-y-4 py-16 text-center">
      <h1 class="text-2xl font-semibold">Page not found</h1>
      <p class="text-sm text-muted-foreground">That page doesn't exist.</p>
      <a href={paths()} class={buttonVariants({ variant: "outline" })}>
        Back home
      </a>
    </div>
  );
}
