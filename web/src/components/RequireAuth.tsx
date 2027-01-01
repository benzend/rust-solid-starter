import { type RouteSectionProps, useNavigate } from "@solidjs/router";
import { createEffect, Errored, Loading, Show } from "solid-js";
import { ApiLoadError } from "@/components/ApiLoadError";
import { useAuth } from "@/lib/auth";

/** Wrap routes in this to require a login. Logged-out visitors go to /login and come back after. */
export default function RequireAuth(props: RouteSectionProps) {
  return (
    <Errored fallback={(_error, reset) => <ApiLoadError reset={reset} />}>
      <RequireAuthGate {...props} />
    </Errored>
  );
}

function RequireAuthGate(props: RouteSectionProps) {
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
    <Loading fallback={null}>
      <Show when={user()}>{props.children}</Show>
    </Loading>
  );
}
