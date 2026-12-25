import { defineConfig } from "vite-plus";

export default defineConfig({
  lint: {
    // Playwright fixtures without dependencies are declared as `async ({}, use) => …`.
    rules: { "no-empty-pattern": ["warn", { allowObjectPatternsAsParameters: true }] },
    ignorePatterns: ["dist/**", "build/**", ".wrangler/**"],
  },
  fmt: {
    indent: "tab",
    ignorePatterns: [
      "dist/**",
      "build/**",
      ".wrangler/**",
      "**/routeTree.gen.ts",
      "apps/moment/void.lock.json",
      "apps/moment/db/migrations/meta/**",
    ],
  },
});
