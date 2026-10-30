import { defineConfig } from "vitest/config";

// Testes unitários e de integração dos workspaces de backend/compartilhado.
// Os testes e2e (Playwright) rodam à parte via `npm run test:e2e`.
export default defineConfig({
  test: {
    projects: [
      "packages/shared",
      "apps/api",
    ],
  },
});
