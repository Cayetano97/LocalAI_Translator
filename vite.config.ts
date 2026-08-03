import { defineConfig } from "vite";
import path from "path";

export default defineConfig(({ mode }) => ({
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
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
