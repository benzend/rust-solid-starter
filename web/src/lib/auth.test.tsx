import { createRouter, memoryHistory } from "@solidjs/router";
import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import Layout from "@/components/Layout";
import RequireAuth from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { AuthProvider, safeNext } from "@/lib/auth";
import { ApiRequestError } from "@/lib/errors";
import Login from "@/routes/Login";
import ResetPassword from "@/routes/ResetPassword";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const ada = { id: 1, email: "ada@example.com" };
const loggedOut = () => new ApiRequestError("Please log in.", 401, "req-1");

/** The app's routes at `path`, with a stand-in for the protected home page. */
function renderAt(path: string) {
  const history = memoryHistory(path);
  const TestRouter = createRouter({
    history,
    routes: [
      {
        component: RequireAuth,
        children: [{ path: "/", component: () => <p>Secret todos</p> }],
      },
      { path: "/login", component: Login },
      { path: "/reset-password", component: ResetPassword },
    ],
  });
  render(() => (
    <AuthProvider>
      <TestRouter>{(props) => <Layout {...props} />}</TestRouter>
    </AuthProvider>
  ));
  return history;
}

describe("auth", () => {
  it("sends logged-out visitors to log in, then back where they were going", async () => {
    vi.spyOn(api, "me").mockRejectedValue(loggedOut());
    const login = vi.spyOn(api, "login").mockResolvedValue(ada);
    const history = renderAt("/?tab=open");

    expect(await screen.findByRole("button", { name: "Log in" })).toBeTruthy();
    expect(history.get()).toBe("/login?next=%2F%3Ftab%3Dopen");
    expect(screen.queryByText("Secret todos")).toBeNull();

    fireEvent.input(screen.getByLabelText("Email"), { target: { value: "ada@example.com" } });
    fireEvent.input(screen.getByLabelText("Password"), { target: { value: "hunter2hunter2" } });
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Secret todos")).toBeTruthy();
    expect(login).toHaveBeenCalledWith({ email: "ada@example.com", password: "hunter2hunter2" });
    expect(history.get()).toBe("/?tab=open");
    expect(screen.getByText("ada@example.com")).toBeTruthy();
  });

  it("shows login errors", async () => {
    vi.spyOn(api, "me").mockRejectedValue(loggedOut());
    vi.spyOn(api, "login").mockRejectedValue(
      new ApiRequestError("Email or password is incorrect.", 401, "req-2"),
    );
    renderAt("/login");

    fireEvent.input(await screen.findByLabelText("Email"), { target: { value: "a@b.co" } });
    fireEvent.input(screen.getByLabelText("Password"), { target: { value: "wrong-password" } });
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Email or password is incorrect.");
  });

  it("logs out", async () => {
    vi.spyOn(api, "me").mockResolvedValue(ada);
    const logout = vi.spyOn(api, "logout").mockResolvedValue(undefined);
    const history = renderAt("/");

    fireEvent.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("link", { name: "Log in" })).toBeTruthy();
    expect(logout).toHaveBeenCalled();
    await waitFor(() => expect(history.get()).toBe("/login"));
  });

  it("resets a password with the token from the link", async () => {
    vi.spyOn(api, "me").mockRejectedValue(loggedOut());
    const reset = vi.spyOn(api, "resetPassword").mockResolvedValue(ada);
    renderAt("/reset-password#token=abc123");

    fireEvent.input(await screen.findByLabelText("New password"), {
      target: { value: "a new password" },
    });
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Save and log in" }));

    expect(await screen.findByText("Secret todos")).toBeTruthy();
    expect(reset).toHaveBeenCalledWith({ token: "abc123", password: "a new password" });
  });

  it("waits for a delayed session check before showing the protected page", async () => {
    let resolveMe!: (user: typeof ada) => void;
    vi.spyOn(api, "me").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveMe = resolve;
        }),
    );
    renderAt("/");

    expect(screen.queryByText("Secret todos")).toBeNull();
    expect(screen.queryByRole("link", { name: "Log in" })).toBeNull();

    resolveMe(ada);
    expect(await screen.findByText("Secret todos")).toBeTruthy();
    expect(screen.getByText("ada@example.com")).toBeTruthy();
  });

  it("shows the API error when the session check fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const me = vi
      .spyOn(api, "me")
      .mockRejectedValue(new ApiRequestError("Something went wrong.", 500, "req-5"));
    renderAt("/");

    expect((await screen.findAllByText("Couldn't reach the API.")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Something went wrong")).toBeNull();
    expect(me).toHaveBeenCalledTimes(1);

    me.mockResolvedValue(ada);
    const retries = screen.getAllByRole("button", { name: "Try again" });
    expect(retries.length).toBeGreaterThan(0);
    for (const retry of retries) fireEvent.click(retry);

    expect(await screen.findByText("Secret todos")).toBeTruthy();
    expect(me.mock.calls.length).toBeGreaterThan(1);
  });

  it("keeps a fast login when the initial session check finishes later", async () => {
    let resolveMe!: (reason: unknown) => void;
    vi.spyOn(api, "me").mockImplementation(
      () =>
        new Promise((_, reject) => {
          resolveMe = reject;
        }),
    );
    vi.spyOn(api, "login").mockResolvedValue(ada);
    renderAt("/login");

    fireEvent.input(await screen.findByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.input(screen.getByLabelText("Password"), { target: { value: "hunter2hunter2" } });
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Secret todos")).toBeTruthy();
    expect(screen.getByText("ada@example.com")).toBeTruthy();

    resolveMe(loggedOut());
    await waitFor(() => expect(screen.getByText("Secret todos")).toBeTruthy());
    expect(screen.getByText("ada@example.com")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Log in" })).toBeNull();
  });

  it("only redirects to paths on this site after login", () => {
    expect(safeNext("/todos?x=1")).toBe("/todos?x=1");
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
  });
});
