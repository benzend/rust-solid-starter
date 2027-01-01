import { type RouteSectionProps, useNavigate } from "@solidjs/router";
import { createEffect, Errored, Loading, Show } from "solid-js";
import { useAuth } from "@/lib/auth";

/** Wrap routes in this to require a login. Logged-out visitors go to /login and come back after. */
export default function RequireAuth(props: RouteSectionProps) {
  const { user } = useAuth();
  const navigate = useNavigate();

  createEffect(
    () => ({
      current: user(),
      next: props.location.pathname + props.location.search,
    }),
    ({ current, next }) => {
      if (current === null) {
        navigate(`/login?next=${encodeURIComponent(next)}`, { replace: true });
      }
    },
  );

  return (
    <Errored
      fallback={<p class="py-16 text-center text-sm text-destructive">Couldn't reach the API.</p>}
    >
      <Loading fallback={null}>
        <Show when={user()}>{props.children}</Show>
      </Loading>
    </Errored>
  );
}
