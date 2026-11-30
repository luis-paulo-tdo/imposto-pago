import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import type { Db } from "./db/client.js";
import { registerPersonContext } from "./plugins/person.js";
import { catalogRoutes } from "./routes/catalog.js";
import { dashboardRoutes } from "./routes/dashboard.js";
import { directTaxRoutes } from "./routes/directTaxes.js";
import { exportRoutes } from "./routes/export.js";
import { healthRoutes } from "./routes/health.js";
import { peopleRoutes } from "./routes/people.js";
import { purchaseRoutes } from "./routes/purchases.js";

export interface BuildAppOptions {
  db: Db;
  /** Pasta com o frontend compilado. Se informada, é servida na raiz com fallback SPA. */
  webRoot?: string;
}

export function buildApp(opts: BuildAppOptions): FastifyInstance {
  const app = Fastify({ logger: false });

  registerPersonContext(app, opts.db);
  app.register(healthRoutes, { db: opts.db });
  app.register(peopleRoutes, { db: opts.db });
  app.register(catalogRoutes, { db: opts.db });
  app.register(purchaseRoutes, { db: opts.db });
  app.register(directTaxRoutes, { db: opts.db });
  app.register(dashboardRoutes, { db: opts.db });
  app.register(exportRoutes, { db: opts.db });

  if (opts.webRoot) {
    app.register(fastifyStatic, { root: opts.webRoot });
    // Qualquer rota não-API devolve o index.html (SPA); rotas /api desconhecidas são 404 JSON.
    app.setNotFoundHandler((req, reply) => {
      if (req.raw.url?.startsWith("/api")) {
        return reply.code(404).send({ error: "not found" });
      }
      return reply.sendFile("index.html");
    });
  }

  return app;
}
