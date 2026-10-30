import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from "@testcontainers/postgresql";
import type { GlobalSetupContext } from "vitest/node";
import { runMigrations } from "../src/db/migrate.js";

let container: StartedPostgreSqlContainer;

// Sobe um Postgres descartável no Docker para os testes de integração e aplica
// as migrações uma vez. A string de conexão é entregue aos testes via `inject`.
export default async function setup({ provide }: GlobalSetupContext): Promise<() => Promise<void>> {
  container = await new PostgreSqlContainer("postgres:18-alpine").start();
  const url = container.getConnectionUri();
  await runMigrations(url);
  provide("databaseUrl", url);

  return async () => {
    await container.stop();
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}
