import { defineConfig } from "vitest/config";

// Testes dos scripts de operação (spec 006). Só rodam no Windows com Docker no ar e são lentos,
// por isso ficam fora do `npm test` e rodam com `npm run test:ops`.
export default defineConfig({
  test: {
    name: "ops",
    root: import.meta.dirname,
    environment: "node",
    include: ["test/**/*.test.ts"],
    globalSetup: ["./test/globalSetup.ts"],
    fileParallelism: false,
    testTimeout: 120_000,
    hookTimeout: 180_000,
  },
});
