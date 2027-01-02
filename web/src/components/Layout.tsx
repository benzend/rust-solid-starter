import { type RouteSectionProps, useNavigate } from "@solidjs/router";
import type { ParentProps } from "solid-js";
import { createEffect, Errored, Loading, Show } from "solid-js";
import { ApiLoadError } from "@/components/ApiLoadError";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { reportError } from "@/lib/errors";
import { paths } from "@/router";

export default function Layout(props: ParentProps<RouteSectionProps>) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div class="min-h-dvh">
      <header class="border-b">
        <nav class="mx-auto flex h-14 max-w-2xl items-center gap-6 px-4 text-sm">
          <a href={paths()} class="font-semibold">
            Rust + Solid
          </a>
          <a href={paths()} class="nav-link">
            Todos
          </a>
          <a href={paths.about} class="nav-link">
            About
          </a>
          <div class="ml-auto flex items-center gap-3">
            <Errored
              fallback={(_error, reset) => (
                <ApiLoadError reset={reset} class="flex items-center gap-2" />
              )}
            >
              <Loading fallback={null}>
                <Show
                  when={user()}
                  fallback={
                    <Show when={user() === null}>
                      <a href={paths.login} class="nav-link">
                        Log in
                      </a>
                    </Show>
                  }
                >
                  {(u) => (
                    <>
                      <span class="text-muted-foreground">{u().email}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          await logout();
                          navigate(paths.login);
                        }}
                      >
                        Log out
                      </Button>
                    </>
                  )}
                </Show>
              </Loading>
            </Errored>
          </div>
        </nav>
      </header>
      <main class="mx-auto max-w-2xl px-4 py-10">
        {/* A crash while rendering a page shows this instead of a blank screen. */}
        <Errored fallback={(error, reset) => <Crashed error={error} reset={reset} />}>
          {props.children}
        </Errored>
      </main>
    </div>
  );
}

function Crashed(props: { error: () => unknown; reset: () => void }) {
  createEffect(
    () => props.error(),
    (error) => {
      reportError(error, { source: "Errored" });
    },
  );
  return (
    <div role="alert" class="space-y-4 py-16 text-center">
      <h1 class="text-2xl font-semibold">Something went wrong</h1>
      <p class="text-sm text-muted-foreground">This page hit an unexpected error.</p>
      <Button variant="outline" onClick={() => props.reset()}>
        Try again
      </Button>
    </div>
  );
}
