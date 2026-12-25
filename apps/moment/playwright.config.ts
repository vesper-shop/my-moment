import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  outputDir: "e2e/.results",
  reporter: "list",
  workers: 1,
  use: { locale: "en-GB", colorScheme: "light" },
});
