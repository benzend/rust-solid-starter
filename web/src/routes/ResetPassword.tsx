import { useLocation, useNavigate } from "@solidjs/router";
import { createMemo, createSignal, Show } from "solid-js";
import { AuthCard, Field, FormError } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { createSubmit } from "@/lib/form";
import { paths } from "@/router";

export default function ResetPassword() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // The emailed link carries the token after `#`, which browsers don't send to
  // the server, so it stays out of logs.
  const token = createMemo(() => new URLSearchParams(location.hash.slice(1)).get("token"));
  const [password, setPassword] = createSignal("");

  const { submit, error, pending } = createSubmit(async () => {
    setUser(await api.resetPassword({ token: token() ?? "", password: password() }));
    navigate(paths(), { replace: true });
  });

  return (
    <AuthCard title="Choose a new password">
      <Show
        when={token()}
        fallback={
          <p class="text-sm">
            This link is missing its token.{" "}
            <a href={paths["forgot-password"]} class="underline">
              Request a new one
            </a>
            .
          </p>
        }
      >
        <form onSubmit={submit} class="space-y-4">
          <Field label="New password">
            <Input
              type="password"
              autocomplete="new-password"
              required
              minlength={8}
              maxlength={128}
              value={password()}
              onInput={(e) => setPassword(e.currentTarget.value)}
            />
          </Field>
          <FormError message={error()} />
          <Button type="submit" class="w-full" disabled={pending()}>
            Save and log in
          </Button>
        </form>
      </Show>
    </AuthCard>
  );
}
