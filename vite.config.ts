import { defineConfig } from "vite";
import path from "path";
import { visualizer } from "rollup-plugin-visualizer";

// B1: isolate the heavy ML runtime (transformers + onnxruntime) from app
// code so first load and cache invalidation stay lean. The same rule is
// applied to the client graph and to the worker bundle (via
// worker.rolldownOptions), because transformers is imported only by
// `src/lib/translation-worker.ts`, which Vite builds as a separate bundle.
function mlVendorChunk(id: string): string | undefined {
  if (id.includes("@huggingface/transformers") || id.includes("onnxruntime")) {
    return "ml-vendor";
  }
}

export default defineConfig(() => ({
  base: process.env.VITE_DEPLOY_BASE ?? "/",
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: mlVendorChunk,
      },
    },
  },
  // The translation worker is a separate bundle; the client-level
  // manualChunks above never sees its modules, so the rule is repeated here.
  worker: {
    format: "es" as const,
    rolldownOptions: {
      output: {
        manualChunks: mlVendorChunk,
      },
    },
  },
  plugins: [
    // B1: analyzer report for every production build. `stats.html` is
    // gitignored (build artifact, never committed); `open: false` keeps CI
    // and local builds non-interactive.
    visualizer({
      filename: "stats.html",
      gzipSize: true,
      brotliSize: true,
      open: false,
    }),
  ],
}));
