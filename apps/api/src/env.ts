import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_PORT: z.coerce.number().int().positive().default(8080),
  TZ: z.string().default("America/Sao_Paulo"),
});

export interface Env {
  databaseUrl: string;
  port: number;
  tz: string;
}

/** Lê e valida as variáveis de ambiente necessárias à API. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.parse(source);
  return {
    databaseUrl: parsed.DATABASE_URL,
    port: parsed.APP_PORT,
    tz: parsed.TZ,
  };
}
