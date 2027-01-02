import Plus from "@lucide/solid/icons/plus";
import Trash from "@lucide/solid/icons/trash";
import {
  action,
  createOptimisticStore,
  createSignal,
  Errored,
  For,
  Loading,
  refresh,
  Show,
} from "solid-js";
import { ApiLoadError } from "@/components/ApiLoadError";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { reportError, userMessage } from "@/lib/errors";
import type { Todo } from "@/types/Todo";

let nextTempId = -1;

export default function Home() {
  // The list is a store loaded from the API; mutations guess, then refresh.
  const [todos, setTodos] = createOptimisticStore(() => api.listTodos(), [] as Todo[]);
  const [title, setTitle] = createSignal("");
  const [error, setError] = createSignal<string | null>(null);

  const showError = (err: unknown) => {
    setError(userMessage(err));
    reportError(err);
  };

  const addTodo = action(function* (text: string) {
    const tempId = nextTempId--;
    setTodos((draft) => {
      draft.push({ id: tempId, title: text, done: false });
    });
    const created = (yield api.createTodo({ title: text })) as Todo;
    try {
      // Stay in the action until the refetch lands, so the overlay is not
      // dropped before the saved row is in the store.
      yield refresh(todos);
    } catch (err) {
      // Create already succeeded. Swap the temp row for the saved one inside
      // this transaction; the caller still clears the input so a retry cannot
      // insert a duplicate.
      setTodos((draft) => {
        const item = draft.find((todo) => todo.id === tempId);
        if (item) {
          item.id = created.id;
          item.title = created.title;
          item.done = created.done;
        } else if (!draft.some((todo) => todo.id === created.id)) {
          draft.push(created);
        }
      });
      return { created, refreshError: err };
    }
    return { created, refreshError: null };
  });

  const toggleTodo = action(function* (todo: Todo) {
    if (todo.id < 0) return;
    setTodos((draft) => {
      const item = draft.find((t) => t.id === todo.id);
      if (item) item.done = !todo.done;
    });
    yield api.updateTodo(todo.id, { done: !todo.done });
    yield refresh(todos);
  });

  const removeTodo = action(function* (todo: Todo) {
    if (todo.id < 0) return;
    setTodos((draft) => draft.filter((t) => t.id !== todo.id));
    yield api.deleteTodo(todo.id);
    yield refresh(todos);
  });

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    const text = title();
    setError(null);
    void addTodo(text)
      .then(({ refreshError }) => {
        setTitle("");
        if (refreshError) showError(refreshError);
      })
      .catch(showError);
  };

  const remaining = () => todos.filter((t) => !t.done).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Todos</CardTitle>
        <CardDescription>Stored in Postgres, served by Axum, rendered by Solid.</CardDescription>
      </CardHeader>
      <CardContent class="space-y-4">
        <form onSubmit={add} class="flex gap-2">
          <Input
            value={title()}
            onInput={(e) => setTitle(e.currentTarget.value)}
            placeholder="What needs doing?"
            aria-label="New todo"
            maxlength={200}
          />
          <Button type="submit" disabled={!title().trim()}>
            <Plus /> Add
          </Button>
        </form>

        <Show when={error()}>
          {(msg) => (
            <p role="alert" class="text-sm text-destructive">
              {msg()}
            </p>
          )}
        </Show>

        <Errored fallback={(_error, reset) => <ApiLoadError reset={reset} class="space-y-3" />}>
          <Loading
            fallback={<p class="py-6 text-center text-sm text-muted-foreground">Loading…</p>}
          >
            <Show
              when={todos.length}
              fallback={
                <p class="py-6 text-center text-sm text-muted-foreground">
                  Nothing yet. Add your first todo above.
                </p>
              }
            >
              <ul class="divide-y rounded-md border">
                <For each={todos}>
                  {(todo) => {
                    const pending = () => todo.id < 0;
                    return (
                      <li class="flex items-center gap-3 px-3 py-2">
                        <input
                          type="checkbox"
                          checked={todo.done}
                          disabled={pending()}
                          onChange={() => {
                            setError(null);
                            void toggleTodo(todo).catch(showError);
                          }}
                          aria-label={`Mark "${todo.title}" done`}
                          class="size-4 accent-primary"
                        />
                        {/* Text is escaped by default; avoid innerHTML with user data. */}
                        <span
                          class={[
                            "flex-1 text-sm",
                            { "text-muted-foreground line-through": todo.done },
                          ]}
                        >
                          {todo.title}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={pending()}
                          onClick={() => {
                            setError(null);
                            void removeTodo(todo).catch(showError);
                          }}
                          aria-label={`Delete "${todo.title}"`}
                        >
                          <Trash />
                        </Button>
                      </li>
                    );
                  }}
                </For>
              </ul>
              <p class="text-xs text-muted-foreground">{remaining()} left</p>
            </Show>
          </Loading>
        </Errored>
      </CardContent>
    </Card>
  );
}
