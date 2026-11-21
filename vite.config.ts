import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: resolve(here, "frontend-src"),
  publicDir: resolve(here, "data/web"),
  base: "./",
  build: {
    outDir: resolve(here, "static"),
    emptyOutDir: true,
    sourcemap: false,
  },
});
