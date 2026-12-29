export type Todo = {
  id: string;
  title: string;
  done: boolean;
  createdAt: string;
};

async function request(path: string, method = "GET", body?: object) {
  const res = await fetch(path, {
    method,
    headers: body && { "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path} failed (${res.status})`);
  return res;
}

export async function listTodos(): Promise<Todo[]> {
  return (await request("/todos")).json();
}

export async function createTodo(title: string): Promise<Todo> {
  return (await request("/todos", "POST", { title })).json();
}

export async function setDone(id: string, done: boolean): Promise<Todo> {
  return (await request(`/todos/${id}`, "PATCH", { done })).json();
}

export async function deleteTodo(id: string): Promise<void> {
  await request(`/todos/${id}`, "DELETE");
}
