import { defineConfig } from "@playwright/test";

// With E2E_BASE_URL set, the tests run against a server that is already up. Otherwise they
// build the app and start it, which is how CI runs them.
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: external ?? "http://localhost:3000",
    viewport: { width: 390, height: 844 }, // members use this on a phone
    trace: "retain-on-failure",
  },
  webServer: external
    ? undefined
    : { command: "npm run build && npm run start", url: "http://localhost:3000", reuseExistingServer: true, timeout: 240_000 },
});
