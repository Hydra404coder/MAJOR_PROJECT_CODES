import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  use: { baseURL: "http://localhost:3000", headless: true },
  webServer: {
    command:
      "node node_modules/next/dist/bin/next dev --webpack --hostname localhost",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120000,
  },
  reporter: "list",
});
