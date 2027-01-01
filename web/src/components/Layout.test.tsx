import { createRouter, memoryHistory } from "@solidjs/router";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, it, vi } from "vitest";
import Layout from "@/components/Layout";
import { api } from "@/lib/api";
import { AuthProvider } from "@/lib/auth";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("shows a fallback and reports the error when a page crashes", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const Broken = () => {
    throw new Error("render failed");
  };
  vi.spyOn(api, "me").mockResolvedValue({ id: 1, email: "ada@example.com" });
  const TestRouter = createRouter({
    history: memoryHistory("/"),
    routes: [{ path: "/", component: Broken }],
  });
  render(() => (
    <AuthProvider>
      <TestRouter>{(props) => <Layout {...props} />}</TestRouter>
    </AuthProvider>
  ));

  expect(await screen.findByText("Something went wrong")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Todos" })).toBeTruthy(); // the layout survives
  expect(log).toHaveBeenCalledWith(expect.objectContaining({ message: "render failed" }), {
    source: "Errored",
    requestId: undefined,
  });
});
