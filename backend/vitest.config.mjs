import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./test/setup.js"],
    globalSetup: ["./test/globalSetup.js"],
    testTimeout: 30000,
    hookTimeout: 30000,
    // Vitest 4: sequential file execution (shared SQLite test database).
    fileParallelism: false,
  },
});
