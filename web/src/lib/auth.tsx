// Who's logged in, shared with every component through context.
import {
  createContext,
  createMemo,
  createSignal,
  type ParentProps,
  refresh,
  useContext,
} from "solid-js";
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
  // The session is an async memo: `/api/me` is part of the reactive graph.
  const session = createMemo(() => fetchSession());
  // Login returns the user immediately; hold that until the next `/api/me`.
  const [held, setHeld] = createSignal<User | null | undefined>(undefined);

  const auth: Auth = {
    user: () => {
      const local = held();
      return local !== undefined ? local : session();
    },
    setUser: (user) => {
      setHeld(user);
      void refresh(session);
    },
    logout: async () => {
      await api.logout();
      setHeld(null);
      void refresh(session);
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
