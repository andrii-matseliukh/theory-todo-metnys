import { buildApp } from "./app.ts";
import { openDb } from "./db.ts";

const { db } = openDb("todo.db");
const address = await buildApp(db).listen({ port: 3000 });
console.log(`API listening on ${address}`);
