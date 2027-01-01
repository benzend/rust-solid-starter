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

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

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

  it("shows an optimistic row while create is in flight", async () => {
    const pending = deferred<Todo>();
    vi.mocked(api.createTodo).mockImplementation(() => pending.promise);
    render(() => <Home />);

    fireEvent.input(await screen.findByLabelText("New todo"), { target: { value: "Ship it" } });
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    flush();

    expect(await screen.findByText("Ship it")).toBeTruthy();
    expect(api.listTodos).toHaveBeenCalledTimes(1);

    const created = { id: 1, title: "Ship it", done: false };
    todos = [created];
    pending.resolve(created);
    expect(await screen.findByText("1 left")).toBeTruthy();
  });

  it("clears the input after create even if the refresh fails", async () => {
    vi.mocked(api.createTodo).mockImplementation(async ({ title }) => {
      const todo = { id: 1, title, done: false };
      todos = [todo];
      vi.mocked(api.listTodos).mockRejectedValue(
        new ApiRequestError("Something went wrong.", 500, "req-8"),
      );
      return todo;
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(() => <Home />);

    fireEvent.input(await screen.findByLabelText("New todo"), { target: { value: "Ship it" } });
    flush();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByLabelText("New todo") as HTMLInputElement).value).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(api.createTodo).toHaveBeenCalledTimes(1);
  });

  it("rolls back a failed toggle", async () => {
    todos = [{ id: 1, title: "Ship it", done: false }];
    vi.mocked(api.updateTodo).mockRejectedValue(new ApiRequestError("Not found.", 404, "req-1"));
    render(() => <Home />);

    const box = await screen.findByRole("checkbox", { name: 'Mark "Ship it" done' });
    fireEvent.click(box);
    flush();

    expect((await screen.findByRole("alert")).textContent).toBe("Not found.");
    expect(
      (screen.getByRole("checkbox", { name: 'Mark "Ship it" done' }) as HTMLInputElement).checked,
    ).toBe(false);
    expect(screen.getByText("1 left")).toBeTruthy();
  });

  it("rolls back a failed delete", async () => {
    todos = [{ id: 1, title: "Ship it", done: false }];
    vi.mocked(api.deleteTodo).mockRejectedValue(new ApiRequestError("Not found.", 404, "req-1"));
    render(() => <Home />);

    fireEvent.click(await screen.findByRole("button", { name: 'Delete "Ship it"' }));

    expect((await screen.findByRole("alert")).textContent).toBe("Not found.");
    expect(screen.getByText("Ship it")).toBeTruthy();
  });

  it("shows a retryable error when the initial load fails", async () => {
    vi.mocked(api.listTodos).mockRejectedValueOnce(
      new ApiRequestError("Something went wrong.", 500, "req-9"),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(() => <Home />);

    expect(await screen.findByText("Couldn't reach the API.")).toBeTruthy();
    vi.mocked(api.listTodos).mockImplementation(async () => todos);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Nothing yet. Add your first todo above.")).toBeTruthy();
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
