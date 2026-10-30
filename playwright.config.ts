import { defineConfig } from "@playwright/test";

const PORT = 4173;

export default defineConfig({
  testDir: "./apps/web/e2e",
  use: {
    baseURL: `http://localhost:${PORT}`,
  },
  // Compila o frontend e o serve com o preview do Vite para o teste e2e.
  webServer: {
    command: `npm run build -w @imposto-pago/web && npm run preview -w @imposto-pago/web -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
