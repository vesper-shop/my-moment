import { defineConfig } from "vite-plus";
import { resolve } from "node:path";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    coverage: {
      include: ["src/**/*.ts", "routes/**/*.ts", "worker.ts", "../../packages/ui/src/**/*.ts"],
      exclude: ["**/*.d.ts", "**/__test__/**", "src/routeTree.gen.ts", "src/types/**"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
  resolve: {
    alias: {
      "solid-js/store": "solid-js",
      "solid-js/web": "@solidjs/web",
      "~": resolve(import.meta.dirname, "src"),
    },
  },
});
