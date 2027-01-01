import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { ApiRequestError } from "@/lib/errors";
import Home from "@/routes/Home";
import type { Todo } from "@/types/Todo";

vi.mock("@/lib/api", () => ({
  api: {
    listTodos: vi.fn(),
    createTodo: vi.fn(),
    updateTodo: vi.fn(),
    deleteTodo: vi.fn(),
  },
}));

let todos: Todo[] = [];

beforeEach(() => {
  todos = [];
  vi.mocked(api.listTodos).mockImplementation(async () => todos);
  vi.mocked(api.createTodo).mockImplementation(async ({ title }) => {
    const todo = { id: todos.length + 1, title, done: false };
    todos = [...todos, todo];
    return todo;
  });
  vi.mocked(api.updateTodo).mockImplementation(async (id, input) => {
    todos = todos.map((todo) => (todo.id === id ? { ...todo, ...input } : todo));
    const updated = todos.find((todo) => todo.id === id);
    if (!updated) throw new ApiRequestError("Not found.", 404, "req-1");
    return updated;
  });
  vi.mocked(api.deleteTodo).mockImplementation(async (id) => {
    todos = todos.filter((todo) => todo.id !== id);
  });
});

// Unmount between tests (automatic only when Vitest globals are enabled).
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Home", () => {
  it("shows the empty state, then adds a todo", async () => {
    render(() => <Home />);

    expect(await screen.findByText("Nothing yet. Add your first todo above.")).toBeTruthy();

    fireEvent.input(screen.getByLabelText("New todo"), { target: { value: "Ship it" } });
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByText("Ship it")).toBeTruthy();
    expect(api.createTodo).toHaveBeenCalledWith({ title: "Ship it" });
    expect(screen.getByText("1 left")).toBeTruthy();
  });

  it("shows the API's error message when an action fails", async () => {
    todos = [{ id: 1, title: "Ship it", done: false }];
    vi.mocked(api.deleteTodo).mockRejectedValue(new ApiRequestError("Not found.", 404, "req-1"));
    render(() => <Home />);

    fireEvent.click(await screen.findByRole("button", { name: 'Delete "Ship it"' }));

    expect((await screen.findByRole("alert")).textContent).toBe("Not found.");
  });

  it("shows server errors with a reference ID", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(api.createTodo).mockRejectedValue(
      new ApiRequestError("Something went wrong.", 500, "req-7"),
    );
    render(() => <Home />);

    fireEvent.input(await screen.findByLabelText("New todo"), { target: { value: "Ship it" } });
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Something went wrong. (ref req-7)",
    );
  });
});
