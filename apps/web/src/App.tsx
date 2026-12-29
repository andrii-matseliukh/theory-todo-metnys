import { type FormEvent, useEffect, useState } from "react";
import {
  createTodo,
  deleteTodo,
  listTodos,
  setDone,
  type Todo,
} from "./api.ts";

const FILTERS = ["all", "active", "done"] as const;
type Filter = (typeof FILTERS)[number];

export function App() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [title, setTitle] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    try {
      await action();
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: load once on mount
  useEffect(() => {
    run(async () => setTodos(await listTodos()));
  }, []);

  function add(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    run(async () => {
      const todo = await createTodo(title);
      setTodos((prev) => [...prev, todo]);
      setTitle("");
    });
  }

  function toggle(todo: Todo) {
    run(async () => {
      const updated = await setDone(todo.id, !todo.done);
      setTodos((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    });
  }

  function remove(id: string) {
    run(async () => {
      await deleteTodo(id);
      setTodos((prev) => prev.filter((t) => t.id !== id));
    });
  }

  const visible = todos.filter(
    (t) => filter === "all" || t.done === (filter === "done"),
  );

  return (
    <main>
      <h1>Todos</h1>
      <form onSubmit={add}>
        <input
          aria-label="New todo"
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit">Add</button>
      </form>
      <nav>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </nav>
      {error && <p role="alert">{error}</p>}
      <ul>
        {visible.map((todo) => (
          <li key={todo.id}>
            <label>
              <input
                type="checkbox"
                checked={todo.done}
                onChange={() => toggle(todo)}
              />
              <span className={todo.done ? "done" : ""}>{todo.title}</span>
            </label>
            <button type="button" onClick={() => remove(todo.id)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
