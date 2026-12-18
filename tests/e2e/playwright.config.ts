import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: "../../test-results/source-review",
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: "http://localhost:8093",
    viewport: { width: 390, height: 844 },
    screenshot: "only-on-failure",
  },
  webServer: {
    command:
      "CI=1 ./node_modules/.bin/expo start --web --localhost --port 8093",
    cwd: "../..",
    url: "http://localhost:8093",
    reuseExistingServer: true,
    timeout: 120000,
  },
});
