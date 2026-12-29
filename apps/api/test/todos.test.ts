import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.ts";
import { openDb } from "../src/db.ts";

const MISSING_ID = "00000000-0000-4000-8000-000000000000";

let dir: string;
let conn: ReturnType<typeof openDb>;
let app: ReturnType<typeof buildApp>;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "todo-test-"));
  conn = openDb(join(dir, "test.db"));
  app = buildApp(conn.db);
});

afterEach(async () => {
  await app.close();
  conn.close();
  rmSync(dir, { recursive: true });
});

async function create(title: string) {
  const res = await app.inject({
    method: "POST",
    url: "/todos",
    payload: { title },
  });
  expect(res.statusCode).toBe(201);
  return res.json();
}

async function list() {
  const res = await app.inject("/todos");
  expect(res.statusCode).toBe(200);
  return res.json();
}

describe("GET /todos", () => {
  it("returns an empty list", async () => {
    expect(await list()).toEqual([]);
  });

  it("returns todos in creation order", async () => {
    const a = await create("a");
    const b = await create("b");
    expect(await list()).toEqual([a, b]);
  });
});

describe("POST /todos", () => {
  it("creates a todo with a trimmed title", async () => {
    const todo = await create("  buy milk  ");
    expect(todo).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      title: "buy milk",
      done: false,
      createdAt: expect.any(String),
    });
    expect(new Date(todo.createdAt).toISOString()).toBe(todo.createdAt);
  });

  it("accepts a 200 character title", async () => {
    await create("x".repeat(200));
  });

  it.each([
    ["missing title", {}],
    ["empty title", { title: "" }],
    ["blank title", { title: "   " }],
    ["title over 200 characters", { title: "x".repeat(201) }],
    ["non-string title", { title: 1 }],
    ["unknown field", { title: "a", extra: true }],
  ])("rejects %s", async (_name, payload) => {
    const res = await app.inject({ method: "POST", url: "/todos", payload });
    expect(res.statusCode).toBe(400);
    expect(await list()).toEqual([]);
  });
});

describe("PATCH /todos/:id", () => {
  it("updates done and persists it", async () => {
    const todo = await create("a");
    const res = await app.inject({
      method: "PATCH",
      url: `/todos/${todo.id}`,
      payload: { done: true },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ...todo, done: true });
    expect(await list()).toEqual([{ ...todo, done: true }]);
  });

  it("updates only the targeted todo's title, trimmed", async () => {
    const a = await create("a");
    const b = await create("b");
    const res = await app.inject({
      method: "PATCH",
      url: `/todos/${a.id}`,
      payload: { title: " new " },
    });
    expect(res.statusCode).toBe(200);
    expect(await list()).toEqual([{ ...a, title: "new" }, b]);
  });

  it.each([
    ["empty patch", {}],
    ["non-boolean done", { done: "true" }],
    ["blank title", { title: "  " }],
    ["unknown field", { done: true, extra: 1 }],
  ])("rejects %s", async (_name, payload) => {
    const todo = await create("a");
    const res = await app.inject({
      method: "PATCH",
      url: `/todos/${todo.id}`,
      payload,
    });
    expect(res.statusCode).toBe(400);
    expect(await list()).toEqual([todo]);
  });

  it("rejects a malformed id", async () => {
    const res = await app.inject({
      method: "PATCH",
      url: "/todos/nope",
      payload: { done: true },
    });
    expect(res.statusCode).toBe(400);
  });

  it("returns 404 for an unknown id", async () => {
    const res = await app.inject({
      method: "PATCH",
      url: `/todos/${MISSING_ID}`,
      payload: { done: true },
    });
    expect(res.statusCode).toBe(404);
  });
});

describe("DELETE /todos/:id", () => {
  it("deletes only the targeted todo", async () => {
    const a = await create("a");
    const b = await create("b");
    const res = await app.inject({ method: "DELETE", url: `/todos/${a.id}` });
    expect(res.statusCode).toBe(204);
    expect(res.body).toBe("");
    expect(await list()).toEqual([b]);
  });

  it("rejects a malformed id", async () => {
    const res = await app.inject({ method: "DELETE", url: "/todos/nope" });
    expect(res.statusCode).toBe(400);
  });

  it("returns 404 for an unknown id", async () => {
    const res = await app.inject({
      method: "DELETE",
      url: `/todos/${MISSING_ID}`,
    });
    expect(res.statusCode).toBe(404);
  });
});
