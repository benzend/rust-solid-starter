// Who's logged in, shared with every component through context.
import { createContext, createSignal, type ParentProps, useContext } from "solid-js";
import { api } from "@/lib/api";
import { ApiRequestError } from "@/lib/errors";
import type { User } from "@/types/User";

type Auth = {
  /** The signed-in user, or `null` when logged out. Reading it suspends until `/api/me` settles. */
  user: () => User | null;
  /** Call after logging in, signing up or resetting a password. */
  setUser: (user: User) => void;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Auth>();

async function fetchSession(): Promise<User | null> {
  try {
    return await api.me();
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) return null;
    throw err;
  }
}

export function AuthProvider(props: ParentProps) {
  // One writable derived source: `/api/me` loads it, login and logout write it.
  // Bumping `sessionEpoch` re-runs the derivation after an explicit write so a
  // still-in-flight initial `/api/me` cannot commit over that write.
  let sessionWrite: User | null | undefined;
  const [sessionEpoch, setSessionEpoch] = createSignal(0);

  const [user, setUserState] = createSignal(() => {
    sessionEpoch();
    if (sessionWrite !== undefined) {
      const next = sessionWrite;
      sessionWrite = undefined;
      return next;
    }
    return fetchSession();
  });

  const setUser = (next: User) => {
    sessionWrite = next;
    setUserState(next);
    setSessionEpoch((epoch) => epoch + 1);
  };

  const auth: Auth = {
    user,
    setUser,
    logout: async () => {
      await api.logout();
      sessionWrite = null;
      setUserState(null);
      setSessionEpoch((epoch) => epoch + 1);
    },
  };
  return <AuthContext value={auth}>{props.children}</AuthContext>;
}

export function useAuth(): Auth {
  return useContext(AuthContext);
}

/** Where to go after logging in: the `next` path if it's on this site, else home. */
export function safeNext(next: string | string[] | undefined): string {
  const path = Array.isArray(next) ? next[0] : next;
  // "//evil.example" is a link to another site, so only allow a single leading slash.
  return path?.startsWith("/") && !path.startsWith("//") ? path : "/";
}
