import { randomUUID } from "node:crypto";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import { eq, sql } from "drizzle-orm";
import Fastify from "fastify";
import { Type } from "typebox";
import type { Db } from "./db.ts";
import { todos } from "./schema.ts";

const Title = Type.String({ minLength: 1, maxLength: 200, pattern: "\\S" });

const Todo = Type.Object({
  id: Type.String(),
  title: Type.String(),
  done: Type.Boolean(),
  createdAt: Type.String(),
});

const CreateBody = Type.Object(
  { title: Title },
  { additionalProperties: false },
);

const UpdateBody = Type.Object(
  { title: Type.Optional(Title), done: Type.Optional(Type.Boolean()) },
  { additionalProperties: false, minProperties: 1 },
);

const Params = Type.Object({ id: Type.String({ format: "uuid" }) });
const NotFound = Type.Object({ message: Type.String() });

export function buildApp(db: Db) {
  const app = Fastify({
    // Reject wrong types and unknown fields instead of silently fixing them.
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
  }).withTypeProvider<TypeBoxTypeProvider>();

  app.get(
    "/todos",
    { schema: { response: { 200: Type.Array(Todo) } } },
    async () => db.select().from(todos).orderBy(sql`rowid`).all(),
  );

  app.post(
    "/todos",
    { schema: { body: CreateBody, response: { 201: Todo } } },
    async (request, reply) => {
      const todo = {
        id: randomUUID(),
        title: request.body.title.trim(),
        done: false,
        createdAt: new Date().toISOString(),
      };
      db.insert(todos).values(todo).run();
      return reply.code(201).send(todo);
    },
  );

  app.patch(
    "/todos/:id",
    {
      schema: {
        params: Params,
        body: UpdateBody,
        response: { 200: Todo, 404: NotFound },
      },
    },
    async (request, reply) => {
      const { title, done } = request.body;
      const todo = db
        .update(todos)
        .set({ title: title?.trim(), done })
        .where(eq(todos.id, request.params.id))
        .returning()
        .get();
      if (!todo) return reply.code(404).send({ message: "Todo not found" });
      return reply.code(200).send(todo);
    },
  );

  app.delete(
    "/todos/:id",
    {
      schema: {
        params: Params,
        response: { 204: Type.Null(), 404: NotFound },
      },
    },
    async (request, reply) => {
      const { changes } = db
        .delete(todos)
        .where(eq(todos.id, request.params.id))
        .run();
      if (changes === 0)
        return reply.code(404).send({ message: "Todo not found" });
      return reply.code(204).send(null);
    },
  );

  return app;
}
