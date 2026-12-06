import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: [
        "src/lib/normalize.ts",
        "src/lib/cacheKey.ts",
        "src/lib/chunking.ts",
        "src/lib/downloadProgress.ts",
        "src/lib/pipelineCache.ts",
        "src/lib/languages.ts",
      ],
    },
  },
});
